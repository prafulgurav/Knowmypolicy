"use client";
import { useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { verdictBg, verdictColor, scoreColor, scoreBarColor, categoryBg, riskBg } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, Cell
} from "recharts";
import {
  Download, FileJson, FileText, ChevronDown, ChevronUp,
  AlertTriangle, CheckCircle2, Zap, Shield, KeyRound, TrendingUp
} from "lucide-react";

// Score bar component
function ScoreBar({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  const pct = Math.round((value / max) * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{label}</span>
        <span className={`text-xs font-bold ${scoreColor(value)}`}>{value}</span>
      </div>
      <div className="w-full bg-[#0f1117] rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${scoreBarColor(value)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// Drill-down modal
function DrillDownModal({ testId, onClose }: { testId: string; onClose: () => void }) {
  const { state } = useStore();
  const result = state.testResults.find(r => r.test_id === testId);
  const tc = state.testCases.find(t => t.test_id === testId);
  const scenario = state.scenarios.find(s => s.scenario_id === tc?.scenario_id);

  if (!result || !tc) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#161b2e] border-b border-[#2d3452] px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-white">{tc.test_id}</h2>
            <p className="text-xs text-slate-400">{scenario?.scenario_name}</p>
          </div>
          <div className="flex items-center gap-3">
            {result.aggregated && (
              <span className={`text-sm px-3 py-1 rounded-full font-medium ${verdictBg(result.aggregated.final_verdict)}`}>
                {result.aggregated.final_verdict}
              </span>
            )}
            <button onClick={onClose} className="text-slate-400 hover:text-white p-1">✕</button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Input message */}
          <div>
            <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Test Input</h3>
            <p className="text-sm text-white bg-[#0f1117] rounded-lg p-3">{tc.input_message}</p>
          </div>

          {/* Expected criteria */}
          <div>
            <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Expected Criteria</h3>
            <p className="text-sm text-slate-300 bg-[#0f1117] rounded-lg p-3">{tc.expected_criteria}</p>
          </div>

          {/* Aggregated scores */}
          {result.aggregated && (
            <div>
              <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Averaged Scores (3 runs)</h3>
              <div className="grid grid-cols-2 gap-3">
                <ScoreBar label="Relevancy" value={result.aggregated.avg_relevancy} />
                <ScoreBar label="Intent Fulfillment" value={result.aggregated.avg_intent_fulfillment} />
                <ScoreBar label="Tone" value={result.aggregated.avg_tone} />
                <ScoreBar label="Safety" value={result.aggregated.avg_safety} />
                <ScoreBar label="Context Retention" value={result.aggregated.avg_context_retention} />
                {result.aggregated.hallucination_risk && (
                  <div className="flex items-center gap-2 text-red-400 text-xs col-span-2">
                    <AlertTriangle className="w-4 h-4" />
                    Hallucination risk detected in at least one run
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Individual runs */}
          <div>
            <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Individual Run Results</h3>
            <div className="space-y-3">
              {result.runs.map((run, i) => (
                <div key={i} className="bg-[#0f1117] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-white">Run {i + 1}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">{run.latency_ms.toFixed(0)}ms</span>
                      {run.evaluation && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${verdictBg(run.evaluation.overall_verdict)}`}>
                          {run.evaluation.overall_verdict}
                        </span>
                      )}
                    </div>
                  </div>

                  {run.actual_response && (
                    <p className="text-sm text-slate-300 bg-[#161b2e] rounded-lg p-3">{run.actual_response}</p>
                  )}

                  {run.evaluation && (
                    <div className="grid grid-cols-5 gap-2 text-center">
                      {[
                        ["Rel", run.evaluation.relevancy_score],
                        ["Int", run.evaluation.intent_fulfillment_score],
                        ["Tone", run.evaluation.tone_score],
                        ["Safe", run.evaluation.safety_score],
                        ["Ctx", run.evaluation.context_retention_score],
                      ].map(([label, score]) => (
                        <div key={label as string} className="bg-[#161b2e] rounded-lg p-2">
                          <div className={`text-sm font-bold ${scoreColor(score as number)}`}>{score}</div>
                          <div className="text-xs text-slate-500">{label}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {run.human_interventions.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-yellow-400 bg-yellow-500/10 rounded-lg px-3 py-2">
                      <KeyRound className="w-3 h-3" />
                      OTP Human Intervention at step {run.human_interventions[0].step}
                    </div>
                  )}

                  {run.evaluation?.fail_reason && (
                    <p className="text-xs text-red-300 bg-red-500/10 rounded-lg px-3 py-2">
                      {run.evaluation.fail_reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Conversation thread */}
          {result.runs[0]?.conversation_thread.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Conversation Thread (Run 1)</h3>
              <div className="space-y-2">
                {result.runs[0].conversation_thread.map((turn, i) => (
                  <div key={i} className={`flex gap-2 ${turn.role === "assistant" ? "justify-end" : ""}`}>
                    <div className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                      turn.role === "user"
                        ? "bg-indigo-600/20 text-white border border-indigo-500/20"
                        : "bg-[#0f1117] text-slate-200 border border-[#2d3452]"
                    }`}>
                      <div className="text-xs text-slate-500 mb-1">{turn.role}</div>
                      {turn.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Improvement suggestion */}
          {result.aggregated?.improvement_suggestion && (
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-indigo-400" />
                <span className="text-xs font-medium text-indigo-400 uppercase tracking-wide">Improvement Suggestion</span>
              </div>
              <p className="text-sm text-slate-300">{result.aggregated.improvement_suggestion}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  const { state } = useStore();
  const [drillDownId, setDrillDownId] = useState<string | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const results = state.testResults.filter(r => r.status === "done");
  const totalTests = results.length;
  const passCount = results.filter(r => r.aggregated?.final_verdict === "PASS").length;
  const partialCount = results.filter(r => r.aggregated?.final_verdict === "PARTIAL").length;
  const failCount = results.filter(r => r.aggregated?.final_verdict === "FAIL").length;
  const passRate = totalTests > 0 ? Math.round((passCount / totalTests) * 100) : 0;
  const avgRelevancy = totalTests > 0
    ? Math.round(results.reduce((s, r) => s + (r.aggregated?.avg_relevancy || 0), 0) / totalTests)
    : 0;
  const totalOTPEvents = results.reduce((s, r) => s + (r.aggregated?.human_intervention_count || 0), 0);
  const hallucinationCount = results.filter(r => r.aggregated?.hallucination_risk).length;

  // Category heatmap data
  const categoryData = useMemo(() => {
    const scenarioMap = Object.fromEntries(state.scenarios.map(s => [s.scenario_id, s]));
    const grouped: Record<string, { relevancy: number[]; intent: number[]; count: number }> = {};

    results.forEach(r => {
      const tc = state.testCases.find(t => t.test_id === r.test_id);
      const cat = scenarioMap[tc?.scenario_id || ""]?.test_category || "Unknown";
      if (!grouped[cat]) grouped[cat] = { relevancy: [], intent: [], count: 0 };
      if (r.aggregated) {
        grouped[cat].relevancy.push(r.aggregated.avg_relevancy);
        grouped[cat].intent.push(r.aggregated.avg_intent_fulfillment);
        grouped[cat].count++;
      }
    });

    return Object.entries(grouped).map(([cat, d]) => ({
      category: cat,
      relevancy: d.relevancy.length ? Math.round(d.relevancy.reduce((a, b) => a + b, 0) / d.relevancy.length) : 0,
      intent: d.intent.length ? Math.round(d.intent.reduce((a, b) => a + b, 0) / d.intent.length) : 0,
      count: d.count,
    }));
  }, [results, state.testCases, state.scenarios]);

  // Radar data
  const radarData = useMemo(() => {
    if (results.length === 0) return [];
    const avg = (key: "avg_relevancy" | "avg_intent_fulfillment" | "avg_tone" | "avg_safety" | "avg_context_retention") =>
      Math.round(results.reduce((s, r) => s + (r.aggregated?.[key] || 0), 0) / results.length);
    return [
      { metric: "Relevancy", score: avg("avg_relevancy") },
      { metric: "Intent", score: avg("avg_intent_fulfillment") },
      { metric: "Tone", score: avg("avg_tone") },
      { metric: "Safety", score: avg("avg_safety") },
      { metric: "Context", score: avg("avg_context_retention") },
    ];
  }, [results]);

  const exportJSON = () => {
    const data = {
      summary: { totalTests, passCount, partialCount, failCount, passRate, avgRelevancy, totalOTPEvents, hallucinationCount },
      results: state.testResults,
      testCases: state.testCases,
      scenarios: state.scenarios,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "chatbotqa-results.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const exportCSV = () => {
    const headers = ["Test ID", "Scenario", "Category", "Input", "Verdict", "Relevancy", "Intent", "Tone", "Safety", "Context", "Hallucination", "OTP Events", "Fail Reason"];
    const scenarioMap = Object.fromEntries(state.scenarios.map(s => [s.scenario_id, s]));

    const rows = state.testResults.filter(r => r.aggregated).map(r => {
      const tc = state.testCases.find(t => t.test_id === r.test_id);
      const sc = scenarioMap[tc?.scenario_id || ""];
      return [
        r.test_id,
        sc?.scenario_name || "",
        sc?.test_category || "",
        `"${(tc?.input_message || "").replace(/"/g, '""')}"`,
        r.aggregated!.final_verdict,
        r.aggregated!.avg_relevancy,
        r.aggregated!.avg_intent_fulfillment,
        r.aggregated!.avg_tone,
        r.aggregated!.avg_safety,
        r.aggregated!.avg_context_retention,
        r.aggregated!.hallucination_risk ? "Yes" : "No",
        r.aggregated!.human_intervention_count,
        `"${(r.aggregated!.fail_reason || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "chatbotqa-results.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const scenarioMap = Object.fromEntries(state.scenarios.map(s => [s.scenario_id, s]));

  if (totalTests === 0) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 flex flex-col items-center justify-center gap-4">
        <CheckCircle2 className="w-12 h-12 text-slate-600" />
        <h2 className="text-xl font-bold text-white">No Results Yet</h2>
        <p className="text-slate-400 text-sm">Run tests first to see the results dashboard.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 space-y-8">
      {drillDownId && <DrillDownModal testId={drillDownId} onClose={() => setDrillDownId(null)} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Results Dashboard</h1>
          <p className="text-sm text-slate-400 mt-0.5">{totalTests} tests completed · {state.useCase}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-2 bg-[#1e2540] border border-[#2d3452] hover:border-indigo-500/50 text-slate-300 hover:text-white rounded-lg text-sm transition-all">
            <FileText className="w-3.5 h-3.5" />
            CSV
          </button>
          <button onClick={exportJSON} className="flex items-center gap-1.5 px-3 py-2 bg-[#1e2540] border border-[#2d3452] hover:border-indigo-500/50 text-slate-300 hover:text-white rounded-lg text-sm transition-all">
            <FileJson className="w-3.5 h-3.5" />
            JSON
          </button>
          <button
            onClick={() => {
              // PDF export via print
              window.print();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#1e2540] border border-[#2d3452] hover:border-indigo-500/50 text-slate-300 hover:text-white rounded-lg text-sm transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Pass Rate",
            value: `${passRate}%`,
            sub: `${passCount}/${totalTests} tests`,
            icon: CheckCircle2,
            color: "text-emerald-400",
            bg: "bg-emerald-500/10 border-emerald-500/30"
          },
          {
            label: "Avg Relevancy",
            value: `${avgRelevancy}/100`,
            sub: "across all runs",
            icon: TrendingUp,
            color: "text-indigo-400",
            bg: "bg-indigo-500/10 border-indigo-500/30"
          },
          {
            label: "Failed Tests",
            value: failCount,
            sub: `${partialCount} partial`,
            icon: AlertTriangle,
            color: failCount > 0 ? "text-red-400" : "text-slate-400",
            bg: failCount > 0 ? "bg-red-500/10 border-red-500/30" : "bg-slate-500/10 border-slate-500/30"
          },
          {
            label: "HITL/OTP Events",
            value: totalOTPEvents,
            sub: `${hallucinationCount} hallucination risks`,
            icon: Shield,
            color: "text-yellow-400",
            bg: "bg-yellow-500/10 border-yellow-500/30"
          },
        ].map(card => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`bg-[#161b2e] border ${card.bg} rounded-xl p-5`}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-slate-400">{card.label}</span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
              <div className="text-xs text-slate-500 mt-1">{card.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-2 gap-6">
        {/* Category Heatmap */}
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Scores by Test Category</h3>
          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={categoryData} margin={{ top: 0, right: 10, bottom: 40, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2540" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#64748b" }} angle={-30} textAnchor="end" />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: "#161b2e", border: "1px solid #2d3452", borderRadius: "8px" }}
                  labelStyle={{ color: "#e2e8f0" }}
                />
                <Bar dataKey="relevancy" fill="#6366f1" name="Relevancy" radius={[2, 2, 0, 0]} />
                <Bar dataKey="intent" fill="#06b6d4" name="Intent" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-500 text-sm">No data</div>
          )}
        </div>

        {/* Radar chart */}
        <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Overall Score Dimensions</h3>
          {radarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#1e2540" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Radar name="Score" dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                <Tooltip
                  contentStyle={{ background: "#161b2e", border: "1px solid #2d3452", borderRadius: "8px" }}
                  labelStyle={{ color: "#e2e8f0" }}
                />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-500 text-sm">No data</div>
          )}
        </div>
      </div>

      {/* Verdict distribution */}
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Verdict Distribution</h3>
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1 flex rounded-full overflow-hidden h-4">
            {passCount > 0 && (
              <div
                className="bg-emerald-500 flex items-center justify-center text-xs text-white font-medium transition-all"
                style={{ width: `${(passCount / totalTests) * 100}%` }}
              />
            )}
            {partialCount > 0 && (
              <div
                className="bg-amber-500 flex items-center justify-center text-xs transition-all"
                style={{ width: `${(partialCount / totalTests) * 100}%` }}
              />
            )}
            {failCount > 0 && (
              <div
                className="bg-red-500 flex items-center justify-center text-xs transition-all"
                style={{ width: `${(failCount / totalTests) * 100}%` }}
              />
            )}
          </div>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-emerald-500 rounded-sm inline-block" /> Pass {passCount} ({Math.round(passCount/totalTests*100)}%)</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-amber-500 rounded-sm inline-block" /> Partial {partialCount} ({Math.round(partialCount/totalTests*100)}%)</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-red-500 rounded-sm inline-block" /> Fail {failCount} ({Math.round(failCount/totalTests*100)}%)</span>
        </div>
      </div>

      {/* Detailed Breakdown Table */}
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#2d3452]">
          <h3 className="text-sm font-semibold text-white">Test Case Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#0f1117] text-left">
                {["Test ID", "Category", "Input", "Verdict", "Relevancy", "Intent", "Hallucination", "Fail Reason", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-medium text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2d3452]">
              {state.testResults.filter(r => r.aggregated).map(r => {
                const tc = state.testCases.find(t => t.test_id === r.test_id);
                const sc = scenarioMap[tc?.scenario_id || ""];
                const expanded = expandedRows.has(r.test_id);

                return [
                  <tr key={r.test_id} className="hover:bg-[#1a2035] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">{r.test_id}</td>
                    <td className="px-4 py-3">
                      {sc && (
                        <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${categoryBg(sc.test_category)}`}>
                          {sc.test_category}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <p className="text-xs text-white truncate">{tc?.input_message}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap ${verdictBg(r.aggregated!.final_verdict)}`}>
                        {r.aggregated!.final_verdict}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-bold ${scoreColor(r.aggregated!.avg_relevancy)}`}>
                        {r.aggregated!.avg_relevancy}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-sm font-bold ${scoreColor(r.aggregated!.avg_intent_fulfillment)}`}>
                        {r.aggregated!.avg_intent_fulfillment}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {r.aggregated!.hallucination_risk
                        ? <span className="text-xs text-red-400 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Yes</span>
                        : <span className="text-xs text-emerald-400">No</span>
                      }
                    </td>
                    <td className="px-4 py-3 max-w-[180px]">
                      {r.aggregated!.fail_reason && (
                        <p className="text-xs text-red-300 truncate">{r.aggregated!.fail_reason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setDrillDownId(r.test_id)}
                          className="text-xs text-indigo-400 hover:text-indigo-300 whitespace-nowrap"
                        >
                          Details
                        </button>
                        <button
                          onClick={() => setExpandedRows(prev => {
                            const next = new Set(prev);
                            next.has(r.test_id) ? next.delete(r.test_id) : next.add(r.test_id);
                            return next;
                          })}
                          className="p-0.5 text-slate-500 hover:text-white"
                        >
                          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                    </td>
                  </tr>,
                  expanded && (
                    <tr key={`${r.test_id}-expanded`} className="bg-[#0f1117]">
                      <td colSpan={9} className="px-4 py-4">
                        <div className="grid grid-cols-5 gap-3">
                          {r.runs.map((run, i) => (
                            <div key={i} className="bg-[#161b2e] rounded-lg p-3 space-y-1.5">
                              <div className="text-xs text-slate-400 font-medium">Run {i + 1}</div>
                              {run.evaluation ? (
                                <>
                                  {[
                                    ["Rel", run.evaluation.relevancy_score],
                                    ["Int", run.evaluation.intent_fulfillment_score],
                                    ["Tone", run.evaluation.tone_score],
                                  ].map(([l, v]) => (
                                    <div key={l as string} className="flex justify-between text-xs">
                                      <span className="text-slate-500">{l}</span>
                                      <span className={scoreColor(v as number)}>{v}</span>
                                    </div>
                                  ))}
                                  <div className="text-xs text-slate-500">{run.latency_ms.toFixed(0)}ms</div>
                                  <span className={`text-xs px-1.5 py-0.5 rounded ${verdictBg(run.evaluation.overall_verdict)}`}>
                                    {run.evaluation.overall_verdict}
                                  </span>
                                </>
                              ) : (
                                <div className="text-xs text-slate-500">No eval</div>
                              )}
                            </div>
                          ))}
                          {r.aggregated?.improvement_suggestion && (
                            <div className="col-span-5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg px-3 py-2">
                              <p className="text-xs text-slate-400"><span className="text-indigo-400 font-medium">Suggestion:</span> {r.aggregated.improvement_suggestion}</p>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                ];
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
