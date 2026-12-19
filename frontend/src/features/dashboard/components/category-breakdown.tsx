import { ChartPie } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { formatCurrency } from "@/lib/format";
import { getCategoryStyle } from "@/features/expenses/category-style";
import type { Expense } from "@/features/expenses/types";

type CategoryBreakdownProps = { expenses: Expense[] };

export function CategoryBreakdown({ expenses }: CategoryBreakdownProps) {
  const totals = expenses.reduce<Record<string, number>>((result, expense) => {
    result[expense.category] = (result[expense.category] ?? 0) + Number(expense.amount);
    return result;
  }, {});
  const total = Object.values(totals).reduce((sum, amount) => sum + amount, 0);
  const rows = Object.entries(totals).sort(([, left], [, right]) => right - left);

  return (
    <Card className="panel-card category-card"><CardHeader className="panel-heading"><div><CardTitle>Where it goes</CardTitle><CardDescription>Grouped from your expense records</CardDescription></div><span className="category-total">{formatCurrency(total)}</span></CardHeader><CardContent className="category-list">
      {rows.length === 0 ? <Empty className="category-empty-state"><EmptyHeader><EmptyMedia variant="icon"><ChartPie aria-hidden="true" /></EmptyMedia><EmptyTitle>No categories yet</EmptyTitle><EmptyDescription>Your category breakdown will appear after you add expenses.</EmptyDescription></EmptyHeader></Empty> : rows.slice(0, 6).map(([category, amount]) => {
        const style = getCategoryStyle(category);
        const Icon = style.icon;
        const percent = total ? Math.round((amount / total) * 100) : 0;
        return <div className="category-row" key={category}><span className={`category-icon ${style.className}`}><Icon aria-hidden="true" /></span><div className="category-info"><div className="category-name-line"><strong>{category}</strong><span>{formatCurrency(amount)}</span></div><div className="category-progress"><span style={{ width: `${percent}%` }} /></div></div><span className="category-percent">{percent}%</span></div>;
      })}
      {rows.length > 0 && <p className="loaded-record-note">Based on {expenses.length} loaded record{expenses.length === 1 ? "" : "s"}</p>}
    </CardContent></Card>
  );
}
