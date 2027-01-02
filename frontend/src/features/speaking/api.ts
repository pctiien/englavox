import { apiFetch, apiFetchBlob } from "@/shared/api/client";
import type { HistoryItem, JobStatus } from "@/shared/types";

export function submitAudio(params: {
  audio: Blob;
  filename: string;
  ieltsPart: string;
  question: string;
  retrySourceJobId?: string | null;
  retryFixId?: string | null;
}) {
  const fd = new FormData();
  fd.append("ielts_part", params.ieltsPart);
  fd.append("question", params.question);
  fd.append("audio", params.audio, params.filename);
  if (params.retrySourceJobId) fd.append("retry_source_job_id", params.retrySourceJobId);
  if (params.retryFixId) fd.append("retry_fix_id", params.retryFixId);
  return apiFetch<{ job_id: string; status: string }>("/api/v1/speaking/submit", {
    method: "POST",
    formData: fd,
  });
}

export function getStatus(jobId: string) {
  return apiFetch<JobStatus>(`/api/v1/speaking/status/${jobId}`);
}

/** Fetch the owner's recording as a Blob (needs the Bearer token). */
export function getSubmissionAudio(jobId: string): Promise<Blob> {
  return apiFetchBlob(`/api/v1/speaking/${jobId}/audio`);
}

export interface PhonemeScore {
  phone: string;
  ipa: string;
  score: number;
  ok: boolean;
}

export interface PhrasePhoneme {
  phone: string;
  ipa: string;
  score: number;
  ok: boolean;
}

export interface PhraseWordResult {
  expected: string;
  heard: string | null;
  matched: boolean;
  expected_ipa: string;
  heard_ipa: string | null;
  phonemes: PhrasePhoneme[];
  score: number;
}

export interface PronunciationCheckResult {
  check_id?: string;
  status: "PENDING" | "COMPLETED" | "FAILED";
  result?: {
    score: number;
    phoneme_diff?: string;
    phonemes: PhonemeScore[];
    heard?: string[];
    ipa?: string;
    word?: string;
  };
  error?: string;
}

export interface PhrasePronunciationCheckResult {
  check_id?: string;
  status: "PENDING" | "COMPLETED" | "FAILED";
  result?: {
    text: string;
    transcript: string;
    word_match_score: number;
    matched_words: number;
    total_words: number;
    words: PhraseWordResult[];
    check_type: "phrase";
  };
  error?: string;
}

export function startPronunciationCheck(word: string, audio: Blob, filename = "word.webm") {
  const fd = new FormData();
  fd.append("word", word);
  fd.append("audio", audio, filename);
  return apiFetch<{ check_id: string; status: string }>("/api/v1/speaking/pronunciation-check", {
    method: "POST",
    formData: fd,
  });
}

export function startPhrasePronunciationCheck(text: string, audio: Blob, filename = "phrase.webm") {
  const fd = new FormData();
  fd.append("text", text);
  fd.append("audio", audio, filename);
  return apiFetch<{ check_id: string; status: string }>(
    "/api/v1/speaking/pronunciation-check/phrase",
    { method: "POST", formData: fd }
  );
}

/** Get IPA transcription for English text (via worker g2p). */
export function getIpaForText(text: string) {
  return apiFetch<{ text: string; ipa: string }>(
    `/api/v1/speaking/ipa?text=${encodeURIComponent(text)}`
  );
}

export function getPronunciationCheck(checkId: string) {
  return apiFetch<PronunciationCheckResult>(`/api/v1/speaking/pronunciation-check/${checkId}`);
}

export function getPhrasePronunciationCheck(checkId: string) {
  return apiFetch<PhrasePronunciationCheckResult>(
    `/api/v1/speaking/pronunciation-check/${checkId}`
  );
}

export function getHistory() {
  return apiFetch<HistoryItem[]>("/api/v1/speaking/history");
}

export interface SpeakingRecording {
  job_id: string;
  ielts_part: string;
  question: string;
  duration_seconds: number;
  created_at: string;
  size_bytes: number | null;
}

export function listRecordings() {
  return apiFetch<SpeakingRecording[]>("/api/v1/speaking/recordings");
}

export function deleteRecordingAudio(jobId: string) {
  return apiFetch<void>(
    `/api/v1/speaking/recordings/${encodeURIComponent(jobId)}/audio`,
    { method: "DELETE" }
  );
}
