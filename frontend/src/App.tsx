import { useCallback, useEffect, useState } from "react";

import { AuthScreen } from "@/features/auth/auth-screen";
import { authApi } from "@/features/auth/api";
import type { TokenResponse, User } from "@/features/auth/types";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { ApiError } from "@/lib/api-client";
import "@/styles/dashboard.css";

const tokenStorageKey = "moneva-access-token";

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(tokenStorageKey));
  const [user, setUser] = useState<User | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(Boolean(sessionStorage.getItem(tokenStorageKey)));
  const [authError, setAuthError] = useState<string | null>(null);

  const signOut = useCallback(() => {
    sessionStorage.removeItem(tokenStorageKey);
    setToken(null);
    setUser(null);
    setAuthError(null);
  }, []);

  const expireSession = useCallback(() => {
    signOut();
    setAuthError("Your session expired. Sign in again to access your expenses.");
  }, [signOut]);

  useEffect(() => {
    if (!token) return;
    let isCurrent = true;
    authApi.me(token).then((currentUser) => {
      if (isCurrent) { setUser(currentUser); setAuthError(null); }
    }).catch((loadError: unknown) => {
      if (!isCurrent) return;
      if (loadError instanceof ApiError && loadError.status === 401) expireSession();
      else setAuthError(loadError instanceof Error ? loadError.message : "Could not verify your session.");
    }).finally(() => { if (isCurrent) setIsCheckingSession(false); });
    return () => { isCurrent = false; };
  }, [token, expireSession]);

  async function handleAuthenticated(session: TokenResponse) {
    sessionStorage.setItem(tokenStorageKey, session.access_token);
    setAuthError(null);
    setToken(session.access_token);
    setIsCheckingSession(true);
  }

  if (isCheckingSession) return <main className="session-loading"><div className="session-loading-mark" /><p>Connecting to your account...</p></main>;
  if (token && user) return <DashboardPage token={token} user={user} onUserUpdated={setUser} onSignOut={signOut} onSessionExpired={expireSession} />;
  return <AuthScreen error={authError} onAuthenticated={handleAuthenticated} />;
}

export default App;
