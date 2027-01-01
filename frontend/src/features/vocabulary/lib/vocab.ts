"use client";

/**
 * Vocabulary notebooks — persisted in localStorage for v1.
 *
 *   vocab_notebooks : [{ id, name, aiSuggested, createdAt }]
 *   vocab_entries   : [{ id, notebookId, phrase, meaning, source, question, createdAt }]
 *
 * Legacy `saved_phrases` (text, meaning, savedAt) is migrated into a default
 * notebook named "Đã lưu" on first load.
 */

import {
  createVocabEntryApi,
  createVocabNotebookApi,
  deleteVocabEntryApi,
  deleteVocabNotebookApi,
} from "@/features/learner/api";
import { trackEvent } from "@/features/learner/events";
import { isLearnerSyncActive } from "@/features/learner/session";
import { enqueueLearnerWrite } from "@/features/learner/writeQueue";

export type VocabSource = "corrected" | "upgraded" | "manual";

export interface VocabNotebook {
  id: string;
  name: string;
  /** True when the notebook was first suggested by AI (badge in the UI). */
  aiSuggested?: boolean;
  createdAt: number;
}

export interface VocabEntry {
  id: string;
  notebookId: string;
  phrase: string;
  meaning?: string;
  /** IPA transcription of the phrase when known (saved from the grading screen). */
  ipa?: string;
  source?: VocabSource;
  question?: string;
  createdAt: number;
}

const NOTEBOOKS_KEY = "vocab_notebooks";
const ENTRIES_KEY = "vocab_entries";
const LEGACY_KEY = "saved_phrases";

function uid(_prefix: string) {
  if (typeof crypto !== "undefined") {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0;
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota/privacy errors */
  }
}

export function loadNotebooks(): VocabNotebook[] {
  const list = readJson<VocabNotebook[]>(NOTEBOOKS_KEY);
  return Array.isArray(list) ? list : [];
}

export function saveNotebooks(list: VocabNotebook[]) {
  writeJson(NOTEBOOKS_KEY, list);
}

export function loadEntries(): VocabEntry[] {
  const list = readJson<VocabEntry[]>(ENTRIES_KEY);
  return Array.isArray(list) ? list : [];
}

export function saveEntries(list: VocabEntry[]) {
  writeJson(ENTRIES_KEY, list);
}

/** Run the legacy→notebook migration once. Returns { notebooks, entries }. */
export function loadVocabWithMigration(): { notebooks: VocabNotebook[]; entries: VocabEntry[] } {
  let notebooks = loadNotebooks();
  let entries = loadEntries();
  const legacy = readJson<{ text: string; meaning?: string; savedAt?: number }[]>(LEGACY_KEY);
  if (Array.isArray(legacy) && legacy.length) {
    // Ensure a default notebook exists.
    let def = notebooks.find((n) => n.name === "Đã lưu");
    if (!def) {
      def = { id: uid("nb"), name: "Đã lưu", createdAt: Date.now() };
      notebooks = [...notebooks, def];
    }
    const migrated: VocabEntry[] = legacy
      .filter((l) => l && l.text)
      .map((l) => ({
        id: uid("ve"),
        notebookId: def!.id,
        phrase: l.text,
        meaning: l.meaning,
        source: "manual" as VocabSource,
        createdAt: l.savedAt ?? Date.now(),
      }));
    // Avoid duplicates already migrated.
    const existing = new Set(entries.map((e) => `${e.notebookId}::${e.phrase}`));
    const fresh = migrated.filter((m) => !existing.has(`${m.notebookId}::${m.phrase}`));
    entries = [...entries, ...fresh];
    saveNotebooks(notebooks);
    saveEntries(entries);
    writeJson(LEGACY_KEY, []);
  }
  return { notebooks, entries };
}

export function createNotebook(name: string, aiSuggested = false): VocabNotebook {
  const n: VocabNotebook = { id: uid("nb"), name: name.trim(), aiSuggested, createdAt: Date.now() };
  const notebooks = [...loadNotebooks(), n];
  saveNotebooks(notebooks);
  if (isLearnerSyncActive()) {
    void enqueueLearnerWrite(() =>
      createVocabNotebookApi({ id: n.id, name: n.name, ai_suggested: aiSuggested })
    )
      .then(() => trackEvent("vocab_notebook_created", { notebook_id: n.id }))
      .catch(() => {
        /* the local cache remains usable; the next successful sync reconciles it */
      });
  }
  return n;
}

export function addEntry(entry: Omit<VocabEntry, "id" | "createdAt">): VocabEntry {
  const e: VocabEntry = { ...entry, id: uid("ve"), createdAt: Date.now() };
  const entries = [...loadEntries(), e];
  saveEntries(entries);
  if (isLearnerSyncActive()) {
    void enqueueLearnerWrite(() =>
      createVocabEntryApi({
        id: e.id,
        notebook_id: e.notebookId,
        phrase: e.phrase,
        meaning: e.meaning,
        ipa: e.ipa,
        source: e.source,
        question: e.question,
      })
    )
      .then(() => trackEvent("vocab_entry_added", { notebook_id: e.notebookId, source: e.source }))
      .catch(() => {
        /* the local cache remains usable; the next successful sync reconciles it */
      });
  }
  return e;
}

export function removeEntry(id: string) {
  saveEntries(loadEntries().filter((e) => e.id !== id));
  if (isLearnerSyncActive()) {
    void enqueueLearnerWrite(() => deleteVocabEntryApi(id))
      .then(() => trackEvent("vocab_entry_deleted", { entry_id: id }))
      .catch(() => {
        /* the local cache remains usable; the next successful sync reconciles it */
      });
  }
}

export function removeNotebook(id: string) {
  saveNotebooks(loadNotebooks().filter((n) => n.id !== id));
  saveEntries(loadEntries().filter((e) => e.notebookId !== id));
  if (isLearnerSyncActive()) {
    void enqueueLearnerWrite(() => deleteVocabNotebookApi(id))
      .then(() => trackEvent("vocab_notebook_deleted", { notebook_id: id }))
      .catch(() => {
        /* the local cache remains usable; the next successful sync reconciles it */
      });
  }
}

/** A phrase is "saved" if any entry has the same phrase (case-insensitive). */
export function phraseSaved(entries: VocabEntry[], phrase: string) {
  const p = phrase.trim().toLowerCase();
  return entries.some((e) => e.phrase.trim().toLowerCase() === p);
}

// ---- AI-style notebook suggestion (deterministic heuristic for v1) ----------

interface SuggestionRule {
  test: RegExp;
  name: string;
}

const SUGGESTION_RULES: SuggestionRule[] = [
  { test: /\b(friend|people|relationship|family|social|colleague|neighbour)\b/i, name: "Make friends & social" },
  { test: /\b(study|studying|school|student|teacher|learn|learning|course|work|job|career|office)\b/i, name: "Work & study" },
  { test: /\b(home|house|hometown|city|country|live|living|apartment|room|place)\b/i, name: "Hometown & home" },
  { test: /\b(music|song|listen|festival|concert|art|movie|film|book|reading)\b/i, name: "Music & hobbies" },
  { test: /\b(food|eat|eating|meal|cook|restaurant|dish|taste)\b/i, name: "Food & cooking" },
  { test: /\b(travel|trip|holiday|vacation|journey|beach|tourist)\b/i, name: "Travel & holidays" },
  { test: /\b(on top of that|in addition|however|because|although|therefore|moreover|firstly|finally)\b/i, name: "Linking words" },
  { test: /\b(think|believe|opinion|seem|feel|sure|probably|maybe)\b/i, name: "Opinion & feeling" },
];

/**
 * Suggest the most suitable existing notebook, plus a name for a new notebook
 * when none matches. Deterministic (based on the phrase text) for v1 so it is
 * instant and needs no LLM call.
 */
export function suggestNotebook(
  phrase: string,
  notebooks: VocabNotebook[]
): { notebookId?: VocabNotebook["id"]; suggestedName?: string; aiSuggestedId?: string } {
  for (const rule of SUGGESTION_RULES) {
    if (rule.test.test(phrase)) {
      const hit = notebooks.find(
        (n) => n.name.toLowerCase() === rule.name.toLowerCase()
      );
      if (hit) {
        return { notebookId: hit.id, aiSuggestedId: hit.id, suggestedName: rule.name };
      }
      return { suggestedName: rule.name };
    }
  }
  // generic fallback
  const generic = "My phrases";
  return { suggestedName: generic };
}
