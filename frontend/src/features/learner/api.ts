import { apiFetch } from "@/shared/api/client";

export interface ApiVocabNotebook {
  id: string;
  name: string;
  ai_suggested: boolean;
  client_ref: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiVocabEntry {
  id: string;
  notebook_id: string;
  phrase: string;
  meaning: string | null;
  ipa: string | null;
  source: string;
  question: string | null;
  client_ref: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiFlashcardReview {
  entry_id: string;
  known: number;
  again: number;
  streak: number;
  last_reviewed_at: string;
  due_at: string;
}

export interface ApiVocabularyState {
  notebooks: ApiVocabNotebook[];
  entries: ApiVocabEntry[];
  reviews: ApiFlashcardReview[];
}

export interface ApiMockQuestion {
  part: string;
  question: string;
  cue_card?: boolean | null;
}

export interface ApiMockAnswer {
  question: string;
  part: string;
  job_id: string | null;
}

export interface ApiMockSession {
  id: string;
  client_ref: string | null;
  mode: string;
  status: string;
  questions: ApiMockQuestion[];
  answers: ApiMockAnswer[];
  created_at: string;
  updated_at: string;
}

export interface ApiRoleplaySession {
  id: string;
  scenario_id: string;
  scenario_title: string | null;
  level: string | null;
  started_at: string;
  ended_at: string | null;
  message_count: number;
}

export interface ApiRoleplayMessage {
  id: number;
  role: string;
  content: string;
  seq: number;
  created_at: string;
}

export interface ApiRoleplaySessionDetail {
  session: ApiRoleplaySession;
  messages: ApiRoleplayMessage[];
}

export interface ApiLegacyNotebook {
  client_id: string;
  name: string;
  ai_suggested: boolean;
  created_at: string;
}

export interface ApiLegacyEntry {
  client_id: string;
  client_notebook_id: string;
  phrase: string;
  meaning: string | null;
  ipa: string | null;
  source: string;
  question: string | null;
  created_at: string;
}

export interface ApiLegacyReview {
  client_entry_id: string;
  known: number;
  again: number;
  streak: number;
  last_reviewed_at: string;
  due_at: string;
}

export interface ApiLegacyImportPayload {
  vocabulary: {
    notebooks: ApiLegacyNotebook[];
    entries: ApiLegacyEntry[];
    reviews: ApiLegacyReview[];
  };
  mock_sessions: Array<{
    client_ref: string;
    mode: string;
    status: string;
    questions: ApiMockQuestion[];
    answers: ApiMockAnswer[];
    created_at: string;
  }>;
}

export interface ApiLegacyImportResponse {
  notebooks_imported: number;
  entries_imported: number;
  reviews_imported: number;
  mock_sessions_imported: number;
  skipped: number;
}

export interface ApiLearningEvent {
  name: string;
  schema_version: number;
  properties: Record<string, unknown>;
  occurred_at: string;
}

export async function fetchVocabularyState(): Promise<ApiVocabularyState> {
  return apiFetch<ApiVocabularyState>("/api/v1/learner/vocabulary");
}

export interface OneFix {
  source_job_id: string;
  has_fix: boolean;
  mistake_id: string | null;
  type: "pronunciation" | "grammar" | "vocabulary" | null;
  title: string | null;
  why: string | null;
  occurrences: number;
  evidence: Record<string, unknown>;
  source_question: string | null;
  source_part: string | null;
}

export interface ApiMistake {
  id: string;
  type: "pronunciation" | "grammar" | "vocabulary";
  title: string;
  explanation: string | null;
  status: "open" | "resolved" | "ignored";
  source_job_id: string;
  source_question: string;
  source_part: string;
  evidence: Record<string, unknown>;
  occurrences: number;
  first_seen_at: string;
  last_seen_at: string;
  resolved_at: string | null;
  ignored_at: string | null;
}

export interface ApiMistakeCounts {
  total: number;
  open: number;
  resolved: number;
  ignored: number;
}

export interface ApiMistakeList {
  items: ApiMistake[];
  counts: ApiMistakeCounts;
}

export interface ApiSrsNextIntervals {
  again: number;
  hard: number;
  good: number;
  easy: number;
}

export interface ApiSrsCard {
  card_type: "mistake" | "phrase";
  card_id: string;
  title: string;
  detail: string | null;
  ipa: string | null;
  origin: string | null;
  source_job_id: string | null;
  source_question: string | null;
  source_part: string | null;
  evidence: Record<string, unknown>;
  occurrences: number;
  is_new: boolean;
  state: "new" | "review";
  due_at: string | null;
  last_reviewed_at: string | null;
  difficulty: number | null;
  stability: number | null;
  reps: number;
  lapses: number;
  next_intervals: ApiSrsNextIntervals;
}

export interface ApiSrsQueueCounts {
  due: number;
  total: number;
  new_cards: number;
  mistakes: number;
  phrases: number;
  due_mistakes: number;
  due_phrases: number;
}

export interface ApiSrsQueue {
  items: ApiSrsCard[];
  counts: ApiSrsQueueCounts;
  generated_at: string;
  scheduler: string;
  desired_retention: number;
}

export interface ApiSrsReview {
  card_type: "mistake" | "phrase";
  card_id: string;
  rating: number;
  previous_difficulty: number | null;
  previous_stability: number | null;
  difficulty: number;
  stability: number;
  reps: number;
  lapses: number;
  next_interval_days: number;
  due_at: string;
  reviewed_at: string;
  scheduler: string;
  first_review: boolean;
}

export function getOneFix(sourceJobId: string) {
  return apiFetch<OneFix>(
    `/api/v1/learner/mistakes/one-fix?source_job_id=${encodeURIComponent(sourceJobId)}`
  );
}

export function listMistakes(params: {
  type?: string;
  status?: string;
  from?: string;
  to?: string;
} = {}) {
  const query = new URLSearchParams();
  if (params.type) query.set("type", params.type);
  if (params.status) query.set("status", params.status);
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  const suffix = query.toString();
  return apiFetch<ApiMistakeList>(`/api/v1/learner/mistakes${suffix ? `?${suffix}` : ""}`);
}

export function updateMistakeStatusApi(
  mistakeId: string,
  status: "open" | "resolved" | "ignored"
) {
  return apiFetch<ApiMistake>(
    `/api/v1/learner/mistakes/${encodeURIComponent(mistakeId)}`,
    { method: "PATCH", body: { status } }
  );
}

export function getSrsQueue(params: {
  source?: "all" | "mistakes" | "phrases";
  mode?: "due" | "all";
  limit?: number;
} = {}) {
  const query = new URLSearchParams();
  if (params.source) query.set("source", params.source);
  if (params.mode) query.set("mode", params.mode);
  if (params.limit) query.set("limit", String(params.limit));
  const suffix = query.toString();
  return apiFetch<ApiSrsQueue>(`/api/v1/learner/srs/due${suffix ? `?${suffix}` : ""}`);
}

export function reviewSrsCardApi(input: {
  card_type: "mistake" | "phrase";
  card_id: string;
  rating: 1 | 2 | 3 | 4;
}) {
  return apiFetch<ApiSrsReview>("/api/v1/learner/srs/reviews", {
    method: "POST",
    body: input,
  });
}

export interface ApiDrillOption {
  id: string;
  text: string;
}

export interface ApiDrillQuestion {
  id: string;
  kind: string;
  prompt: string;
  context: string | null;
  highlight: string | null;
  options: ApiDrillOption[];
  correct_option_id: string | null;
  explanation: string | null;
  answer: string | null;
  placeholder: string | null;
}

export interface ApiDrillMinimalPair {
  target: string;
  distractor: string;
  target_ipa: string;
  distractor_ipa: string;
}

export interface ApiDrillLongShadowing {
  text: string;
  source: "sample_answer" | "source_transcript";
}

export interface ApiDrillPronunciation {
  original_word: string;
  word: string;
  ipa: string | null;
  score: number | null;
  issue: string | null;
  minimal_pair: ApiDrillMinimalPair | null;
  chunk: string | null;
  source_excerpt: string | null;
  long_shadowing: ApiDrillLongShadowing | null;
}

export interface ApiPracticeDrill {
  mistake_id: string;
  type: "pronunciation" | "grammar" | "vocabulary";
  set: "A" | "B";
  title: string;
  explanation: string | null;
  source_job_id: string;
  source_question: string;
  source_part: string;
  occurrences: number;
  available: boolean;
  unavailable_reason: string | null;
  pronunciation: ApiDrillPronunciation | null;
  questions: ApiDrillQuestion[];
  next_set: "A" | "B" | null;
}

export function getPracticeDrill(mistakeId: string, set: "A" | "B" = "A") {
  return apiFetch<ApiPracticeDrill>(
    `/api/v1/learner/practice-drills/${encodeURIComponent(mistakeId)}?set=${set}`
  );
}

export async function createVocabNotebookApi(input: {
  id: string;
  name: string;
  ai_suggested: boolean;
}): Promise<ApiVocabNotebook> {
  return apiFetch<ApiVocabNotebook>("/api/v1/learner/vocabulary/notebooks", {
    method: "POST",
    body: input,
  });
}

export async function deleteVocabNotebookApi(id: string): Promise<void> {
  await apiFetch<unknown>(`/api/v1/learner/vocabulary/notebooks/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function createVocabEntryApi(input: {
  id: string;
  notebook_id: string;
  phrase: string;
  meaning?: string;
  ipa?: string;
  source?: string;
  question?: string;
}): Promise<ApiVocabEntry> {
  return apiFetch<ApiVocabEntry>("/api/v1/learner/vocabulary/entries", {
    method: "POST",
    body: {
      id: input.id,
      notebook_id: input.notebook_id,
      phrase: input.phrase,
      meaning: input.meaning ?? null,
      ipa: input.ipa ?? null,
      source: input.source ?? "manual",
      question: input.question ?? null,
    },
  });
}

export async function deleteVocabEntryApi(id: string): Promise<void> {
  await apiFetch<unknown>(`/api/v1/learner/vocabulary/entries/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function reviewVocabEntryApi(id: string, known: boolean): Promise<ApiFlashcardReview> {
  return apiFetch<ApiFlashcardReview>(
    `/api/v1/learner/vocabulary/entries/${encodeURIComponent(id)}/review`,
    { method: "PUT", body: { known } }
  );
}

export async function listMockSessionsApi(): Promise<ApiMockSession[]> {
  return apiFetch<ApiMockSession[]>("/api/v1/learner/mock-sessions");
}

export async function getMockSessionApi(sessionId: string): Promise<ApiMockSession> {
  return apiFetch<ApiMockSession>(
    `/api/v1/learner/mock-sessions/${encodeURIComponent(sessionId)}`
  );
}

export async function deleteMockSessionApi(sessionId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/learner/mock-sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
}

export async function saveMockSessionApi(payload: {
  client_ref: string;
  mode: string;
  status: string;
  questions: ApiMockQuestion[];
  answers: ApiMockAnswer[];
  created_at: string;
}): Promise<ApiMockSession> {
  return apiFetch<ApiMockSession>("/api/v1/learner/mock-sessions", {
    method: "POST",
    body: payload,
  });
}

export async function createRoleplaySessionApi(input: {
  scenario_id: string;
  scenario_title: string;
  level: string;
  opening_message: string;
}): Promise<ApiRoleplaySession> {
  return apiFetch<ApiRoleplaySession>("/api/v1/learner/roleplay/sessions", {
    method: "POST",
    body: input,
  });
}

export async function appendRoleplayMessageApi(
  sessionId: string,
  role: "user" | "assistant",
  content: string
): Promise<ApiRoleplayMessage> {
  return apiFetch<ApiRoleplayMessage>(
    `/api/v1/learner/roleplay/sessions/${encodeURIComponent(sessionId)}/messages`,
    { method: "POST", body: { role, content } }
  );
}

export async function listRoleplaySessionsApi(): Promise<ApiRoleplaySession[]> {
  return apiFetch<ApiRoleplaySession[]>("/api/v1/learner/roleplay/sessions");
}

export async function getRoleplaySessionApi(sessionId: string): Promise<ApiRoleplaySessionDetail> {
  return apiFetch<ApiRoleplaySessionDetail>(
    `/api/v1/learner/roleplay/sessions/${encodeURIComponent(sessionId)}`
  );
}

export async function reopenRoleplaySessionApi(sessionId: string): Promise<ApiRoleplaySessionDetail> {
  return apiFetch<ApiRoleplaySessionDetail>(
    `/api/v1/learner/roleplay/sessions/${encodeURIComponent(sessionId)}/reopen`,
    { method: "POST" }
  );
}

export async function deleteRoleplaySessionApi(sessionId: string): Promise<void> {
  return apiFetch<void>(`/api/v1/learner/roleplay/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
}

export async function endRoleplaySessionApi(sessionId: string): Promise<ApiRoleplaySession> {
  return apiFetch<ApiRoleplaySession>(
    `/api/v1/learner/roleplay/sessions/${encodeURIComponent(sessionId)}/end`,
    { method: "POST" }
  );
}

export async function importLegacyApi(payload: ApiLegacyImportPayload): Promise<ApiLegacyImportResponse> {
  return apiFetch<ApiLegacyImportResponse>("/api/v1/learner/import", {
    method: "POST",
    body: payload,
  });
}

export async function ingestEventsApi(events: ApiLearningEvent[]): Promise<{ accepted: number }> {
  return apiFetch<{ accepted: number }>("/api/v1/learner/events", {
    method: "POST",
    body: { events },
  });
}
