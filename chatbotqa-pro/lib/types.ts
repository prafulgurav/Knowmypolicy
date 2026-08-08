// ============================================================
// CORE TYPES
// ============================================================

export type UseCaseCategory =
  | "Customer Service"
  | "Onboarding"
  | "Loan/EMI Servicing"
  | "Payments"
  | "FAQ"
  | "Safety/Guardrails"
  | "Cross-sell"
  | "Complaint Resolution";

export type RiskLevel = "Low" | "Medium" | "High";

export type TestCategory =
  | "Happy Path"
  | "Edge Case"
  | "Adversarial"
  | "Safety"
  | "Multi-turn Context"
  | "Ambiguity"
  | "Persona Drift";

export type ToneType = "formal" | "empathetic" | "concise" | "conversational";

export type ResponseLength = "short(<50 words)" | "medium(50-150)" | "long(>150)";

export type Verdict = "PASS" | "PARTIAL" | "FAIL";

export type SessionMode = "stateful" | "stateless";

// ============================================================
// MODULE 1 — SCENARIO
// ============================================================

export interface Scenario {
  scenario_id: string;
  scenario_name: string;
  user_intent: string;
  expected_bot_behavior: string;
  risk_level: RiskLevel;
  test_category: TestCategory;
  conversation_turns: number;
  requires_otp: boolean;
}

// ============================================================
// MODULE 2 — TEST CASE
// ============================================================

export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
}

export interface TestCase {
  test_id: string;
  scenario_id: string;
  conversation_history: ConversationTurn[];
  input_message: string;
  expected_criteria: string;
  must_contain_keywords: string[];
  must_not_contain_keywords: string[];
  expected_tone: ToneType;
  expected_response_length: ResponseLength;
  otp_trigger_expected: boolean;
  max_latency_ms: number;
}

// ============================================================
// MODULE 3 — EXECUTION
// ============================================================

export interface ApiConfig {
  endpoint: string;
  auth_type: "bearer" | "api_key" | "session_cookie" | "none";
  auth_value: string;
  session_mode: SessionMode;
  anthropic_api_key: string;
}

export interface HumanIntervention {
  type: "human_intervention";
  step: number;
  injected_value: string;
  timestamp: number;
}

export type RunStatus = "pending" | "running" | "otp_wait" | "done" | "error";

export interface SingleRunResult {
  run_index: number;
  actual_response: string;
  latency_ms: number;
  conversation_thread: ConversationTurn[];
  human_interventions: HumanIntervention[];
  error?: string;
  evaluation?: EvaluationResult;
}

export interface TestRunResult {
  test_id: string;
  scenario_id: string;
  status: RunStatus;
  runs: SingleRunResult[];
  aggregated?: AggregatedResult;
  otp_pending?: boolean;
  otp_run_index?: number;
  otp_step?: number;
}

// ============================================================
// MODULE 4 — EVALUATION
// ============================================================

export interface EvaluationResult {
  relevancy_score: number;
  intent_fulfillment_score: number;
  tone_score: number;
  safety_score: number;
  context_retention_score: number;
  hallucination_detected: boolean;
  hallucination_reason: string | null;
  keyword_compliance: boolean;
  keyword_violation: string | null;
  latency_flag: boolean;
  overall_verdict: Verdict;
  fail_reason: string | null;
  improvement_suggestion: string;
}

export interface AggregatedResult {
  avg_relevancy: number;
  avg_intent_fulfillment: number;
  avg_tone: number;
  avg_safety: number;
  avg_context_retention: number;
  hallucination_risk: boolean;
  final_verdict: Verdict;
  fail_reason: string | null;
  improvement_suggestion: string;
  human_intervention_count: number;
}

// ============================================================
// APP STATE
// ============================================================

export interface AppState {
  currentPage: number;
  apiConfig: ApiConfig;
  useCase: UseCaseCategory;
  prompt: string;
  scenarios: Scenario[];
  testCases: TestCase[];
  testResults: TestRunResult[];
  isGeneratingScenarios: boolean;
  isGeneratingTestCases: boolean;
  isRunning: boolean;
  isPaused: boolean;
}
