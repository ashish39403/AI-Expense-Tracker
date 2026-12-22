import { lazy, Suspense, useEffect, useState } from "react";
import { LogOut, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { ThemeToggle } from "@/components/theme-toggle";
import { ScrollReveal } from "@/components/scroll-reveal";
import { formatCurrency } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import { expensesApi } from "@/features/expenses/api";
import type { Expense, ExpenseCreate } from "@/features/expenses/types";
import type { User } from "@/features/auth/types";
import { AddExpenseSheet } from "./components/add-expense-sheet";
import { BalanceCard } from "./components/balance-card";
import { Brand } from "./components/brand";
import { ExpenseDetailSheet } from "./components/expense-detail-sheet";
import { ExpenseList } from "./components/expense-list";
import { MobileNavigation } from "./components/mobile-navigation";
import { MobileMenu } from "./components/mobile-menu";
import { Sidebar, type DashboardSection } from "./components/sidebar";
import { SummaryCards } from "./components/summary-cards";
import { AICoachWidget } from "@/features/ai-coach/ai-coach-widget";
import { useAICoachChat } from "@/features/ai-coach/use-ai-coach-chat";
import { useProfileImage } from "@/features/settings/use-profile-image";

const SpendingChart = lazy(() => import("./components/spending-chart").then((module) => ({ default: module.SpendingChart })));
const CategoryBreakdown = lazy(() => import("./components/category-breakdown").then((module) => ({ default: module.CategoryBreakdown })));
const SettingsPage = lazy(() => import("@/features/settings/settings-page").then((module) => ({ default: module.SettingsPage })));
const NoSpendChallengesPage = lazy(() => import("@/features/challenges/no-spend-challenges-page").then((module) => ({ default: module.NoSpendChallengesPage })));
const SpendingCalendarPage = lazy(() => import("@/features/calendar/spending-calendar-page").then((module) => ({ default: module.SpendingCalendarPage })));
const PAGE_SIZE = 100;
type ListFilters = { category: string; start_date: string; end_date: string };

function scrollToSection(section: DashboardSection) {
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  document.getElementById(section)?.scrollIntoView({ behavior, block: "start" });
}

function getFriendlyName(email: string) {
  return email.split("@")[0]?.split(/[._-]/)[0] || "there";
}

type DashboardPageProps = { token: string; user: User; onUserUpdated: (user: User) => void; onSignOut: () => void; onSessionExpired: () => void };

export function DashboardPage({ token, user, onUserUpdated, onSignOut, onSessionExpired }: DashboardPageProps) {
  const [activeSection, setActiveSection] = useState<DashboardSection>("overview");
  const profileImageUrl = useProfileImage(token, user.avatar_url);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filters, setFilters] = useState<ListFilters>({ category: "", start_date: "", end_date: "" });
  const [resolvedQuery, setResolvedQuery] = useState("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [today] = useState(() => new Date());
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isExpenseFormOpen, setIsExpenseFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const aiCoachChat = useAICoachChat(token, onSessionExpired);

  const queryKey = JSON.stringify({ token, filters, reloadKey, aiExpenseChange: aiCoachChat.expenseChangeVersion });
  const isLoading = resolvedQuery !== queryKey;
  // The list endpoint is paginated. Each page is real data returned by GET /expenses.
  useEffect(() => {
    let isCurrent = true;
    expensesApi.list(token, { ...filters, limit: PAGE_SIZE, offset: 0 }).then((page) => {
      if (!isCurrent) return;
      setExpenses(page);
      setHasMore(page.length === PAGE_SIZE);
      setError(null);
    }).catch((loadError: unknown) => {
      if (!isCurrent) return;
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else setError(loadError instanceof Error ? loadError.message : "Could not load expense records.");
      setExpenses([]);
      setHasMore(false);
    }).finally(() => { if (isCurrent) setResolvedQuery(queryKey); });
    return () => { isCurrent = false; };
  }, [token, filters, queryKey, onSessionExpired]);

  const total = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  const averageAmount = expenses.length ? total / expenses.length : 0;
  const topCategory = Object.entries(expenses.reduce<Record<string, number>>((totals, expense) => {
    totals[expense.category] = (totals[expense.category] ?? 0) + Number(expense.amount);
    return totals;
  }, {})).sort(([, left], [, right]) => right - left)[0]?.[0] ?? "";
  const dateLabel = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(today);

  function navigate(section: DashboardSection) {
    setActiveSection(section);
    requestAnimationFrame(() => scrollToSection(section));
  }

  function startCreate() {
    setEditingExpense(null);
    setIsExpenseFormOpen(true);
  }

  function updateFilters(nextFilters: ListFilters) {
    setError(null);
    setFilters(nextFilters);
  }

  async function loadMore() {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const page = await expensesApi.list(token, { ...filters, limit: PAGE_SIZE, offset: expenses.length });
      setExpenses((current) => [...current, ...page]);
      setHasMore(page.length === PAGE_SIZE);
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else toast.error(loadError instanceof Error ? loadError.message : "Could not load older expenses.");
    } finally {
      setIsLoadingMore(false);
    }
  }

  async function saveExpense(payload: ExpenseCreate) {
    try {
      if (editingExpense) await expensesApi.update(token, editingExpense.id, payload);
      else await expensesApi.create(token, payload);
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.status === 401) onSessionExpired();
      throw saveError;
    }
    setReloadKey((key) => key + 1);
  }

  async function openExpense(expenseId: number) {
    try {
      const expense = await expensesApi.get(token, expenseId);
      setSelectedExpense(expense);
      setIsDetailOpen(true);
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else toast.error(loadError instanceof Error ? loadError.message : "Could not load this expense.");
    }
  }

  async function deleteExpense() {
    if (!selectedExpense) return;
    setIsDeleting(true);
    try {
      await expensesApi.remove(token, selectedExpense.id);
      setIsDetailOpen(false);
      setSelectedExpense(null);
      setReloadKey((key) => key + 1);
      toast.success("Expense deleted from your account.");
    } catch (deleteError) {
      if (deleteError instanceof ApiError && deleteError.status === 401) onSessionExpired();
      else toast.error(deleteError instanceof Error ? deleteError.message : "Could not delete this expense.");
      throw deleteError;
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="app-frame">
      <Sidebar activeSection={activeSection} email={user.email} displayName={user.display_name} avatarUrl={profileImageUrl} transactionCount={expenses.length} onNavigate={navigate} onSignOut={onSignOut} />
      <div className="app-main">
        <header className="topbar"><div className="mobile-brand"><MobileMenu activeSection={activeSection} email={user.email} displayName={user.display_name} avatarUrl={profileImageUrl} onNavigate={navigate} onSignOut={onSignOut} /><Brand /></div><div className="topbar-right"><Badge variant="secondary" className="connection-badge"><span className="connection-dot" />Connected</Badge><span className="topbar-date">{dateLabel}</span><ThemeToggle /><Button variant="outline" size="icon" className="notification-button" aria-label="Reload expenses" onClick={() => setReloadKey((key) => key + 1)}><RefreshCw aria-hidden="true" /></Button><Button variant="ghost" size="icon" className="topbar-profile-button" onClick={() => navigate("settings")} aria-label="Open account settings" title="Account settings"><Avatar className="topbar-avatar"><AvatarImage src={profileImageUrl ?? undefined} alt="" /><AvatarFallback>{(user.display_name || user.email).slice(0, 1).toUpperCase()}</AvatarFallback></Avatar></Button><Button variant="ghost" size="icon-sm" className="mobile-signout" aria-label="Sign out" onClick={onSignOut}><LogOut aria-hidden="true" /></Button></div></header>

        <main className="dashboard-content" id="overview">
          {activeSection === "settings" ? <Suspense fallback={<div className="settings-loading" role="status">Opening account settings…</div>}><SettingsPage token={token} user={user} onUserUpdated={onUserUpdated} onSessionExpired={onSessionExpired} /></Suspense> : activeSection === "challenges" ? <Suspense fallback={<div className="settings-loading" role="status">Opening your challenge…</div>}><NoSpendChallengesPage token={token} onSessionExpired={onSessionExpired} /></Suspense> : activeSection === "calendar" ? <Suspense fallback={<div className="settings-loading" role="status">Opening your calendar…</div>}><SpendingCalendarPage token={token} onSessionExpired={onSessionExpired} /></Suspense> : <>
          <section className="welcome-row"><div><p className="eyebrow">YOUR FINANCES, IN FOCUS</p><h1>Welcome, {user.display_name || getFriendlyName(user.email)} <span aria-hidden="true">✦</span></h1><p className="welcome-copy">Your account data, organized in one place.</p></div><Button className="add-expense-button" onClick={startCreate}><Plus data-icon="inline-start" />Add expense</Button></section>

          {error && <Alert variant="destructive"><AlertTitle>Couldn't load expenses</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="overview-grid"><BalanceCard total={total} recordCount={expenses.length} onAddExpense={startCreate} /><section className="spending-note-card" aria-label="Category insight"><div className="insight-sparkle" aria-hidden="true">✦</div><span className="insight-label">From your loaded records</span><h2>{topCategory ? `${topCategory} is your largest category.` : "Your spending insights start here."}</h2><p>{topCategory ? `Your ${topCategory.toLowerCase()} expenses currently add up to ${formatCurrency(expenses.filter((expense) => expense.category === topCategory).reduce((sum, expense) => sum + Number(expense.amount), 0))}.` : "Add an expense and your real category totals will appear here."}</p><div className="insight-footer"><span className="insight-bar"><i style={{ width: expenses.length ? `${Math.round(expenses.filter((expense) => expense.category === topCategory).reduce((sum, expense) => sum + Number(expense.amount), 0) / (total || 1) * 100)}%` : "0%" }} /></span><span>{expenses.length} loaded record{expenses.length === 1 ? "" : "s"}</span></div></section></div>

          <ScrollReveal delay={40}><SummaryCards total={total} transactionCount={expenses.length} averageAmount={averageAmount} topCategory={topCategory} /></ScrollReveal>
          <section className="analysis-grid" aria-label="Expense analysis"><Suspense fallback={<Card className="panel-card chart-loading"><Skeleton className="h-5 w-36" /><Skeleton className="h-40 w-full" /></Card>}><ScrollReveal delay={70}><SpendingChart expenses={expenses} /></ScrollReveal><ScrollReveal delay={130}><CategoryBreakdown token={token} reloadKey={reloadKey + aiCoachChat.expenseChangeVersion} onSessionExpired={onSessionExpired} /></ScrollReveal></Suspense></section>
          <ScrollReveal delay={50}><ExpenseList expenses={expenses} filters={filters} isLoading={isLoading} hasMore={hasMore} isLoadingMore={isLoadingMore} onFiltersChange={updateFilters} onLoadMore={() => void loadMore()} onSelectExpense={(id) => void openExpense(id)} onAddExpense={startCreate} /></ScrollReveal>
          <footer className="dashboard-footer"><span>Expense records are loaded from your account.</span><span>Amounts shown in Indian rupees</span></footer>
          </>}
        </main>
      </div>

      <MobileNavigation activeSection={activeSection} onNavigate={navigate} onAddExpense={startCreate} />
      <AICoachWidget chat={aiCoachChat} email={user.email} />
      <AddExpenseSheet key={`${isExpenseFormOpen}-${editingExpense?.id ?? "new"}`} open={isExpenseFormOpen} expense={editingExpense} onOpenChange={setIsExpenseFormOpen} onSave={saveExpense} />
      <ExpenseDetailSheet expense={selectedExpense} open={isDetailOpen} isDeleting={isDeleting} onOpenChange={setIsDetailOpen} onEdit={() => { setEditingExpense(selectedExpense); setIsDetailOpen(false); setIsExpenseFormOpen(true); }} onDelete={deleteExpense} />
      <Toaster position="top-right" />
    </div>
  );
}
