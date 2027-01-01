import { apiFetch } from "@/shared/api/client";
import type { Account } from "@/shared/types";

export interface GoogleLoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  role: string;
}

export function googleLogin(idToken: string, deviceFingerprint: string) {
  return apiFetch<GoogleLoginResponse>("/api/v1/auth/google", {
    method: "POST",
    body: { idToken, deviceFingerprint },
    auth: false,
  });
}

export function logout() {
  return apiFetch<void>("/api/v1/auth/logout", { method: "POST" });
}

export function getMe() {
  return apiFetch<Account>("/api/v1/me");
}
