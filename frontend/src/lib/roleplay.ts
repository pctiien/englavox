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
