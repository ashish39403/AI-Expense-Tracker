import { LogOut, Menu } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Brand } from "./brand";
import { dashboardNavigation, type DashboardSection } from "./sidebar";

type Props = {
  activeSection: DashboardSection;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  onNavigate: (section: DashboardSection) => void;
  onSignOut: () => void;
};

export function MobileMenu({ activeSection, email, displayName, avatarUrl, onNavigate, onSignOut }: Props) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button className="mobile-menu-trigger" variant="ghost" size="icon" aria-label="Open navigation menu">
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="mobile-nav-drawer" aria-describedby="mobile-nav-description">
        <SheetHeader className="mobile-nav-drawer-header">
          <SheetTitle className="mobile-nav-drawer-title"><Brand /></SheetTitle>
          <SheetDescription id="mobile-nav-description">Jump to any part of your Moneva workspace.</SheetDescription>
        </SheetHeader>
        <nav className="mobile-drawer-links" aria-label="Main navigation">
          <span className="mobile-drawer-label">YOUR WORKSPACE</span>
          {dashboardNavigation.map(({ id, label, icon: Icon }) => (
            <SheetClose key={id} asChild><Button variant="ghost" className={`mobile-drawer-link${activeSection === id ? " is-active" : ""}`} aria-current={activeSection === id ? "page" : undefined} onClick={() => onNavigate(id)}>
              <Icon aria-hidden="true" /><span>{label}</span>{activeSection === id && <i aria-hidden="true" />}
            </Button></SheetClose>
          ))}
        </nav>
        <div className="mobile-drawer-account">
          <Avatar className="mobile-drawer-avatar"><AvatarImage src={avatarUrl ?? undefined} alt="" /><AvatarFallback>{(displayName || email).slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
          <div className="mobile-drawer-user"><strong>{displayName || email}</strong><span>Signed in to Moneva</span></div>
          <Button variant="ghost" size="icon" aria-label="Sign out" onClick={onSignOut}><LogOut aria-hidden="true" /></Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
