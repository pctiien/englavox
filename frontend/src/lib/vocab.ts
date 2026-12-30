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

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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
  return n;
}

export function addEntry(entry: Omit<VocabEntry, "id" | "createdAt">): VocabEntry {
  const e: VocabEntry = { ...entry, id: uid("ve"), createdAt: Date.now() };
  const entries = [...loadEntries(), e];
  saveEntries(entries);
  return e;
}

export function removeEntry(id: string) {
  saveEntries(loadEntries().filter((e) => e.id !== id));
}

export function removeNotebook(id: string) {
  saveNotebooks(loadNotebooks().filter((n) => n.id !== id));
  saveEntries(loadEntries().filter((e) => e.notebookId !== id));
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
