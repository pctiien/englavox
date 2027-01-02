"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getHistory, getStatus, getSubmissionAudio } from "@/features/speaking/api";
import { useHistoryLayer } from "@/shared/hooks/useHistoryLayer";
import type { HistoryItem, SubmissionResult } from "@/shared/types";
import { Card, NotesEmptyIllustration, Skeleton } from "@/shared/ui/ui";
import { ResultPanel } from "@/features/speaking/components/ResultPanel";
import { AttemptCompare } from "@/features/speaking/components/AttemptCompare";
import { AlertTriangleIcon, CloseIcon, PauseIcon, PlayIcon } from "@/shared/ui/Icons";
import HistoryTabs, { type HistoryTab } from "./HistoryTabs";
import MockHistoryPanel from "./MockHistoryPanel";
import RoleplayHistoryPanel from "./RoleplayHistoryPanel";

const PART_FILTERS = ["All", "Part 1", "Part 2", "Part 3"];

interface Attempt {
  h: HistoryItem;
  result?: SubmissionResult | null;
}

export default function HistoryPage() {
  const history = useQuery({ queryKey: ["history"], queryFn: getHistory });
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: HistoryTab = tabParam === "roleplay" ? "roleplay" : tabParam === "mock" ? "mock" : "speaking";
  const viewJobId = searchParams.get("view");
  const compareJobId = searchParams.get("compare");
  const compareCriterion = searchParams.get("criterion");
  const [part, setPart] = useState("All");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, SubmissionResult | null>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  // The loaded row (kept after a pause so the same clip can resume at the
  // paused position). `playingId` only tracks rows that are currently playing.
  const [pausedId, setPausedId] = useState<string | null>(null);

  // Group attempts by part + question (newest first).
  const groups = useMemo(() => {
    const list = (history.data ?? []).filter(
      (h) => part === "All" || h.ielts_part === part
    );
    const map = new Map<string, Attempt[]>();
    for (const h of list) {
      const key = `${h.ielts_part}::${h.question}`;
      const arr = map.get(key) ?? [];
      arr.push({ h });
      map.set(key, arr);
    }
    return [...map.entries()]
      .map(([key, attempts]) => {
        const sorted = [...attempts].sort(
          (a, b) => new Date(b.h.created_at).getTime() - new Date(a.h.created_at).getTime()
        );
        const bands = sorted
          .map((a) => a.h.overall_band)
          .filter((b): b is number => b != null);
        return {
          key,
          part: sorted[0].h.ielts_part,
          question: sorted[0].h.question,
          attempts: sorted,
          latestBand: sorted[0].h.overall_band,
          bestBand: bands.length ? Math.max(...bands) : null,
          latestAt: sorted[0].h.created_at,
        };
      })
      .sort((a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime());
  }, [history.data, part]);

  const selected = useMemo(() => {
    if (!selectedJobId) return null;
    for (const g of groups) {
      const a = g.attempts.find((x) => x.h.job_id === selectedJobId);
      if (a) return a;
    }
    return null;
  }, [groups, selectedJobId]);

  useHistoryLayer(Boolean(selected), () => setSelectedJobId(null), "history-result");

  const openAttempt = async (h: HistoryItem) => {
    setSelectedJobId(h.job_id);
    if (h.job_id in results) return;
    if (h.status !== "COMPLETED") return;
    setLoadingId(h.job_id);
    try {
      const s = await getStatus(h.job_id);
      setResults((r) => ({ ...r, [h.job_id]: s.result ?? null }));
    } catch {
      setResults((r) => ({ ...r, [h.job_id]: null }));
    } finally {
      setLoadingId(null);
    }
  };

  useEffect(() => {
    if (!viewJobId || activeTab !== "speaking" || selectedJobId === viewJobId) return;
    const item = history.data?.find((entry) => entry.job_id === viewJobId);
    if (!item) return;
    void openAttempt(item);
    router.replace(
      compareJobId ? `/history?compare=${encodeURIComponent(compareJobId)}` : "/history",
      { scroll: false }
    );
  }, [activeTab, compareJobId, history.data, router, selectedJobId, viewJobId]);

  useEffect(() => {
    if (!compareJobId || compareJobId in results) return;
    const item = history.data?.find((entry) => entry.job_id === compareJobId);
    if (!item || item.status !== "COMPLETED") return;
    let cancelled = false;
    getStatus(compareJobId)
      .then((status) => {
        if (!cancelled) setResults((current) => ({ ...current, [compareJobId]: status.result ?? null }));
      })
      .catch(() => {
        if (!cancelled) setResults((current) => ({ ...current, [compareJobId]: null }));
      });
    return () => {
      cancelled = true;
    };
  }, [compareJobId, history.data, results]);

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const togglePlay = async (h: HistoryItem) => {
    // Clicking the row that is currently playing pauses it and returns the
    // button to "Nghe". Clicking that same row again resumes at the paused
    // position instead of reloading from the start.
    if (audioRef.current && (playingId === h.job_id || pausedId === h.job_id)) {
      const el = audioRef.current;
      if (el.paused) {
        void el.play().catch(() => {});
        setPlayingId(h.job_id);
        setPausedId(null);
      } else {
        el.pause();
        setPlayingId(null);
        setPausedId(h.job_id);
      }
      return;
    }
    try {
      const blob = await getSubmissionAudio(h.job_id);
      const url = URL.createObjectURL(blob);
      if (!audioRef.current) audioRef.current = new Audio();
      const el = audioRef.current;
      // Stop any other recording that may still be playing before swapping src.
      el.pause();
      el.src = url;
      setPlayingId(h.job_id);
      setPausedId(null);
      // When the clip runs out, reset the button to "Nghe" (not "Tiếp tục")
      // because there is no paused position to resume from.
      el.onended = () => {
        setPlayingId(null);
        setPausedId(null);
      };
      void el.play().catch(() => {});
    } catch {
      /* ignore */
    }
  };

  if (selected) {
    const selectedResult = results[selected.h.job_id];
    const compareAttempt = compareJobId
      ? history.data?.find((entry) => entry.job_id === compareJobId) ?? null
      : null;
    const compareResult = compareJobId ? results[compareJobId] : null;
    const selectedIsOlder = compareAttempt
      ? new Date(selected.h.created_at).getTime() <= new Date(compareAttempt.created_at).getTime()
      : false;
    const olderEntry = selectedIsOlder ? selected.h : compareAttempt;
    const newerEntry = selectedIsOlder ? compareAttempt : selected.h;
    const olderResult = selectedIsOlder ? selectedResult : compareResult;
    const newerResult = selectedIsOlder ? compareResult : selectedResult;
    return (
      <div className="max-w-6xl">
        <button
          type="button"
          onClick={() => setSelectedJobId(null)}
          className="mb-4 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-2"
        >
          <CloseIcon size={16} /> Quay lại lịch sử
        </button>

        {compareJobId && compareAttempt && olderResult && newerResult && olderEntry && newerEntry && (
          <div className="mb-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.06em]">
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-deep">1 · Kết quả</span>
              <span className="text-muted">→</span>
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-deep">2 · Ghi lại</span>
              <span className="text-muted">→</span>
              <span className="rounded-full bg-amber-soft px-2.5 py-1 text-amber-deep">3 · So sánh</span>
            </div>
            <AttemptCompare
              older={olderResult as SubmissionResult}
              newer={newerResult as SubmissionResult}
              olderLabel="Lần trước"
              newerLabel="Lần này"
              olderJobId={olderEntry.job_id}
              criterionKey={compareCriterion}
            />
          </div>
        )}
        {loadingId === selected.h.job_id ? (
          <div className="space-y-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-60" />
          </div>
        ) : results[selected.h.job_id] ? (
          <ResultPanel
            result={results[selected.h.job_id] as SubmissionResult}
            context={{
              part: selected.h.ielts_part,
              question: selected.h.question,
              createdAt: new Date(selected.h.created_at).toLocaleString("vi-VN", { hour12: false }),
              audioJobId: selected.h.job_id,
              hasAudio: selected.h.has_audio,
            }}
            oneFixEntry="history"
          />
        ) : (
          <Card className="p-5 text-sm text-muted">
            {selected.h.status === "COMPLETED"
              ? "Không tải được kết quả."
              : "Bài chưa có kết quả chấm."}
          </Card>
        )}
      </div>
    );
  }

  const historySub =
    activeTab === "roleplay"
      ? "Xem lại những gì bạn đã luyện. Phiên đang dở được ghim trên cùng để tiếp tục."
      : "Xem lại bài luyện nói, phiên roleplay và bài thi thử của bạn.";
  const mobileHistorySub =
    activeTab === "roleplay"
      ? "Phiên đang dở được ghim trên cùng."
      : activeTab === "mock"
        ? "Xem lại các bài thi thử đã làm."
        : "Xem lại các bài luyện nói của bạn.";

  return (
    <div className="max-w-6xl">
      <div className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-ink">Lịch sử</h1>
            <p className="mt-1 text-sm text-muted">
              <span className="sm:hidden">{mobileHistorySub}</span>
              <span className="hidden sm:inline">{historySub}</span>
            </p>
          </div>
          <Link
            href="/mistakes"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:bg-surface-3"
          >
            <AlertTriangleIcon size={14} /> Sổ lỗi
          </Link>
        </div>
      </div>
      <HistoryTabs active={activeTab} />

      <div
        id="history-panel"
        role="tabpanel"
        aria-labelledby={`history-tab-${activeTab}`}
      >
      {activeTab === "roleplay" ? (
        <RoleplayHistoryPanel />
      ) : activeTab === "mock" ? (
        <MockHistoryPanel />
      ) : (
        <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PART_FILTERS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPart(p)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              part === p ? "bg-brand text-white" : "bg-surface border border-line text-muted"
            }`}
          >
            {p}
          </button>
        ))}
        <span className="text-xs text-muted ml-2">
          {groups.length} câu hỏi · {groups.reduce((s, g) => s + g.attempts.length, 0)} lần luyện
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => setOpenGroups(new Set(groups.map((g) => g.key)))}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
          >
            Mở tất cả
          </button>
          <button
            type="button"
            onClick={() => setOpenGroups(new Set())}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
          >
            Đóng tất cả
          </button>
        </div>
      </div>

      {history.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : groups.length === 0 ? (
        <Card>
          <NotesEmptyIllustration
            title="Chưa có bài luyện nào"
            action={
              <Link
                href="/practice"
                className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"
              >
                Luyện nói ngay
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {groups.map((g) => {
            const open = openGroups.has(g.key) || expandedGroup === g.key;
            return (
              <Card key={g.key} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setExpandedGroup(open ? null : g.key);
                    toggleGroup(g.key);
                  }}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-surface-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand-deep">
                        {g.part}
                      </span>
                      <span className="text-[15px] font-extrabold text-ink">{g.question}</span>
                      <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-bold text-muted">
                        {g.attempts.length} lần luyện
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      Từ {new Date(g.latestAt).toLocaleDateString("vi-VN")} · điểm gần nhất{" "}
                      {g.latestBand != null ? g.latestBand.toFixed(1) : "—"} · cao nhất{" "}
                      {g.bestBand != null ? g.bestBand.toFixed(1) : "—"}
                    </div>
                  </div>
                  {g.latestBand != null && (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-sm font-extrabold text-white">
                      {g.latestBand.toFixed(1)}
                    </span>
                  )}
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-xs text-muted transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  >
                    ⌄
                  </span>
                </button>

                {open && (
                  <div className="border-t border-line">
                    {g.attempts.map((a, idx) => {
                      const h = a.h;
                      const result = results[h.job_id];
                      const done = h.status === "COMPLETED";
                      const scores = result?.grading.scores;
                      return (
                        <div
                          key={h.job_id}
                          className="flex flex-wrap items-start gap-3 border-b border-line px-5 py-3 last:border-b-0"
                        >
                          <span
                            className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold ${
                              idx === 0 ? "bg-brand text-white" : "bg-surface-3 text-brand-deep"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <b className="text-[13px] text-ink">
                                {idx === 0 ? "Lần mới nhất" : `Lần ${g.attempts.length - idx}`}
                              </b>
                              <span className="text-[11.5px] text-muted">
                                {new Date(h.created_at).toLocaleString("vi-VN", { hour12: false })} ·{" "}
                                {Math.floor(h.duration_seconds / 60)}:
                                {String(h.duration_seconds % 60).padStart(2, "0")}
                              </span>
                              {!done && (
                                <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10.5px] font-extrabold text-amber-deep">
                                  Chấm thất bại
                                </span>
                              )}
                            </div>
                            {scores && (
                              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
                                {(
                                  [
                                    ["Trôi chảy", scores.fluency_coherence],
                                    ["Từ vựng", scores.lexical_resource],
                                    ["Ngữ pháp", scores.grammatical_range_accuracy],
                                    ["Phát âm", scores.pronunciation],
                                  ] as [string, number][]
                                ).map(([label, v]) => (
                                  <span key={label}>
                                    {label}{" "}
                                    <b
                                      className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] text-white ${
                                        v >= 6.5 ? "bg-brand" : v >= 5.5 ? "bg-amber" : "bg-danger"
                                      }`}
                                    >
                                      {v.toFixed(1)}
                                    </b>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void openAttempt(h)}
                              className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-bold text-brand-deep"
                            >
                              Xem chấm chữa
                            </button>
                            <Link
                              href={`/practice?part=${encodeURIComponent(g.part)}&q=${encodeURIComponent(g.question)}`}
                              className="rounded-lg bg-brand px-2.5 py-1.5 text-xs font-bold text-white"
                            >
                              Luyện lại
                            </Link>
                            {done && h.has_audio && (
                              <button
                                type="button"
                                onClick={() => void togglePlay(h)}
                                title={
                                  playingId === h.job_id
                                    ? "Tạm dừng bản ghi âm"
                                    : pausedId === h.job_id
                                      ? "Nghe tiếp bản ghi âm"
                                      : "Nghe bản ghi âm"
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink"
                              >
                                {playingId === h.job_id
                                  ? (
                                      <>
                                        <PauseIcon size={12} /> Tạm dừng
                                      </>
                                    )
                                  : pausedId === h.job_id
                                    ? (
                                        <>
                                          <PlayIcon size={12} /> Tiếp tục
                                        </>
                                      )
                                    : (
                                        <>
                                          <PlayIcon size={12} /> Nghe
                                        </>
                                      )}
                              </button>
                            )}
                            {done && g.attempts.some((other) => other.h.job_id !== h.job_id && other.h.status === "COMPLETED") && (
                              <Link
                                href={`/history?view=${encodeURIComponent(h.job_id)}&compare=${encodeURIComponent(
                                  g.attempts.find(
                                    (other) => other.h.job_id !== h.job_id && other.h.status === "COMPLETED"
                                  )!.h.job_id
                                )}`}
                                className="rounded-lg bg-amber-soft px-2.5 py-1.5 text-xs font-bold text-amber-deep"
                              >
                                So sánh
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
        </>
      )}
      </div>
    </div>
  );
}
