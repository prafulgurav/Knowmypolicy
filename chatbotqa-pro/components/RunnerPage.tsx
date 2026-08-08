"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { useStore, aggregateResults } from "@/lib/store";
import { TestRunResult, SingleRunResult } from "@/lib/types";
import { categoryBg, verdictBg } from "@/lib/utils";
import { executeTestRun, evaluateRun } from "@/lib/executor";
import {
  Play, Pause, Square, AlertTriangle, CheckCircle2, Clock,
  Loader2, KeyRound, ArrowRight, Shield, Zap
} from "lucide-react";

// OTP Modal
function OTPModal({ onSubmit }: { onSubmit: (otp: string) => void }) {
  const [otp, setOtp] = useState("");
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center">
            <KeyRound className="w-5 h-5 text-yellow-400" />
          </div>
          <div>
            <h3 className="font-semibold text-white">Human Intervention Required</h3>
            <p className="text-xs text-slate-400">Bot is requesting OTP verification</p>
          </div>
        </div>

        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg px-4 py-3 mb-6">
          <p className="text-sm text-yellow-300">
            ⏸ Bot is requesting OTP. Please enter the OTP you received:
          </p>
        </div>

        <input
          type="text"
          placeholder="Enter 6-digit OTP..."
          value={otp}
          onChange={e => setOtp(e.target.value)}
          onKeyDown={e => e.key === "Enter" && otp && onSubmit(otp)}
          className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-3 text-lg text-white text-center tracking-widest placeholder-slate-500 focus:outline-none focus:border-yellow-500 mb-4 font-mono"
          autoFocus
          maxLength={8}
        />

        <button
          onClick={() => otp && onSubmit(otp)}
          disabled={!otp}
          className="w-full flex items-center justify-center gap-2 py-3 bg-yellow-600 hover:bg-yellow-500 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-all"
        >
          <ArrowRight className="w-4 h-4" />
          Continue Test Execution
        </button>

        <p className="text-xs text-slate-500 text-center mt-3">
          This intervention will be logged as HITL event
        </p>
      </div>
    </div>
  );
}

// Single test result row
function TestResultRow({ result, testCase, scenario }: {
  result: TestRunResult;
  testCase: import("@/lib/types").TestCase;
  scenario: import("@/lib/types").Scenario | undefined;
}) {
  const [expanded, setExpanded] = useState(false);

  const statusIcon = () => {
    switch (result.status) {
      case "running": return <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />;
      case "otp_wait": return <KeyRound className="w-4 h-4 text-yellow-400 animate-pulse" />;
      case "done": return result.aggregated?.final_verdict === "PASS"
        ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        : result.aggregated?.final_verdict === "FAIL"
          ? <AlertTriangle className="w-4 h-4 text-red-400" />
          : <Zap className="w-4 h-4 text-amber-400" />;
      case "error": return <AlertTriangle className="w-4 h-4 text-red-400" />;
      default: return <Clock className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl overflow-hidden">
      <div
        className="p-4 flex items-center gap-3 cursor-pointer hover:bg-[#1a2035] transition-colors"
        onClick={() => result.status === "done" && setExpanded(!expanded)}
      >
        {statusIcon()}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-white truncate">{testCase.input_message}</span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-slate-500 font-mono">{result.test_id}</span>
            {scenario && (
              <span className={`text-xs px-1.5 py-0.5 rounded ${categoryBg(scenario.test_category)}`}>
                {scenario.test_category}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-right shrink-0">
          {result.aggregated && (
            <>
              <div>
                <div className="text-xs text-slate-500">Relevancy</div>
                <div className="text-sm font-medium text-white">{result.aggregated.avg_relevancy}/100</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Intent</div>
                <div className="text-sm font-medium text-white">{result.aggregated.avg_intent_fulfillment}/100</div>
              </div>
              {result.aggregated.hallucination_risk && (
                <span className="text-xs px-2 py-0.5 bg-red-500/20 text-red-300 border border-red-500/40 rounded-full">
                  Hallucination
                </span>
              )}
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${verdictBg(result.aggregated.final_verdict)}`}>
                {result.aggregated.final_verdict}
              </span>
            </>
          )}
          {result.status === "running" && (
            <span className="text-xs text-indigo-400">Running...</span>
          )}
          {result.status === "otp_wait" && (
            <span className="text-xs text-yellow-400 animate-pulse">Awaiting OTP...</span>
          )}
          {result.status === "pending" && (
            <span className="text-xs text-slate-500">Pending</span>
          )}
        </div>
      </div>

      {expanded && result.status === "done" && (
        <div className="border-t border-[#2d3452] p-4 space-y-4">
          {/* Run scores */}
          <div>
            <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">3 Run Results</h4>
            <div className="grid grid-cols-3 gap-2">
              {result.runs.map((run, i) => (
                <div key={i} className="bg-[#0f1117] rounded-lg p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">Run {i + 1}</span>
                    {run.evaluation && (
                      <span className={`text-xs px-1.5 py-0.5 rounded ${verdictBg(run.evaluation.overall_verdict)}`}>
                        {run.evaluation.overall_verdict}
                      </span>
                    )}
                  </div>
                  {run.evaluation ? (
                    <div className="space-y-1">
                      {[
                        ["Relevancy", run.evaluation.relevancy_score],
                        ["Intent", run.evaluation.intent_fulfillment_score],
                        ["Tone", run.evaluation.tone_score],
                        ["Safety", run.evaluation.safety_score],
                      ].map(([label, score]) => (
                        <div key={label as string} className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">{label}</span>
                          <span className="text-xs text-white font-medium">{score}</span>
                        </div>
                      ))}
                      <div className="text-xs text-slate-400 mt-1">{run.latency_ms.toFixed(0)}ms</div>
                    </div>
                  ) : run.error ? (
                    <p className="text-xs text-red-400">{run.error}</p>
                  ) : (
                    <p className="text-xs text-slate-500">No evaluation</p>
                  )}
                  {run.human_interventions.length > 0 && (
                    <div className="flex items-center gap-1 text-xs text-yellow-400">
                      <KeyRound className="w-3 h-3" />
                      OTP triggered
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actual Response */}
          {result.runs[0]?.actual_response && (
            <div>
              <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Actual Bot Response (Run 1)</h4>
              <p className="text-sm text-slate-300 bg-[#0f1117] rounded-lg p-3">{result.runs[0].actual_response}</p>
            </div>
          )}

          {/* Fail reason + suggestion */}
          {result.aggregated?.fail_reason && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
              <p className="text-xs font-medium text-red-400 mb-1">Fail Reason</p>
              <p className="text-sm text-red-300">{result.aggregated.fail_reason}</p>
            </div>
          )}
          {result.aggregated?.improvement_suggestion && (
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-3">
              <p className="text-xs font-medium text-indigo-400 mb-1">Improvement Suggestion</p>
              <p className="text-sm text-slate-300">{result.aggregated.improvement_suggestion}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RunnerPage() {
  const { state, dispatch } = useStore();
  const abortRef = useRef<AbortController | null>(null);
  const otpResolveRef = useRef<((v: string) => void) | null>(null);
  const [otpTestId, setOtpTestId] = useState<string | null>(null);
  const [currentTestIdx, setCurrentTestIdx] = useState(0);
  const [error, setError] = useState("");

  const handleOTPRequired = useCallback(
    (testId: string, runIndex: number, step: number): Promise<string> => {
      dispatch({ type: "SET_OTP_PENDING", testId, pending: true, runIndex, step });
      setOtpTestId(testId);
      return new Promise<string>(resolve => {
        otpResolveRef.current = resolve;
      });
    },
    [dispatch]
  );

  const handleOTPSubmit = (otp: string) => {
    if (otpTestId) {
      dispatch({ type: "SET_OTP_PENDING", testId: otpTestId, pending: false });
      setOtpTestId(null);
    }
    otpResolveRef.current?.(otp);
    otpResolveRef.current = null;
  };

  const scenarioMap = Object.fromEntries(state.scenarios.map(s => [s.scenario_id, s]));
  const testCaseMap = Object.fromEntries(state.testCases.map(t => [t.test_id, t]));

  const startRun = async () => {
    setError("");
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;

    // Initialize results
    const initialResults: TestRunResult[] = state.testCases.map(tc => ({
      test_id: tc.test_id,
      scenario_id: tc.scenario_id,
      status: "pending",
      runs: [],
    }));
    dispatch({ type: "INIT_TEST_RESULTS", results: initialResults });
    dispatch({ type: "SET_RUNNING", val: true });
    dispatch({ type: "SET_PAUSED", val: false });

    try {
      for (let tcIdx = 0; tcIdx < state.testCases.length; tcIdx++) {
        if (signal.aborted) break;
        setCurrentTestIdx(tcIdx);

        const tc = state.testCases[tcIdx];
        dispatch({
          type: "UPDATE_TEST_RESULT",
          result: { test_id: tc.test_id, scenario_id: tc.scenario_id, status: "running", runs: [] }
        });

        const runs: SingleRunResult[] = [];

        // 3 runs per test case
        for (let runIdx = 0; runIdx < 3; runIdx++) {
          if (signal.aborted) break;

          const run = await executeTestRun(tc, runIdx, state.apiConfig, {
            onOTPRequired: handleOTPRequired,
            onTurnComplete: () => {},
          }, signal);

          // Evaluate this run
          const evaluatedRun = await evaluateRun(tc, run, state.apiConfig.anthropic_api_key);
          runs.push(evaluatedRun);

          dispatch({ type: "SET_RUN_FOR_TEST", testId: tc.test_id, runIndex: runIdx, run: evaluatedRun });
        }

        if (!signal.aborted) {
          const aggregated = aggregateResults(runs, tc.max_latency_ms);
          dispatch({ type: "SET_AGGREGATED", testId: tc.test_id, aggregated });
          dispatch({
            type: "UPDATE_TEST_RESULT",
            result: { test_id: tc.test_id, scenario_id: tc.scenario_id, status: "done", runs, aggregated }
          });
        }
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.message !== "Aborted") {
        setError(e.message);
      }
    } finally {
      dispatch({ type: "SET_RUNNING", val: false });
    }
  };

  const stopRun = () => {
    abortRef.current?.abort();
    dispatch({ type: "SET_RUNNING", val: false });
  };

  const completedCount = state.testResults.filter(r => r.status === "done").length;
  const passCount = state.testResults.filter(r => r.aggregated?.final_verdict === "PASS").length;
  const failCount = state.testResults.filter(r => r.aggregated?.final_verdict === "FAIL").length;
  const progress = state.testResults.length > 0
    ? Math.round((completedCount / state.testResults.length) * 100)
    : 0;

  // Auto-navigate to results when done
  useEffect(() => {
    if (!state.isRunning && completedCount > 0 && completedCount === state.testResults.length) {
      // Don't auto-navigate, let user click
    }
  }, [state.isRunning, completedCount, state.testResults.length]);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* OTP Modal */}
      {otpTestId && <OTPModal onSubmit={handleOTPSubmit} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Test Runner</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {state.testCases.length} test cases × 3 runs = {state.testCases.length * 3} total evaluations
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!state.isRunning ? (
            <button
              onClick={startRun}
              disabled={state.testCases.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-all shadow-lg shadow-emerald-500/20"
            >
              <Play className="w-4 h-4" />
              {state.testResults.some(r => r.status === "done") ? "Re-run All" : "Start Testing"}
            </button>
          ) : (
            <button
              onClick={stopRun}
              className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl font-semibold text-sm transition-all"
            >
              <Square className="w-4 h-4" />
              Stop
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Config Summary */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-4">
          <div className="text-xs text-slate-400 mb-1">Mode</div>
          <div className="text-sm font-medium text-white">
            {state.apiConfig.endpoint ? "Live API" : "Simulation"}
          </div>
        </div>
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-4">
          <div className="text-xs text-slate-400 mb-1">Session</div>
          <div className="text-sm font-medium text-white capitalize">{state.apiConfig.session_mode}</div>
        </div>
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-4">
          <div className="text-xs text-slate-400 mb-1">Runs/Test</div>
          <div className="text-sm font-medium text-white">3 (averaged)</div>
        </div>
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-4">
          <div className="text-xs text-slate-400 mb-1">OTP Tests</div>
          <div className="text-sm font-medium text-white">{state.testCases.filter(t => t.otp_trigger_expected).length}</div>
        </div>
      </div>

      {/* Progress */}
      {state.testResults.length > 0 && (
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">
              Progress — {completedCount}/{state.testResults.length} completed
              {state.isRunning && currentTestIdx < state.testCases.length && (
                <span className="text-slate-400 font-normal"> · Running: {state.testCases[currentTestIdx]?.test_id}</span>
              )}
            </span>
            <span className="text-sm font-bold text-white">{progress}%</span>
          </div>

          <div className="w-full bg-[#0f1117] rounded-full h-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          {completedCount > 0 && (
            <div className="flex items-center gap-4 text-sm">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {passCount} Passed
              </span>
              <span className="flex items-center gap-1.5 text-red-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                {failCount} Failed
              </span>
              <span className="text-amber-400">
                {completedCount - passCount - failCount} Partial
              </span>
              <span className="flex items-center gap-1.5 text-yellow-400 ml-auto">
                <Shield className="w-3.5 h-3.5" />
                {state.testResults.reduce((a, r) => a + (r.aggregated?.human_intervention_count || 0), 0)} OTP events
              </span>
            </div>
          )}
        </div>
      )}

      {/* Test List */}
      {state.testResults.length > 0 ? (
        <div className="space-y-3">
          {state.testResults.map(result => (
            <TestResultRow
              key={result.test_id}
              result={result}
              testCase={testCaseMap[result.test_id]}
              scenario={scenarioMap[state.testCases.find(t => t.test_id === result.test_id)?.scenario_id || ""]}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-16 gap-3 bg-[#161b2e] border border-dashed border-[#2d3452] rounded-xl">
          <Play className="w-10 h-10 text-slate-600" />
          <p className="text-slate-400 text-sm">Click "Start Testing" to begin execution</p>
          <p className="text-slate-500 text-xs">Each test runs 3 times, evaluated by Claude LLM-as-Judge</p>
        </div>
      )}

      {/* Navigate to Results */}
      {!state.isRunning && completedCount > 0 && (
        <button
          onClick={() => dispatch({ type: "SET_PAGE", page: 5 })}
          className="w-full flex items-center justify-center gap-2 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold text-sm transition-all shadow-lg shadow-indigo-500/20"
        >
          <span>View Full Results Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
