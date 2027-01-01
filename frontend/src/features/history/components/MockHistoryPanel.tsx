"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listMockSessionsApi, type ApiMockSession } from "@/features/learner/api";
import { ExamIcon, InfoIcon } from "@/shared/ui/Icons";
import { HistoryListSkeleton, HistoryState } from "./HistoryStates";
import { formatMockMoment, mockModeLabel, mockStatusLabel } from "../lib/sessionDisplay";

type MockFilter = "all" | "completed" | "running";

const FILTERS: { key: MockFilter; label: string; mobileLabel?: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "completed", label: "Đã hoàn thành" },
  { key: "running", label: "Chưa hoàn thành", mobileLabel: "Chưa xong" },
];

function previewText(session: ApiMockSession) {
  if (session.status !== "completed") return "Bạn đã rời bài thi trước khi hoàn thành.";
  const preview = session.questions.slice(0, 2).map((question) => question.question).join(" · ");
  return preview || "—";
}

export default function MockHistoryPanel() {
  const [filter, setFilter] = useState<MockFilter>("all");
  const sessionsQuery = useQuery({
    queryKey: ["learner-mock-sessions"],
    queryFn: listMockSessionsApi,
  });
  const sessions = useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data]);
  const rows = sessions.filter((session) =>
    filter === "all" ? true : filter === "completed" ? session.status === "completed" : session.status !== "completed"
  );

  if (sessionsQuery.isPending) {
    return <HistoryListSkeleton label="Đang tải lịch sử thi thử…" />;
  }
  if (sessionsQuery.isError && !sessionsQuery.data) {
    return (
      <HistoryState
        error
        title="Không tải được lịch sử thi thử"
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

  const isEmpty = rows.length === 0;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Lọc bài thi thử" className="flex flex-wrap gap-1.5">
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
              {item.mobileLabel ? (
                <>
                  <span className="sm:hidden">{item.mobileLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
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

      {isEmpty ? (
        <HistoryState
          title={
            filter === "all"
              ? "Chưa có bài thi thử nào"
              : filter === "completed"
                ? "Chưa có bài thi thử đã hoàn thành"
                : "Không có bài thi thử chưa hoàn thành"
          }
          description={
            filter === "all"
              ? "Làm một bài theo Part hoặc Full test. Kết quả từng câu vẫn nằm ở trang chấm gốc."
              : "Các bài thi thử của bạn sẽ xuất hiện ở đây."
          }
          action={
            <Link
              href="/mock"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-brand px-4 py-2.5 text-[13px] font-bold text-white sm:min-h-0"
            >
              Tạo bài thi thử
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {rows.map((session) => {
            const completed = session.status === "completed";
            const answered = session.answers.length;
            return (
              <Link
                key={session.id}
                href={`/history/mock/${session.id}`}
                className="block rounded-card border border-line bg-surface px-[18px] py-[15px] transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <div className="flex items-center gap-[13px]">
                  <span
                    className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl ${
                      completed ? "bg-brand-soft text-brand-deep" : "bg-amber-soft text-amber-deep"
                    }`}
                  >
                    <ExamIcon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-bold tracking-[-0.01em] text-ink">
                        {mockModeLabel(session.mode)}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-[3px] text-[10.5px] font-bold ${
                          completed ? "bg-surface-3 text-muted" : "bg-amber-soft text-amber-deep"
                        }`}
                      >
                        {mockStatusLabel(session.status)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-muted">
                      <span>{session.questions.length} câu</span>
                      <span className="h-[3px] w-[3px] rounded-full bg-muted/60" />
                      <span>
                        {answered}/{session.questions.length} câu đã trả lời
                      </span>
                      <span className="h-[3px] w-[3px] rounded-full bg-muted/60" />
                      <span>{formatMockMoment(session.created_at)}</span>
                    </div>
                    <p className="mt-1.5 hidden truncate text-[12.5px] text-muted sm:block">
                      {previewText(session)}
                    </p>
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

      {sessions.length > 0 && (
        <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted">
          <InfoIcon size={15} className="mt-0.5 shrink-0" />
          <div>
            <span className="sm:hidden">
              Điểm từng câu vẫn nằm ở trang chấm gốc; H1b không chấm lại.
            </span>
            <span className="hidden sm:inline">
              Bài thi thử chỉ lưu câu hỏi và câu trả lời.{" "}
              <b className="font-bold text-ink">Điểm từng câu vẫn được chấm ở trang kết quả gốc</b>;
              H1b không tính lại điểm.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
