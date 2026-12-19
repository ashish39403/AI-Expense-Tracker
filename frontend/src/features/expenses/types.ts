export type Expense = {
  id: number;
  user_id: number;
  amount: string;
  category: string;
  description: string;
  date: string;
  created_at: string;
  updated_at: string;
};

export type ExpenseCreate = {
  amount: string;
  category: string;
  description: string;
  date: string;
};

export type ExpenseUpdate = Partial<ExpenseCreate>;

export type ExpenseFilters = {
  category?: string;
  start_date?: string;
  end_date?: string;
  limit: number;
  offset: number;
};
