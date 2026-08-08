"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Scenario, TestCategory, RiskLevel } from "@/lib/types";
import { riskBg, categoryBg, generateId } from "@/lib/utils";
import {
  Sparkles, Loader2, Trash2, Edit3, Check, X, Plus,
  ArrowRight, AlertTriangle, Users, MessageSquare, ChevronDown, ChevronUp
} from "lucide-react";

const TEST_CATEGORIES: TestCategory[] = [
  "Happy Path", "Edge Case", "Adversarial", "Safety",
  "Multi-turn Context", "Ambiguity", "Persona Drift"
];
const RISK_LEVELS: RiskLevel[] = ["Low", "Medium", "High"];

function ScenarioCard({
  scenario, onUpdate, onDelete
}: { scenario: Scenario; onUpdate: (s: Scenario) => void; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(scenario);
  const [expanded, setExpanded] = useState(false);

  const save = () => { onUpdate(draft); setEditing(false); };
  const cancel = () => { setDraft(scenario); setEditing(false); };

  return (
    <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl overflow-hidden">
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-xs font-mono text-slate-500">{scenario.scenario_id}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${categoryBg(scenario.test_category)}`}>
              {scenario.test_category}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${riskBg(scenario.risk_level)}`}>
              {scenario.risk_level} Risk
            </span>
            {scenario.requires_otp && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
                OTP Required
              </span>
            )}
          </div>

          {editing ? (
            <div className="space-y-2">
              <input
                className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                value={draft.scenario_name}
                onChange={e => setDraft({ ...draft, scenario_name: e.target.value })}
                placeholder="Scenario name"
              />
              <textarea
                className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"
                rows={2}
                value={draft.user_intent}
                onChange={e => setDraft({ ...draft, user_intent: e.target.value })}
                placeholder="User intent"
              />
              <textarea
                className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none"
                rows={2}
                value={draft.expected_bot_behavior}
                onChange={e => setDraft({ ...draft, expected_bot_behavior: e.target.value })}
                placeholder="Expected bot behavior"
              />
              <div className="flex gap-2">
                <select
                  className="flex-1 bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  value={draft.test_category}
                  onChange={e => setDraft({ ...draft, test_category: e.target.value as TestCategory })}
                >
                  {TEST_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
                <select
                  className="flex-1 bg-[#0f1117] border border-[#2d3452] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  value={draft.risk_level}
                  onChange={e => setDraft({ ...draft, risk_level: e.target.value as RiskLevel })}
                >
                  {RISK_LEVELS.map(r => <option key={r}>{r}</option>)}
                </select>
                <div className="flex items-center gap-2 px-3 py-2 bg-[#0f1117] border border-[#2d3452] rounded-lg">
                  <input
                    type="number" min={1} max={6}
                    value={draft.conversation_turns}
                    onChange={e => setDraft({ ...draft, conversation_turns: +e.target.value })}
                    className="w-8 bg-transparent text-sm text-white focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">turns</span>
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.requires_otp}
                  onChange={e => setDraft({ ...draft, requires_otp: e.target.checked })}
                  className="accent-indigo-500"
                />
                <span className="text-sm text-slate-300">Requires OTP</span>
              </label>
            </div>
          ) : (
            <>
              <h3 className="font-semibold text-white text-sm mb-1">{scenario.scenario_name}</h3>
              <p className="text-xs text-slate-400 line-clamp-2">{scenario.user_intent}</p>
            </>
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
              <button onClick={() => setEditing(true)} className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-colors">
                <Edit3 className="w-4 h-4" />
              </button>
              <button onClick={onDelete} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {expanded && !editing && (
        <div className="px-4 pb-4 pt-0 border-t border-[#2d3452] space-y-2">
          <div>
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Expected Behavior</span>
            <p className="text-sm text-slate-300 mt-1">{scenario.expected_bot_behavior}</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {scenario.conversation_turns} turns</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ScenariosPage() {
  const { state, dispatch } = useStore();
  const [error, setError] = useState("");

  const generateScenarios = async () => {
    setError("");
    dispatch({ type: "SET_GENERATING_SCENARIOS", val: true });
    try {
      const res = await fetch("/api/generate-scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: state.prompt,
          useCase: state.useCase,
          apiKey: state.apiConfig.anthropic_api_key,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate");
      dispatch({ type: "SET_SCENARIOS", scenarios: data.scenarios });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      dispatch({ type: "SET_GENERATING_SCENARIOS", val: false });
    }
  };

  const addScenario = () => {
    const newScenario: Scenario = {
      scenario_id: generateId("SCN"),
      scenario_name: "New Scenario",
      user_intent: "Describe what the user wants",
      expected_bot_behavior: "Describe expected bot behavior",
      risk_level: "Low",
      test_category: "Happy Path",
      conversation_turns: 1,
      requires_otp: false,
    };
    dispatch({ type: "SET_SCENARIOS", scenarios: [...state.scenarios, newScenario] });
  };

  const categoryCounts = state.scenarios.reduce((acc, s) => {
    acc[s.test_category] = (acc[s.test_category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Scenario Generator</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {state.scenarios.length > 0
              ? `${state.scenarios.length} scenarios generated for "${state.useCase}"`
              : `Generate test scenarios for "${state.useCase}"`
            }
          </p>
        </div>
        <div className="flex items-center gap-2">
          {state.scenarios.length > 0 && (
            <button onClick={addScenario} className="flex items-center gap-1.5 px-3 py-2 bg-[#1e2540] border border-[#2d3452] hover:border-indigo-500/50 text-slate-300 hover:text-white rounded-lg text-sm transition-all">
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          )}
          <button
            onClick={generateScenarios}
            disabled={state.isGeneratingScenarios}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-all shadow-lg shadow-indigo-500/20"
          >
            {state.isGeneratingScenarios ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {state.isGeneratingScenarios ? "Generating..." : state.scenarios.length > 0 ? "Regenerate" : "Generate Scenarios"}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Stats */}
      {state.scenarios.length > 0 && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Total", value: state.scenarios.length, color: "text-white" },
            { label: "Adversarial/Safety", value: state.scenarios.filter(s => ["Adversarial", "Safety"].includes(s.test_category)).length, color: "text-red-400" },
            { label: "Multi-turn", value: state.scenarios.filter(s => s.test_category === "Multi-turn Context").length, color: "text-cyan-400" },
            { label: "High Risk", value: state.scenarios.filter(s => s.risk_level === "High").length, color: "text-amber-400" },
          ].map(stat => (
            <div key={stat.label} className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-4 text-center">
              <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-slate-400 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Category distribution */}
      {Object.keys(categoryCounts).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(categoryCounts).map(([cat, count]) => (
            <span key={cat} className={`text-xs px-2 py-1 rounded-full ${categoryBg(cat)}`}>
              {cat} ({count})
            </span>
          ))}
        </div>
      )}

      {/* Scenario List */}
      {state.isGeneratingScenarios ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-indigo-500/20 rounded-full animate-spin border-t-indigo-500" />
            <Sparkles className="w-6 h-6 text-indigo-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <p className="text-slate-400 text-sm">Generating 8-12 diverse test scenarios with Claude...</p>
          <p className="text-slate-500 text-xs">Including adversarial, multi-turn, and ambiguity scenarios</p>
        </div>
      ) : state.scenarios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 bg-[#161b2e] border border-dashed border-[#2d3452] rounded-xl">
          <Users className="w-10 h-10 text-slate-600" />
          <p className="text-slate-400 text-sm">No scenarios yet. Click "Generate Scenarios" to begin.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {state.scenarios.map(scenario => (
            <ScenarioCard
              key={scenario.scenario_id}
              scenario={scenario}
              onUpdate={s => dispatch({ type: "UPDATE_SCENARIO", scenario: s })}
              onDelete={() => dispatch({ type: "DELETE_SCENARIO", id: scenario.scenario_id })}
            />
          ))}
        </div>
      )}

      {/* CTA */}
      {state.scenarios.length > 0 && (
        <button
          onClick={() => dispatch({ type: "SET_PAGE", page: 3 })}
          className="w-full flex items-center justify-center gap-2 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold text-sm transition-all shadow-lg shadow-indigo-500/20"
        >
          <span>Generate Test Cases ({state.scenarios.length} scenarios)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
