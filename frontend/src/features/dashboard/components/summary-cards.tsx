import { ChartNoAxesColumnIncreasing, Receipt, Wallet } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";

type SummaryCardsProps = { total: number; transactionCount: number; averageAmount: number; topCategory: string };

export function SummaryCards({ total, transactionCount, averageAmount, topCategory }: SummaryCardsProps) {
  return (
    <section className="summary-grid" aria-label="Expense summary">
      <Card className="summary-card"><CardContent className="summary-card-content"><span className="summary-icon summary-icon--violet"><Wallet aria-hidden="true" /></span><span className="summary-label">Recorded total</span><strong className="summary-value">{formatCurrency(total)}</strong><span className="summary-note">Across {transactionCount} loaded expense{transactionCount === 1 ? "" : "s"}</span></CardContent></Card>
      <Card className="summary-card"><CardContent className="summary-card-content"><span className="summary-icon summary-icon--blue"><Receipt aria-hidden="true" /></span><span className="summary-label">Average expense</span><strong className="summary-value">{formatCurrency(averageAmount)}</strong><span className="summary-note">Calculated from loaded records</span></CardContent></Card>
      <Card className="summary-card"><CardContent className="summary-card-content"><span className="summary-icon summary-icon--peach"><ChartNoAxesColumnIncreasing aria-hidden="true" /></span><span className="summary-label">Top category</span><strong className="summary-value">{topCategory || "No category yet"}</strong><span className="summary-note">Based on loaded records</span></CardContent></Card>
    </section>
  );
}
