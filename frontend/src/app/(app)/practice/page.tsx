"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ApiError, getHistory, getStatus, getSubmissionAudio, submitAudio } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { HistoryItem, JobStatus, SubmissionStatus, SubmissionResult } from "@/lib/types";
import { questionsByPart, PART1_TOPICS, PART3_TOPICS, type PracticeQuestion } from "@/lib/questions";
import { topicKey, useForecastPrefs, orderTopics, topicStatus, questionDoneKey } from "@/lib/forecast";
import { Card, PageTitle } from "@/components/ui";
import { Recorder } from "@/components/Recorder";
import { ResultPanel } from "@/components/ResultPanel";
import { GradingWait } from "@/components/GradingWait";
import { CheckIcon, PlayIcon } from "@/components/Icons";
import { EnglaVoxMascot, type EnglaVoxMascotState } from "@/components/EnglaVoxMascot";

/** History row extended with lazily loaded details used by the UI. */
type HItem = HistoryItem & {
  _attemptCount?: number;
  _result?: SubmissionResult | null;
};

const PARTS = ["Part 1", "Part 2", "Part 3"] as const;
type PartName = (typeof PARTS)[number];

type RecorderVisualState = "idle" | "recording" | "preview" | "uploading";

const PRACTICE_MASCOT_COPY: Partial<Record<EnglaVoxMascotState, { title: string; hint: string }>> = {
  listening: { title: "Đang nghe bạn nói…", hint: "Nhấn micro để dừng khi nói xong" },
  analyzing: { title: "Đang phân tích câu trả lời…", hint: "AI đang nghe lại và chấm điểm" },
  determined: { title: "Thử lại nào!", hint: "Mỗi lần nói lại sẽ tốt hơn" },
  audio_error: { title: "Chưa nghe được bạn", hint: "Kiểm tra quyền micro hoặc kết nối rồi thử lại" },
  sneaky: { title: "Sẵn sàng khi bạn sẵn sàng", hint: "Nhấn micro để bắt đầu" },
};

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  window.speechSynthesis.speak(u);
}

const STEP_LABELS: { key: SubmissionStatus; label: string }[] = [
  { key: "PENDING", label: "Nhận audio" },
  { key: "PROCESSING_AUDIO", label: "Xử lý âm thanh (WhisperX + phoneme)" },
  { key: "GRADING_LLM", label: "Chấm bằng AI (DeepSeek)" },
  { key: "COMPLETED", label: "Hiển thị kết quả" },
];

function Stepper({ status }: { status: SubmissionStatus }) {
  const order: SubmissionStatus[] = ["PENDING", "PROCESSING_AUDIO", "GRADING_LLM", "COMPLETED"];
  const current = order.indexOf(status);
  return (
    <Card className="p-5">
      {STEP_LABELS.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <div key={s.key} className="flex items-center gap-3 py-2 text-base">
            <span
              className={`w-7 h-7 rounded-full grid place-items-center text-xs font-bold ${
                done ? "bg-brand text-white" : now ? "bg-brand-deep text-white" : "bg-surface-3 text-muted"
              }`}
            >
              {done ? <CheckIcon size={14} /> : i + 1}
            </span>
            <span className={done || now ? "font-semibold text-ink" : "text-muted"}>{s.label}</span>
          </div>
        );
      })}
    </Card>
  );
}

function PinIcon({ filled }: { filled?: boolean }) {
  return filled ? (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>
      <path d="M16 3l5 5-2 2-2.5-.5-3.7 3.7L14 17l-2 2-4-4-4.5 4.5L2 18l4.5-4.5-4-4 2-2 3.8 1.2L12 5l-.5-2.5L14 0z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 17v5" />
      <path d="M9 10.8V4h6v6.8l2 3.2v2H7v-2z" />
    </svg>
  );
}

function QuestionBank({
  part,
  selectedId,
  onSelect,
  pinned,
  doneQuestions,
  onTogglePin,
  backButton,
}: {
  part: PartName;
  selectedId: string | null;
  onSelect: (q: PracticeQuestion) => void;
  pinned: Set<string>;
  doneQuestions: Set<string>;
  onTogglePin: (key: string) => void;
  /** Optional back button rendered inside the panel header (used in result view). */
  backButton?: ReactNode;
}) {
  const list = questionsByPart(part);
  const [activeTopic, setActiveTopic] = useState<string | null>(null);

  // Group by topic for Part 1 and Part 3 (topic set lists); Part 2 shows cue cards.
  const groups =
    part === "Part 1" ? PART1_TOPICS : part === "Part 3" ? PART3_TOPICS : null;

  if (groups) {
    const ordered = orderTopics(groups, part, pinned);
    const topic = ordered.find((x) => x.topic === activeTopic) ?? ordered[0];
    const currentIdx = topic.questions.findIndex((q) => q.id === selectedId);
    return (
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-line">
          {backButton}
          <h3 className="text-base font-extrabold">Luyện Forecast · {part}</h3>
          <span className="ml-auto text-xs text-muted">
            {list.length} câu · {groups.length} chủ đề
          </span>
        </div>
        <div className="grid grid-cols-[168px_1fr]">
          <div className="max-h-[560px] overflow-y-auto border-r border-line p-2 space-y-1">
            {ordered.map((tp) => {
              const key = topicKey(part, tp.topic);
              const isPinned = pinned.has(key);
              const status = topicStatus(tp.questions, part, doneQuestions);
              const active = topic.topic === tp.topic;
              return (
                <div
                  key={tp.topic}
                  className={`group flex items-center gap-1 rounded-lg pr-1 ${
                    active ? "bg-brand-soft" : "hover:bg-surface-3"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTopic(tp.topic)}
                    className={`flex-1 min-w-0 text-left px-3 py-2 text-sm font-bold ${
                      active ? "text-brand-deep" : "text-ink"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {status === "done" ? (
                        <span
                          className="w-4 h-4 rounded-full bg-brand text-white grid place-items-center shrink-0"
                          title="Đã hoàn thành toàn bộ câu trong chủ đề"
                        >
                          <CheckIcon size={11} />
                        </span>
                      ) : status === "in-progress" ? (
                        <span
                          className="w-4 h-4 grid place-items-center shrink-0 text-amber-deep"
                          title="Đang luyện — một số câu đã xong"
                        >
                          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 7v5l3 2" />
                          </svg>
                        </span>
                      ) : null}
                      <span className="truncate">{tp.topic}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTogglePin(key)}
                    title={isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                    aria-label={isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                    aria-pressed={isPinned}
                    className={`w-7 h-7 rounded-md grid place-items-center shrink-0 ${
                      isPinned ? "text-amber-deep" : "text-muted hover:text-ink"
                    }`}
                  >
                    <PinIcon filled={isPinned} />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="max-h-[560px] overflow-y-auto p-3 space-y-1.5">
            <div className="flex items-center justify-between px-2 mb-1">
              <div className="text-base font-extrabold text-ink">{topic.topic}</div>
              <span className="text-xs text-muted">
                {currentIdx >= 0 ? `Câu ${currentIdx + 1}/${topic.questions.length}` : `${topic.questions.length} câu`}
              </span>
            </div>
            {topic.questions.map((q, i) => {
              const isPinned = pinned.has(topicKey(part, q.topic));
              const isDone = doneQuestions.has(questionDoneKey(part, q.question));
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onSelect(q)}
                  className={`w-full text-left rounded-xl px-3 py-2.5 text-[15px] transition-colors flex items-start gap-2 ${
                    selectedId === q.id
                      ? "bg-brand-soft text-brand-deep font-bold"
                      : "hover:bg-surface-3 text-ink font-medium"
                  }`}
                >
                  <span className="text-xs font-bold text-muted w-4 mt-0.5">{i + 1}.</span>
                  <span className="flex-1">{q.question}</span>
                  {isDone && (
                    <span className="w-4 h-4 rounded-full bg-brand text-white grid place-items-center shrink-0 mt-0.5">
                      <CheckIcon size={11} />
                    </span>
                  )}
                  {isPinned && <span className="text-amber-deep shrink-0 mt-0.5"><PinIcon filled /></span>}
                </button>
              );
            })}
          </div>
        </div>
      </Card>
    );
  }

  // Part 2 — cue cards, each a topic of its own; pin/done work the same way.
  const ordered = orderTopics(list, part, pinned);
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2.5 mb-3">
        {backButton}
        <h3 className="text-base font-extrabold">Luyện Forecast · {part}</h3>
        <span className="ml-auto text-xs text-muted">{list.length} cue card</span>
      </div>
      <div className="max-h-[560px] overflow-y-auto space-y-1.5 pr-1">
        {ordered.map((q) => {
          const key = topicKey(part, q.topic);
          const isPinned = pinned.has(key);
          const isDone = doneQuestions.has(questionDoneKey(part, q.question));
          return (
            <div
              key={q.id}
              className={`flex items-start gap-2 rounded-xl px-3 py-2.5 ${
                selectedId === q.id ? "bg-brand-soft" : "hover:bg-surface-3"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(q)}
                className="flex-1 min-w-0 text-left"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted tracking-wide mb-0.5">
                  {isDone && (
                    <span className="w-4 h-4 rounded-full bg-brand text-white grid place-items-center shrink-0">
                      <CheckIcon size={11} />
                    </span>
                  )}
                  {q.topic}
                </div>
                <div className={`text-[15px] font-bold ${selectedId === q.id ? "text-brand-deep" : "text-ink"}`}>
                  {q.question}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onTogglePin(key)}
                title={isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                aria-label={isPinned ? "Bỏ ghim" : "Ghim lên đầu"}
                aria-pressed={isPinned}
                className={`w-7 h-7 rounded-md grid place-items-center shrink-0 mt-3 ${
                  isPinned ? "text-amber-deep" : "text-muted hover:text-ink"
                }`}
              >
                <PinIcon filled={isPinned} />
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Compact 4-criterion score chips for an attempt row. */
function attemptScores(row: HItem, result?: SubmissionResult | null) {
  const g = result?.grading.scores;
  const chips = [
    { k: "Trôi chảy", v: g?.fluency_coherence },
    { k: "Từ vựng", v: g?.lexical_resource },
    { k: "Ngữ pháp", v: g?.grammatical_range_accuracy },
    { k: "Phát âm", v: g?.pronunciation },
  ];
  if (!g) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
      {chips.map((c) => (
        <span key={c.k}>
          {c.k}{" "}
          <b
            className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold text-white ${
              (c.v ?? 0) >= 6.5 ? "bg-brand" : (c.v ?? 0) >= 5.5 ? "bg-amber" : "bg-danger"
            }`}
          >
            {c.v != null ? c.v.toFixed(1) : "—"}
          </b>
        </span>
      ))}
    </div>
  );
}

/**
 * Default-state list: the latest attempts across all questions, so the user
 * can jump straight back to a result or listen to the recording.
 */
function RecentAttempts({
  items,
  onOpen,
  onPlay,
}: {
  items: HItem[];
  onOpen: (h: HItem) => void;
  onPlay: (h: HistoryItem) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  if (!items.length) return null;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
        <b className="text-[15px] font-extrabold text-ink">Các lần luyện gần đây</b>
      </div>
      <div>
        {items.map((h, idx) => {
          const done = h.status === "COMPLETED";
          return (
            <div
              key={h.job_id}
              className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13.5px] font-bold leading-snug text-ink">
                    {idx === 0 ? "Lần mới nhất" : `Lần ${items.length - idx}`}
                  </span>
                </div>
                <div className="mt-0.5 text-[11.5px] text-muted">
                  {new Date(h.created_at).toLocaleString("vi-VN", { hour12: false })} ·{" "}
                  {Math.floor(h.duration_seconds / 60)}:
                  {String(h.duration_seconds % 60).padStart(2, "0")}
                </div>
                {done ? (
                  attemptScores(h, h._result)
                ) : (
                  <div className="mt-1 text-[11.5px] font-bold text-amber-deep">Chấm thất bại</div>
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={busyId === h.job_id}
                  onClick={async () => {
                    setBusyId(h.job_id);
                    try {
                      await onOpen(h);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-bold text-brand-deep disabled:opacity-60"
                >
                  {done ? "Xem kết quả" : "Xem chi tiết"}
                </button>
                {done && (
                  <button
                    type="button"
                    onClick={() => onPlay(h)}
                    className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
                  >
                    ▶ Nghe
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Attempt history of the currently shown question (collapsed by default). */
function AttemptsBlock({
  items,
  currentJobId,
  onOpen,
  onPlay,
}: {
  items: HItem[];
  currentJobId: string | null;
  onOpen: (h: HistoryItem) => void;
  onPlay: (h: HistoryItem) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  const latest = items[0];
  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-5 py-3.5 text-left"
      >
        <b className="text-[14px] font-extrabold text-ink">Các lần luyện của câu này</b>
        <span className="text-xs text-muted">
          · {items.length} lần · lần mới nhất{" "}
          {new Date(latest.created_at).toLocaleString("vi-VN", { hour12: false })}
        </span>
        <span className={`ml-auto text-xs text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          ⌄
        </span>
      </button>
      {open && (
        <div className="border-t border-line">
          {items.map((h, idx) => {
            const isCur = h.job_id === currentJobId;
            return (
              <div
                key={h.job_id}
                className={`flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0 ${
                  isCur ? "bg-brand-soft/40" : ""
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold ${
                    isCur ? "bg-brand text-white" : "bg-surface-3 text-brand-deep"
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <b className="text-[13px] text-ink">
                      {idx === 0 ? "Lần mới nhất" : `Lần ${items.length - idx}`}
                    </b>
                    <span className="text-[11.5px] text-muted">
                      {new Date(h.created_at).toLocaleString("vi-VN", { hour12: false })}
                    </span>
                    {isCur && (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-extrabold text-brand-deep">
                        Đang xem
                      </span>
                    )}
                  </div>
                  {h._result ? attemptScores(h, h._result) : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  {!isCur && h.status === "COMPLETED" && (
                    <button
                      type="button"
                      onClick={() => onOpen(h)}
                      className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-bold text-brand-deep"
                    >
                      Xem kết quả
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onPlay(h)}
                    className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
                  >
                    ▶ Nghe
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default function PracticePage() {
  const params = useSearchParams();
  const { account } = useAuth();
  const queryClient = useQueryClient();
  const { pinned, doneQuestions, togglePin, markQuestionDone } = useForecastPrefs();

  const historyQuery = useQuery({ queryKey: ["history"], queryFn: getHistory });

  // Lazily loaded results for attempt rows (so recent-attempt chips show scores).
  const [attemptResults, setAttemptResults] = useState<Record<string, SubmissionResult | null>>({});
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const [playingJobId, setPlayingJobId] = useState<string | null>(null);

  const playAttemptAudio = useCallback(async (h: HistoryItem) => {
    if (playingJobId === h.job_id && audioElRef.current) {
      if (audioElRef.current.paused) void audioElRef.current.play().catch(() => {});
      else audioElRef.current.pause();
      return;
    }
    try {
      const blob = await getSubmissionAudio(h.job_id);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      if (!audioElRef.current) audioElRef.current = new Audio();
      const el = audioElRef.current;
      el.src = url;
      setPlayingJobId(h.job_id);
      el.onended = () => setPlayingJobId(null);
      void el.play().catch(() => {});
    } catch {
      /* ignore */
    }
  }, [playingJobId]);

  const paramPart = params.get("part");
  const initialPart: PartName =
    paramPart === "2" ? "Part 2" : paramPart === "3" ? "Part 3" : "Part 1";
  const [part, setPart] = useState<PartName>(initialPart);

  const partQuestions = useMemo(() => questionsByPart(part), [part]);
  const [qid, setQid] = useState<string | null>(() => {
    const q = params.get("q");
    const found = questionsByPart(initialPart).find((x) => x.question === q);
    return found?.id ?? questionsByPart(initialPart)[0]?.id ?? null;
  });
  const current = partQuestions.find((q) => q.id === qid) ?? partQuestions[0];
  const [question, setQuestion] = useState(
    current?.question ?? "Do you think a vacation is a good time for you to relax?"
  );

  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<SubmissionStatus | null>(null);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [recorderState, setRecorderState] = useState<RecorderVisualState>("idle");
  const [micError, setMicError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const handleRecorderState = useCallback((state: RecorderVisualState) => {
    setRecorderState(state);
    if (state === "recording") setRetrying(false);
  }, []);
  const handleRecorderAudioError = useCallback((message: string | null) => {
    setMicError(message);
  }, []);

  // Enriched history rows: attempt count per question (client-side grouping).
  const historyItems: HItem[] = useMemo(() => {
    const list = (historyQuery.data ?? []) as HistoryItem[];
    const counts = new Map<string, number>();
    for (const h of list) {
      const k = `${h.ielts_part}::${h.question}`;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return list.map((h) => ({
      ...h,
      _attemptCount: counts.get(`${h.ielts_part}::${h.question}`) ?? 1,
      _result: attemptResults[h.job_id] ?? null,
    }));
  }, [historyQuery.data, attemptResults]);

  const maxSeconds = account?.quota.max_duration_seconds ?? 65;
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentRef = useRef<PracticeQuestion | undefined>(current);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const startPolling = useCallback(
    (id: string) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const s: JobStatus = await getStatus(id);
          setStatus(s.status);
          if (s.status === "COMPLETED") {
            stopPolling();
            if (s.result) {
              setResult(s.result);
              // mark this question done (its topic is done only when all questions are)
              if (currentRef.current) markQuestionDone(part, currentRef.current.question);
            }
            void queryClient.invalidateQueries({ queryKey: ["history"] });
          } else if (s.status === "FAILED") {
            stopPolling();
            setError(s.error ?? "Chấm bài thất bại. Lượt chấm đã được hoàn.");
            void queryClient.invalidateQueries({ queryKey: ["history"] });
          }
        } catch {
          /* transient polling error */
        }
      }, 2000);
    },
    [stopPolling, queryClient, markQuestionDone, part]
  );

  const onComplete = useCallback(
    async (blob: Blob, filename: string) => {
      setError(null);
      setResult(null);
      setSubmitting(true);
      try {
        const res = await submitAudio({ audio: blob, filename, ieltsPart: part, question });
        setJobId(res.job_id);
        setStatus("PENDING");
        startPolling(res.job_id);
      } catch (e) {
        if (e instanceof ApiError) {
          if (e.status === 402) {
            setError("Bạn đã hết lượt chấm miễn phí hôm nay. Vui lòng nâng cấp gói Pro hoặc mua thêm lượt.");
          } else {
            setError(e.message);
          }
        } else {
          setError("Gửi bài thất bại. Vui lòng thử lại.");
        }
      } finally {
        setSubmitting(false);
      }
    },
    [part, question, startPolling]
  );

  const resetResult = useCallback(() => {
    stopPolling();
    setJobId(null);
    setStatus(null);
    setResult(null);
    setError(null);
  }, [stopPolling]);

  // Load the most recent graded attempt of a question so selecting a
  // previously practised forecast question shows its result immediately.
  const loadLatestHistory = useCallback(
    async (questionText: string, partName: PartName) => {
      const list = historyQuery.data ?? [];
      const match = list.find(
        (h) =>
          h.ielts_part === partName &&
          h.question === questionText &&
          h.status === "COMPLETED"
      );
      if (!match) return false;
      setHistoryLoading(true);
      try {
        const s = await getStatus(match.job_id);
        if (s.result) {
          setJobId(match.job_id);
          setStatus("COMPLETED");
          setResult(s.result);
          return true;
        }
      } catch {
        /* ignore */
      } finally {
        setHistoryLoading(false);
      }
      return false;
    },
    [historyQuery.data]
  );

  // True while the right column shows the Forecast bank instead of grading.
  const [showForecast, setShowForecast] = useState(false);
  // When the user picks a new forecast question while in forecast mode, the
  // button that leaves forecast mode becomes "Forecast" (not "Quay lại kết quả").
  const [forecastPickedNew, setForecastPickedNew] = useState(false);

  const openResult = useCallback(
    async (h: HistoryItem) => {
      setHistoryLoading(true);
      try {
        const s = await getStatus(h.job_id);
        if (s.result) {
          setJobId(h.job_id);
          setStatus("COMPLETED");
          setResult(s.result);
          return;
        }
      } catch {
        /* ignore */
      } finally {
        setHistoryLoading(false);
      }
    },
    []
  );

  const selectQuestion = (q: PracticeQuestion) => {
    resetResult();
    setShowForecast(false);
    setQid(q.id);
    setQuestion(q.question);
    // Selecting a forecast question that has history loads its latest result.
    void loadLatestHistory(q.question, part);
  };

  const switchPart = (p: PartName) => {
    if (p === part) return;
    resetResult();
    setShowForecast(false);
    setForecastPickedNew(false);
    setPart(p);
    const list = questionsByPart(p);
    const first = list[0];
    setQid(first?.id ?? null);
    setQuestion(first?.question ?? "");
  };

  const busy = submitting || (status != null && status !== "COMPLETED" && status !== "FAILED");

  const practiceMascotState: EnglaVoxMascotState =
    micError || (error && /micro|gửi bài thất bại|mạng|network|audio/i.test(error))
      ? "audio_error"
      : busy || recorderState === "uploading"
        ? "analyzing"
        : recorderState === "recording"
          ? "listening"
          : retrying
            ? "determined"
            : "sneaky";
  const practiceMascotCopy = PRACTICE_MASCOT_COPY[practiceMascotState] ?? PRACTICE_MASCOT_COPY.sneaky!;

  const resultContext = {
    part,
    question: question || current?.question,
    createdAt: result ? new Date().toLocaleString("vi-VN", { hour12: false }) : undefined,
    audioJobId: jobId ?? undefined,
  };

  // When a result is available the grading layout takes over the page
  // (AI4IELTS-style: content centre-left, grading panel right, sample below).
  // Attempts of the currently displayed question (most recent first).
  const questionAttempts: HItem[] = useMemo(() => {
    const qText = question || current?.question || "";
    const list = historyQuery.data ?? [];
    return (list as HistoryItem[])
      .filter((h) => h.ielts_part === part && h.question === qText)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((h) => ({
        ...h,
        _attemptCount: undefined,
        _result: attemptResults[h.job_id] ?? null,
      }));
  }, [historyQuery.data, attemptResults, part, question, current]);

  // Recent attempts of the currently selected question (latest 5).
  const recentAttempts: HItem[] = useMemo(() => {
    const qText = question || current?.question || "";
    const list = (historyQuery.data ?? []) as HistoryItem[];
    return [...list]
      .filter((h) => h.ielts_part === part && h.question === qText)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5)
      .map((h) => ({
        ...h,
        _attemptCount: undefined,
        _result: attemptResults[h.job_id] ?? null,
      }));
  }, [historyQuery.data, attemptResults, part, question, current]);

  // Preload results for visible rows's score chips (attempts of question,
  // latest recent attempts, and the selected question's attempts in result view).
  useEffect(() => {
    const rows = result ? questionAttempts : [...recentAttempts, ...questionAttempts];
    const missing = [...new Set(rows.map((h) => h.job_id))].filter(
      (id) => hStatus(id) === "COMPLETED" && attemptResults[id] === undefined
    );
    if (!missing.length) return;
    let cancelled = false;
    (async () => {
      const loaded: Record<string, SubmissionResult | null> = {};
      for (const id of missing) {
        try {
          const s = await getStatus(id);
          loaded[id] = s.result ?? null;
        } catch {
          loaded[id] = null;
        }
      }
      if (!cancelled) setAttemptResults((prev) => ({ ...prev, ...loaded }));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, questionAttempts, recentAttempts]);

  function hStatus(id: string): SubmissionStatus | undefined {
    return (historyQuery.data ?? []).find((x) => x.job_id === id)?.status;
  }

  // Shared top bar (Part tabs) for every state.
  const partTabs = (
    <div className="mb-4 flex flex-wrap items-center gap-2.5">
      {PARTS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => switchPart(p)}
          className={`rounded-xl px-4 py-2 text-base font-semibold ${
            part === p ? "bg-brand text-white" : "bg-surface border border-line text-muted hover:text-ink"
          }`}
        >
          {p}
        </button>
      ))}
    </div>
  );

  // ===== State 2/3: a result is being shown ===============================
  if (result) {
    return (
      <div className="max-w-7xl">
        <PageTitle title="Luyện nói" />
        {partTabs}
        <ResultPanel
          result={result}
          context={resultContext}
          onRetry={() => {
            resetResult();
            setShowForecast(false);
            setForecastPickedNew(false);
            setRetrying(true);
          }}
          onOpenForecast={() => setShowForecast(true)}
          showForecast={showForecast}
          forecastNode={
            <QuestionBank
              part={part}
              selectedId={current?.id ?? null}
              onSelect={(q) => {
                selectQuestion(q);
                setForecastPickedNew(true);
              }}
              pinned={pinned}
              doneQuestions={doneQuestions}
              onTogglePin={togglePin}
              backButton={
                <button
                  type="button"
                  onClick={() => setShowForecast(false)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-extrabold text-ink hover:bg-surface-3"
                >
                  ← {forecastPickedNew ? "Forecast" : "Kết quả"}
                </button>
              }
            />
          }
          leftExtra={
            <AttemptsBlock
              items={questionAttempts}
              currentJobId={jobId}
              onOpen={(h) => void openResult(h)}
              onPlay={(h) => void playAttemptAudio(h)}
            />
          }
        />
        {historyLoading && (
          <div className="mt-3 text-center text-xs text-muted">Đang tải kết quả…</div>
        )}
      </div>
    );
  }

  // ===== State 1: default — question + recorder + recent attempts + forecast
  return (
    <div className="max-w-7xl">
      <PageTitle title="Luyện nói" />
      {partTabs}

      <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,1fr)] gap-6">
        <div className="space-y-5">
          {/* Question header */}
          <Card className="relative p-5 lg:p-6">
            <div className="flex gap-4">
              <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="rounded-full bg-brand-soft text-brand-deep text-xs font-bold px-3 py-1">
                {part}
              </span>
              {current?.cueCard && (
                <span className="rounded-full bg-amber-soft text-amber-deep text-xs font-bold px-3 py-1">
                  Cue card
                </span>
              )}
              <span className="text-xs text-muted">{current?.topic}</span>
            </div>
            <div className="flex flex-col gap-3">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg font-semibold"
                aria-label="Câu hỏi"
              />
              <button
                type="button"
                onClick={() => speak(question)}
                className="self-start rounded-xl border border-line px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0"
              >
                <PlayIcon size={16} /> Nghe câu hỏi
              </button>
            </div>
            {current?.cueCard && current.cueCardBullets?.length ? (
              <div className="mt-4 rounded-xl bg-amber-soft/60 border border-amber/40 p-4">
                <div className="text-sm font-extrabold text-amber-deep mb-1.5">You should say:</div>
                <ul className="space-y-1.5">
                  {current.cueCardBullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-[15px] text-ink">
                      <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-amber-deep shrink-0" />
                      {b}
                    </li>
                  ))}
                </ul>
                <div className="text-xs text-muted mt-3">
                  1 phút chuẩn bị · 2 phút nói
                </div>
              </div>
            ) : null}
              </div>
              <div className="hidden w-[148px] shrink-0 flex-col items-center justify-center rounded-xl border border-[#A7F3D0] bg-gradient-to-b from-brand-soft to-surface px-2 py-3 text-center sm:flex">
                <EnglaVoxMascot
                  key={practiceMascotState}
                  state={practiceMascotState}
                  size={110}
                  motion={practiceMascotState === "sneaky" || practiceMascotState === "listening" ? "float" : "pop"}
                />
                <div className="mt-1 text-[12px] font-extrabold leading-snug text-ink">{practiceMascotCopy.title}</div>
                <div className="mt-1 text-[10.5px] leading-relaxed text-muted">{practiceMascotCopy.hint}</div>
              </div>
            </div>
          </Card>

          <Recorder
            maxSeconds={maxSeconds}
            handsFree={false}
            onComplete={onComplete}
            disabled={busy}
            onReset={resetResult}
            onStateChange={handleRecorderState}
            onAudioError={handleRecorderAudioError}
          />

          {busy && status && <GradingWait status={status} />}

          {!result && !busy && !error && (
            <Card className="p-5 text-center">
              <p className="text-base text-muted">
                Chưa có kết quả. Nhấn micro để bắt đầu ghi âm câu trả lời của bạn.
              </p>
            </Card>
          )}

          {error && (
            <Card className="p-5 border-danger/40">
              <div className="text-base text-danger">{error}</div>
              <div className="mt-2">
                <Link href="/pricing" className="text-sm font-semibold text-brand-deep">
                  Xem gói →
                </Link>
              </div>
            </Card>
          )}

          <RecentAttempts
            items={recentAttempts}
            onOpen={(h) => void openResult(h)}
            onPlay={(h) => void playAttemptAudio(h)}
          />
        </div>

        <QuestionBank
          part={part}
          selectedId={current?.id ?? null}
          onSelect={selectQuestion}
          pinned={pinned}
          doneQuestions={doneQuestions}
          onTogglePin={togglePin}
        />
      </div>
    </div>
  );
}
