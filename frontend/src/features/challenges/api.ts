import { apiRequest } from "@/lib/api-client";

export type NoSpendResult = "no_spend" | "spent";
export type NoSpendCheckIn = { id: number; checkin_date: string; result: NoSpendResult };
export type NoSpendChallenge = {
  id: number;
  duration_days: 3 | 7 | 14;
  category: string | null;
  start_date: string;
  end_date: string;
  status: "active" | "completed" | "cancelled";
  created_at: string;
  check_ins: NoSpendCheckIn[];
};

export const challengesApi = {
  list(token: string) {
    return apiRequest<NoSpendChallenge[]>("/challenges", {}, token);
  },
  create(token: string, durationDays: 3 | 7 | 14, category: string | null) {
    return apiRequest<NoSpendChallenge>("/challenges", { method: "POST", body: JSON.stringify({ duration_days: durationDays, category }) }, token);
  },
  checkIn(token: string, challengeId: number, checkinDate: string, result: NoSpendResult) {
    return apiRequest<NoSpendChallenge>(`/challenges/${challengeId}/check-ins`, { method: "POST", body: JSON.stringify({ checkin_date: checkinDate, result }) }, token);
  },
  end(token: string, challengeId: number) {
    return apiRequest<NoSpendChallenge>(`/challenges/${challengeId}/end`, { method: "POST" }, token);
  },
};
