import { apiRequest } from "@/lib/api-client";
import type { User } from "@/features/auth/types";

export const settingsApi = {
  updateProfile(token: string, displayName: string) {
    return apiRequest<User>("/auth/me/profile", { method: "PATCH", body: JSON.stringify({ display_name: displayName }) }, token);
  },
  uploadAvatar(token: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    return apiRequest<User>("/auth/me/avatar", { method: "PUT", body: form }, token);
  },
  changePassword(token: string, currentPassword: string, newPassword: string) {
    return apiRequest<void>("/auth/me/password", { method: "PATCH", body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }) }, token);
  },
};
