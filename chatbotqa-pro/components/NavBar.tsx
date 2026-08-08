"use client";
import { useStore } from "@/lib/store";
import { Bot, Settings, List, TestTube, Play, BarChart3, ChevronRight } from "lucide-react";

const PAGES = [
  { id: 1, label: "Setup", icon: Settings },
  { id: 2, label: "Scenarios", icon: List },
  { id: 3, label: "Test Cases", icon: TestTube },
  { id: 4, label: "Runner", icon: Play },
  { id: 5, label: "Results", icon: BarChart3 },
];

export default function NavBar() {
  const { state, dispatch } = useStore();

  const canNavigate = (pageId: number) => {
    if (pageId <= 1) return true;
    if (pageId === 2) return !!state.apiConfig.anthropic_api_key;
    if (pageId === 3) return state.scenarios.length > 0;
    if (pageId === 4) return state.testCases.length > 0;
    if (pageId === 5) return state.testResults.length > 0;
    return false;
  };

  return (
    <nav className="bg-[#161b2e] border-b border-[#2d3452] px-4 py-3 flex items-center gap-6">
      <div className="flex items-center gap-2 mr-4">
        <Bot className="text-indigo-400 w-6 h-6" />
        <span className="font-bold text-white text-lg tracking-tight">ChatbotQA <span className="text-indigo-400">Pro</span></span>
      </div>

      <div className="flex items-center gap-1 flex-1">
        {PAGES.map((page, idx) => {
          const Icon = page.icon;
          const active = state.currentPage === page.id;
          const navigable = canNavigate(page.id);

          return (
            <div key={page.id} className="flex items-center">
              <button
                onClick={() => navigable && dispatch({ type: "SET_PAGE", page: page.id })}
                disabled={!navigable}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all
                  ${active
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/20"
                    : navigable
                      ? "text-slate-400 hover:text-white hover:bg-[#1e2540] cursor-pointer"
                      : "text-slate-600 cursor-not-allowed"
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{page.label}</span>
              </button>
              {idx < PAGES.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 text-slate-600 mx-0.5" />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span>{state.scenarios.length} scenarios</span>
        <span>·</span>
        <span>{state.testCases.length} test cases</span>
        {state.testResults.length > 0 && (
          <>
            <span>·</span>
            <span>{state.testResults.filter(r => r.aggregated?.final_verdict === "PASS").length} passed</span>
          </>
        )}
      </div>
    </nav>
  );
}
