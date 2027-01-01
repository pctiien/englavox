"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  endRoleplaySessionApi,
  getRoleplaySessionApi,
  listRoleplaySessionsApi,
  type ApiRoleplaySession,
} from "@/features/learner/api";
import { getRoleplayScenarios } from "@/features/roleplay/api";
import { useToast } from "@/shared/ui/ToastProvider";
import { HeadphonesIcon, InfoIcon } from "@/shared/ui/Icons";
import { Card, Skeleton } from "@/shared/ui/ui";
import { HistoryListSkeleton, HistoryState } from "./HistoryStates";
import { formatListMoment, formatStarted } from "../lib/sessionDisplay";

type RoleplayFilter = "all" | "active" | "ended";

const FILTERS: { key: RoleplayFilter; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "active", label: "Đang dở" },
  { key: "ended", label: "Đã kết thúc" },
];

function Chip({ children, brand = false }: { children: ReactNode; brand?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-[3px] text-[10.5px] font-bold ${
        brand ? "bg-brand-soft text-brand-deep" : "bg-surface-3 text-muted"
      }`}
    >
      {children}
    </span>
  );
}

function sessionTitle(session: ApiRoleplaySession) {
  return session.scenario_title || session.scenario_id;
}

export default function RoleplayHistoryPanel() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<RoleplayFilter>("all");
  const [endingId, setEndingId] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ["learner-roleplay-sessions"],
    queryFn: listRoleplaySessionsApi,
  });
  const scenariosQuery = useQuery({
    queryKey: ["roleplay-scenarios"],
    queryFn: ({ signal }) => getRoleplayScenarios(signal),
    retry: 1,
  });
  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const details = useQueries({
    queries: sessions.map((session) => ({
      queryKey: ["learner-roleplay-session", session.id],
      queryFn: () => getRoleplaySessionApi(session.id),
    })),
  });
  const detailBySession = new Map(
    sessions.map((session, index) => [session.id, details[index]?.data] as const)
  );
  const topicByScenario = new Map(
    (scenariosQuery.data ?? []).map((scenario) => [scenario.id, scenario.category] as const)
  );

  const pinned = filter !== "ended" ? sessions.find((session) => session.ended_at == null) ?? null : null;
  const rows = sessions.filter((session) => {
    if (pinned && session.id === pinned.id) return false;
    if (filter === "active") return session.ended_at == null;
    if (filter === "ended") return session.ended_at != null;
    return true;
  });

  const endActive = async (sessionId: string) => {
    if (endingId) return;
    setEndingId(sessionId);
    try {
      await endRoleplaySessionApi(sessionId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["learner-roleplay-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["learner-roleplay-session", sessionId] }),
      ]);
      showToast({ title: "Đã kết thúc phiên roleplay" });
    } catch {
      showToast({
        title: "Không thể kết thúc phiên roleplay",
        description: "Transcript vẫn được giữ. Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setEndingId(null);
    }
  };

  if (sessionsQuery.isPending) {
    return <HistoryListSkeleton label="Đang tải lịch sử roleplay…" />;
  }
  if (sessionsQuery.isError && !sessionsQuery.data) {
    return (
      <HistoryState
        error
        title="Không tải được lịch sử roleplay"
        description="Kết nối có thể bị gián đoạn. Dữ liệu của bạn vẫn an toàn."
        action={
          <button
            type="button"
            onClick={() => void sessionsQuery.refetch()}
            className="min-h-[44px] rounded-xl bg-brand px-4 py-2.5 text-[13px] font-bold text-white sm:min-h-0"
          >
            Thử lại
          </button>
        }
      />
    );
  }

  const total = filter === "all" ? sessions.length : filter === "active" ? sessions.filter((s) => s.ended_at == null).length : sessions.filter((s) => s.ended_at != null).length;
  const isEmpty = !pinned && rows.length === 0;
  const pinnedDetailQuery = pinned
    ? details[sessions.findIndex((session) => session.id === pinned.id)]
    : undefined;
  const pinnedDetail = pinned ? detailBySession.get(pinned.id) : undefined;
  const pinnedLastMessage = pinnedDetail?.messages.slice(-1)[0]?.content ?? null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Lọc phiên roleplay" className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={`min-h-[44px] rounded-full border px-3.5 py-2 text-xs font-bold transition-colors sm:min-h-0 ${
                filter === item.key
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="ml-auto hidden text-xs text-muted sm:inline">Mới nhất trước</span>
      </div>

      {sessionsQuery.isError && sessionsQuery.data && (
        <p role="alert" className="mb-3 rounded-xl border border-[#FED7AA] bg-amber-soft px-3 py-2 text-xs text-amber-deep">
          Không làm mới được lịch sử. Đang hiển thị dữ liệu đã tải.
        </p>
      )}

      {pinned && (
        <article className="mb-2.5 rounded-card border border-brand/45 bg-gradient-to-b from-brand-soft to-surface px-[18px] py-[15px]">
          <div className="mb-2.5 flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.11em] text-brand-deep">
            <span className="h-[7px] w-[7px] rounded-full bg-brand ring-4 ring-brand/15 motion-safe:animate-pulse" />
            Phiên đang dở
          </div>
          <div className="flex flex-wrap items-center gap-3.5 sm:flex-nowrap">
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-deep">
              <HeadphonesIcon size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/history/roleplay/${pinned.id}`}
                  className="text-[15px] font-bold tracking-[-0.01em] text-ink hover:underline"
                >
                  {sessionTitle(pinned)}
                </Link>
                {pinned.level && <Chip brand>CEFR {pinned.level}</Chip>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-muted">
                <span className="hidden sm:inline">{formatStarted(pinned.started_at)}</span>
                <span className="sm:hidden">{formatStarted(pinned.started_at).replace(/^Bắt đầu /, "")}</span>
                <span className="h-[3px] w-[3px] rounded-full bg-muted/60" />
                <span>{pinned.message_count} lượt</span>
                <span className="hidden h-[3px] w-[3px] rounded-full bg-muted/60 sm:inline" />
                <span className="hidden min-w-0 max-w-full truncate sm:inline">
                  Tin nhắn cuối:{" "}
                  {details[sessions.findIndex((s) => s.id === pinned.id)]?.isPending ? (
                    <Skeleton className="inline-block h-3 w-40 align-middle" />
                  ) : pinnedLastMessage ? (
                    <em>“{pinnedLastMessage}”</em>
                  ) : (
                    "—"
                  )}
                </span>
              </div>
              {pinnedDetailQuery?.isPending ? (
                <Skeleton className="mt-1.5 h-3 w-2/3 sm:hidden" />
              ) : pinnedLastMessage ? (
                <p className="mt-1.5 truncate text-[12.5px] italic text-muted sm:hidden">
                  “{pinnedLastMessage}”
                </p>
              ) : null}
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
              <Link
                href={`/roleplay?resume=${pinned.id}`}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-brand px-2.5 py-2.5 text-[11.5px] font-bold text-white sm:min-h-0 sm:flex-none sm:px-3.5 sm:text-xs"
              >
                Tiếp tục cuộc gọi
              </Link>
              <button
                type="button"
                onClick={() => void endActive(pinned.id)}
                disabled={endingId === pinned.id}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-xl border border-line bg-surface px-2.5 py-2.5 text-[11.5px] font-bold text-ink disabled:opacity-50 sm:min-h-0 sm:flex-none sm:px-3.5 sm:text-xs"
              >
                {endingId === pinned.id ? "Đang lưu…" : "Kết thúc & lưu"}
              </button>
            </div>
          </div>
        </article>
      )}

      {isEmpty ? (
        <HistoryState
          title={
            filter === "ended"
              ? "Chưa có phiên roleplay đã kết thúc"
              : filter === "active"
                ? "Không có phiên roleplay đang dở"
                : "Chưa có phiên roleplay nào"
          }
          description={
            filter === "all"
              ? "Bắt đầu một cuộc hội thoại để luyện phản xạ. Transcript sẽ được lưu tự động vào đây."
              : "Các phiên roleplay sẽ xuất hiện ở đây khi bạn luyện tập."
          }
          action={
            <Link
              href="/roleplay"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-brand px-4 py-2.5 text-[13px] font-bold text-white sm:min-h-0"
            >
              Bắt đầu luyện roleplay
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {rows.map((session) => {
            const index = sessions.findIndex((item) => item.id === session.id);
            const detail = details[index];
            const lastMessage = detailBySession.get(session.id)?.messages.slice(-1)[0]?.content ?? null;
            const topic = topicByScenario.get(session.scenario_id);
            const active = session.ended_at == null;
            return (
              <Link
                key={session.id}
                href={`/history/roleplay/${session.id}`}
                className="block rounded-card border border-line bg-surface px-[18px] py-[15px] transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <div className="flex items-center gap-[13px]">
                  <span
                    className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl ${
                      active ? "bg-brand-soft text-brand-deep" : "bg-surface-3 text-muted"
                    }`}
                  >
                    <HeadphonesIcon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-bold tracking-[-0.01em] text-ink">
                        {sessionTitle(session)}
                      </h3>
                      <Chip brand={active}>{active ? "Đang dở" : "Đã kết thúc"}</Chip>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-muted">
                      {topic && (
                        <span className="hidden sm:contents">
                          <span>{topic}</span>
                          <span className="h-[3px] w-[3px] rounded-full bg-muted/60" />
                        </span>
                      )}
                      {session.level && (
                        <>
                          <span>CEFR {session.level}</span>
                          <span className="h-[3px] w-[3px] rounded-full bg-muted/60" />
                        </>
                      )}
                      <span>{session.message_count} lượt</span>
                      <span className="h-[3px] w-[3px] rounded-full bg-muted/60" />
                      <span>{formatListMoment(session.started_at)}</span>
                    </div>
                    {detail?.isPending ? (
                      <Skeleton className="mt-1.5 h-3 w-3/4" />
                    ) : lastMessage ? (
                      <p className="mt-1.5 truncate text-[12.5px] text-muted">
                        “{lastMessage}”
                      </p>
                    ) : null}
                  </div>
                  <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] border border-line bg-surface text-muted">
                    <span aria-hidden className="text-[15px] leading-none">›</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {total > 0 && (
        <div className="mt-3.5 hidden items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted sm:flex">
          <InfoIcon size={15} className="mt-0.5 shrink-0" />
          <div>
            Transcript roleplay được lưu tự động sau mỗi lượt. Ứng dụng chỉ lưu văn bản,{" "}
            <b className="font-bold text-ink">không lưu âm thanh</b> của phiên roleplay.
          </div>
        </div>
      )}
    </div>
  );
}
