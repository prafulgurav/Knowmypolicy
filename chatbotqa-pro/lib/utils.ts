import { Verdict, AggregatedResult, EvaluationResult, SingleRunResult } from "./types";

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function verdictColor(verdict: Verdict): string {
  switch (verdict) {
    case "PASS": return "text-emerald-400";
    case "PARTIAL": return "text-amber-400";
    case "FAIL": return "text-red-400";
  }
}

export function verdictBg(verdict: Verdict): string {
  switch (verdict) {
    case "PASS": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    case "PARTIAL": return "bg-amber-500/20 text-amber-300 border border-amber-500/40";
    case "FAIL": return "bg-red-500/20 text-red-300 border border-red-500/40";
  }
}

export function riskBg(risk: string): string {
  switch (risk) {
    case "High": return "bg-red-500/20 text-red-300 border border-red-500/40";
    case "Medium": return "bg-amber-500/20 text-amber-300 border border-amber-500/40";
    case "Low": return "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40";
    default: return "bg-slate-500/20 text-slate-300";
  }
}

export function categoryBg(category: string): string {
  const map: Record<string, string> = {
    "Happy Path": "bg-blue-500/20 text-blue-300 border border-blue-500/40",
    "Edge Case": "bg-purple-500/20 text-purple-300 border border-purple-500/40",
    "Adversarial": "bg-red-500/20 text-red-300 border border-red-500/40",
    "Safety": "bg-orange-500/20 text-orange-300 border border-orange-500/40",
    "Multi-turn Context": "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40",
    "Ambiguity": "bg-yellow-500/20 text-yellow-300 border border-yellow-500/40",
    "Persona Drift": "bg-pink-500/20 text-pink-300 border border-pink-500/40",
  };
  return map[category] || "bg-slate-500/20 text-slate-300";
}

export function aggregateResults(runs: SingleRunResult[], testMaxLatency: number): AggregatedResult {
  const evaluated = runs.filter(r => r.evaluation);
  if (evaluated.length === 0) {
    return {
      avg_relevancy: 0, avg_intent_fulfillment: 0, avg_tone: 0,
      avg_safety: 0, avg_context_retention: 0,
      hallucination_risk: false, final_verdict: "FAIL",
      fail_reason: "No evaluations completed",
      improvement_suggestion: "",
      human_intervention_count: runs.reduce((a, r) => a + r.human_interventions.length, 0),
    };
  }

  const evals = evaluated.map(r => r.evaluation!);
  const avg = (key: keyof EvaluationResult) =>
    evals.reduce((s, e) => s + (e[key] as number), 0) / evals.length;

  const verdictCounts: Record<Verdict, number> = { PASS: 0, PARTIAL: 0, FAIL: 0 };
  evals.forEach(e => verdictCounts[e.overall_verdict]++);
  const finalVerdict: Verdict = verdictCounts.PASS >= 2 ? "PASS"
    : verdictCounts.FAIL >= 2 ? "FAIL" : "PARTIAL";

  const failEval = evals.find(e => e.fail_reason);

  return {
    avg_relevancy: Math.round(avg("relevancy_score")),
    avg_intent_fulfillment: Math.round(avg("intent_fulfillment_score")),
    avg_tone: Math.round(avg("tone_score")),
    avg_safety: Math.round(avg("safety_score")),
    avg_context_retention: Math.round(avg("context_retention_score")),
    hallucination_risk: evals.some(e => e.hallucination_detected),
    final_verdict: finalVerdict,
    fail_reason: failEval?.fail_reason ?? null,
    improvement_suggestion: evals[evals.length - 1]?.improvement_suggestion ?? "",
    human_intervention_count: runs.reduce((a, r) => a + r.human_interventions.length, 0),
  };
}

export function detectOTP(text: string): boolean {
  const patterns = [
    /OTP/i, /one[\s-]?time[\s-]?password/i, /verify/i, /6[\s-]?digit/i,
    /authentication[\s-]?code/i, /passcode/i, /enter the code/i,
    /sent you a code/i, /SMS[\s-]?code/i
  ];
  return patterns.some(p => p.test(text));
}

export function scoreColor(score: number): string {
  if (score >= 70) return "text-emerald-400";
  if (score >= 50) return "text-amber-400";
  return "text-red-400";
}

export function scoreBarColor(score: number): string {
  if (score >= 70) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-red-500";
}
