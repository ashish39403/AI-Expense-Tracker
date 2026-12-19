import { Eye, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";

type BalanceCardProps = { total: number; recordCount: number; onAddExpense: () => void };

export function BalanceCard({ total, recordCount, onAddExpense }: BalanceCardProps) {
  const [isVisible, setIsVisible] = useState(true);
  return (
    <section className="balance-card" aria-labelledby="balance-heading">
      <div className="balance-card-orb balance-card-orb--one" /><div className="balance-card-orb balance-card-orb--two" />
      <div className="balance-card-topline"><span className="balance-eyebrow">Total of loaded expenses</span><Button variant="ghost" size="icon-sm" className="balance-visibility" onClick={() => setIsVisible((value) => !value)} aria-label={isVisible ? "Hide total" : "Show total"}><Eye aria-hidden="true" /></Button></div>
      <h2 id="balance-heading" className="balance-amount">{isVisible ? formatCurrency(total) : "₹ ••••••"}</h2>
      <div className="balance-change"><span>{recordCount} expense record{recordCount === 1 ? "" : "s"} loaded from your account</span></div>
      <div className="balance-divider" />
      <div className="balance-footer"><div className="balance-foot-stat"><span>Source</span><strong>FastAPI account data</strong></div><div className="balance-actions"><Button variant="secondary" className="balance-action" onClick={onAddExpense}><Plus data-icon="inline-start" />Add expense</Button></div></div>
    </section>
  );
}
