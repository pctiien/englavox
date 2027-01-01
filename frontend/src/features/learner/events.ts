"use client";

import { ingestEventsApi } from "./api";
import { getCurrentLearnerId } from "./session";

/**
 * Best-effort product event tracking. Event properties must never contain transcripts,
 * audio URLs, email addresses or other personal data.
 */
export function trackEvent(name: string, properties: Record<string, unknown> = {}) {
  if (!getCurrentLearnerId()) return;
  void ingestEventsApi([
    {
      name,
      schema_version: 1,
      properties,
      occurred_at: new Date().toISOString(),
    },
  ]).catch(() => {
    /* analytics must never break the learning flow */
  });
}
