"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ApiError } from "@/shared/api/client";
import { getHistory, getStatus, getSubmissionAudio, submitAudio } from "@/features/speaking/api";
import { getOneFix, listMistakes } from "@/features/learner/api";
import { useAuth } from "@/features/auth";
import type { HistoryItem, JobStatus, SubmissionStatus, SubmissionResult } from "@/shared/types";
import { questionsByPart, PART1_TOPICS, PART3_TOPICS, type PracticeQuestion } from "@/features/practice/lib/questions";
import { topicKey, useForecastPrefs, orderTopics, topicStatus, questionDoneKey } from "@/features/practice/lib/forecast";
import { useHistoryLayer } from "@/shared/hooks/useHistoryLayer";
import { Card, PageTitle } from "@/shared/ui/ui";
import { Recorder } from "@/features/speaking/components/Recorder";
import { ResultPanel } from "@/features/speaking/components/ResultPanel";
import { AttemptCompare } from "@/features/speaking/components/AttemptCompare";
import { GradingWait } from "@/features/speaking/components/GradingWait";
import { CheckIcon, MicIcon, PlayIcon } from "@/shared/ui/Icons";
import { EnglaVoxMascot, type EnglaVoxMascotState } from "@/shared/ui/EnglaVoxMascot";

/** History row extended with lazily loaded details used by the UI. */
type HItem = HistoryItem & {
  _attemptCount?: number;
  _result?: SubmissionResult | null;
};

const PARTS = ["Part 1", "Part 2", "Part 3"] as const;
type PartName = (typeof PARTS)[number];

function criterionForType(type: string | null | undefined) {
  if (type === "pronunciation") return "pronunciation";
  if (type === "grammar") return "grammatical_range_accuracy";
  if (type === "vocabulary") return "lexical_resource";
  return null;
}

function partFromSource(part: string | null | undefined): PartName | null {
  if (part === "Part 2") return "Part 2";
  if (part === "Part 3") return "Part 3";
  if (part === "Part 1") return "Part 1";
  return null;
}

type RecorderVisualState = "idle" | "recording" | "preview" | "uploading";

const PRACTICE_MASCOT_COPY: Partial<Record<EnglaVoxMascotState, { title: string; hint: string }>> = {
  listening: { title: "Listening · mic đang bật", hint: "Nhấn micro để dừng khi nói xong" },
  analyzing: { title: "Đang phân tích câu trả lời…", hint: "AI đang nghe lại và chấm điểm" },
  determined: { title: "Có lỗi khi chấm bài", hint: "Thử lại — lượt chấm đã được hoàn" },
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
  locked = false,
  lockMessage,
  onCollapse,
  collapseButtonRef,
}: {
  part: PartName;
  selectedId: string | null;
  onSelect: (q: PracticeQuestion) => void;
  pinned: Set<string>;
  doneQuestions: Set<string>;
  onTogglePin: (key: string) => void;
  /** Optional back button rendered inside the panel header (used in result view). */
  backButton?: ReactNode;
  /** While recording/reviewing/grading the learner may browse but not change the question. */
  locked?: boolean;
  lockMessage?: string;
  /** Practice view only: turns the panel header into the "collapse" control. */
  onCollapse?: () => void;
  collapseButtonRef?: Ref<HTMLButtonElement>;
}) {
  const list = questionsByPart(part);
  const [activeTopic, setActiveTopic] = useState<string | null>(null);

  // Group by topic for Part 1 and Part 3 (topic set lists); Part 2 shows cue cards.
  const groups =
    part === "Part 1" ? PART1_TOPICS : part === "Part 3" ? PART3_TOPICS : null;

  const headerInner = (meta: string) => (
    <>
      {backButton}
      {onCollapse ? (
        <button
          ref={collapseButtonRef}
          type="button"
          onClick={onCollapse}
          aria-label="Thu gọn Luyện Forecast"
          aria-expanded="true"
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="truncate text-base font-extrabold">Luyện Forecast · {part}</span>
          <span className="ml-auto shrink-0 text-xs text-muted">{meta}</span>
          <span
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-muted"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </span>
        </button>
      ) : (
        <>
          <h3 className="text-base font-extrabold">Luyện Forecast · {part}</h3>
          <span className="ml-auto text-xs text-muted">{meta}</span>
        </>
      )}
    </>
  );

  const lockBanner =
    locked && lockMessage ? (
      <div className="flex items-start gap-2 border-b border-amber/30 bg-amber-soft px-5 py-2.5 text-[12px] font-semibold leading-relaxed text-amber-deep">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden="true">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        <span>{lockMessage}</span>
      </div>
    ) : null;

  if (groups) {
    const ordered = orderTopics(groups, part, pinned);
    const topic = ordered.find((x) => x.topic === activeTopic) ?? ordered[0];
    const currentIdx = topic.questions.findIndex((q) => q.id === selectedId);
    return (
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-line">
          {headerInner(`${list.length} câu · ${groups.length} chủ đề`)}
        </div>
        {lockBanner}
        <div className={`grid grid-cols-[168px_1fr] ${locked ? "opacity-50" : ""}`}>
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
                    disabled={locked}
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
                    disabled={locked}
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
                  disabled={locked}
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
        {headerInner(`${list.length} cue card`)}
      </div>
      {lockBanner}
      <div className={`max-h-[560px] overflow-y-auto space-y-1.5 pr-1 ${locked ? "opacity-50" : ""}`}>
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
                disabled={locked}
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
                disabled={locked}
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
                {done && h.has_audio && (
                  <button
                    type="button"
                    onClick={() => onPlay(h)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
                  >
                    <PlayIcon size={12} /> Nghe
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
                  {h.has_audio && (
                    <button
                      type="button"
                      onClick={() => onPlay(h)}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
                    >
                      <PlayIcon size={12} /> Nghe
                    </button>
                  )}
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
  const retrySourceJobId = params.get("retry");
  const retryFixId = params.get("fix");
  const retryActive = Boolean(retrySourceJobId && retryFixId);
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
  const [micErrorTick, setMicErrorTick] = useState(0);
  // Remount the Recorder after a failed submission/grading so it returns to idle
  // and the learner can record again (the error card stays visible).
  const [recorderInstanceKey, setRecorderInstanceKey] = useState(0);
  const [retryFocus, setRetryFocus] = useState<{
    title: string;
    why: string | null;
    type: string | null;
  } | null>(null);
  const [retrySourceResult, setRetrySourceResult] = useState<SubmissionResult | null>(null);

  useEffect(() => {
    if (!retryActive || !retrySourceJobId || !retryFixId) return;
    let cancelled = false;
    void (async () => {
      try {
        const fix = await getOneFix(retrySourceJobId);
        if (cancelled) return;
        if (fix.has_fix && fix.mistake_id === retryFixId) {
          setRetryFocus({ title: fix.title ?? "Lỗi đã chọn", why: fix.why, type: fix.type });
        } else {
          const list = await listMistakes({ status: "all" });
          if (cancelled) return;
          const mistake = list.items.find((item) => item.id === retryFixId);
          setRetryFocus(
            mistake
              ? { title: mistake.title, why: mistake.explanation, type: mistake.type }
              : { title: "Lỗi đã chọn", why: null, type: null }
          );
        }
        if (fix.source_question) {
          setQuestion((previous) => (previous === fix.source_question ? previous : fix.source_question!));
        }
        const nextPart = partFromSource(fix.source_part);
        if (nextPart) setPart(nextPart);
      } catch {
        if (!cancelled) setRetryFocus({ title: "Lỗi đã chọn", why: null, type: null });
      }
      try {
        const source = await getStatus(retrySourceJobId);
        if (!cancelled) setRetrySourceResult(source.result ?? null);
      } catch {
        /* The fresh result remains usable even if the old one cannot be loaded. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [retryActive, retrySourceJobId, retryFixId]);

  const handleRecorderState = useCallback((state: RecorderVisualState) => {
    setRecorderState(state);
    if (state === "recording") setError(null);
  }, []);
  const handleRecorderAudioError = useCallback((message: string | null) => {
    setMicError(message);
    // Retrying and failing again must collapse the Forecast pane every time,
    // even though the error text is identical.
    if (message) setMicErrorTick((n) => n + 1);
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
        const res = await submitAudio({
          audio: blob,
          filename,
          ieltsPart: part,
          question,
          retrySourceJobId: retryActive ? retrySourceJobId : null,
          retryFixId: retryActive ? retryFixId : null,
        });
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
    [part, question, startPolling, retryActive, retrySourceJobId, retryFixId]
  );

  const resetResult = useCallback(() => {
    stopPolling();
    setJobId(null);
    setStatus(null);
    setResult(null);
    setError(null);
    // The Recorder also resets itself (via its onReset callback) or remounts
    // when a result closes, so the page-level recorder state is idle too.
    setRecorderState("idle");
  }, [stopPolling]);

  useHistoryLayer(Boolean(result), resetResult, "practice-result");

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

  // Practice view (no result yet): the right column is a two-layer stage.
  // The Forecast stays mounted in normal flow so switching layers never changes
  // the column height; the mascot stage covers it absolutely.
  const [practiceRightView, setPracticeRightView] = useState<"forecast" | "mascot">("forecast");
  const forecastPaneRef = useRef<HTMLDivElement | null>(null);
  const mascotPaneRef = useRef<HTMLDivElement | null>(null);
  const forecastCollapseRef = useRef<HTMLButtonElement | null>(null);
  const forecastPillRef = useRef<HTMLButtonElement | null>(null);
  const rightViewFocusIntent = useRef<"forecast" | "mascot" | null>(null);

  // Starting a recording (or a failed mic attempt) collapses the Forecast pane.
  // After that only an explicit Forecast/pill toggle changes the right column,
  // so a Forecast the user re-opens while recording stays open through preview
  // and grading.
  useEffect(() => {
    if (recorderState === "recording") setPracticeRightView("mascot");
  }, [recorderState]);
  useEffect(() => {
    if (micErrorTick > 0) setPracticeRightView("mascot");
  }, [micErrorTick]);

  useEffect(() => {
    const forecast = forecastPaneRef.current;
    const mascot = mascotPaneRef.current;
    if (forecast) {
      (forecast as HTMLElement & { inert: boolean }).inert = practiceRightView !== "forecast";
    }
    if (mascot) {
      (mascot as HTMLElement & { inert: boolean }).inert = practiceRightView !== "mascot";
    }
  }, [practiceRightView, result]);

  useEffect(() => {
    const intent = rightViewFocusIntent.current;
    if (!intent) return;
    rightViewFocusIntent.current = null;
    const id = requestAnimationFrame(() => {
      if (intent === "forecast") {
        forecastCollapseRef.current?.focus({ preventScroll: true });
      } else {
        forecastPillRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [practiceRightView]);

  const openPracticeForecast = useCallback(() => {
    rightViewFocusIntent.current = "forecast";
    setPracticeRightView("forecast");
  }, []);
  const collapsePracticeToMascot = useCallback(() => {
    rightViewFocusIntent.current = "mascot";
    setPracticeRightView("mascot");
  }, []);

  // While an answer is being recorded, reviewed or graded the Forecast can be
  // read and scrolled, but the question/Part cannot be changed.
  const practiceLocked =
    !result &&
    (retryActive ||
      recorderState !== "idle" ||
      submitting ||
      (status != null && status !== "COMPLETED" && status !== "FAILED"));
  const practiceLockMessage =
    retryActive
      ? "Đang luyện lại đúng câu hỏi và lỗi đã chọn."
      : recorderState === "recording"
      ? "Đang ghi âm — dừng ghi âm để đổi câu hỏi."
      : recorderState === "preview"
        ? "Câu trả lời đang chờ gửi — bấm Ghi lại nếu muốn đổi câu hỏi."
        : recorderState === "uploading"
          ? "Đang chấm câu trả lời này — chờ kết quả trước khi đổi câu hỏi."
          : undefined;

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
    if (practiceLocked || retryActive) return;
    resetResult();
    setShowForecast(false);
    setPracticeRightView("forecast");
    setQid(q.id);
    setQuestion(q.question);
    // Selecting a forecast question that has history loads its latest result.
    void loadLatestHistory(q.question, part);
  };

  const switchPart = (p: PartName) => {
    if (p === part || practiceLocked || retryActive) return;
    resetResult();
    setShowForecast(false);
    setForecastPickedNew(false);
    setPracticeRightView("forecast");
    setPart(p);
    const list = questionsByPart(p);
    const first = list[0];
    setQid(first?.id ?? null);
    setQuestion(first?.question ?? "");
  };

  const busy = submitting || (status != null && status !== "COMPLETED" && status !== "FAILED");

  // A failed submit/grade leaves the Recorder in its uploading state. Remount it
  // once so it returns to idle while the error card stays on screen; the learner
  // can then record again ("bấm micro để ghi lại").
  useEffect(() => {
    if (error && recorderState === "uploading") {
      setRecorderInstanceKey((k) => k + 1);
    }
  }, [error, recorderState]);

  // Audio/mic failures and network failures caused while sending the answer
  // keep the existing audio_error pose (they are "we could not receive it"
  // states). A server-side grading failure uses `determined` instead.
  const isAudioFailure =
    !!micError ||
    (!!error && /micro|audio|mạng|network|gửi bài thất bại|kết nối|fetch/i.test(error));
  const practiceMascotState: EnglaVoxMascotState = isAudioFailure
    ? "audio_error"
    : busy || recorderState === "uploading"
      ? "analyzing"
      : recorderState === "recording"
        ? "listening"
        : error
          ? "determined"
          : "sneaky";

  const practiceMascotCopy = (() => {
    if (practiceMascotState === "audio_error") {
      const networkLike =
        !micError && !!error && /mạng|network|gửi bài thất bại|kết nối|fetch/i.test(error);
      if (networkLike) {
        return { title: "Kết nối chưa ổn", hint: "Kiểm tra mạng rồi bấm micro để thử lại." };
      }
      return PRACTICE_MASCOT_COPY.audio_error!;
    }
    if (practiceMascotState === "determined") {
      if (error && /chấm bài thất bại/i.test(error)) {
        return { title: "Có lỗi khi chấm bài", hint: "Thử lại — lượt chấm đã được hoàn" };
      }
      if (error && /hết lượt/i.test(error)) {
        return { title: "Hết lượt chấm hôm nay", hint: "Nâng cấp Pro hoặc mua thêm lượt để tiếp tục" };
      }
      return { title: "Có lỗi khi gửi bài", hint: "Kiểm tra kết nối và thử lại" };
    }
    if (practiceMascotState === "sneaky" && recorderState === "preview") {
      return { title: "Sẵn sàng khi bạn sẵn sàng", hint: "Nghe lại rồi bấm Gửi bài" };
    }
    return PRACTICE_MASCOT_COPY[practiceMascotState] ?? PRACTICE_MASCOT_COPY.sneaky!;
  })();

  const resultContext = {
    part,
    question: question || current?.question,
    createdAt: result ? new Date().toLocaleString("vi-VN", { hour12: false }) : undefined,
    audioJobId: jobId ?? undefined,
    hasAudio: jobId
      ? (historyQuery.data?.find((entry) => entry.job_id === jobId)?.has_audio ?? true)
      : undefined,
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
          disabled={practiceLocked || retryActive}
          title={practiceLocked || retryActive ? "Đang luyện lại đúng câu hỏi cũ" : undefined}
          className={`rounded-xl px-4 py-2 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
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
        <PageTitle title={retryActive ? "Kết quả luyện lại" : "Luyện nói"} />
        {partTabs}
        {retryActive && retrySourceResult && jobId && jobId !== retrySourceJobId && (
          <div className="mb-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.06em]">
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-deep">1 · Kết quả</span>
              <span className="text-muted">→</span>
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-deep">2 · Ghi lại</span>
              <span className="text-muted">→</span>
              <span className="rounded-full bg-amber-soft px-2.5 py-1 text-amber-deep">3 · So sánh</span>
            </div>
            <AttemptCompare
              older={retrySourceResult}
              newer={result}
              olderLabel="Lần trước"
              newerLabel="Lần này"
              olderJobId={retrySourceJobId}
              criterionKey={criterionForType(retryFocus?.type)}
              fixTitle={retryFocus?.title}
            />
          </div>
        )}
        <ResultPanel
          result={result}
          context={resultContext}
          onRetry={() => {
            resetResult();
            setShowForecast(false);
            setForecastPickedNew(false);
            setPracticeRightView("forecast");
            setMicError(null);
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
      <PageTitle title={retryActive ? "Luyện lại với một việc cần sửa" : "Luyện nói"} />
      {partTabs}

      {retryActive && (
        <div className="mb-4 rounded-card border border-brand/30 bg-brand-soft/40 p-4">
          <div className="flex flex-wrap items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface text-brand-deep">
              <MicIcon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-extrabold uppercase tracking-[.08em] text-muted">
                Đang tập trung vào
              </div>
              <div className="mt-1 text-base font-extrabold text-ink">
                {retryFocus?.title ?? "Lỗi đã chọn"}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {retryFocus?.why ??
                  "Cùng câu hỏi, cùng thang chấm — lần này bạn chỉ cần để ý một việc."}
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-muted">
                <CheckIcon size={12} />
                {account?.quota.pro_active
                  ? "Ghi lại không giới hạn lượt (Pro)"
                  : account?.quota.trial_active && account.quota.free_remaining_today > 0
                    ? "Ghi lại dùng 1 lượt miễn phí hôm nay"
                    : "Ghi lại dùng 1 lượt chấm hiện có"}
              </div>
            </div>
            <Link
              href={`/history?view=${encodeURIComponent(retrySourceJobId ?? "")}`}
              className="shrink-0 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink"
            >
              Xem lần trước
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,1fr)]">
        <div className="min-w-0 space-y-5">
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
                disabled={practiceLocked}
                className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg font-semibold disabled:cursor-not-allowed disabled:opacity-70"
                aria-label="Câu hỏi"
              />
              <button
                type="button"
                onClick={() => speak(question)}
                disabled={practiceLocked}
                className="self-start rounded-xl border border-line px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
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
            </div>
          </Card>

          <Recorder
            key={recorderInstanceKey}
            maxSeconds={maxSeconds}
            handsFree={false}
            onComplete={onComplete}
            disabled={busy}
            onReset={resetResult}
            onStateChange={handleRecorderState}
            onAudioError={handleRecorderAudioError}
          />

          {busy && status && <GradingWait status={status} />}

          {!result && !busy && !error && recorderState === "idle" && (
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

        <div className="relative min-w-0 overflow-hidden rounded-card">
          <div
            ref={forecastPaneRef}
            aria-hidden={practiceRightView !== "forecast"}
            className={`relative z-0 transition-all duration-300 ease-out ${
              practiceRightView === "forecast"
                ? "translate-x-0 translate-y-0 opacity-100"
                : "pointer-events-none translate-y-2 opacity-0 lg:translate-y-0 lg:translate-x-[calc(100%+14px)]"
            }`}
          >
            <QuestionBank
              part={part}
              selectedId={current?.id ?? null}
              onSelect={selectQuestion}
              pinned={pinned}
              doneQuestions={doneQuestions}
              onTogglePin={togglePin}
              locked={practiceLocked}
              lockMessage={practiceLockMessage}
              onCollapse={collapsePracticeToMascot}
              collapseButtonRef={forecastCollapseRef}
            />
          </div>

          <div
            ref={mascotPaneRef}
            aria-hidden={practiceRightView !== "mascot"}
            className={`absolute inset-0 z-10 flex flex-col items-center justify-center overflow-hidden rounded-card border border-brand/25 bg-gradient-to-b from-brand-soft/90 via-brand-soft/40 to-surface px-4 py-8 transition-all duration-300 ease-out ${
              practiceRightView === "mascot"
                ? "pointer-events-auto translate-x-0 translate-y-0 scale-100 opacity-100 delay-100"
                : "pointer-events-none translate-y-2 scale-[.98] opacity-0 lg:translate-y-0 lg:translate-x-[42px]"
            }`}
          >
            <button
              ref={forecastPillRef}
              type="button"
              onClick={openPracticeForecast}
              aria-label="Mở Luyện Forecast"
              className="absolute right-3 top-3 z-20 inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-bold text-ink shadow-[0_6px_14px_-10px_rgba(15,23,42,.25)] hover:bg-surface-3"
            >
              Luyện Forecast ›
            </button>
            <span
              className="pointer-events-none absolute left-1/2 top-1/2 h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,.2),transparent_68%)]"
              aria-hidden="true"
            />
            <EnglaVoxMascot
              state={practiceMascotState}
              size={196}
              motion="float"
              className="relative z-10 max-w-[178px] lg:max-w-none"
            />
            <div className="relative z-10 mt-2 inline-flex items-center gap-2 rounded-full border border-brand/25 bg-surface px-3 py-1.5 text-[12px] font-bold text-brand-deep shadow-[0_10px_22px_-16px_rgba(5,150,105,.55)]">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-brand" aria-hidden="true" />
              <span>{practiceMascotCopy.title}</span>
            </div>
            <p className="relative z-10 mt-2 max-w-[280px] text-center text-[12px] leading-relaxed text-muted">
              {practiceMascotCopy.hint}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
