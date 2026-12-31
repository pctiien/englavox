import type {
  Account,
  HistoryItem,
  JobStatus,
  OrderResponse,
  OrderStatus,
} from "./types";
import type { RoleplayMessage, RoleplayScenario } from "./roleplay";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:8080";

// Access token lives in memory only (per spec §5). Refresh token is an HttpOnly cookie.
let accessToken: string | null = null;
let onAuthLost: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setOnAuthLost(cb: (() => void) | null) {
  onAuthLost = cb;
}

export class ApiError extends Error {
  status: number;
  payload: unknown;
  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "message" in data
        ? String((data as { message: unknown }).message)
        : null) ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}

// Single-flight refresh shared across concurrent callers (the refresh jti is single-use).
// Auth mount also calls this via the exported helper so only ONE request is made.
let refreshInFlight: Promise<string | null> | null = null;

export function silentRefresh(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { access_token?: string };
        return data.access_token ?? null;
      } catch {
        return null;
      } finally {
        setTimeout(() => {
          refreshInFlight = null;
        }, 0);
      }
    })();
  }
  return refreshInFlight;
}

async function refresh(): Promise<boolean> {
  const token = await silentRefresh();
  if (token) {
    accessToken = token;
    return true;
  }
  return false;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  retry?: boolean;
  signal?: AbortSignal;
}

export async function apiFetch<T>(
  path: string,
  opts: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, formData, auth = true, retry = true } = opts;
  const headers: Record<string, string> = {};
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: payload,
    credentials: "include",
    signal: opts.signal,
  });

  if (res.status === 401 && auth && retry) {
    const ok = await refresh();
    if (ok) {
      return apiFetch<T>(path, { ...opts, retry: false });
    }
    onAuthLost?.();
  }
  return parse<T>(res);
}

// ---- Auth ----
export interface GoogleLoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  role: string;
}

export function googleLogin(idToken: string, deviceFingerprint: string) {
  return apiFetch<GoogleLoginResponse>("/api/v1/auth/google", {
    method: "POST",
    body: { idToken, deviceFingerprint },
    auth: false,
  });
}

export function logout() {
  return apiFetch<void>("/api/v1/auth/logout", { method: "POST" });
}

// ---- Account ----
export function getMe() {
  return apiFetch<Account>("/api/v1/me");
}

// ---- Speaking ----
export function submitAudio(params: {
  audio: Blob;
  filename: string;
  ieltsPart: string;
  question: string;
}) {
  const fd = new FormData();
  fd.append("ielts_part", params.ieltsPart);
  fd.append("question", params.question);
  fd.append("audio", params.audio, params.filename);
  return apiFetch<{ job_id: string; status: string }>("/api/v1/speaking/submit", {
    method: "POST",
    formData: fd,
  });
}

export function getStatus(jobId: string) {
  return apiFetch<JobStatus>(`/api/v1/speaking/status/${jobId}`);
}

/** Fetch the owner's recording as a Blob (needs the Bearer token). */
export async function getSubmissionAudio(jobId: string): Promise<Blob> {
  const res = await fetch(`${API_BASE}/api/v1/speaking/${jobId}/audio`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    credentials: "include",
  });
  if (!res.ok) throw new Error(`Audio request failed (${res.status})`);
  return res.blob();
}

export interface PhonemeScore {
  phone: string;
  ipa: string;
  score: number;
  ok: boolean;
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

export function startPronunciationCheck(word: string, audio: Blob, filename = "word.webm") {
  const fd = new FormData();
  fd.append("word", word);
  fd.append("audio", audio, filename);
  return apiFetch<{ check_id: string; status: string }>("/api/v1/speaking/pronunciation-check", {
    method: "POST",
    formData: fd,
  });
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

export function getHistory() {
  return apiFetch<HistoryItem[]>("/api/v1/speaking/history");
}

// ---- Roleplay ----
export interface RoleplayReplyResponse {
  reply: string;
  daily_limit?: number | null;
  remaining_today?: number | null;
}

export function getRoleplayScenarios(signal?: AbortSignal) {
  return apiFetch<RoleplayScenario[]>("/api/v1/roleplay/scenarios", { signal });
}

export function getRoleplayReply(
  scenarioId: string,
  messages: RoleplayMessage[],
  level: string,
  signal?: AbortSignal
) {
  return apiFetch<RoleplayReplyResponse>("/api/v1/roleplay/reply", {
    method: "POST",
    body: { scenario_id: scenarioId, messages, level },
    signal,
  });
}

// ---- Payments ----
export function createOrder(packageCode: string) {
  return apiFetch<OrderResponse>(
    `/api/v1/payments/create-order?package_code=${encodeURIComponent(packageCode)}`,
    { method: "POST" }
  );
}

export function getOrderStatus(orderCode: string | number) {
  return apiFetch<OrderStatus>(`/api/v1/payments/orders/${orderCode}/status`);
}

export function getPackages() {
  return apiFetch<import("./types").PackageInfo[]>("/api/v1/payments/packages");
}

export function getPaymentHistory() {
  return apiFetch<import("./types").PaymentHistoryItem[]>("/api/v1/payments/history");
}

export function getDiscounts() {
  return apiFetch<import("./types").DiscountInfo[]>("/api/v1/admin/discounts");
}

export function createDiscount(body: Record<string, unknown>) {
  return apiFetch<import("./types").DiscountInfo>("/api/v1/admin/discounts", {
    method: "POST",
    body,
  });
}

export function updateDiscount(id: string, body: Record<string, unknown>) {
  return apiFetch<import("./types").DiscountInfo>(`/api/v1/admin/discounts/${id}`, {
    method: "PUT",
    body,
  });
}

export function toggleDiscount(id: string, enabled: boolean) {
  return apiFetch<import("./types").DiscountInfo>(
    `/api/v1/admin/discounts/${id}/toggle?enabled=${enabled}`,
    { method: "POST" }
  );
}

export function deleteDiscount(id: string) {
  return apiFetch<void>(`/api/v1/admin/discounts/${id}`, { method: "DELETE" });
}
