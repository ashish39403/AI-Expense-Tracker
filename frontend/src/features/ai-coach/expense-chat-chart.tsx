import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { formatCurrency } from "@/lib/format";
import type { AIChartData } from "./api";

const chartColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

export function ExpenseChatChart({ data }: { data: AIChartData }) {
  const rows = data.by_category.map((item) => ({ ...item, amount: Number(item.total_spent) }));
  const total = Number(data.total_spent);

  if (rows.length === 0 || total <= 0) return null;

  return (
    <section className="ai-expense-chart" aria-label="Expense category chart">
      <header className="ai-expense-chart-heading">
        <strong>Expense breakdown</strong>
        <span>{data.start_date} – {data.end_date}</span>
      </header>
      <div className="ai-expense-chart-layout">
        <div className="ai-expense-donut" role="img" aria-label={`Spending by category, total ${formatCurrency(total)}`}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={140} initialDimension={{ width: 160, height: 160 }}>
            <PieChart>
              <Pie data={rows} dataKey="amount" nameKey="category" innerRadius="67%" outerRadius="88%" paddingAngle={3} stroke="var(--card)" strokeWidth={3} isAnimationActive animationDuration={450}>
                {rows.map((row, index) => <Cell key={row.category} fill={chartColors[index % chartColors.length]} />)}
              </Pie>
              <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={{ borderRadius: 10, borderColor: "var(--border)", background: "var(--popover)", color: "var(--popover-foreground)" }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="ai-expense-chart-total"><span>Total</span><strong>{formatCurrency(total)}</strong></div>
        </div>
        <ul className="ai-expense-chart-legend">
          {rows.map((row, index) => {
            const percentage = (row.amount / total) * 100;
            return (
              <li key={row.category}>
                <span className="ai-expense-chart-swatch" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                <span className="ai-expense-chart-category">{row.category}<small>{row.expense_count} {row.expense_count === 1 ? "entry" : "entries"}</small></span>
                <span className="ai-expense-chart-share"><strong>{Math.round(percentage)}%</strong><small>{formatCurrency(row.amount)}</small></span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
