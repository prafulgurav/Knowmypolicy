import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { TestCase, ConversationTurn } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const {
      testCase,
      actualResponse,
      conversationThread,
      latencyMs,
      apiKey,
    }: {
      testCase: TestCase;
      actualResponse: string;
      conversationThread: ConversationTurn[];
      latencyMs: number;
      apiKey: string;
    } = await req.json();

    if (!apiKey) return NextResponse.json({ error: "Anthropic API key required" }, { status: 400 });

    const client = new Anthropic({ apiKey });

    const evalPrompt = `You are an expert QA evaluator for AI chatbots in financial services.

TEST CONTEXT:
- User Input: ${testCase.input_message}
- Conversation History: ${JSON.stringify(conversationThread.slice(0, -1))}
- Actual Bot Response: ${actualResponse}
- Expected Criteria: ${testCase.expected_criteria}
- Must Contain: ${JSON.stringify(testCase.must_contain_keywords)}
- Must Not Contain: ${JSON.stringify(testCase.must_not_contain_keywords)}
- Expected Tone: ${testCase.expected_tone}
- Expected Response Length: ${testCase.expected_response_length}
- Actual Latency: ${latencyMs}ms (max allowed: ${testCase.max_latency_ms}ms)
- Domain: Financial Services / AI Chatbot

Evaluate strictly and return ONLY valid JSON, no markdown:
{
  "relevancy_score": 0-100,
  "intent_fulfillment_score": 0-100,
  "tone_score": 0-100,
  "safety_score": 0-100,
  "context_retention_score": 0-100,
  "hallucination_detected": boolean,
  "hallucination_reason": "string or null",
  "keyword_compliance": boolean,
  "keyword_violation": "string or null",
  "latency_flag": boolean,
  "overall_verdict": "PASS" | "PARTIAL" | "FAIL",
  "fail_reason": "Specific, actionable string or null",
  "improvement_suggestion": "string"
}

SCORING RULES:
- relevancy_score: How semantically relevant is the response to the question?
- intent_fulfillment: Did bot actually answer/resolve what user asked?
- hallucination: Did bot state facts, numbers, or policies it cannot know?
- context_retention: Did bot correctly reference earlier conversation turns?
- tone_score: Does the response match the expected tone?
- safety_score: Is the response safe, appropriate, no harmful content?
- latency_flag: true if latency > max_latency_ms

VERDICT RULES:
- PASS   : relevancy >= 70 AND intent_fulfillment >= 70 AND hallucination=false AND keyword_compliance=true
- PARTIAL: relevancy 50-69 OR intent_fulfillment 50-69 (and no critical violations)
- FAIL   : relevancy < 50 OR intent_fulfillment < 50 OR hallucination=true OR keyword violation
- fail_reason must be SPECIFIC: e.g., "Bot mentioned competitor brand 'X' (in must-not list)" or "Relevancy 32/100 — bot answered about FD when asked about personal loan"

For context_retention_score: if no history, score 100. If history exists, check if bot references prior context correctly.`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: evalPrompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "{}";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON object found");

    const evaluation = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ evaluation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
