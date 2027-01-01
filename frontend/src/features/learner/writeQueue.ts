"use client";

import { getCurrentLearnerId } from "./session";

let queue: Promise<unknown> = Promise.resolve();

/**
 * Serialise dependent learning-data writes (for example, create notebook then add entry).
 * A failed operation does not block later operations, and the caller still receives the
 * operation's own resolve/reject result.
 */
export function enqueueLearnerWrite<T>(task: () => Promise<T>): Promise<T> {
  const owner = getCurrentLearnerId();
  const guarded = () => {
    if (!owner || getCurrentLearnerId() !== owner) {
      return Promise.reject(new Error("Learner session changed before the write ran."));
    }
    return task();
  };
  const run = queue.then(guarded, guarded);
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
