import { saveMockSessionApi } from "@/features/learner/api";
import { trackEvent } from "@/features/learner/events";
import { isLearnerSyncActive } from "@/features/learner/session";

export interface MockQuestion {
  part: "Part 1" | "Part 2" | "Part 3";
  question: string;
  cueCard?: boolean;
}

export interface MockSession {
  id: string;
  mode: string;
  createdAt: number;
  questions: MockQuestion[];
  answers: {
    question: string;
    part: string;
    jobId: string | null;
  }[];
  status: "running" | "completed";
}

const BANK: Record<string, MockQuestion[]> = {
  full: [
    { part: "Part 1", question: "Do you like music?" },
    { part: "Part 1", question: "What do you do in your free time?" },
    { part: "Part 1", question: "Where are you from?" },
    { part: "Part 1", question: "Do you prefer tea or coffee?" },
    { part: "Part 2", question: "Describe a place you would like to visit.", cueCard: true },
    { part: "Part 3", question: "Why do people like travelling?" },
    { part: "Part 3", question: "How has technology changed communication?" },
    { part: "Part 3", question: "Are sports important for young people?" },
    { part: "Part 3", question: "Do you think reading books is important?" },
    { part: "Part 3", question: "What are the advantages of living in a city?" },
  ],
  part1: [
    { part: "Part 1", question: "Do you like music?" },
    { part: "Part 1", question: "What do you do in your free time?" },
    { part: "Part 1", question: "Where are you from?" },
    { part: "Part 1", question: "Do you prefer tea or coffee?" },
    { part: "Part 1", question: "What is your favourite season?" },
    { part: "Part 1", question: "Do you like reading?" },
  ],
  part2: [
    { part: "Part 2", question: "Describe a book you enjoyed reading.", cueCard: true },
  ],
  part23: [
    { part: "Part 2", question: "Describe a person who is important to you.", cueCard: true },
    { part: "Part 3", question: "Why do people like travelling?" },
    { part: "Part 3", question: "How has technology changed communication?" },
    { part: "Part 3", question: "Are sports important for young people?" },
  ],
};

export function questionsForMode(mode: string, count?: number): MockQuestion[] {
  const all = BANK[mode] ?? BANK.part1;
  if (count && count > 0 && count < all.length) return all.slice(0, count);
  return all;
}

const KEY = "mock_sessions";

export function listMockSessions(): MockSession[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as MockSession[];
  } catch {
    return [];
  }
}

export function saveMockSession(session: MockSession) {
  if (typeof window === "undefined") return;
  const list = listMockSessions().filter((s) => s.id !== session.id);
  list.unshift(session);
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20)));
  if (isLearnerSyncActive()) {
    void saveMockSessionApi({
      client_ref: session.id,
      mode: session.mode,
      status: session.status,
      questions: session.questions.map((question) => ({
        part: question.part,
        question: question.question,
        cue_card: question.cueCard ?? null,
      })),
      answers: session.answers.map((answer) => ({
        question: answer.question,
        part: answer.part,
        job_id: answer.jobId ?? null,
      })),
      created_at: new Date(session.createdAt).toISOString(),
    })
      .then(() => trackEvent("mock_session_saved", { mode: session.mode, status: session.status }))
      .catch(() => {
        /* the local session remains available; the next successful sync can retry it */
      });
  }
}

export function getMockSession(id: string): MockSession | null {
  return listMockSessions().find((s) => s.id === id) ?? null;
}
