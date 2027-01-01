export type RoleplayRole = "assistant" | "user";

export interface RoleplayMessage {
  role: RoleplayRole;
  content: string;
}

export interface RoleplayScenario {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  level: string;
  levels: string[];
  opening: string;
  placeholder: string;
  hints: string[];
}

/** Number of recent conversation messages sent to the roleplay backend per request. */
export const ROLEPLAY_HISTORY_LIMIT = 24;

/** Number of recent transcript messages shown before the "older messages" control. */
export const ROLEPLAY_TRANSCRIPT_PAGE_SIZE = 8;

/** Speech synthesis rates offered for the EnglaVox voice. */
export const ROLEPLAY_SPEECH_RATES = [
  { value: 0.75, label: "0.75×", caption: "Chậm" },
  { value: 1, label: "1.0×", caption: "Chuẩn" },
  { value: 1.25, label: "1.25×", caption: "Nhanh" },
  { value: 1.5, label: "1.5×", caption: "Rất nhanh" },
] as const;

export const DEFAULT_ROLEPLAY_SPEECH_RATE = 1;

/** App-level grace period after the recognizer finalizes/speech ends. */
export const ROLEPLAY_VOICE_GRACE_MS = 1500;

/** Guard against tight onend/start loops from a misbehaving recognizer. */
export const ROLEPLAY_VOICE_MAX_EMPTY_ENDS = 4;

/** Show one decimal for whole rates (1.0×) and preserve two decimals for 0.75×. */
export function formatSpeechRate(rate: number) {
  return `${Number.isInteger(rate) ? rate.toFixed(1) : String(rate)}×`;
}
