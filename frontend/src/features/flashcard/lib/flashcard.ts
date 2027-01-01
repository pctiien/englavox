"use client";

/**
 * Lightweight spaced-repetition state for the Flashcard review page.
 * Vocabulary entries remain in `vocab_entries` (localStorage); this module only
 * stores review metadata keyed by entry id.
 */
import { reviewVocabEntryApi } from "@/features/learner/api";
import { trackEvent } from "@/features/learner/events";
import { isLearnerSyncActive } from "@/features/learner/session";
import { enqueueLearnerWrite } from "@/features/learner/writeQueue";

export interface FlashcardReview {
  known: number;
  again: number;
  streak: number;
  lastReviewedAt: number;
  dueAt: number;
}

const KEY = "vocab_flashcard_reviews_v1";
const DAILY_KEY = "vocab_flashcard_daily_v1";
const EXCLUDED_NOTEBOOKS_KEY = "vocab_flashcard_excluded_notebooks_v1";
const DAY = 86_400_000;
const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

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

/** Replace the cached review state after a server sync. */
export function saveFlashcardReviews(reviews: Record<string, FlashcardReview>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(reviews));
  } catch {
    /* ignore quota/privacy errors */
  }
}

export interface FlashcardDayProgress {
  key: string;
  label: string;
  count: number;
  isToday: boolean;
}

export interface FlashcardProgress {
  today: number;
  last7: number;
  streak: number;
  days: FlashcardDayProgress[];
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function readDaily(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    if (!parsed || typeof parsed !== "object") return {};
    const clean: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (Array.isArray(value)) clean[key] = value.filter((id) => typeof id === "string");
    }
    return clean;
  } catch {
    return {};
  }
}

/** Record that a distinct entry was practised today (known or review-again). */
function recordDailyPractice(entryId: string) {
  if (typeof window === "undefined") return;
  const daily = readDaily();
  const key = dateKey(new Date());
  const ids = new Set(daily[key] ?? []);
  if (ids.has(entryId)) return;
  ids.add(entryId);
  daily[key] = Array.from(ids);
  try {
    window.localStorage.setItem(DAILY_KEY, JSON.stringify(daily));
  } catch {
    /* ignore quota/privacy errors */
  }
}

/** Daily flashcard activity for the last 7 calendar days, plus today's streak. */
export function getFlashcardProgress(now = new Date()): FlashcardProgress {
  const daily = readDaily();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const days: FlashcardDayProgress[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(date.getDate() - offset);
    const key = dateKey(date);
    days.push({
      key,
      label: WEEKDAYS[date.getDay()],
      count: (daily[key] ?? []).length,
      isToday: offset === 0,
    });
  }
  const todayKey = dateKey(today);
  const last7 = days.reduce((sum, day) => sum + day.count, 0);
  let streak = 0;
  const cursor = new Date(today);
  while ((daily[dateKey(cursor)] ?? []).length > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    today: (daily[todayKey] ?? []).length,
    last7,
    streak,
    days,
  };
}

/** Notebook ids the learner explicitly excluded from Flashcard. */
export function loadExcludedNotebooks(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EXCLUDED_NOTEBOOKS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function saveExcludedNotebooks(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXCLUDED_NOTEBOOKS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    /* ignore quota/privacy errors */
  }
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
  if (isLearnerSyncActive()) {
    void enqueueLearnerWrite(() => reviewVocabEntryApi(entryId, known))
      .then((serverReview) => {
        const latest = read();
        if (!latest[entryId]) return;
        latest[entryId] = {
          known: serverReview.known,
          again: serverReview.again,
          streak: serverReview.streak,
          lastReviewedAt: Date.parse(serverReview.last_reviewed_at) || Date.now(),
          dueAt: Date.parse(serverReview.due_at) || Date.now(),
        };
        try {
          window.localStorage.setItem(KEY, JSON.stringify(latest));
        } catch {
          /* ignore quota/privacy errors */
        }
        trackEvent("flashcard_reviewed", { entry_id: entryId, known });
      })
      .catch(() => {
        /* the local cache remains usable; the next successful sync reconciles it */
      });
  }
  recordDailyPractice(entryId);
  return next;
}

export function isDue(review: FlashcardReview | undefined, now = Date.now()): boolean {
  return !review || review.dueAt <= now;
}
