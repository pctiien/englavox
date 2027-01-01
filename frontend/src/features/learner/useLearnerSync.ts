"use client";

import { useEffect, useState } from "react";
import { syncLearnerData } from "./sync";
import { getUserIdFromToken } from "./session";

/**
 * Gates the protected shell until the first learner sync finishes. If sync fails, the app
 * still opens with the local cache; the next mount retries.
 */
export function useLearnerSync(token: string | null) {
  const userId = getUserIdFromToken(token);
  const [syncedFor, setSyncedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void syncLearnerData()
      .catch(() => {
        /* keep the local cache usable when the sync endpoint is unavailable */
      })
      .finally(() => {
        if (!cancelled) setSyncedFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return { userId, ready: Boolean(userId) && syncedFor === userId };
}
