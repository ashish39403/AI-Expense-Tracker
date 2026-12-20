import { ChartNoAxesCombined, LayoutDashboard, ReceiptText, Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DashboardSection } from "./sidebar";

type MobileNavigationProps = {
  activeSection: DashboardSection;
  onNavigate: (section: DashboardSection) => void;
  onAddExpense: () => void;
};

export function MobileNavigation({ activeSection, onNavigate, onAddExpense }: MobileNavigationProps) {
  return (
    <nav className="mobile-navigation" aria-label="Mobile navigation">
      <button className={`mobile-nav-item${activeSection === "overview" ? " is-active" : ""}`} onClick={() => onNavigate("overview")} aria-current={activeSection === "overview" ? "page" : undefined}><LayoutDashboard aria-hidden="true" /><span>Home</span></button>
      <button className={`mobile-nav-item${activeSection === "transactions" ? " is-active" : ""}`} onClick={() => onNavigate("transactions")} aria-current={activeSection === "transactions" ? "page" : undefined}><ReceiptText aria-hidden="true" /><span>Expenses</span></button>
      <Button size="icon-lg" className="mobile-add-button" onClick={onAddExpense} aria-label="Add expense"><span aria-hidden="true">+</span></Button>
      <button className={`mobile-nav-item${activeSection === "insights" ? " is-active" : ""}`} onClick={() => onNavigate("insights")} aria-current={activeSection === "insights" ? "page" : undefined}><ChartNoAxesCombined aria-hidden="true" /><span>Insights</span></button>
      <button className={`mobile-nav-item${activeSection === "settings" ? " is-active" : ""}`} onClick={() => onNavigate("settings")} aria-current={activeSection === "settings" ? "page" : undefined}><Settings2 aria-hidden="true" /><span>Settings</span></button>
    </nav>
  );
}
