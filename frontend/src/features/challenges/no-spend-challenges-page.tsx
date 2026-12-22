import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, CircleDollarSign, Flag, Sparkles, Trophy } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { expensesApi } from "@/features/expenses/api";
import { challengesApi, type NoSpendChallenge, type NoSpendResult } from "./api";

type Props = { token: string; onSessionExpired: () => void };
const durations = [3, 7, 14] as const;

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dayNumber(startDate: string, today: string, duration: number) {
  const start = new Date(`${startDate}T00:00:00`);
  const current = new Date(`${today}T00:00:00`);
  const elapsed = Math.floor((current.getTime() - start.getTime()) / 86_400_000) + 1;
  return Math.max(1, Math.min(duration, elapsed));
}

function formatDay(value: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("en-IN", options).format(new Date(`${value}T00:00:00`));
}

function getChallengeDays(challenge: NoSpendChallenge) {
  return Array.from({ length: challenge.duration_days }, (_, index) => {
    const date = new Date(`${challenge.start_date}T00:00:00`);
    date.setDate(date.getDate() + index);
    return localDateString(date);
  });
}

export function NoSpendChallengesPage({ token, onSessionExpired }: Props) {
  const [challenges, setChallenges] = useState<NoSpendChallenge[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [duration, setDuration] = useState<(typeof durations)[number]>(7);
  const [category, setCategory] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(() => localDateString(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDateString(new Date())), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const [items, expenses] = await Promise.all([
          challengesApi.list(token),
          expensesApi.list(token, { limit: 100, offset: 0 }),
        ]);
        if (!isCurrent) return;
        setChallenges(items);
        setCategories([...new Set(expenses.map((expense) => expense.category))].sort((left, right) => left.localeCompare(right)));
      } catch (loadError) {
        if (!isCurrent) return;
        if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
        else setError(loadError instanceof Error ? loadError.message : "Could not load your challenges.");
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }
    void load();
    return () => { isCurrent = false; };
  }, [token, onSessionExpired]);

  const activeChallenge = challenges.find((challenge) => challenge.status === "active") ?? null;
  const history = challenges.filter((challenge) => challenge.status !== "active");
  const activeCheckIn = activeChallenge?.check_ins.find((checkIn) => checkIn.checkin_date === today);
  const checkedDays = activeChallenge?.check_ins.filter((checkIn) => checkIn.result === "no_spend").length ?? 0;
  const percent = activeChallenge ? Math.round((checkedDays / activeChallenge.duration_days) * 100) : 0;
  const days = useMemo(() => activeChallenge ? getChallengeDays(activeChallenge) : [], [activeChallenge]);

  async function createChallenge() {
    setBusyAction(true);
    setError(null);
    try {
      const challenge = await challengesApi.create(token, duration, category || null);
      setChallenges((current) => [challenge, ...current]);
      setIsCreating(false);
    } catch (actionError) {
      if (actionError instanceof ApiError && actionError.status === 401) onSessionExpired();
      setError(actionError instanceof Error ? actionError.message : "Could not start your challenge.");
    } finally {
      setBusyAction(false);
    }
  }

  async function checkIn(result: NoSpendResult) {
    if (!activeChallenge) return;
    setBusyAction(true);
    setError(null);
    try {
      const updated = await challengesApi.checkIn(token, activeChallenge.id, today, result);
      setChallenges((current) => current.map((challenge) => challenge.id === updated.id ? updated : challenge));
    } catch (actionError) {
      if (actionError instanceof ApiError && actionError.status === 401) onSessionExpired();
      setError(actionError instanceof Error ? actionError.message : "Could not save today's check-in.");
    } finally {
      setBusyAction(false);
    }
  }

  async function endChallenge() {
    if (!activeChallenge || !window.confirm("End this challenge now? Your check-ins will stay in your history.")) return;
    setBusyAction(true);
    setError(null);
    try {
      const updated = await challengesApi.end(token, activeChallenge.id);
      setChallenges((current) => current.map((challenge) => challenge.id === updated.id ? updated : challenge));
    } catch (actionError) {
      if (actionError instanceof ApiError && actionError.status === 401) onSessionExpired();
      setError(actionError instanceof Error ? actionError.message : "Could not end this challenge.");
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <section className="challenge-page" id="challenges" aria-labelledby="challenge-title">
      <header className="challenge-heading">
        <div><p className="eyebrow">SMALL STEPS, REAL MOMENTUM</p><h1 id="challenge-title">No‑Spend Challenge <span aria-hidden="true">✦</span></h1><p>Pause a spending habit for a few days. Check in honestly, without judgement.</p></div>
        {!activeChallenge && !isCreating && <Button className="challenge-start-button" onClick={() => setIsCreating(true)}><Sparkles data-icon="inline-start" />Start a challenge</Button>}
      </header>

      {error && <Alert variant="destructive"><AlertTitle>Couldn’t save that</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}

      {isCreating && !activeChallenge && (
        <Card className="challenge-setup-card challenge-enter">
          <div className="challenge-setup-heading"><span className="challenge-icon"><Flag aria-hidden="true" /></span><div><h2>Pick a challenge that feels doable</h2><p>You can change today’s check-in if plans change.</p></div></div>
          <fieldset className="challenge-duration-field"><legend>Choose your duration</legend><div className="challenge-duration-options">{durations.map((option) => <button type="button" key={option} className={`challenge-duration${duration === option ? " is-selected" : ""}`} onClick={() => setDuration(option)}><strong>{option}</strong><span>days</span></button>)}</div></fieldset>
          <label className="challenge-category-field">What do you want to pause?<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All spending · self check-in</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <p className="challenge-honesty-note"><CircleDollarSign aria-hidden="true" />Check-ins are self-reported. Moneva won’t assume an unrecorded expense didn’t happen.</p>
          <div className="challenge-setup-actions"><Button type="button" variant="outline" onClick={() => setIsCreating(false)} disabled={busyAction}>Maybe later</Button><Button type="button" onClick={() => void createChallenge()} disabled={busyAction}>{busyAction ? "Starting…" : "Start my challenge"}</Button></div>
        </Card>
      )}

      {isLoading ? <div className="challenge-loading"><Skeleton className="h-52 w-full rounded-3xl" /><Skeleton className="h-36 w-full rounded-3xl" /></div> : activeChallenge ? (
        <div className="challenge-active-layout">
          <Card className="challenge-hero-card challenge-enter">
            <div className="challenge-hero-top"><span className="challenge-status"><span />IN PROGRESS</span><span className="challenge-date-range">{formatDay(activeChallenge.start_date)} – {formatDay(activeChallenge.end_date)}</span></div>
            <div className="challenge-hero-main"><div><p className="challenge-overline">YOUR PAUSE</p><h2>{activeChallenge.category || "All spending"}</h2><p className="challenge-day-label">Day {dayNumber(activeChallenge.start_date, today, activeChallenge.duration_days)} of {activeChallenge.duration_days} <span>·</span> one day at a time</p></div><div className="challenge-medallion" aria-label={`${percent}% no-spend progress`}><Trophy aria-hidden="true" /><strong>{checkedDays}</strong><span>clear days</span></div></div>
            <div className="challenge-progress-label"><span>Clear days</span><strong>{checkedDays} / {activeChallenge.duration_days}</strong></div><div className="challenge-progress-track" role="progressbar" aria-valuenow={checkedDays} aria-valuemin={0} aria-valuemax={activeChallenge.duration_days} aria-label="No-spend days completed"><span style={{ transform: `scaleX(${Math.max(0.025, percent / 100)})` }} /></div>
            <div className="challenge-day-grid" aria-label="Daily challenge progress">{days.map((day, index) => { const checkIn = activeChallenge.check_ins.find((item) => item.checkin_date === day); return <div key={day} className={`challenge-day-cell${checkIn ? ` is-${checkIn.result.replace("_", "-")}` : ""}${day === today ? " is-today" : ""}`} title={`${formatDay(day, { weekday: "long", day: "numeric", month: "long" })}: ${checkIn ? checkIn.result === "no_spend" ? "no-spend day" : "spent today" : "not checked in"}`}><span>{index + 1}</span>{checkIn?.result === "no_spend" && <Check aria-hidden="true" />}{checkIn?.result === "spent" && <span className="challenge-day-dot" aria-hidden="true" />}</div>; })}</div>
          </Card>

          <Card className="challenge-checkin-card challenge-enter">
            <div className="challenge-checkin-title"><span className="challenge-checkin-icon"><CalendarDays aria-hidden="true" /></span><div><h2>How did today go?</h2><p>{formatDay(today, { weekday: "long", day: "numeric", month: "long" })} · This is your check-in.</p></div></div>
            <div className="challenge-checkin-options"><button type="button" className={`challenge-checkin-option challenge-checkin-option--clear${activeCheckIn?.result === "no_spend" ? " is-selected" : ""}`} onClick={() => void checkIn("no_spend")} disabled={busyAction}><span className="challenge-checkin-emoji" aria-hidden="true">✦</span><span><strong>No-spend day</strong><small>I stuck to my pause</small></span>{activeCheckIn?.result === "no_spend" && <Check aria-hidden="true" />}</button><button type="button" className={`challenge-checkin-option challenge-checkin-option--spent${activeCheckIn?.result === "spent" ? " is-selected" : ""}`} onClick={() => void checkIn("spent")} disabled={busyAction}><span className="challenge-checkin-emoji" aria-hidden="true">↗</span><span><strong>I spent today</strong><small>That’s okay—keep going</small></span>{activeCheckIn?.result === "spent" && <Check aria-hidden="true" />}</button></div>
            <p className="challenge-kind-note">There’s no penalty for spending. Your check-in just helps you notice your own habits.</p>
            <Button type="button" variant="ghost" className="challenge-end-button" onClick={() => void endChallenge()} disabled={busyAction}>End challenge early</Button>
          </Card>
        </div>
      ) : !isCreating && (
        <Card className="challenge-empty-card challenge-enter"><div className="challenge-empty-art"><span /><Trophy aria-hidden="true" /><i /></div><p className="challenge-empty-kicker">A little space can go a long way</p><h2>Try a short spending pause</h2><p>Choose a few days, check in once a day, and build awareness at your own pace. No streak pressure and no guilt.</p><Button onClick={() => setIsCreating(true)}><Sparkles data-icon="inline-start" />Set up your first challenge</Button></Card>
      )}

      {!isLoading && history.length > 0 && <section className="challenge-history" aria-labelledby="challenge-history-title"><div className="challenge-history-heading"><div><p className="eyebrow">LOOK HOW FAR YOU’VE COME</p><h2 id="challenge-history-title">Past challenges</h2></div><span>{history.length} saved</span></div><div className="challenge-history-list">{history.map((challenge) => { const clearDays = challenge.check_ins.filter((checkIn) => checkIn.result === "no_spend").length; return <Card className="challenge-history-card" key={challenge.id}><span className={`challenge-history-mark is-${challenge.status}`}>{challenge.status === "completed" ? <Check aria-hidden="true" /> : <Flag aria-hidden="true" />}</span><div className="challenge-history-copy"><strong>{challenge.category || "All spending"}</strong><span>{formatDay(challenge.start_date)} – {formatDay(challenge.end_date)} · {challenge.duration_days} days</span></div><div className="challenge-history-result"><strong>{clearDays}/{challenge.duration_days}</strong><span>clear days</span></div></Card>; })}</div></section>}
    </section>
  );
}
