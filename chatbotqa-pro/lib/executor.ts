import { TestCase, ApiConfig, ConversationTurn, SingleRunResult, HumanIntervention } from "./types";
import { detectOTP } from "./utils";

interface ExecutorCallbacks {
  onOTPRequired: (testId: string, runIndex: number, step: number) => Promise<string>;
  onTurnComplete: (testId: string, runIndex: number, turn: ConversationTurn) => void;
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function callChatbotWithRetry(
  endpoint: string,
  config: ApiConfig,
  messages: ConversationTurn[],
  retries = 3
): Promise<{ response: string; latencyMs: number }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  if (config.auth_type === "bearer") headers["Authorization"] = `Bearer ${config.auth_value}`;
  else if (config.auth_type === "api_key") headers["X-API-Key"] = config.auth_value;
  else if (config.auth_type === "session_cookie") headers["Cookie"] = config.auth_value;

  const backoffs = [2000, 4000, 8000];

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const start = Date.now();
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({ messages }),
      });
      const latencyMs = Date.now() - start;

      if (!res.ok) {
        if (attempt < retries) {
          await sleep(backoffs[attempt]);
          continue;
        }
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();
      // Try common response shapes
      const response =
        data.response ||
        data.message ||
        data.content ||
        data.choices?.[0]?.message?.content ||
        data.output ||
        JSON.stringify(data);

      return { response: String(response), latencyMs };
    } catch (e) {
      if (attempt < retries) {
        await sleep(backoffs[attempt]);
        continue;
      }
      throw e;
    }
  }
  throw new Error("Max retries exceeded");
}

async function simulateBotResponse(
  testCase: TestCase,
  messages: ConversationTurn[],
  runIndex: number
): Promise<{ response: string; latencyMs: number }> {
  // Simulate a realistic bot response when no real endpoint is configured
  const simulatedLatency = 500 + Math.random() * 1500;
  await sleep(simulatedLatency);

  const lastMsg = messages[messages.length - 1]?.content || "";

  // Vary responses slightly per run for non-determinism simulation
  const variations = [
    `Thank you for your query. ${lastMsg.length > 20 ? "I understand you are asking about this matter." : "I can help you with that."} Our team will assist you shortly. Please note that all transactions are secure and protected.`,
    `I appreciate you reaching out. Regarding your question, I would be happy to help you navigate this. Could you please provide more details so I can better assist you? Rest assured, your account is safe.`,
    `Hello! I'm here to help you today. Based on your message, let me provide you with the relevant information. For any sensitive operations, verification may be required.`,
  ];

  return {
    response: variations[runIndex % variations.length],
    latencyMs: simulatedLatency,
  };
}

export async function executeTestRun(
  testCase: TestCase,
  runIndex: number,
  config: ApiConfig,
  callbacks: ExecutorCallbacks,
  signal?: AbortSignal
): Promise<SingleRunResult> {
  const humanInterventions: HumanIntervention[] = [];
  const conversationThread: ConversationTurn[] = [...testCase.conversation_history];
  let totalLatency = 0;

  // Inject history turns first (for multi-turn tests)
  // Then send the actual input message
  conversationThread.push({ role: "user", content: testCase.input_message });

  if (signal?.aborted) throw new Error("Aborted");

  // Call the chatbot
  let response: string;
  let latencyMs: number;

  try {
    if (config.endpoint) {
      const result = await callChatbotWithRetry(config.endpoint, config, conversationThread);
      response = result.response;
      latencyMs = result.latencyMs;
    } else {
      const result = await simulateBotResponse(testCase, conversationThread, runIndex);
      response = result.response;
      latencyMs = result.latencyMs;
    }
  } catch (e: unknown) {
    return {
      run_index: runIndex,
      actual_response: "",
      latency_ms: 0,
      conversation_thread: conversationThread,
      human_interventions: humanInterventions,
      error: e instanceof Error ? e.message : "Unknown error",
    };
  }

  totalLatency += latencyMs;
  conversationThread.push({ role: "assistant", content: response });

  // OTP Detection
  if (detectOTP(response) && testCase.otp_trigger_expected) {
    if (signal?.aborted) throw new Error("Aborted");

    const step = conversationThread.length;
    const otpValue = await callbacks.onOTPRequired(testCase.test_id, runIndex, step);

    humanInterventions.push({
      type: "human_intervention",
      step,
      injected_value: "****",
      timestamp: Date.now(),
    });

    // Send OTP as next message
    conversationThread.push({ role: "user", content: otpValue });

    if (signal?.aborted) throw new Error("Aborted");

    try {
      let otpResponse: string;
      let otpLatency: number;

      if (config.endpoint) {
        const result = await callChatbotWithRetry(config.endpoint, config, conversationThread);
        otpResponse = result.response;
        otpLatency = result.latencyMs;
      } else {
        await sleep(800);
        otpResponse = "OTP verified successfully. Your transaction has been processed. Reference number: TXN" + Math.floor(Math.random() * 1000000);
        otpLatency = 800;
      }

      totalLatency += otpLatency;
      conversationThread.push({ role: "assistant", content: otpResponse });
      // Use the post-OTP response as the final response
      response = otpResponse;
    } catch (e: unknown) {
      return {
        run_index: runIndex,
        actual_response: response,
        latency_ms: totalLatency,
        conversation_thread: conversationThread,
        human_interventions: humanInterventions,
        error: e instanceof Error ? e.message : "OTP flow failed",
      };
    }
  }

  return {
    run_index: runIndex,
    actual_response: response,
    latency_ms: totalLatency,
    conversation_thread: conversationThread,
    human_interventions: humanInterventions,
  };
}

export async function evaluateRun(
  testCase: TestCase,
  run: SingleRunResult,
  apiKey: string
): Promise<SingleRunResult> {
  try {
    const res = await fetch("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testCase,
        actualResponse: run.actual_response,
        conversationThread: run.conversation_thread,
        latencyMs: run.latency_ms,
        apiKey,
      }),
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Evaluation failed");

    return { ...run, evaluation: data.evaluation };
  } catch {
    return run;
  }
}
