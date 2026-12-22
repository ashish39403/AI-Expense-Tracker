import { useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowRight, CalendarDays, ChevronLeft, ChevronRight, ReceiptText, Sparkles } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { formatCurrency, formatExpenseDate } from "@/lib/format";
import { expensesApi, type ExpenseCalendar } from "@/features/expenses/api";
import type { Expense } from "@/features/expenses/types";

type Props = { token: string; onSessionExpired: () => void };
const PAGE_SIZE = 20;
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMonthRange(month: Date) {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  return { start: localDateString(start), end: localDateString(end) };
}

function shortCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function SpendingCalendarPage({ token, onSessionExpired }: Props) {
  const [today] = useState(() => localDateString(new Date()));
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(today);
  const [calendar, setCalendar] = useState<ExpenseCalendar | null>(null);
  const [selectedExpenses, setSelectedExpenses] = useState<Expense[]>([]);
  const [hasMoreExpenses, setHasMoreExpenses] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDay, setIsLoadingDay] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthRange = useMemo(() => getMonthRange(visibleMonth), [visibleMonth]);
  const dayTotals = useMemo(() => new Map((calendar?.days ?? []).map((day) => [day.date, day])), [calendar]);
  const maxDailyTotal = Math.max(0, ...(calendar?.days ?? []).map((day) => Number(day.total)));
  const selectedSummary = dayTotals.get(selectedDay);
  const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(visibleMonth);
  const firstWeekdayOffset = (new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay() + 6) % 7;
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const isCurrentMonth = localDateString(visibleMonth).slice(0, 7) === today.slice(0, 7);

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError(null);
    expensesApi.calendar(token, monthRange.start, monthRange.end).then((result) => {
      if (isCurrent) setCalendar(result);
    }).catch((loadError: unknown) => {
      if (!isCurrent) return;
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else setError(loadError instanceof Error ? loadError.message : "Could not load this month’s spending.");
      setCalendar(null);
    }).finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, [token, monthRange.start, monthRange.end, onSessionExpired]);

  useEffect(() => {
    let isCurrent = true;
    setIsLoadingDay(true);
    setSelectedExpenses([]);
    setHasMoreExpenses(false);
    expensesApi.list(token, { start_date: selectedDay, end_date: selectedDay, limit: PAGE_SIZE, offset: 0 }).then((rows) => {
      if (!isCurrent) return;
      setSelectedExpenses(rows);
      setHasMoreExpenses(rows.length === PAGE_SIZE && (selectedSummary?.expense_count ?? rows.length) > rows.length);
    }).catch((loadError: unknown) => {
      if (!isCurrent) return;
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else setError(loadError instanceof Error ? loadError.message : "Could not load this day’s expenses.");
    }).finally(() => { if (isCurrent) setIsLoadingDay(false); });
    return () => { isCurrent = false; };
  }, [token, selectedDay, selectedSummary?.expense_count, onSessionExpired]);

  function changeMonth(direction: -1 | 1) {
    const next = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + direction, 1);
    if (localDateString(next) > `${today.slice(0, 7)}-01`) return;
    setVisibleMonth(next);
    setSelectedDay(localDateString(next));
  }

  async function loadMoreExpenses() {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const nextPage = await expensesApi.list(token, { start_date: selectedDay, end_date: selectedDay, limit: PAGE_SIZE, offset: selectedExpenses.length });
      setSelectedExpenses((current) => [...current, ...nextPage]);
      setHasMoreExpenses(nextPage.length === PAGE_SIZE && selectedExpenses.length + nextPage.length < (selectedSummary?.expense_count ?? 0));
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else setError(loadError instanceof Error ? loadError.message : "Could not load more expenses.");
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <section className="spending-calendar-page" id="calendar" aria-labelledby="calendar-title">
      <header className="calendar-page-heading"><div><p className="eyebrow">YOUR MONTH, AT A GLANCE</p><h1 id="calendar-title">Spending Calendar <span aria-hidden="true">✦</span></h1><p>See the rhythm of your spending, one day at a time.</p></div><span className="calendar-live-pill"><span />Real account activity</span></header>
      {error && <Alert variant="destructive"><AlertTitle>Couldn’t load calendar data</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}

      <Card className="calendar-main-card">
        <div className="calendar-toolbar"><div className="calendar-month-controls"><Button variant="outline" size="icon" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft aria-hidden="true" /></Button><div><h2>{monthLabel}</h2><p>{calendar?.expense_count ?? 0} recorded expense{calendar?.expense_count === 1 ? "" : "s"}</p></div><Button variant="outline" size="icon" aria-label="Next month" disabled={isCurrentMonth} onClick={() => changeMonth(1)}><ChevronRight aria-hidden="true" /></Button></div><div className="calendar-month-total"><span>Month total</span><strong>{isLoading ? "Loading…" : formatCurrency(Number(calendar?.total ?? 0))}</strong></div></div>

        <div className="calendar-weekdays" aria-hidden="true">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
        {isLoading ? <div className="calendar-grid calendar-grid--loading">{Array.from({ length: 35 }, (_, index) => <Skeleton key={index} className="calendar-cell-skeleton" />)}</div> : <div className="calendar-grid" aria-label={`${monthLabel} spending calendar`}>
          {Array.from({ length: firstWeekdayOffset }, (_, index) => <span className="calendar-empty-cell" key={`empty-${index}`} aria-hidden="true" />)}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const dayNumber = index + 1;
            const date = localDateString(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), dayNumber));
            const summary = dayTotals.get(date);
            const amount = Number(summary?.total ?? 0);
            const intensity = amount > 0 ? Math.min(4, Math.ceil((amount / maxDailyTotal) * 4)) : 0;
            const future = date > today;
            return <button type="button" key={date} className={`calendar-day calendar-day--${intensity}${selectedDay === date ? " is-selected" : ""}${date === today ? " is-today" : ""}${future ? " is-future" : ""}`} onClick={() => setSelectedDay(date)} disabled={future} aria-pressed={selectedDay === date} aria-label={`${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long" }).format(new Date(`${date}T00:00:00`))}${summary ? `, ${formatCurrency(amount)} across ${summary.expense_count} expense${summary.expense_count === 1 ? "" : "s"}` : ", no recorded expenses"}`}>
              <span className="calendar-day-number">{dayNumber}</span>{summary && <><strong>{shortCurrency(amount)}</strong><small>{summary.expense_count} item{summary.expense_count === 1 ? "" : "s"}</small></>}
            </button>;
          })}
        </div>}

        <div className="calendar-legend"><span>Less</span><i className="calendar-legend-cell calendar-day--0" /><i className="calendar-legend-cell calendar-day--1" /><i className="calendar-legend-cell calendar-day--2" /><i className="calendar-legend-cell calendar-day--3" /><i className="calendar-legend-cell calendar-day--4" /><span>More</span><span className="calendar-legend-note">Color reflects recorded spend</span></div>
      </Card>

      <Card className="calendar-day-detail">
        <div className="calendar-detail-heading"><span className="calendar-detail-icon"><CalendarDays aria-hidden="true" /></span><div><p>DAY DETAILS</p><h2>{formatExpenseDate(selectedDay)}{selectedDay === today ? <span>Today</span> : null}</h2></div><div className="calendar-day-total"><span>Recorded total</span><strong>{formatCurrency(Number(selectedSummary?.total ?? 0))}</strong></div></div>
        {isLoadingDay ? <div className="calendar-expense-loading"><Skeleton className="h-12 w-full rounded-xl" /><Skeleton className="h-12 w-full rounded-xl" /></div> : selectedExpenses.length ? <div className="calendar-expense-list">{selectedExpenses.map((expense) => <article className="calendar-expense-row" key={expense.id}><span className="calendar-expense-icon"><ReceiptText aria-hidden="true" /></span><div className="calendar-expense-copy"><strong>{expense.description || expense.category}</strong><span>{expense.description ? expense.category : "Expense"}</span></div><strong className="calendar-expense-amount">{formatCurrency(Number(expense.amount))}</strong></article>)}</div> : <div className="calendar-no-expenses"><span><ArrowDownLeft aria-hidden="true" /></span><div><strong>A little breathing room</strong><p>No expenses recorded for this day.</p></div>{selectedDay === today && <Sparkles className="calendar-no-expenses-sparkle" aria-hidden="true" />}</div>}
        {hasMoreExpenses && <Button variant="outline" className="calendar-load-more" disabled={isLoadingMore} onClick={() => void loadMoreExpenses()}>{isLoadingMore ? "Loading…" : <><ArrowRight data-icon="inline-end" />Load more expenses</>}</Button>}
      </Card>
      <p className="calendar-footnote">Calendar totals come from expenses saved to your account. Empty days only mean no expense is recorded for that date.</p>
    </section>
  );
}
