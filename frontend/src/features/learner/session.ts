"use client";

import { getAccessToken } from "@/shared/api/client";

export const LEARNER_SYNC_OWNER_KEY = "englavox_learner_sync_owner_v1";

/** Read the JWT subject (the authenticated user id). Used only for local cache scoping. */
export function getUserIdFromToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { sub?: unknown };
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export function getCurrentLearnerId(): string | null {
  return getUserIdFromToken(getAccessToken());
}

export function readLearnerSyncOwner(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LEARNER_SYNC_OWNER_KEY);
  } catch {
    return null;
  }
}

export function writeLearnerSyncOwner(userId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEARNER_SYNC_OWNER_KEY, userId);
  } catch {
    /* storage may be unavailable */
  }
}

export function isLearnerSyncActive(): boolean {
  const userId = getCurrentLearnerId();
  return Boolean(userId) && readLearnerSyncOwner() === userId;
}
