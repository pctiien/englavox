"use client";

import { useCallback, useEffect, useState } from "react";
import type { PracticeQuestion } from "./questions";

const PINNED_KEY = "forecast_pinned_topics";
const DONE_KEY = "forecast_done_topics";
const DONE_QUESTIONS_KEY = "forecast_done_questions";

function readSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function writeSet(key: string, set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    /* storage may be unavailable */
  }
}

/** Key identifying a topic within a part (e.g. "Part 1::Work & Studies"). */
export function topicKey(part: string, topic: string) {
  return `${part}::${topic}`;
}

/** Key identifying a single question (part + question text). */
export function questionDoneKey(part: string, question: string) {
  return `${part}::${question}`;
}

export type TopicStatus = "todo" | "in-progress" | "done";

/**
 * Compute the status of a topic from its questions' done state:
 *   done        — every question in the topic is done
 *   in-progress — some (but not all) questions are done (yellow icon)
 *   todo        — none done
 */
export function topicStatus(
  questions: { question: string }[],
  part: string,
  doneQuestions: Set<string>
): TopicStatus {
  if (!questions.length) return "todo";
  let done = 0;
  for (const q of questions) {
    if (doneQuestions.has(questionDoneKey(part, q.question))) done++;
  }
  if (done === 0) return "todo";
  return done === questions.length ? "done" : "in-progress";
}

/**
 * Tracks pinned forecast topics and per-question done state (persisted in
 * localStorage). A topic counts as done only when all of its questions are
 * done; partially done topics are "in-progress".
 */
export function useForecastPrefs() {
  const [pinned, setPinned] = useState<Set<string>>(new Set());
  const [doneQuestions, setDoneQuestions] = useState<Set<string>>(new Set());
  // Legacy topic-level done keys kept for backward compatibility with old data.
  const [doneTopics, setDoneTopics] = useState<Set<string>>(new Set());

  useEffect(() => {
    setPinned(readSet(PINNED_KEY));
    setDoneQuestions(readSet(DONE_QUESTIONS_KEY));
  }, []);

  const togglePin = useCallback((key: string) => {
    setPinned((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      writeSet(PINNED_KEY, next);
      return next;
    });
  }, []);

  const markQuestionDone = useCallback((part: string, question: string) => {
    const key = questionDoneKey(part, question);
    setDoneQuestions((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      writeSet(DONE_QUESTIONS_KEY, next);
      return next;
    });
  }, []);

  /** Legacy helper: mark every question of a topic as done (kept for tests). */
  const markTopicDone = useCallback((part: string, questions: { question: string }[]) => {
    setDoneQuestions((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (const q of questions) {
        const k = questionDoneKey(part, q.question);
        if (!next.has(k)) {
          next.add(k);
          changed = true;
        }
      }
      if (changed) writeSet(DONE_QUESTIONS_KEY, next);
      return next;
    });
  }, []);

  const isQuestionDone = useCallback(
    (part: string, question: string) => doneQuestions.has(questionDoneKey(part, question)),
    [doneQuestions]
  );

  return {
    pinned,
    doneQuestions,
    doneTopics,
    togglePin,
    markQuestionDone,
    markTopicDone,
    isQuestionDone,
  };
}

/** Sort topics: pinned first (newest pinned first), then original order. */
export function orderTopics<T extends { topic: string }>(
  topics: T[],
  part: string,
  pinned: Set<string>
): T[] {
  const isPinned = (t: T) => pinned.has(topicKey(part, t.topic));
  const pinnedList = topics.filter(isPinned);
  const rest = topics.filter((t) => !isPinned(t));
  return [...pinnedList, ...rest];
}
