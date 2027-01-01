"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchVocabularyState,
  listMockSessionsApi,
  listRoleplaySessionsApi,
} from "@/features/learner/api";
import {
  deleteRecordingAudio,
  getHistory,
  getSubmissionAudio,
  listRecordings,
  type SpeakingRecording,
} from "@/features/speaking/api";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/ToastProvider";
import {
  AlertTriangleIcon,
  ChevronRightIcon,
  DownloadIcon,
  HeadphonesIcon,
  LockIcon,
  PauseIcon,
  PlayIcon,
  ShieldIcon,
  TrashIcon,
} from "@/shared/ui/Icons";
import { Card, Skeleton } from "@/shared/ui/ui";

const CLOCK = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const DAY = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const PROGRESS_RADIUS = 23;
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS;

function formatDay(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : DAY.format(date);
}

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : CLOCK.format(date);
}

function formatClipDuration(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function formatTotalDuration(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function formatSize(bytes: number | null) {
  if (bytes == null || !Number.isFinite(bytes)) return "—";
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

interface StatDef {
  id: string;
  label: ReactNode;
  value: number | undefined;
  sub: ReactNode;
  pending: boolean;
  failed: boolean;
  spanTwoOnMobile?: boolean;
}

function StatValue({ stat }: { stat: StatDef }) {
  return (
    <div
      data-stat={stat.id}
      className={`rounded-card border border-line bg-surface px-[15px] py-[13px] ${
        stat.spanTwoOnMobile ? "col-span-2 sm:col-span-1" : ""
      }`}
    >
      <div className="text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-muted">
        {stat.label}
      </div>
      {stat.pending ? (
        <>
          <Skeleton className="mt-1.5 h-7 w-12" />
          <Skeleton className="mt-2 h-3 w-24" />
        </>
      ) : (
        <>
          <div
            data-stat-value
            className="mt-0.5 text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-ink tabular"
          >
            {stat.failed ? "—" : (stat.value ?? 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">
            {stat.failed ? "Chưa tải được" : stat.sub}
          </div>
        </>
      )}
    </div>
  );
}

export default function LearningDataPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SpeakingRecording | null>(null);
  const [deleting, setDeleting] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const vocabQuery = useQuery({ queryKey: ["privacy-vocabulary"], queryFn: fetchVocabularyState });
  const historyQuery = useQuery({ queryKey: ["history"], queryFn: getHistory });
  const roleplayQuery = useQuery({
    queryKey: ["learner-roleplay-sessions"],
    queryFn: listRoleplaySessionsApi,
  });
  const mockQuery = useQuery({
    queryKey: ["learner-mock-sessions"],
    queryFn: listMockSessionsApi,
  });
  const recordingsQuery = useQuery({
    queryKey: ["speaking-recordings"],
    queryFn: listRecordings,
  });
  const recordings = recordingsQuery.data ?? [];
  const historyByJob = useMemo(
    () =>
      new Map(
        (historyQuery.data ?? []).map((entry) => [entry.job_id, entry] as const)
      ),
    [historyQuery.data]
  );
  const totalRecordingSeconds = useMemo(
    () => recordings.reduce((sum, recording) => sum + recording.duration_seconds, 0),
    [recordings]
  );
  const coreQueries = [vocabQuery, historyQuery, roleplayQuery, mockQuery];
  const coreFailed = coreQueries.some((query) => query.isError);
  const coreFailedWithoutCache = coreQueries.some(
    (query) => query.isError && query.data === undefined
  );
  const retryCore = () => {
    coreQueries.filter((query) => query.isError).forEach((query) => void query.refetch());
  };

  const clearLoadedAudio = useCallback(() => {
    const element = audioRef.current;
    if (element) {
      element.pause();
      element.removeAttribute("src");
      element.load();
      element.onended = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setPlayingId(null);
    setPausedId(null);
    setProgress(0);
  }, []);

  useEffect(
    () => () => {
      const element = audioRef.current;
      if (element) {
        element.pause();
        element.onended = null;
      }
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    },
    []
  );

  const togglePlay = async (recording: SpeakingRecording) => {
    const id = recording.job_id;
    if (loadingId) return;
    const element = audioRef.current;
    if (element && (playingId === id || pausedId === id)) {
      if (element.paused) {
        setPlayingId(id);
        setPausedId(null);
        void element.play().catch(() => {
          setPlayingId(null);
          setPausedId(null);
          showToast({
            title: "Không thể phát bản ghi âm",
            description: "Bản ghi âm vẫn được giữ. Vui lòng thử lại.",
            variant: "error",
          });
        });
      } else {
        element.pause();
        setPlayingId(null);
        setPausedId(id);
      }
      return;
    }

    setLoadingId(id);
    try {
      const blob = await getSubmissionAudio(id);
      const url = URL.createObjectURL(blob);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = url;
      if (!audioRef.current) audioRef.current = new Audio();
      const player = audioRef.current;
      player.pause();
      player.src = url;
      player.currentTime = 0;
      setProgress(0);
      player.ontimeupdate = () => {
        if (player.duration && Number.isFinite(player.duration)) {
          setProgress(Math.min(1, player.currentTime / player.duration));
        }
      };
      player.onended = () => {
        setPlayingId(null);
        setPausedId(null);
        setProgress(0);
      };
      setPausedId(null);
      await player.play();
      setPlayingId(id);
    } catch {
      setPlayingId(null);
      setPausedId(null);
      setProgress(0);
      showToast({
        title: "Không thể phát bản ghi âm",
        description: "Bản ghi âm vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setLoadingId(null);
    }
  };

  const downloadRecording = async (recording: SpeakingRecording) => {
    if (downloadingId) return;
    setDownloadingId(recording.job_id);
    try {
      const blob = await getSubmissionAudio(recording.job_id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `englavox-${recording.ielts_part.toLowerCase().replace(/\s+/g, "-")}-${formatDay(recording.created_at).replace(/\//g, "-")}.mp3`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast({
        title: "Đã tải bản ghi âm",
        description: "Tệp âm thanh đã được tải xuống thiết bị của bạn.",
      });
    } catch {
      showToast({
        title: "Không thể tải bản ghi âm",
        description: "Bản ghi âm vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const deleteRecording = async () => {
    if (!deleteTarget || deleting) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await deleteRecordingAudio(target.job_id);
      if (playingId === target.job_id || pausedId === target.job_id) clearLoadedAudio();
      queryClient.setQueryData<SpeakingRecording[]>(["speaking-recordings"], (current) =>
        current ? current.filter((recording) => recording.job_id !== target.job_id) : current
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["speaking-recordings"] }),
        queryClient.invalidateQueries({ queryKey: ["history"] }),
      ]);
      setDeleteTarget(null);
      showToast({
        title: "Đã xoá bản ghi âm",
        description: "File âm thanh đã bị xóa vĩnh viễn. Điểm và nhận xét vẫn được giữ.",
      });
    } catch {
      showToast({
        title: "Không thể xóa bản ghi âm",
        description: "Bản ghi âm vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const stats: StatDef[] = [
    {
      id: "vocab",
      label: "Sổ từ",
      value: vocabQuery.data?.notebooks.length,
      sub: vocabQuery.data ? `${vocabQuery.data.entries.length} câu đã lưu` : null,
      pending: vocabQuery.isPending,
      failed: vocabQuery.isError && vocabQuery.data === undefined,
    },
    {
      id: "speaking",
      label: "Lượt luyện nói",
      value: historyQuery.data?.length,
      sub: "Đã chấm",
      pending: historyQuery.isPending,
      failed: historyQuery.isError && historyQuery.data === undefined,
    },
    {
      id: "roleplay",
      label: (
        <>
          <span className="sm:hidden">Roleplay</span>
          <span className="hidden sm:inline">Phiên roleplay</span>
        </>
      ),
      value: roleplayQuery.data?.length,
      sub: `${roleplayQuery.data?.filter((session) => session.ended_at == null).length ?? 0} phiên đang dở`,
      pending: roleplayQuery.isPending,
      failed: roleplayQuery.isError && roleplayQuery.data === undefined,
    },
    {
      id: "mock",
      label: "Bài thi thử",
      value: mockQuery.data?.length,
      sub: `${mockQuery.data?.filter((session) => session.status === "completed").length ?? 0} hoàn thành`,
      pending: mockQuery.isPending,
      failed: mockQuery.isError && mockQuery.data === undefined,
    },
    {
      id: "recordings",
      label: "Bản ghi âm",
      value: recordingsQuery.data?.length,
      sub: (
        <>
          <span className="sm:hidden">
            Tổng {formatTotalDuration(totalRecordingSeconds)} · Xóa không làm mất điểm
          </span>
          <span className="hidden sm:inline">Tổng {formatTotalDuration(totalRecordingSeconds)}</span>
        </>
      ),
      pending: recordingsQuery.isPending,
      failed: recordingsQuery.isError && recordingsQuery.data === undefined,
      spanTwoOnMobile: true,
    },
  ];

  return (
    <div className="max-w-6xl">
      <Link
        href="/account"
        className="mb-4 inline-flex items-center gap-2 text-[12.5px] font-bold text-muted hover:text-ink"
      >
        <ChevronRightIcon size={14} className="rotate-180" /> Tài khoản
      </Link>

      <div className="mb-4">
        <h1 className="text-[22px] font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">
          Dữ liệu học tập của bạn
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Xem dữ liệu học tập EnglaVox đang lưu cho tài khoản của bạn.
        </p>
      </div>

      <div className="mb-4 flex items-center gap-3.5 rounded-card border border-brand/30 bg-brand-soft px-[18px] py-4">
        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-surface text-brand-deep">
          <ShieldIcon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-extrabold tracking-[-0.01em] text-ink">
            Minh bạch dữ liệu học tập.
          </div>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
            <span className="sm:hidden">
              Đây là những gì EnglaVox đang lưu cho tài khoản của bạn.
            </span>
            <span className="hidden sm:inline">
              Đây là những gì EnglaVox đang lưu cho tài khoản của bạn. Bản ghi âm được quản lý
              riêng; xóa bản ghi âm không làm mất điểm hay nhận xét.
            </span>
          </p>
        </div>
        <img
          src="/brand/mascot-core/c03_bow_trust.png"
          alt=""
          className="hidden h-[58px] w-auto shrink-0 sm:block"
        />
      </div>

      {coreFailed &&
        (coreFailedWithoutCache ? (
          <Card className="mb-4">
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 p-4"
            >
              <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
                <AlertTriangleIcon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-sm font-extrabold text-ink">
                  Không tải được dữ liệu học tập
                </b>
                <p className="mt-0.5 text-xs text-muted">
                  Kết nối có thể bị gián đoạn. Số liệu đã tải vẫn được giữ.
                </p>
              </div>
              <button
                type="button"
                onClick={retryCore}
                className="min-h-[44px] rounded-xl bg-brand px-4 py-2.5 text-[12.5px] font-bold text-white sm:min-h-0"
              >
                Thử lại
              </button>
            </div>
          </Card>
        ) : (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FED7AA] bg-amber-soft px-3 py-2 text-xs text-amber-deep"
          >
            <span>Không làm mới được dữ liệu. Đang hiển thị số liệu đã tải.</span>
            <button type="button" onClick={retryCore} className="font-bold underline underline-offset-2">
              Thử lại
            </button>
          </div>
        ))}

      <div className="mb-4 grid grid-cols-2 gap-[11px] sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat) => (
          <StatValue key={stat.id} stat={stat} />
        ))}
      </div>

      <section className="overflow-hidden rounded-card border border-line bg-surface">
        <div className="px-[18px] pb-3 pt-4">
          <h3 className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">
            Bản ghi âm giọng nói{" "}
            {recordingsQuery.data && (
              <span className="ml-1 inline-flex items-center rounded-full bg-surface-3 px-2 py-[3px] align-middle text-[10.5px] font-bold text-muted">
                {recordingsQuery.data.length}
              </span>
            )}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            <span className="sm:hidden">
              Xóa bản ghi âm chỉ xóa file âm thanh; điểm và nhận xét vẫn được giữ.
            </span>
            <span className="hidden sm:inline">
              Xóa bản ghi âm chỉ xóa file âm thanh. Điểm, nhận xét và lịch sử bài làm vẫn được
              giữ.
            </span>
          </p>
        </div>

        {recordingsQuery.isError && recordingsQuery.data && (
          <div
            role="alert"
            className="mx-[18px] mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FED7AA] bg-amber-soft px-3 py-2 text-xs text-amber-deep"
          >
            <span>Không làm mới được bản ghi âm. Đang hiển thị danh sách đã tải.</span>
            <button
              type="button"
              onClick={() => void recordingsQuery.refetch()}
              className="font-bold underline underline-offset-2"
            >
              Thử lại
            </button>
          </div>
        )}

        {recordingsQuery.isPending ? (
          <div role="status" aria-live="polite">
            <span className="sr-only">Đang tải bản ghi âm…</span>
            {[0, 1].map((index) => (
              <div
                key={index}
                aria-hidden
                className="flex items-center gap-3 border-t border-line px-[18px] py-3"
              >
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : recordingsQuery.isError && recordingsQuery.data === undefined ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 border-t border-line px-[18px] py-4"
          >
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
              <AlertTriangleIcon size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-sm font-extrabold text-ink">
                Không tải được bản ghi âm
              </b>
              <p className="mt-0.5 text-xs text-muted">
                Bản ghi âm vẫn được giữ. Vui lòng thử lại.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void recordingsQuery.refetch()}
              className="min-h-[44px] rounded-xl bg-brand px-4 py-2.5 text-[12.5px] font-bold text-white sm:min-h-0"
            >
              Thử lại
            </button>
          </div>
        ) : recordings.length === 0 ? (
          <div className="border-t border-line px-[18px] pb-7 pt-6 text-center">
            <span className="mx-auto mb-3 grid h-[46px] w-[46px] place-items-center rounded-full bg-brand-soft text-brand-deep">
              <HeadphonesIcon size={20} />
            </span>
            <h4 className="text-[13.5px] font-extrabold text-ink">
              Chưa có bản ghi âm giọng nói
            </h4>
            <p className="mt-1 text-[12px] text-muted">
              Các bài luyện nói đã nộp sẽ xuất hiện ở đây.
            </p>
          </div>
        ) : (
          recordings.map((recording) => {
            const playing = playingId === recording.job_id;
            const paused = pausedId === recording.job_id;
            const audioActive = playing || paused;
            const loading = loadingId === recording.job_id;
            const downloading = downloadingId === recording.job_id;
            const band = historyByJob.get(recording.job_id)?.overall_band ?? null;
            return (
              <div
                key={recording.job_id}
                data-recording-id={recording.job_id}
                className="flex flex-wrap items-center gap-3 border-t border-line px-[18px] py-3 sm:flex-nowrap"
              >
                <span
                  data-progress-value={audioActive ? progress.toFixed(3) : undefined}
                  className="relative grid h-[52px] w-[52px] shrink-0 place-items-center sm:h-[44px] sm:w-[44px]"
                >
                  {audioActive && (
                    <svg
                      data-progress-ring
                      viewBox="0 0 52 52"
                      aria-hidden
                      className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                    >
                      <circle
                        cx="26"
                        cy="26"
                        r={PROGRESS_RADIUS}
                        fill="none"
                        stroke="rgb(var(--line))"
                        strokeWidth="2"
                      />
                      <circle
                        cx="26"
                        cy="26"
                        r={PROGRESS_RADIUS}
                        fill="none"
                        stroke="rgb(var(--brand))"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={PROGRESS_CIRCUMFERENCE}
                        strokeDashoffset={PROGRESS_CIRCUMFERENCE * (1 - progress)}
                        className="transition-[stroke-dashoffset] duration-200 ease-linear motion-reduce:transition-none"
                      />
                    </svg>
                  )}
                  <button
                    type="button"
                    onClick={() => void togglePlay(recording)}
                    disabled={Boolean(loadingId)}
                    aria-label={
                      playing
                        ? `Tạm dừng bản ghi âm ${recording.ielts_part}`
                        : paused
                          ? `Tiếp tục phát bản ghi âm ${recording.ielts_part}`
                          : `Phát bản ghi âm ${recording.ielts_part}`
                    }
                    className="relative grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full border border-line bg-surface text-brand-deep disabled:opacity-60 sm:h-9 sm:w-9"
                  >
                    {loading ? (
                      <span className="block h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                    ) : playing ? (
                      <PauseIcon size={14} />
                    ) : (
                      <PlayIcon size={14} />
                    )}
                  </button>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-[13px] font-bold leading-snug text-ink">
                    {recording.question}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-muted">
                    <span>Luyện nói · {recording.ielts_part}</span>
                    {band != null && (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand-deep">
                        Band {band.toFixed(1)}
                      </span>
                    )}
                    <span>
                      · {formatDay(recording.created_at)}
                      <span className="hidden sm:inline"> · {formatTime(recording.created_at)}</span> ·{" "}
                      {formatClipDuration(recording.duration_seconds)} ·{" "}
                      {formatSize(recording.size_bytes)}
                    </span>
                  </div>
                </div>
                <div className="flex w-full gap-2 sm:w-auto sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => void downloadRecording(recording)}
                    disabled={Boolean(downloadingId)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink disabled:opacity-50 sm:min-h-0 sm:flex-none"
                  >
                    <DownloadIcon size={14} /> {downloading ? "Đang tải…" : "Tải xuống"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(recording)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-danger-soft px-3.5 py-2 text-xs font-bold text-danger sm:min-h-0 sm:flex-none"
                  >
                    <TrashIcon size={14} /> Xóa
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
        <LockIcon size={15} className="mt-0.5 shrink-0" />
        <div>
          <span className="sm:hidden">
            Trang này chỉ hiển thị dữ liệu học tập; bản ghi âm được quản lý riêng.
          </span>
          <span className="hidden sm:inline">
            Trang này chỉ hiển thị dữ liệu học tập. Bản ghi âm được quản lý riêng ở mục trên;
            roleplay chỉ lưu văn bản nên không có bản ghi âm roleplay.
          </span>
        </div>
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        kicker="Xóa vĩnh viễn"
        tone="danger"
        title="Xóa bản ghi âm này?"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2.5 text-[12.5px] font-bold text-ink disabled:opacity-50 sm:min-h-0"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void deleteRecording()}
              disabled={deleting}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-danger px-4 py-2.5 text-[12.5px] font-bold text-white disabled:opacity-50 sm:min-h-0"
            >
              <TrashIcon size={15} /> {deleting ? "Đang xóa…" : "Xóa bản ghi âm"}
            </button>
          </>
        }
      >
        <p>
          File âm thanh sẽ bị xóa vĩnh viễn. Điểm, nhận xét và lịch sử bài làm vẫn được giữ.
        </p>
      </Dialog>
    </div>
  );
}
