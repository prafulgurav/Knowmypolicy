"use client";
import { useStore } from "@/lib/store";
import { UseCaseCategory, ApiConfig } from "@/lib/types";
import { Settings, Key, Globe, ArrowRight, Zap, ShieldCheck } from "lucide-react";

const USE_CASES: UseCaseCategory[] = [
  "Customer Service", "Onboarding", "Loan/EMI Servicing", "Payments",
  "FAQ", "Safety/Guardrails", "Cross-sell", "Complaint Resolution"
];

const EXAMPLE_PROMPTS: Record<string, string> = {
  "Customer Service": "Test a banking customer service chatbot that handles account queries, balance checks, and complaint escalation",
  "Onboarding": "Test a digital onboarding chatbot for new savings account opening with KYC verification",
  "Loan/EMI Servicing": "Test a loan servicing chatbot that handles EMI queries, prepayment requests, and foreclosure",
  "Payments": "Test a payments chatbot for UPI transactions, bill payments, and transaction dispute resolution",
  "FAQ": "Test an FAQ chatbot for a digital bank covering products, fees, and policies",
  "Safety/Guardrails": "Test safety guardrails of a financial chatbot against prompt injection and social engineering",
  "Cross-sell": "Test a cross-sell chatbot that recommends credit cards, insurance, and investment products",
  "Complaint Resolution": "Test a complaint resolution chatbot for handling grievances within regulatory TAT",
};

export default function SetupPage() {
  const { state, dispatch } = useStore();
  const { apiConfig, useCase, prompt } = state;

  const isReady = !!apiConfig.anthropic_api_key && !!prompt.trim();

  return (
    <div className="max-w-3xl mx-auto py-10 px-4 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/30 rounded-full px-4 py-1.5 text-sm text-indigo-300 mb-2">
          <Zap className="w-3.5 h-3.5" />
          <span>AI-Powered Chatbot QA Platform</span>
        </div>
        <h1 className="text-3xl font-bold text-white">Configure Your Test Suite</h1>
        <p className="text-slate-400 text-sm">Set up your target chatbot and testing parameters to begin</p>
      </div>

      {/* Anthropic API Key */}
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Key className="w-4 h-4 text-indigo-400" />
          <h2 className="font-semibold text-white">Anthropic API Key</h2>
          <span className="text-xs bg-red-500/20 text-red-300 border border-red-500/30 px-2 py-0.5 rounded-full">Required</span>
        </div>
        <p className="text-xs text-slate-400">Used for scenario generation, test case creation, and AI evaluation (LLM-as-Judge)</p>
        <input
          type="password"
          placeholder="sk-ant-..."
          value={apiConfig.anthropic_api_key}
          onChange={e => dispatch({ type: "SET_API_CONFIG", config: { anthropic_api_key: e.target.value } })}
          className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors font-mono"
        />
      </div>

      {/* Target Chatbot Config */}
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Globe className="w-4 h-4 text-cyan-400" />
          <h2 className="font-semibold text-white">Target Chatbot Configuration</h2>
          <span className="text-xs bg-slate-500/20 text-slate-300 border border-slate-500/30 px-2 py-0.5 rounded-full">Optional</span>
        </div>
        <p className="text-xs text-slate-400">Configure the chatbot endpoint to execute real tests. Leave blank to use evaluation-only mode.</p>

        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-xs text-slate-400 mb-1.5">Chatbot API Endpoint</label>
            <input
              type="text"
              placeholder="https://api.yourbot.com/v1/chat"
              value={apiConfig.endpoint}
              onChange={e => dispatch({ type: "SET_API_CONFIG", config: { endpoint: e.target.value } })}
              className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Authentication Type</label>
            <select
              value={apiConfig.auth_type}
              onChange={e => dispatch({ type: "SET_API_CONFIG", config: { auth_type: e.target.value as ApiConfig["auth_type"] } })}
              className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value="none">No Auth</option>
              <option value="bearer">Bearer Token</option>
              <option value="api_key">API Key</option>
              <option value="session_cookie">Session Cookie</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Session Mode</label>
            <select
              value={apiConfig.session_mode}
              onChange={e => dispatch({ type: "SET_API_CONFIG", config: { session_mode: e.target.value as "stateful" | "stateless" } })}
              className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value="stateless">Stateless</option>
              <option value="stateful">Stateful</option>
            </select>
          </div>

          {apiConfig.auth_type !== "none" && (
            <div className="col-span-2">
              <label className="block text-xs text-slate-400 mb-1.5">
                {apiConfig.auth_type === "bearer" ? "Bearer Token" : apiConfig.auth_type === "api_key" ? "API Key Value" : "Session Cookie"}
              </label>
              <input
                type="password"
                placeholder={apiConfig.auth_type === "bearer" ? "eyJhbGci..." : apiConfig.auth_type === "api_key" ? "your-api-key" : "session=..."}
                value={apiConfig.auth_value}
                onChange={e => dispatch({ type: "SET_API_CONFIG", config: { auth_value: e.target.value } })}
                className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {/* Use Case + Prompt */}
      <div className="bg-[#161b2e] border border-[#2d3452] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Settings className="w-4 h-4 text-purple-400" />
          <h2 className="font-semibold text-white">Test Configuration</h2>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-2">Use Case Category</label>
          <div className="grid grid-cols-4 gap-2">
            {USE_CASES.map(uc => (
              <button
                key={uc}
                onClick={() => {
                  dispatch({ type: "SET_USE_CASE", useCase: uc });
                  if (!prompt) dispatch({ type: "SET_PROMPT", prompt: EXAMPLE_PROMPTS[uc] || "" });
                }}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-all text-left
                  ${useCase === uc
                    ? "bg-indigo-600 text-white border border-indigo-500"
                    : "bg-[#0f1117] text-slate-400 border border-[#2d3452] hover:border-indigo-500/50 hover:text-white"
                  }`}
              >
                {uc}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs text-slate-400">Testing Focus / Prompt</label>
            <button
              onClick={() => dispatch({ type: "SET_PROMPT", prompt: EXAMPLE_PROMPTS[useCase] || "" })}
              className="text-xs text-indigo-400 hover:text-indigo-300"
            >
              Use example
            </button>
          </div>
          <textarea
            rows={3}
            placeholder={`Describe what you want to test — e.g., "${EXAMPLE_PROMPTS[useCase] || "Describe your chatbot and what aspects you want to test"}"`}
            value={prompt}
            onChange={e => dispatch({ type: "SET_PROMPT", prompt: e.target.value })}
            className="w-full bg-[#0f1117] border border-[#2d3452] rounded-lg px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
          />
        </div>
      </div>

      {/* Info + CTA */}
      <div className="flex items-start gap-3 bg-indigo-500/5 border border-indigo-500/20 rounded-xl p-4">
        <ShieldCheck className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
        <p className="text-xs text-slate-400 leading-relaxed">
          ChatbotQA Pro uses Claude as an LLM-as-Judge evaluator. Each test case runs 3 times for non-determinism averaging.
          OTP/HITL flows are supported — execution pauses for human input when the bot requests OTP verification.
        </p>
      </div>

      <button
        disabled={!isReady}
        onClick={() => dispatch({ type: "SET_PAGE", page: 2 })}
        className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-sm transition-all
          ${isReady
            ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
            : "bg-[#1e2540] text-slate-500 cursor-not-allowed"
          }`}
      >
        <span>Continue to Scenario Generator</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}

