"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteMockSessionApi,
  getMockSessionApi,
  type ApiMockAnswer,
  type ApiMockQuestion,
  type ApiMockSession,
} from "@/features/learner/api";
import { getStatus } from "@/features/speaking/api";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/ToastProvider";
import { ChevronRightIcon, InfoIcon, TrashIcon } from "@/shared/ui/Icons";
import { PageTitle, Skeleton } from "@/shared/ui/ui";
import {
  formatClock,
  formatDateTime,
  formatInfoDateTime,
  mockModeLabel,
  mockModeShort,
  mockStatusLabel,
} from "../lib/sessionDisplay";
import { HistoryState } from "./HistoryStates";

function Chip({ children, brand = false }: { children: ReactNode; brand?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-[3px] text-[10.5px] font-bold ${
        brand ? "bg-brand-soft text-brand-deep" : "bg-surface-3 text-muted"
      }`}
    >
      {children}
    </span>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3.5 border-b border-dashed border-line py-2.5 text-[12.5px] last:border-b-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-bold text-ink">{value}</span>
    </div>
  );
}

interface GroupedQuestion {
  question: ApiMockQuestion;
  index: number;
  answer: ApiMockAnswer | null;
}

function groupQuestions(session: ApiMockSession) {
  const usedAnswers = new Set<number>();
  const groups: { part: string; items: GroupedQuestion[] }[] = [];
  session.questions.forEach((question, index) => {
    let answer: ApiMockAnswer | null = null;
    session.answers.forEach((candidate, candidateIndex) => {
      if (answer || usedAnswers.has(candidateIndex)) return;
      if (candidate.question !== question.question) return;
      if (candidate.part && question.part && candidate.part !== question.part) return;
      answer = candidate;
      usedAnswers.add(candidateIndex);
    });
    const part = question.part || "Part";
    let group = groups.find((item) => item.part === part);
    if (!group) {
      group = { part, items: [] };
      groups.push(group);
    }
    group.items.push({ question, index, answer });
  });
  return groups;
}

export default function MockSessionDetail() {
  const params = useParams<{ sessionId: string }>();
  const sessionId = params.sessionId;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ["learner-mock-session", sessionId],
    queryFn: () => getMockSessionApi(sessionId),
    enabled: Boolean(sessionId),
    retry: false,
  });
  const session = sessionQuery.data;
  const jobIds = useMemo(
    () =>
      Array.from(
        new Set(
          (session?.answers ?? [])
            .map((answer) => answer.job_id)
            .filter((jobId): jobId is string => Boolean(jobId))
        )
      ),
    [session?.answers]
  );
  const statusQueries = useQueries({
    queries: jobIds.map((jobId) => ({
      queryKey: ["job-status", jobId],
      queryFn: () => getStatus(jobId),
      staleTime: 30_000,
      retry: false,
    })),
  });
  const statusByJob = new Map(
    jobIds.map((jobId, index) => [jobId, statusQueries[index]] as const)
  );
  const groups = useMemo(() => (session ? groupQuestions(session) : []), [session]);
  const answeredCount = session?.answers.length ?? 0;

  const deleteSession = async () => {
    if (!session || deleting) return;
    setDeleting(true);
    try {
      await deleteMockSessionApi(session.id);
      queryClient.removeQueries({ queryKey: ["learner-mock-session", session.id] });
      await queryClient.invalidateQueries({ queryKey: ["learner-mock-sessions"] });
      setDeleteOpen(false);
      showToast({ title: "Đã xóa phiên thi thử" });
      router.push("/history?tab=mock");
    } catch {
      showToast({
        title: "Không thể xóa phiên thi thử",
        description: "Bài thi thử vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (sessionQuery.isPending) {
    return (
      <div className="max-w-6xl">
        <Skeleton className="mb-4 h-4 w-36" />
        <div role="status" aria-live="polite">
          <span className="sr-only">Đang tải bài thi thử…</span>
          <Skeleton className="mb-4 h-16 w-full" />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Skeleton className="h-80" />
            <Skeleton className="h-64" />
          </div>
        </div>
      </div>
    );
  }

  if (sessionQuery.isError || !session) {
    return (
      <div className="max-w-6xl">
        <Link
          href="/history?tab=mock"
          className="mb-4 inline-flex items-center gap-2 text-[12.5px] font-bold text-muted hover:text-ink"
        >
          <ChevronRightIcon size={14} className="rotate-180" /> Lịch sử Thi thử
        </Link>
        <PageTitle title="Không tải được bài thi thử" />
        <HistoryState
          error
          title="Bài thi thử có thể đã bị xóa hoặc kết nối bị gián đoạn"
          description="Dữ liệu của bạn vẫn an toàn. Quay lại lịch sử hoặc thử tải lại bài thi này."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void sessionQuery.refetch()}
                className="min-h-[44px] rounded-xl bg-brand px-4 py-2.5 text-[13px] font-bold text-white sm:min-h-0"
              >
                Thử lại
              </button>
              <Link
                href="/history?tab=mock"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] font-bold text-ink sm:min-h-0"
              >
                Lịch sử Thi thử
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl">
      <Link
        href="/history?tab=mock"
        className="mb-4 inline-flex items-center gap-2 text-[12.5px] font-bold text-muted hover:text-ink"
      >
        <ChevronRightIcon size={14} className="rotate-180" /> Lịch sử Thi thử
      </Link>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">
              {mockModeLabel(session.mode)}
            </h1>
            <Chip brand={session.status !== "completed"}>{mockStatusLabel(session.status)}</Chip>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {formatDateTime(session.created_at)} · {session.questions.length} câu · {answeredCount}/
            {session.questions.length} câu đã trả lời
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link
            href="/mock"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12.5px] font-bold text-ink sm:min-h-0 sm:flex-none"
          >
            Làm bài khác
          </Link>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger sm:min-h-0 sm:flex-none"
          >
            <TrashIcon size={15} /> Xóa phiên
          </button>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-[18px]">
        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex items-start justify-between gap-4 border-b border-line px-[18px] pb-3 pt-4">
            <div>
              <h3 className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">
                Câu hỏi &amp; câu trả lời
              </h3>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                Nhóm theo Part, giữ đúng thứ tự trong bài thi.
              </p>
            </div>
          </div>
          <div className="px-[18px] pb-1.5 pt-1">
            {groups.map((group) => (
              <div key={group.part}>
                <div className="pb-2 pt-4 text-[10.5px] font-extrabold uppercase tracking-[0.11em] text-muted">
                  {group.part}
                </div>
                {group.items.map(({ question, index, answer }) => {
                  const jobId = answer?.job_id ?? null;
                  const status = jobId ? statusByJob.get(jobId) : undefined;
                  const hasResult = Boolean(status?.data?.result);
                  return (
                    <div
                      key={`${group.part}-${index}`}
                      className="mb-2.5 rounded-[13px] border border-line px-3.5 py-[13px]"
                    >
                      <div className="flex items-start justify-between gap-3.5">
                        <div>
                          <div className="mb-1 text-xs text-muted">Câu {index + 1}</div>
                          <div className="text-[13.5px] font-bold text-ink">
                            {question.question}
                          </div>
                        </div>
                        <Chip brand={Boolean(answer)}>
                          {answer ? "Đã trả lời" : "Chưa trả lời"}
                        </Chip>
                      </div>
                      {answer && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-dashed border-line pt-2.5">
                          <span className="text-[11.5px] text-muted">
                            {!jobId
                              ? "Chưa có bài chấm"
                              : status?.isPending
                                ? "Đang tải bài chấm…"
                                : hasResult
                                  ? status?.data?.updated_at
                                    ? `Bài chấm lúc ${formatClock(new Date(status.data.updated_at * 1000).toISOString())}`
                                    : "Đã chấm"
                                  : "Chưa có bài chấm"}
                          </span>
                          {hasResult && jobId && (
                            <Link
                              href={`/history?view=${encodeURIComponent(jobId)}`}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold text-ink sm:min-h-0 sm:py-1.5"
                            >
                              Xem bài chấm <ChevronRightIcon size={13} />
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mx-[18px] mb-[18px] mt-1 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
            <InfoIcon size={15} className="mt-0.5 shrink-0" />
            <div>
              “Xem bài chấm” mở bài chấm gốc của từng câu trả lời. Không có chấm điểm mới ở màn
              hình này.
            </div>
          </div>
        </section>

        <aside className="lg:sticky lg:top-4">
          <div className="rounded-card border border-line bg-surface p-[18px]">
            <h3 className="mb-3 text-[13px] font-extrabold tracking-[0.01em] text-ink">
              Thông tin bài thi
            </h3>
            <InfoRow label="Chế độ" value={mockModeShort(session.mode)} />
            <InfoRow label="Trạng thái" value={mockStatusLabel(session.status)} />
            <InfoRow label="Số câu" value={String(session.questions.length)} />
            <InfoRow
              label="Đã trả lời"
              value={`${answeredCount} / ${session.questions.length}`}
            />
            <InfoRow label="Bắt đầu" value={formatInfoDateTime(session.created_at)} />
            <div className="my-3.5 h-px bg-line" />
            <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
              <InfoIcon size={15} className="mt-0.5 shrink-0" />
              <div>
                Bài thi thử chỉ lưu danh sách câu hỏi và liên kết tới bài chấm.{" "}
                <b className="font-bold text-ink">Không lưu bản ghi âm của riêng bài thi thử</b>;
                file âm thanh thuộc về các bài luyện nói.
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        kicker="Xóa vĩnh viễn"
        tone="danger"
        title="Xóa phiên thi thử?"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
              className="min-h-[44px] rounded-xl border border-line bg-surface px-4 py-2.5 text-[12.5px] font-bold text-ink disabled:opacity-50 sm:min-h-0"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void deleteSession()}
              disabled={deleting}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-danger px-4 py-2.5 text-[12.5px] font-bold text-white disabled:opacity-50 sm:min-h-0"
            >
              <TrashIcon size={15} /> {deleting ? "Đang xóa…" : "Xóa phiên"}
            </button>
          </>
        }
      >
        <p>
          Bài thi thử sẽ bị xóa vĩnh viễn. Các bài chấm nói và bản ghi âm vẫn được giữ trong lịch
          sử luyện nói.
        </p>
      </Dialog>
    </div>
  );
}
