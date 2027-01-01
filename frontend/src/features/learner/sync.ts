"use client";

import {
  loadVocabWithMigration,
  saveEntries,
  saveNotebooks,
  type VocabEntry,
  type VocabNotebook,
  type VocabSource,
} from "@/features/vocabulary/lib/vocab";
import {
  loadFlashcardReviews,
  saveFlashcardReviews,
  type FlashcardReview,
} from "@/features/flashcard/lib/flashcard";
import { listMockSessions } from "@/features/mock/lib/mock";
import {
  fetchVocabularyState,
  importLegacyApi,
  type ApiLegacyImportPayload,
  type ApiVocabularyState,
} from "./api";
import { getCurrentLearnerId, readLearnerSyncOwner, writeLearnerSyncOwner } from "./session";
import { trackEvent } from "./events";

const LEARNING_CACHE_KEYS = [
  "vocab_notebooks",
  "vocab_entries",
  "saved_phrases",
  "vocab_flashcard_reviews_v1",
  "vocab_flashcard_daily_v1",
  "vocab_flashcard_excluded_notebooks_v1",
  "mock_sessions",
  "forecast_pinned_topics",
  "forecast_done_topics",
  "forecast_done_questions",
];

function toIso(milliseconds: number | undefined): string {
  if (typeof milliseconds === "number" && Number.isFinite(milliseconds)) {
    return new Date(milliseconds).toISOString();
  }
  return new Date().toISOString();
}

function toMs(iso: string | null | undefined): number {
  if (!iso) return Date.now();
  const value = Date.parse(iso);
  return Number.isFinite(value) ? value : Date.now();
}

function clearLearningCache() {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEARNING_CACHE_KEYS) window.localStorage.removeItem(key);
  } catch {
    /* storage may be unavailable */
  }
}

function buildLegacyPayload(): ApiLegacyImportPayload {
  const { notebooks, entries } = loadVocabWithMigration();
  const reviews = loadFlashcardReviews();
  const entryIds = new Set(entries.map((entry) => entry.id));
  const mockSessions = listMockSessions();
  return {
    vocabulary: {
      notebooks: notebooks.map((notebook) => ({
        client_id: notebook.id,
        name: notebook.name,
        ai_suggested: Boolean(notebook.aiSuggested),
        created_at: toIso(notebook.createdAt),
      })),
      entries: entries.map((entry) => ({
        client_id: entry.id,
        client_notebook_id: entry.notebookId,
        phrase: entry.phrase,
        meaning: entry.meaning ?? null,
        ipa: entry.ipa ?? null,
        source: entry.source ?? "manual",
        question: entry.question ?? null,
        created_at: toIso(entry.createdAt),
      })),
      reviews: Object.entries(reviews)
        .filter(([entryId]) => entryIds.has(entryId))
        .map(([entryId, review]) => ({
          client_entry_id: entryId,
          known: review.known,
          again: review.again,
          streak: review.streak,
          last_reviewed_at: toIso(review.lastReviewedAt),
          due_at: toIso(review.dueAt),
        })),
    },
    mock_sessions: mockSessions.map((session) => ({
      client_ref: session.id,
      mode: session.mode,
      status: session.status,
      questions: session.questions.map((question) => ({
        part: question.part,
        question: question.question,
        cue_card: question.cueCard ?? null,
      })),
      answers: session.answers.map((answer) => ({
        question: answer.question,
        part: answer.part,
        job_id: answer.jobId ?? null,
      })),
      created_at: toIso(session.createdAt),
    })),
  };
}

function hasLegacyData(payload: ApiLegacyImportPayload): boolean {
  return (
    payload.vocabulary.notebooks.length > 0 ||
    payload.vocabulary.entries.length > 0 ||
    payload.vocabulary.reviews.length > 0 ||
    payload.mock_sessions.length > 0
  );
}

function writeVocabularyCache(state: ApiVocabularyState) {
  const notebookIds = new Set(state.notebooks.map((notebook) => notebook.id));
  const notebooks: VocabNotebook[] = state.notebooks.map((notebook) => ({
    id: notebook.id,
    name: notebook.name,
    aiSuggested: Boolean(notebook.ai_suggested),
    createdAt: toMs(notebook.created_at),
  }));
  const entries: VocabEntry[] = state.entries
    .filter((entry) => notebookIds.has(entry.notebook_id))
    .map((entry) => ({
      id: entry.id,
      notebookId: entry.notebook_id,
      phrase: entry.phrase,
      meaning: entry.meaning ?? undefined,
      ipa: entry.ipa ?? undefined,
      source:
        entry.source === "corrected" || entry.source === "upgraded"
          ? (entry.source as VocabSource)
          : "manual",
      question: entry.question ?? undefined,
      createdAt: toMs(entry.created_at),
    }));
  const entryIds = new Set(entries.map((entry) => entry.id));
  const reviews: Record<string, FlashcardReview> = {};
  for (const review of state.reviews) {
    if (!entryIds.has(review.entry_id)) continue;
    reviews[review.entry_id] = {
      known: review.known,
      again: review.again,
      streak: review.streak,
      lastReviewedAt: toMs(review.last_reviewed_at),
      dueAt: toMs(review.due_at),
    };
  }
  saveNotebooks(notebooks);
  saveEntries(entries);
  saveFlashcardReviews(reviews);
}

async function syncNow() {
  const userId = getCurrentLearnerId();
  if (!userId || typeof window === "undefined") return;
  const owner = readLearnerSyncOwner();

  if (owner && owner !== userId) {
    // Never import the previous browser user's data into the new account.
    clearLearningCache();
    writeLearnerSyncOwner(userId);
  } else if (!owner) {
    const payload = buildLegacyPayload();
    if (hasLegacyData(payload)) {
      const result = await importLegacyApi(payload);
      trackEvent("legacy_import_completed", {
        notebooks: result.notebooks_imported,
        entries: result.entries_imported,
        reviews: result.reviews_imported,
        mock_sessions: result.mock_sessions_imported,
        skipped: result.skipped,
      });
    }
    writeLearnerSyncOwner(userId);
  }

  const state = await fetchVocabularyState();
  if (getCurrentLearnerId() !== userId) return;
  writeVocabularyCache(state);
  writeLearnerSyncOwner(userId);
}

let inFlight: Promise<void> | null = null;

/** Pull the server learner state into the local cache and import legacy local data once. */
export function syncLearnerData(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (inFlight) return inFlight;
  inFlight = syncNow().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
