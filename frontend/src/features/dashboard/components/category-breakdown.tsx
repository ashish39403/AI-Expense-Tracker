import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { formatCurrency } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import { expensesApi, type CategoryDistribution } from "@/features/expenses/api";

type Period = "day" | "week" | "month" | "year";
type Props = { token: string; reloadKey: number; onSessionExpired: () => void };
const periods: { value: Period; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];
const chartColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function localDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getRange(period: Period) {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (period === "week") start.setDate(start.getDate() - 6);
  if (period === "month") start.setDate(1);
  if (period === "year") start.setMonth(0, 1);
  return { startDate: localDateString(start), endDate: localDateString(end) };
}

export function CategoryBreakdown({ token, reloadKey, onSessionExpired }: Props) {
  const [period, setPeriod] = useState<Period>("month");
  const [data, setData] = useState<CategoryDistribution | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const range = getRange(period);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError(null);
    void expensesApi.categoryDistribution(token, range.startDate, range.endDate)
      .then((result) => { if (isCurrent) setData(result); })
      .catch((loadError: unknown) => {
        if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
        else if (isCurrent) setError(loadError instanceof Error ? loadError.message : "Could not load category distribution.");
      })
      .finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, [token, period, reloadKey, onSessionExpired, range.startDate, range.endDate]);

  const rows = data?.categories ?? [];
  const total = Number(data?.total ?? 0);

  return (
    <Card className="panel-card category-card">
      <CardHeader className="panel-heading category-heading">
        <div><CardTitle>Spending distribution</CardTitle><CardDescription>Category share from your actual expenses</CardDescription></div>
        <div className="distribution-periods" role="group" aria-label="Distribution date range">
          {periods.map((item) => <button key={item.value} type="button" aria-pressed={period === item.value} className={period === item.value ? "distribution-period is-active" : "distribution-period"} onClick={() => setPeriod(item.value)}>{item.label}</button>)}
        </div>
      </CardHeader>
      <CardContent className="category-chart-content">
        {error && <Alert variant="destructive"><AlertTitle>Couldn't load distribution</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
        {isLoading ? <div className="distribution-loading" role="status">Updating distribution…</div> : rows.length === 0 ? (
          <Empty className="category-empty-state"><EmptyHeader><EmptyMedia variant="icon"><span aria-hidden="true">◔</span></EmptyMedia><EmptyTitle>No expenses in this range</EmptyTitle><EmptyDescription>Choose another period or add an expense.</EmptyDescription></EmptyHeader></Empty>
        ) : (
          <div className="distribution-layout" aria-live="polite">
            <div className="distribution-chart" role="img" aria-label={`Expense category distribution for ${period}`}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180} initialDimension={{ width: 320, height: 218 }}>
                <PieChart>
                  <Pie data={rows} dataKey="amount" nameKey="category" innerRadius="62%" outerRadius="84%" paddingAngle={3} stroke="var(--card)" strokeWidth={3} isAnimationActive animationDuration={500}>
                    {rows.map((row, index) => <Cell key={row.category} fill={chartColors[index % chartColors.length]} />)}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={{ borderRadius: 12, borderColor: "var(--border)", background: "var(--popover)", color: "var(--popover-foreground)" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="distribution-total"><span>Period total</span><strong>{formatCurrency(total)}</strong></div>
            </div>
            <ul className="distribution-legend">
              {rows.map((row, index) => {
                const percent = total ? (Number(row.amount) / total) * 100 : 0;
                return <li key={row.category}><span className="distribution-swatch" style={{ backgroundColor: chartColors[index % chartColors.length] }} /><span className="distribution-category">{row.category}<small>{row.entry_count} {row.entry_count === 1 ? "entry" : "entries"}</small></span><span className="distribution-share"><strong>{Math.round(percent)}%</strong><small>{formatCurrency(Number(row.amount))}</small></span></li>;
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
