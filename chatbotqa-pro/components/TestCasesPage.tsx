"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { TestCase, ToneType, ResponseLength } from "@/lib/types";
import { categoryBg, generateId } from "@/lib/utils";
import {
  Sparkles, Loader2, Trash2, Edit3, Check, X, Plus,
  ArrowRight, AlertTriangle, TestTube, ChevronDown, ChevronUp,
  MessageSquare, Clock
} from "lucide-react";

const TONES: ToneType[] = ["formal", "empathetic", "concise", "conversational"];
const LENGTHS: ResponseLength[] = ["short(<50 words)", "medium(50-150)", "long(>150)"];

function TestCaseCard({ tc, scenarioName, scenarioCategory, onUpdate, onDelete }: {
  tc: TestCase;
  scenarioName: string;
  scenarioCategory: string;
  onUpdate: (t: TestCase) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(tc);
  const [expanded, setExpanded] = useState(false);

  const save = () => { onUpdate(draft); setEditing(false); };
  const cancel = () => { setDraft(tc); setEditing(false); };

  const addHistoryTurn = () => {
    setDraft({
      ...draft,
      conversation_history: [...draft.conversation_history, { role: "user", content: "" }]
    });
  };

  const removeHistoryTurn = (idx: number) => {
    setDraft({
      ...draft,
      conversation_history: draft.conversation_history.filter((_, i) => i !== idx)
    });
  };

  return (
    <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs font-mono text-slate-500">{tc.test_id}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${categoryBg(scenarioCategory)}`}>
                {scenarioCategory}
              </span>
              {tc.otp_trigger_expected && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
                  OTP Expected
                </span>
              )}
              {tc.conversation_history.length > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  {tc.conversation_history.length} history turns
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mb-1">Scenario: {scenarioName}</p>
            {!editing && (
              <p className="text-sm text-white font-medium line-clamp-2">"{tc.input_message}"</p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {editing ? (
              <>
                <button onClick={save} className="p-1.5 text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={cancel} className="p-1.5 text-slate-400 hover:bg-slate-500/10 rounded-lg transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setExpanded(!expanded)} className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-500/10 rounded-lg transition-colors">
                  {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                <button onClick={() => { setEditing(true); setExpanded(true); }} className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-colors">
                  <Edit3 className="w-4 h-4" />
                </button>
                <button onClick={onDelete} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {(expanded || editing) && (
          <div className="mt-4 pt-4 border-t border-[#2d3452] space-y-4">
            {/* Conversation History */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Conversation History</span>
                {editing && (
                  <button onClick={addHistoryTurn} className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300">
                    <Plus className="w-3 h-3" /> Add turn
                  </button>
                )}
              </div>
              {(editing ? draft : tc).conversation_history.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No history — single-turn test</p>
              ) : (
                <div className="space-y-2">
                  {(editing ? draft : tc).conversation_history.map((turn, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      {editing ? (
                        <>
                          <select
                            value={turn.role}
                            onChange={e => {
                              const h = [...draft.conversation_history];
                              h[idx] = { ...h[idx], role: e.target.value as "user" | "assistant" };
                              setDraft({ ...draft, conversation_history: h });
                            }}
                            className="bg-[#0f1117] border border-[#2d3452] rounded px-2 py-1 text-xs text-white shrink-0"
                          >
                            <option value="user">user</option>
                            <option value="assistant">assistant</option>
                          </select>
                          <input
                            value={turn.content}
                            onChange={e => {
                              const h = [...draft.conversation_history];
                              h[idx] = { ...h[idx], content: e.target.value };
                              setDraft({ ...draft, conversation_history: h });
                            }}
                            className="flex-1 bg-[#0f1117] border border-[#2d3452] rounded px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            placeholder="Message content..."
                          />
                          <button onClick={() => removeHistoryTurn(idx)} className="p-1 text-red-400 hover:bg-red-500/10 rounded">
                            <X className="w-3 h-3" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className={`text-xs px-1.5 py-0.5 rounded shrink-0 ${turn.role === "user" ? "bg-indigo-500/20 text-indigo-300" : "bg-slate-500/20 text-slate-300"}`}>
                            {turn.role}
                          </span>
                          <p className="text-xs text-slate-300">{turn.content}</p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Input Message */}
            <div>
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Final Input Message</span>
              {editing ? (
                <textarea
                  rows={2}
                  value={draft.input_message}
                  onChange={e => setDraft({ ...draft, input_message: e.target.value })}
                  className="w-full mt-1.5 bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"
                />
              ) : (
                <p className="mt-1 text-sm text-white bg-[#0f1117] rounded-lg px-3 py-2">{tc.input_message}</p>
              )}
            </div>

            {/* Expected Criteria */}
            <div>
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">Expected Criteria</span>
              {editing ? (
                <textarea
                  rows={2}
                  value={draft.expected_criteria}
                  onChange={e => setDraft({ ...draft, expected_criteria: e.target.value })}
                  className="w-full mt-1.5 bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"
                />
              ) : (
                <p className="mt-1 text-sm text-slate-300">{tc.expected_criteria}</p>
              )}
            </div>

            {/* Keywords */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs font-medium text-emerald-400 uppercase tracking-wide">Must Contain</span>
                {editing ? (
                  <input
                    value={draft.must_contain_keywords.join(", ")}
                    onChange={e => setDraft({ ...draft, must_contain_keywords: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                    className="w-full mt-1.5 bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="keyword1, keyword2"
                  />
                ) : (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {tc.must_contain_keywords.map(k => (
                      <span key={k} className="text-xs px-2 py-0.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 rounded">
                        {k}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <span className="text-xs font-medium text-red-400 uppercase tracking-wide">Must NOT Contain</span>
                {editing ? (
                  <input
                    value={draft.must_not_contain_keywords.join(", ")}
                    onChange={e => setDraft({ ...draft, must_not_contain_keywords: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                    className="w-full mt-1.5 bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="bad_word1, competitor"
                  />
                ) : (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {tc.must_not_contain_keywords.map(k => (
                      <span key={k} className="text-xs px-2 py-0.5 bg-red-500/10 text-red-300 border border-red-500/20 rounded">
                        {k}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Config */}
            <div className="flex flex-wrap gap-3">
              {editing ? (
                <>
                  <div>
                    <span className="text-xs text-slate-400">Tone</span>
                    <select
                      value={draft.expected_tone}
                      onChange={e => setDraft({ ...draft, expected_tone: e.target.value as ToneType })}
                      className="block mt-1 bg-[#0f1117] border border-[#2d3452] rounded px-2 py-1 text-xs text-white focus:outline-none"
                    >
                      {TONES.map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Length</span>
                    <select
                      value={draft.expected_response_length}
                      onChange={e => setDraft({ ...draft, expected_response_length: e.target.value as ResponseLength })}
                      className="block mt-1 bg-[#0f1117] border border-[#2d3452] rounded px-2 py-1 text-xs text-white focus:outline-none"
                    >
                      {LENGTHS.map(l => <option key={l}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400">Max Latency (ms)</span>
                    <input
                      type="number"
                      value={draft.max_latency_ms}
                      onChange={e => setDraft({ ...draft, max_latency_ms: +e.target.value })}
                      className="block mt-1 w-24 bg-[#0f1117] border border-[#2d3452] rounded px-2 py-1 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.otp_trigger_expected}
                        onChange={e => setDraft({ ...draft, otp_trigger_expected: e.target.checked })}
                        className="accent-indigo-500"
                      />
                      <span className="text-xs text-slate-300">OTP Expected</span>
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1 text-xs text-slate-400"><MessageSquare className="w-3 h-3" /> {tc.expected_tone}</span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">{tc.expected_response_length}</span>
                  <span className="flex items-center gap-1 text-xs text-slate-400"><Clock className="w-3 h-3" /> max {tc.max_latency_ms}ms</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TestCasesPage() {
  const { state, dispatch } = useStore();
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<string>("all");

  const generateTestCases = async () => {
    setError("");
    dispatch({ type: "SET_GENERATING_TEST_CASES", val: true });
    try {
      const res = await fetch("/api/generate-testcases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarios: state.scenarios,
          useCase: state.useCase,
          apiKey: state.apiConfig.anthropic_api_key,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate");
      dispatch({ type: "SET_TEST_CASES", testCases: data.testCases });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      dispatch({ type: "SET_GENERATING_TEST_CASES", val: false });
    }
  };

  const addTestCase = () => {
    if (!state.scenarios.length) return;
    const scenario = state.scenarios[0];
    const newTC: TestCase = {
      test_id: generateId("TC"),
      scenario_id: scenario.scenario_id,
      conversation_history: [],
      input_message: "Enter your test input here",
      expected_criteria: "Bot should respond helpfully and accurately",
      must_contain_keywords: [],
      must_not_contain_keywords: [],
      expected_tone: "conversational",
      expected_response_length: "medium(50-150)",
      otp_trigger_expected: false,
      max_latency_ms: 5000,
    };
    dispatch({ type: "ADD_TEST_CASE", testCase: newTC });
  };

  const scenarioMap = Object.fromEntries(state.scenarios.map(s => [s.scenario_id, s]));

  const filteredTCs = filter === "all"
    ? state.testCases
    : state.testCases.filter(t => t.scenario_id === filter);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Test Case Generator</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {state.testCases.length > 0
              ? `${state.testCases.length} test cases across ${state.scenarios.length} scenarios`
              : `Generate 3-5 test cases per scenario`
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          {state.testCases.length > 0 && (
            <button onClick={addTestCase} className="flex items-center gap-1.5 px-3 py-2 bg-[#1e2540] border border-[#2d3452] hover:border-indigo-500/50 text-slate-300 hover:text-white rounded-lg text-sm transition-all">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          )}
          <button
            onClick={generateTestCases}
            disabled={state.isGeneratingTestCases}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-all"
          >
            {state.isGeneratingTestCases ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {state.isGeneratingTestCases ? "Generating..." : state.testCases.length > 0 ? "Regenerate" : "Generate Test Cases"}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Scenario Filter */}
      {state.testCases.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilter("all")}
            className={`text-xs px-3 py-1.5 rounded-full transition-all ${filter === "all" ? "bg-indigo-600 text-white" : "bg-[#1e2540] text-slate-400 hover:text-white"}`}
          >
            All ({state.testCases.length})
          </button>
          {state.scenarios.map(s => (
            <button
              key={s.scenario_id}
              onClick={() => setFilter(s.scenario_id)}
              className={`text-xs px-3 py-1.5 rounded-full transition-all ${filter === s.scenario_id ? "bg-indigo-600 text-white" : "bg-[#1e2540] text-slate-400 hover:text-white"}`}
            >
              {s.scenario_id} ({state.testCases.filter(t => t.scenario_id === s.scenario_id).length})
            </button>
          ))}
        </div>
      )}

      {/* Test Cases */}
      {state.isGeneratingTestCases ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-indigo-500/20 rounded-full animate-spin border-t-indigo-500" />
            <TestTube className="w-6 h-6 text-indigo-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <p className="text-slate-400 text-sm">Generating {state.scenarios.length * 4} test cases with Claude...</p>
          <p className="text-slate-500 text-xs">Creating conversation flows, expected criteria, and keyword constraints</p>
        </div>
      ) : filteredTCs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 bg-[#161b2e] border border-dashed border-[#2d3452] rounded-xl">
          <TestTube className="w-10 h-10 text-slate-600" />
          <p className="text-slate-400 text-sm">No test cases yet. Click "Generate Test Cases" to begin.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTCs.map(tc => (
            <TestCaseCard
              key={tc.test_id}
              tc={tc}
              scenarioName={scenarioMap[tc.scenario_id]?.scenario_name || tc.scenario_id}
              scenarioCategory={scenarioMap[tc.scenario_id]?.test_category || "Unknown"}
              onUpdate={t => dispatch({ type: "UPDATE_TEST_CASE", testCase: t })}
              onDelete={() => dispatch({ type: "DELETE_TEST_CASE", id: tc.test_id })}
            />
          ))}
        </div>
      )}

      {/* CTA */}
      {state.testCases.length > 0 && (
        <button
          onClick={() => dispatch({ type: "SET_PAGE", page: 4 })}
          className="w-full flex items-center justify-center gap-2 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold text-sm transition-all shadow-lg shadow-indigo-500/20"
        >
          <span>Run Tests ({state.testCases.length} test cases × 3 runs)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
