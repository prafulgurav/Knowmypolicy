"use client";
import React, { createContext, useContext, useReducer, ReactNode } from "react";
import {
  AppState, ApiConfig, UseCaseCategory, Scenario, TestCase,
  TestRunResult, SingleRunResult, AggregatedResult
} from "./types";
import { aggregateResults } from "./utils";

const initialApiConfig: ApiConfig = {
  endpoint: "",
  auth_type: "bearer",
  auth_value: "",
  session_mode: "stateless",
  anthropic_api_key: "",
};

const initialState: AppState = {
  currentPage: 1,
  apiConfig: initialApiConfig,
  useCase: "Customer Service",
  prompt: "",
  scenarios: [],
  testCases: [],
  testResults: [],
  isGeneratingScenarios: false,
  isGeneratingTestCases: false,
  isRunning: false,
  isPaused: false,
};

type Action =
  | { type: "SET_PAGE"; page: number }
  | { type: "SET_API_CONFIG"; config: Partial<ApiConfig> }
  | { type: "SET_USE_CASE"; useCase: UseCaseCategory }
  | { type: "SET_PROMPT"; prompt: string }
  | { type: "SET_SCENARIOS"; scenarios: Scenario[] }
  | { type: "UPDATE_SCENARIO"; scenario: Scenario }
  | { type: "DELETE_SCENARIO"; id: string }
  | { type: "SET_TEST_CASES"; testCases: TestCase[] }
  | { type: "UPDATE_TEST_CASE"; testCase: TestCase }
  | { type: "DELETE_TEST_CASE"; id: string }
  | { type: "ADD_TEST_CASE"; testCase: TestCase }
  | { type: "SET_GENERATING_SCENARIOS"; val: boolean }
  | { type: "SET_GENERATING_TEST_CASES"; val: boolean }
  | { type: "SET_RUNNING"; val: boolean }
  | { type: "SET_PAUSED"; val: boolean }
  | { type: "INIT_TEST_RESULTS"; results: TestRunResult[] }
  | { type: "UPDATE_TEST_RESULT"; result: TestRunResult }
  | { type: "SET_RUN_FOR_TEST"; testId: string; runIndex: number; run: SingleRunResult }
  | { type: "SET_AGGREGATED"; testId: string; aggregated: AggregatedResult }
  | { type: "SET_OTP_PENDING"; testId: string; pending: boolean; runIndex?: number; step?: number }
  | { type: "CLEAR_RESULTS" };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "SET_PAGE": return { ...state, currentPage: action.page };
    case "SET_API_CONFIG": return { ...state, apiConfig: { ...state.apiConfig, ...action.config } };
    case "SET_USE_CASE": return { ...state, useCase: action.useCase };
    case "SET_PROMPT": return { ...state, prompt: action.prompt };
    case "SET_SCENARIOS": return { ...state, scenarios: action.scenarios };
    case "UPDATE_SCENARIO": return {
      ...state,
      scenarios: state.scenarios.map(s => s.scenario_id === action.scenario.scenario_id ? action.scenario : s)
    };
    case "DELETE_SCENARIO": return {
      ...state,
      scenarios: state.scenarios.filter(s => s.scenario_id !== action.id),
      testCases: state.testCases.filter(t => t.scenario_id !== action.id),
    };
    case "SET_TEST_CASES": return { ...state, testCases: action.testCases };
    case "UPDATE_TEST_CASE": return {
      ...state,
      testCases: state.testCases.map(t => t.test_id === action.testCase.test_id ? action.testCase : t)
    };
    case "DELETE_TEST_CASE": return {
      ...state,
      testCases: state.testCases.filter(t => t.test_id !== action.id)
    };
    case "ADD_TEST_CASE": return { ...state, testCases: [...state.testCases, action.testCase] };
    case "SET_GENERATING_SCENARIOS": return { ...state, isGeneratingScenarios: action.val };
    case "SET_GENERATING_TEST_CASES": return { ...state, isGeneratingTestCases: action.val };
    case "SET_RUNNING": return { ...state, isRunning: action.val };
    case "SET_PAUSED": return { ...state, isPaused: action.val };
    case "INIT_TEST_RESULTS": return { ...state, testResults: action.results };
    case "UPDATE_TEST_RESULT": return {
      ...state,
      testResults: state.testResults.map(r => r.test_id === action.result.test_id ? action.result : r)
    };
    case "SET_RUN_FOR_TEST": {
      const updated = state.testResults.map(r => {
        if (r.test_id !== action.testId) return r;
        const runs = [...r.runs];
        runs[action.runIndex] = action.run;
        return { ...r, runs };
      });
      return { ...state, testResults: updated };
    }
    case "SET_AGGREGATED": {
      const updated = state.testResults.map(r => {
        if (r.test_id !== action.testId) return r;
        return { ...r, aggregated: action.aggregated };
      });
      return { ...state, testResults: updated };
    }
    case "SET_OTP_PENDING": {
      const updated = state.testResults.map(r => {
        if (r.test_id !== action.testId) return r;
        return {
          ...r,
          otp_pending: action.pending,
          otp_run_index: action.runIndex,
          otp_step: action.step,
          status: action.pending ? "otp_wait" as const : r.status,
        };
      });
      return { ...state, testResults: updated };
    }
    case "CLEAR_RESULTS": return { ...state, testResults: [] };
    default: return state;
  }
}

const StoreContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

export { aggregateResults };
