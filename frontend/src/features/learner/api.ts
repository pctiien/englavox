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
