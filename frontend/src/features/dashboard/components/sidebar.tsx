import { ChartNoAxesCombined, LayoutDashboard, LogOut, ReceiptText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Brand } from "./brand";

export type DashboardSection = "overview" | "insights" | "transactions";

type SidebarProps = {
  activeSection: DashboardSection;
  email: string;
  transactionCount: number;
  onNavigate: (section: DashboardSection) => void;
  onSignOut: () => void;
};

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "insights", label: "Insights", icon: ChartNoAxesCombined },
  { id: "transactions", label: "Expenses", icon: ReceiptText },
] as const;

export function Sidebar({ activeSection, email, transactionCount, onNavigate, onSignOut }: SidebarProps) {
  return (
    <aside className="sidebar">
      <Brand />
      <div className="sidebar-label">Your account</div>
      <nav className="side-navigation" aria-label="Main navigation">
        {navigation.map(({ id, label, icon: Icon }) => (
          <Button key={id} variant="ghost" className={`nav-link${activeSection === id ? " nav-link--active" : ""}`} aria-current={activeSection === id ? "page" : undefined} onClick={() => onNavigate(id)}>
            <Icon aria-hidden="true" />{label}{id === "transactions" && <span className="nav-count">{transactionCount}</span>}
          </Button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="profile-row">
          <span className="profile-avatar" aria-hidden="true">{email.slice(0, 1).toUpperCase()}</span>
          <span className="profile-copy">
            <strong title={email}>{email}</strong>
            <span className="profile-status"><span className="profile-status-dot" />Signed in</span>
          </span>
          <Button className="profile-signout" variant="ghost" size="icon-sm" onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <LogOut aria-hidden="true" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
