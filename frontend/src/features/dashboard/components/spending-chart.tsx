import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ChartNoAxesColumnIncreasing } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { Expense } from "@/features/expenses/types";

const chartConfig = { amount: { label: "Expenses", color: "var(--chart-1)" } } satisfies ChartConfig;

type SpendingChartProps = { expenses: Expense[] };

function buildMonthlyTotals(expenses: Expense[]) {
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
    return {
      month: new Intl.DateTimeFormat("en-IN", { month: "short" }).format(monthDate),
      amount: expenses.filter((expense) => expense.date.startsWith(key)).reduce((sum, expense) => sum + Number(expense.amount), 0),
    };
  });
}

export function SpendingChart({ expenses }: SpendingChartProps) {
  const chartData = buildMonthlyTotals(expenses);
  const total = chartData.reduce((sum, month) => sum + month.amount, 0);

  return (
    <Card className="panel-card chart-card" id="insights">
      <CardHeader className="panel-heading"><div><CardTitle>Spending trends</CardTitle><CardDescription>Monthly totals from your loaded expense records</CardDescription></div></CardHeader>
      <CardContent>
        {expenses.length === 0 ? (
          <Empty className="chart-empty"><EmptyHeader><EmptyMedia variant="icon"><ChartNoAxesColumnIncreasing aria-hidden="true" /></EmptyMedia><EmptyTitle>No spending data yet</EmptyTitle><EmptyDescription>Add an expense to see your monthly chart.</EmptyDescription></EmptyHeader></Empty>
        ) : (
          <>
            <div className="chart-current-total"><strong>{formatCurrency(total)}</strong><span className="chart-total-caption">in the visible six-month window</span></div>
            <ChartContainer config={chartConfig} className="spending-chart"><BarChart accessibilityLayer data={chartData} margin={{ left: 4, right: 4, top: 12 }}><CartesianGrid vertical={false} strokeDasharray="4 5" /><XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={12} /><ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(value) => formatCurrency(Number(value))} />} /><Bar dataKey="amount" fill="var(--color-amount)" radius={[5, 5, 2, 2]} maxBarSize={26} /></BarChart></ChartContainer>
            <div className="chart-footer"><span className="chart-source-note">Calculated from {expenses.length} loaded record{expenses.length === 1 ? "" : "s"}</span><span className="chart-legend"><i className="legend-dot legend-dot--current" />Expenses</span></div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
