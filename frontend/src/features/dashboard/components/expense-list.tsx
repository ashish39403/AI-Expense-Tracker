import { useMemo, useState } from "react";
import { ArrowDownUp, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatExpenseDate } from "@/lib/format";
import { getCategoryStyle } from "@/features/expenses/category-style";
import type { Expense } from "@/features/expenses/types";

type ExpenseFilters = { category: string; start_date: string; end_date: string };
type ExpenseListProps = {
  expenses: Expense[];
  filters: ExpenseFilters;
  isLoading: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  onFiltersChange: (filters: ExpenseFilters) => void;
  onLoadMore: () => void;
  onSelectExpense: (expenseId: number) => void;
  onAddExpense: () => void;
};

export function ExpenseList({ expenses, filters, isLoading, hasMore, isLoadingMore, onFiltersChange, onLoadMore, onSelectExpense, onAddExpense }: ExpenseListProps) {
  const [search, setSearch] = useState("");
  const [sortNewestFirst, setSortNewestFirst] = useState(true);
  const categories = useMemo(() => [...new Set(expenses.map((expense) => expense.category))].sort((left, right) => left.localeCompare(right)), [expenses]);
  const visibleExpenses = useMemo(() => expenses
    .filter((expense) => expense.description.toLowerCase().includes(search.toLowerCase()) || expense.category.toLowerCase().includes(search.toLowerCase()))
    .sort((left, right) => sortNewestFirst ? right.date.localeCompare(left.date) : left.date.localeCompare(right.date)), [expenses, search, sortNewestFirst]);

  return (
    <Card className="panel-card transactions-card" id="transactions">
      <CardHeader className="transactions-heading"><div><CardTitle>Your expenses</CardTitle><CardDescription>Records returned by your FastAPI account.</CardDescription></div><Badge variant="outline" className="transaction-count">{expenses.length} loaded</Badge></CardHeader>
      <CardContent>
        <div className="transaction-toolbar">
          <div className="search-field"><Search aria-hidden="true" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search loaded expenses" aria-label="Search loaded expenses" /></div>
          <Select value={filters.category || "all"} onValueChange={(category) => onFiltersChange({ ...filters, category: category === "all" ? "" : category })}><SelectTrigger className="category-select" aria-label="Filter by category"><SelectValue /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="all">All categories</SelectItem>{categories.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectGroup></SelectContent></Select>
          <Button variant="outline" size="icon" aria-label="Toggle date order" onClick={() => setSortNewestFirst((value) => !value)}><ArrowDownUp aria-hidden="true" /></Button>
        </div>
        <div className="date-filter-row"><label>From <Input type="date" value={filters.start_date} onChange={(event) => onFiltersChange({ ...filters, start_date: event.target.value })} /></label><label>To <Input type="date" value={filters.end_date} onChange={(event) => onFiltersChange({ ...filters, end_date: event.target.value })} /></label></div>
        {isLoading ? <div className="expense-loading" aria-label="Loading expenses"><span /><span /><span /></div> : visibleExpenses.length === 0 ? (
          <Empty className="expense-empty-state"><EmptyHeader><EmptyMedia variant="icon"><Search aria-hidden="true" /></EmptyMedia><EmptyTitle>{expenses.length === 0 ? "No expenses yet" : "No matching expenses"}</EmptyTitle><EmptyDescription>{expenses.length === 0 ? "Add your first expense to see it here." : "Try a different search or clear one of the filters."}</EmptyDescription></EmptyHeader>{expenses.length === 0 && <Button onClick={onAddExpense}>Add your first expense</Button>}</Empty>
        ) : (
          <>
            <div className="expense-list" role="list">{visibleExpenses.map((expense) => {
              const style = getCategoryStyle(expense.category);
              const Icon = style.icon;
              return <button className="expense-row" role="listitem" key={expense.id} onClick={() => onSelectExpense(expense.id)}><span className={`category-icon expense-icon ${style.className}`}><Icon aria-hidden="true" /></span><span className="expense-description"><strong>{expense.description || expense.category}</strong><span>{formatExpenseDate(expense.date)}<i aria-hidden="true">·</i>{expense.category}</span></span><Badge variant="secondary" className="expense-category-badge">{expense.category}</Badge><strong className="expense-amount">−{formatCurrency(Number(expense.amount))}</strong></button>;
            })}</div>
            {hasMore && <div className="load-more-wrap"><Button variant="outline" onClick={onLoadMore} disabled={isLoadingMore}>{isLoadingMore ? "Loading..." : "Load older expenses"}</Button></div>}
          </>
        )}
      </CardContent>
    </Card>
  );
}
