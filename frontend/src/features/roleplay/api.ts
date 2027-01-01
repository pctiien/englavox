import { apiFetch } from "@/shared/api/client";
import type { RoleplayMessage, RoleplayScenario } from "@/features/roleplay/lib/roleplay";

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
