import { apiRequest } from "@/lib/api-client";
import type { TokenResponse, User } from "./types";

export const authApi = {
  signup(email: string, password: string) {
    return apiRequest<User>("/auth/signup", { method: "POST", body: JSON.stringify({ email, password }) });
  },
  login(email: string, password: string) {
    const body = new URLSearchParams({ username: email, password });
    return apiRequest<TokenResponse>("/auth/login", { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
  },
  me(token: string) {
    return apiRequest<User>("/auth/me", {}, token);
  },
};
