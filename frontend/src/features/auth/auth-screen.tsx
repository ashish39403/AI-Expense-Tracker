import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Brand } from "@/features/dashboard/components/brand";
import { authApi } from "./api";
import type { TokenResponse } from "./types";

type AuthScreenProps = {
  error: string | null;
  onAuthenticated: (session: TokenResponse) => Promise<void>;
};

export function AuthScreen({ error, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email")).trim();
    const password = String(formData.get("password"));

    try {
      if (mode === "signup") await authApi.signup(email, password);
      const session = await authApi.login(email, password);
      await onAuthenticated(session);
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : "Could not sign you in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual" aria-label="Expense tracker introduction">
        <Brand />
        <div className="auth-visual-copy"><span className="auth-orbit" aria-hidden="true">✦</span><p className="eyebrow">A CLEARER VIEW OF YOUR MONEY</p><h1>Make room for what matters.</h1><p>Keep everyday spending simple, thoughtful, and all in one place.</p></div>
        <p className="auth-visual-footnote">Your expenses. Your account. Your data.</p>
      </section>
      <section className="auth-panel">
        <div className="auth-theme-toggle"><ThemeToggle /></div>
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><Brand /></div>
          <span className="auth-icon"><LockKeyhole aria-hidden="true" /></span>
          <p className="eyebrow">PERSONAL FINANCE</p>
          <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
          <p className="auth-subtitle">{mode === "login" ? "Sign in to see your real expense records." : "Create an account to start tracking your expenses."}</p>

          {(error || formError) && <Alert variant="destructive" className="auth-alert"><AlertTitle>{error ? "API connection issue" : "Couldn't continue"}</AlertTitle><AlertDescription>{error ?? formError}</AlertDescription></Alert>}

          <form className="auth-form" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field><FieldLabel htmlFor="auth-email">Email address</FieldLabel><Input id="auth-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></Field>
              <Field><FieldLabel htmlFor="auth-password">Password</FieldLabel><Input id="auth-password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={128} placeholder="At least 8 characters" required /></Field>
            </FieldGroup>
            <Button className="auth-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? "Connecting..." : mode === "login" ? "Sign in" : "Create account"}<ArrowRight data-icon="inline-end" /></Button>
          </form>

          <p className="auth-switch">{mode === "login" ? "New to Moneva?" : "Already have an account?"}<button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setFormError(null); }}>{mode === "login" ? "Create account" : "Sign in"}</button></p>
          <p className="auth-data-note">This screen uses the FastAPI auth endpoints. Expense data is loaded from your account after sign-in.</p>
        </div>
      </section>
    </main>
  );
}
