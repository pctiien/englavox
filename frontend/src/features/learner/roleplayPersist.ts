"use client";

import {
  appendRoleplayMessageApi,
  createRoleplaySessionApi,
  endRoleplaySessionApi,
} from "./api";
import { trackEvent } from "./events";
import { getCurrentLearnerId } from "./session";

export interface RoleplayPersistMessage {
  role: "user" | "assistant";
  content: string;
}

export interface RoleplayPersistState {
  session: Promise<string | null>;
  queue: Promise<void>;
}

/** Start a server transcript in the background; roleplay must continue even if it fails. */
export function beginRoleplayPersist(input: {
  scenarioId: string;
  scenarioTitle: string;
  level: string;
  openingMessage: string;
}): RoleplayPersistState {
  const hasAuth = Boolean(getCurrentLearnerId());
  const session = hasAuth
    ? createRoleplaySessionApi({
        scenario_id: input.scenarioId,
        scenario_title: input.scenarioTitle,
        level: input.level,
        opening_message: input.openingMessage,
      })
        .then((created) => created.id)
        .catch(() => null)
    : Promise.resolve(null);
  void session.then((id) => {
    if (id) {
      trackEvent("roleplay_started", {
        scenario_id: input.scenarioId,
        level: input.level,
      });
    }
  });
  return { session, queue: Promise.resolve() };
}

/** Reattach persistence to an existing server session when the call is resumed. */
export function resumeRoleplayPersist(sessionId: string): RoleplayPersistState {
  return { session: Promise.resolve(sessionId), queue: Promise.resolve() };
}

export function queueRoleplayMessages(
  state: RoleplayPersistState,
  messages: RoleplayPersistMessage[]
) {
  state.queue = state.queue
    .then(async () => {
      const id = await state.session;
      if (!id) return;
      for (const message of messages) {
        await appendRoleplayMessageApi(id, message.role, message.content);
      }
      trackEvent("roleplay_message_added", { session_id: id, count: messages.length });
    })
    .catch(() => {
      /* transcript persistence must not interrupt the call */
    });
}

export function endRoleplayPersist(state: RoleplayPersistState): Promise<void> {
  state.queue = state.queue
    .then(async () => {
      const id = await state.session;
      if (!id) return;
      await endRoleplaySessionApi(id);
      trackEvent("roleplay_ended", { session_id: id });
    })
    .catch(() => {
      /* transcript persistence must not interrupt the call */
    });
  return state.queue;
}
