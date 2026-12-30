"use client";

/**
 * Lightweight spaced-repetition state for the Flashcard review page.
 * Vocabulary entries remain in `vocab_entries` (localStorage); this module only
 * stores review metadata keyed by entry id.
 */
export interface FlashcardReview {
  known: number;
  again: number;
  streak: number;
  lastReviewedAt: number;
  dueAt: number;
}

const KEY = "vocab_flashcard_reviews_v1";
const DAY = 86_400_000;

function read(): Record<string, FlashcardReview> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, FlashcardReview>) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function loadFlashcardReviews(): Record<string, FlashcardReview> {
  return read();
}

export function markFlashcard(entryId: string, known: boolean): FlashcardReview {
  const all = read();
  const now = Date.now();
  const prev = all[entryId] ?? { known: 0, again: 0, streak: 0, lastReviewedAt: 0, dueAt: 0 };
  const streak = known ? prev.streak + 1 : 0;
  const intervalDays = known ? (streak >= 3 ? 7 : 3) : 1;
  const next: FlashcardReview = {
    known: prev.known + (known ? 1 : 0),
    again: prev.again + (known ? 0 : 1),
    streak,
    lastReviewedAt: now,
    dueAt: now + intervalDays * DAY,
  };
  all[entryId] = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* ignore quota/privacy errors */
  }
  return next;
}

export function isDue(review: FlashcardReview | undefined, now = Date.now()): boolean {
  return !review || review.dueAt <= now;
}
