import { apiRequest } from "@/lib/api-client";
import type { Expense, ExpenseCreate, ExpenseFilters, ExpenseUpdate } from "./types";

export type CategoryDistribution = {
  start_date: string;
  end_date: string;
  total: string;
  categories: { category: string; amount: string; entry_count: number }[];
};

export type ExpenseCalendar = {
  start_date: string;
  end_date: string;
  total: string;
  expense_count: number;
  days: { date: string; total: string; expense_count: number }[];
};

function buildQuery(filters: ExpenseFilters) {
  const params = new URLSearchParams();
  for (const key of ["category", "start_date", "end_date"] as const) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  params.set("limit", String(filters.limit));
  params.set("offset", String(filters.offset));
  return params.toString();
}

export const expensesApi = {
  categoryDistribution(token: string, startDate: string, endDate: string) {
    const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
    return apiRequest<CategoryDistribution>(`/expenses/category-distribution?${params}`, {}, token);
  },
  calendar(token: string, startDate: string, endDate: string) {
    const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
    return apiRequest<ExpenseCalendar>(`/expenses/calendar?${params}`, {}, token);
  },
  list(token: string, filters: ExpenseFilters) {
    return apiRequest<Expense[]>(`/expenses?${buildQuery(filters)}`, {}, token);
  },
  get(token: string, expenseId: number) {
    return apiRequest<Expense>(`/expenses/${expenseId}`, {}, token);
  },
  create(token: string, expense: ExpenseCreate) {
    return apiRequest<Expense>("/expenses", { method: "POST", body: JSON.stringify(expense) }, token);
  },
  update(token: string, expenseId: number, expense: ExpenseUpdate) {
    return apiRequest<Expense>(`/expenses/${expenseId}`, { method: "PATCH", body: JSON.stringify(expense) }, token);
  },
  remove(token: string, expenseId: number) {
    return apiRequest<void>(`/expenses/${expenseId}`, { method: "DELETE" }, token);
  },
};
