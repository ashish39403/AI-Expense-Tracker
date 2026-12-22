import { CalendarDays, ChartNoAxesCombined, LayoutDashboard, LogOut, ReceiptText, Settings2, Trophy } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";

export type DashboardSection = "overview" | "insights" | "transactions" | "calendar" | "challenges" | "settings";

type SidebarProps = {
  activeSection: DashboardSection;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  transactionCount: number;
  onNavigate: (section: DashboardSection) => void;
  onSignOut: () => void;
};

export const dashboardNavigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "insights", label: "Insights", icon: ChartNoAxesCombined },
  { id: "transactions", label: "Expenses", icon: ReceiptText },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "challenges", label: "No‑Spend Challenge", icon: Trophy },
  { id: "settings", label: "Settings", icon: Settings2 },
] as const;

export function Sidebar({ activeSection, email, displayName, avatarUrl, transactionCount, onNavigate, onSignOut }: SidebarProps) {
  return (
    <aside className="sidebar">
      <Brand />
      <div className="sidebar-label">Your account</div>
      <nav className="side-navigation" aria-label="Main navigation">
        {dashboardNavigation.map(({ id, label, icon: Icon }) => (
          <Button key={id} variant="ghost" className={`nav-link${activeSection === id ? " nav-link--active" : ""}`} aria-current={activeSection === id ? "page" : undefined} onClick={() => onNavigate(id)}>
            <Icon aria-hidden="true" />{label}{id === "transactions" && <span className="nav-count">{transactionCount}</span>}
          </Button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="profile-row">
          <Avatar className="profile-avatar"><AvatarImage src={avatarUrl ?? undefined} alt="" /><AvatarFallback>{(displayName || email).slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
          <span className="profile-copy">
            <strong title={displayName || email}>{displayName || email}</strong>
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
