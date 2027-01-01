"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteRoleplaySessionApi,
  endRoleplaySessionApi,
  getRoleplaySessionApi,
} from "@/features/learner/api";
import { getRoleplayScenarios } from "@/features/roleplay/api";
import { ROLEPLAY_TRANSCRIPT_PAGE_SIZE } from "@/features/roleplay/lib/roleplay";
import { Dialog } from "@/shared/ui/Dialog";
import { useToast } from "@/shared/ui/ToastProvider";
import {
  ChevronRightIcon,
  InfoIcon,
  LockIcon,
  TrashIcon,
} from "@/shared/ui/Icons";
import { Card, PageTitle, Skeleton } from "@/shared/ui/ui";
import {
  formatClock,
  formatDateTime,
  formatInfoDateTime,
} from "../lib/sessionDisplay";
import { HistoryState } from "./HistoryStates";

function Chip({
  children,
  brand = false,
}: {
  children: ReactNode;
  brand?: boolean;
}) {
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

function Note({ children, lock = false }: { children: ReactNode; lock?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
      {lock ? <LockIcon size={15} className="mt-0.5 shrink-0" /> : <InfoIcon size={15} className="mt-0.5 shrink-0" />}
      <div>{children}</div>
    </div>
  );
}

export default function RoleplaySessionDetail() {
  const params = useParams<{ sessionId: string }>();
  const sessionId = params.sessionId;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [visibleCount, setVisibleCount] = useState(ROLEPLAY_TRANSCRIPT_PAGE_SIZE);

  const detailQuery = useQuery({
    queryKey: ["learner-roleplay-session", sessionId],
    queryFn: () => getRoleplaySessionApi(sessionId),
    enabled: Boolean(sessionId),
    retry: false,
  });
  const scenariosQuery = useQuery({
    queryKey: ["roleplay-scenarios"],
    queryFn: ({ signal }) => getRoleplayScenarios(signal),
    retry: 1,
  });
  const detail = detailQuery.data;
  const session = detail?.session;
  const messages = useMemo(
    () => [...(detail?.messages ?? [])].sort((a, b) => a.seq - b.seq),
    [detail?.messages]
  );
  const visibleMessages = messages.slice(-visibleCount);
  const topic = scenariosQuery.data?.find((item) => item.id === session?.scenario_id)?.category;
  const title = session?.scenario_title || session?.scenario_id || "Roleplay";
  const active = session?.ended_at == null;

  useEffect(() => {
    setVisibleCount(ROLEPLAY_TRANSCRIPT_PAGE_SIZE);
  }, [sessionId]);

  const endSession = async () => {
    if (!session || ending) return;
    setEnding(true);
    try {
      await endRoleplaySessionApi(session.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["learner-roleplay-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["learner-roleplay-session", session.id] }),
      ]);
      showToast({ title: "Đã kết thúc phiên roleplay" });
    } catch {
      showToast({
        title: "Không thể kết thúc phiên roleplay",
        description: "Transcript vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setEnding(false);
    }
  };

  const deleteSession = async () => {
    if (!session || deleting) return;
    setDeleting(true);
    try {
      await deleteRoleplaySessionApi(session.id);
      queryClient.removeQueries({ queryKey: ["learner-roleplay-session", session.id] });
      await queryClient.invalidateQueries({ queryKey: ["learner-roleplay-sessions"] });
      setDeleteOpen(false);
      showToast({ title: "Đã xóa phiên roleplay" });
      router.push("/history?tab=roleplay");
    } catch {
      showToast({
        title: "Không thể xóa phiên roleplay",
        description: "Phiên vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (detailQuery.isPending) {
    return (
      <div className="max-w-6xl">
        <Skeleton className="mb-4 h-4 w-36" />
        <div role="status" aria-live="polite">
          <span className="sr-only">Đang tải phiên roleplay…</span>
          <Skeleton className="mb-4 h-16 w-full" />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Skeleton className="h-80" />
            <Skeleton className="h-64" />
          </div>
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !session) {
    return (
      <div className="max-w-6xl">
        <Link
          href="/history?tab=roleplay"
          className="mb-4 inline-flex items-center gap-2 text-[12.5px] font-bold text-muted hover:text-ink"
        >
          <ChevronRightIcon size={14} className="rotate-180" /> Lịch sử Roleplay
        </Link>
        <PageTitle title="Không tải được phiên roleplay" />
        <HistoryState
          error
          title="Phiên có thể đã bị xóa hoặc kết nối bị gián đoạn"
          description="Dữ liệu của bạn vẫn an toàn. Quay lại lịch sử hoặc thử tải lại phiên này."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void detailQuery.refetch()}
                className="min-h-[44px] rounded-xl bg-brand px-4 py-2.5 text-[13px] font-bold text-white sm:min-h-0"
              >
                Thử lại
              </button>
              <Link
                href="/history?tab=roleplay"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] font-bold text-ink sm:min-h-0"
              >
                Lịch sử Roleplay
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
        href="/history?tab=roleplay"
        className="mb-4 inline-flex items-center gap-2 text-[12.5px] font-bold text-muted hover:text-ink"
      >
        <ChevronRightIcon size={14} className="rotate-180" /> Lịch sử Roleplay
      </Link>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-[-0.025em] text-ink">{title}</h1>
            {active ? <Chip brand>Đang dở</Chip> : <Chip>Đã kết thúc</Chip>}
            {session.level && <Chip brand={!active}>CEFR {session.level}</Chip>}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {[topic, `Bắt đầu ${formatDateTime(session.started_at)}`, active ? `${session.message_count} lượt` : `Kết thúc ${formatDateTime(session.ended_at)}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link
            href={`/roleplay?resume=${session.id}`}
            className="inline-flex min-h-[44px] flex-1 basis-full items-center justify-center rounded-xl bg-brand px-3.5 py-2.5 text-[12.5px] font-bold text-white sm:min-h-0 sm:flex-none sm:basis-auto"
          >
            {active ? "Tiếp tục cuộc gọi" : "Tiếp tục phiên này"}
          </Link>
          {active ? (
            <button
              type="button"
              onClick={() => void endSession()}
              disabled={ending}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12.5px] font-bold text-ink disabled:opacity-50 sm:min-h-0 sm:flex-none"
            >
              {ending ? "Đang lưu…" : "Kết thúc & lưu"}
            </button>
          ) : (
            <>
              <Link
                href="/roleplay"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[12.5px] font-bold text-ink sm:min-h-0 sm:flex-none"
              >
                Bắt đầu phiên mới
              </Link>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger sm:min-h-0 sm:flex-none"
              >
                <TrashIcon size={15} /> Xóa phiên
              </button>
            </>
          )}
        </div>
      </div>

      {active && (
        <div className="mb-4 flex items-center gap-3.5 rounded-card border border-brand/30 bg-brand-soft px-[18px] py-4">
          <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-surface text-brand-deep">
            <InfoIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold tracking-[-0.01em] text-ink">Phiên đang dở</div>
            <div className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
              Tiếp tục sẽ mở lại cuộc gọi với đúng transcript hiện có. Kết thúc &amp; lưu sẽ đánh dấu
              phiên hoàn tất và giữ transcript để xem lại.
            </div>
          </div>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-[18px]">
        <section className="overflow-hidden rounded-card border border-line bg-surface">
          <div className="flex items-center gap-[11px] border-b border-line px-[18px] py-3.5">
            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-line bg-surface p-[5px]">
              <img src="/brand/logo.png" alt="" className="h-full w-full object-contain" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-ink">{title}</h3>
              <div className="mt-0.5 text-xs text-muted">
                {session.message_count} lượt · {active ? "Cập nhật" : "Lưu lúc"}{" "}
                {formatClock(active ? messages.slice(-1)[0]?.created_at ?? session.started_at : session.ended_at)}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-[15px] p-5">
            {messages.length === 0 ? (
              <p className="text-center text-[11.5px] text-muted">Chưa có tin nhắn.</p>
            ) : (
              <>
                {messages.length > visibleCount && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCount((count) =>
                          Math.min(messages.length, count + ROLEPLAY_TRANSCRIPT_PAGE_SIZE)
                        )
                      }
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:bg-surface-2 sm:min-h-0"
                    >
                      Xem tin nhắn cũ hơn
                    </button>
                  </div>
                )}
                {visibleMessages.map((message) => {
                const user = message.role === "user";
                return (
                  <div
                    key={message.id}
                    className={`flex max-w-[86%] items-end gap-[9px] ${
                      user ? "ml-auto flex-row-reverse" : ""
                    }`}
                  >
                    {user ? (
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-[9.5px] font-extrabold text-brand-deep">
                        Bạn
                      </span>
                    ) : (
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft p-1">
                        <img src="/brand/logo.png" alt="" className="h-full w-full object-contain" />
                      </span>
                    )}
                    <div className={`flex flex-col gap-1 ${user ? "items-end" : ""}`}>
                      <div
                        className={`whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                          user
                            ? "rounded-br-[5px] bg-brand text-white"
                            : "rounded-bl-[5px] bg-surface-3 text-ink"
                        }`}
                      >
                        {message.content}
                      </div>
                      <span className="text-[10px] text-muted">{formatClock(message.created_at)}</span>
                    </div>
                  </div>
                );
                })}
              </>
            )}
            {active && (
              <div className="pt-1 text-center text-[11.5px] text-muted">
                Bạn có thể tiếp tục cuộc gọi để nói tiếp.
              </div>
            )}
          </div>
        </section>

        <aside className="lg:sticky lg:top-4">
          <div className="rounded-card border border-line bg-surface p-[18px]">
            <h3 className="mb-3 text-[13px] font-extrabold tracking-[0.01em] text-ink">
              Thông tin phiên
            </h3>
            <InfoRow label="Kịch bản" value={title} />
            <InfoRow label="Chủ đề" value={topic ?? "—"} />
            <InfoRow label="Cấp độ" value={session.level ? `CEFR ${session.level}` : "—"} />
            <InfoRow label="Bắt đầu" value={formatInfoDateTime(session.started_at)} />
            {!active && <InfoRow label="Kết thúc" value={formatInfoDateTime(session.ended_at)} />}
            <InfoRow label="Số lượt" value={String(session.message_count)} />
            <div className="my-3.5 h-px bg-line" />
            <div className="space-y-2.5">
              {active ? (
                <Note>
                  Chỉ một phiên roleplay được dở tại một thời điểm. Bắt đầu kịch bản khác sẽ hỏi
                  bạn xử lý phiên này.
                </Note>
              ) : (
                <>
                  <Note>
                    <b className="font-bold text-ink">Tiếp tục phiên này</b> mở lại cuộc gọi với đúng
                    transcript hiện có; phiên trở lại trạng thái “Đang dở” và được ghim trong Lịch
                    sử. Mỗi lượt mới vẫn dùng quota roleplay.
                  </Note>
                  <Note lock>
                    Chỉ lưu <b className="font-bold text-ink">nội dung văn bản</b>. Không có bản ghi
                    âm roleplay để phát lại hoặc tải xuống.
                  </Note>
                </>
              )}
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
        title="Xóa phiên roleplay?"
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
          Transcript của phiên này sẽ bị xóa vĩnh viễn và không thể khôi phục. Các bài luyện nói,
          điểm và bản ghi âm khác không bị ảnh hưởng.
        </p>
      </Dialog>
    </div>
  );
}
