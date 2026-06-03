import { MINIMUM_WAGE_2026, toMonthInput } from "./payroll.js";

export const STORAGE_KEY = "alba-rights-ai-state-v1";

export function createDefaultState() {
  const today = new Date();
  return {
    currentView: "dashboard",
    job: {
      workplace: "",
      hourlyWage: "",
      minimumWage: MINIMUM_WAGE_2026,
      startDate: "",
      payDay: "",
      weeklyDays: "",
      dailyHours: "",
      contractStatus: "none",
      weeklyIncluded: false,
    },
    logs: [],
    payroll: {
      month: toMonthInput(today),
      actualPaid: "",
    },
    messages: [],
  };
}

function mergeState(base, saved) {
  return {
    ...base,
    ...saved,
    job: { ...base.job, ...(saved.job || {}) },
    payroll: { ...base.payroll, ...(saved.payroll || {}) },
    logs: Array.isArray(saved.logs) ? saved.logs : base.logs,
    messages: Array.isArray(saved.messages) ? saved.messages : base.messages,
  };
}

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? mergeState(createDefaultState(), saved) : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
