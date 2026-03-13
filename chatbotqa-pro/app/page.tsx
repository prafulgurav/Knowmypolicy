"use client";
import { useStore } from "@/lib/store";
import NavBar from "@/components/NavBar";
import SetupPage from "@/components/SetupPage";
import ScenariosPage from "@/components/ScenariosPage";
import TestCasesPage from "@/components/TestCasesPage";
import RunnerPage from "@/components/RunnerPage";
import ResultsPage from "@/components/ResultsPage";

export default function Home() {
  const { state } = useStore();

  return (
    <div className="min-h-screen bg-[#0f1117] flex flex-col">
      <NavBar />
      <main className="flex-1 overflow-auto">
        {state.currentPage === 1 && <SetupPage />}
        {state.currentPage === 2 && <ScenariosPage />}
        {state.currentPage === 3 && <TestCasesPage />}
        {state.currentPage === 4 && <RunnerPage />}
        {state.currentPage === 5 && <ResultsPage />}
      </main>
    </div>
  );
}
