"use client";

import { HeadphonesIcon } from "@/shared/ui/Icons";
import { Skeleton } from "@/shared/ui/ui";

interface ResumeSessionCardProps {
  title: string;
  level: string | null;
  topic?: string | null;
  startedAt?: string | null;
  messageCount: number;
  lastMessage?: string | null;
  detailLoading: boolean;
  detailError: boolean;
  resumeBusy: boolean;
  endBusy: boolean;
  onResume: () => void;
  onEnd: () => void;
}

function formatStartedAt(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `Bắt đầu ${time} hôm nay`;
  if (date.toDateString() === yesterday.toDateString()) return `Bắt đầu ${time} hôm qua`;
  return `Bắt đầu ${time}, ${date.toLocaleDateString("vi-VN")}`;
}

export function ResumeSessionCard({
  title,
  level,
  topic,
  startedAt,
  messageCount,
  lastMessage,
  detailLoading,
  detailError,
  resumeBusy,
  endBusy,
  onResume,
  onEnd,
}: ResumeSessionCardProps) {
  const meta = [
    topic,
    formatStartedAt(startedAt),
    messageCount > 0 ? `${messageCount} lượt` : null,
  ].filter(Boolean) as string[];

  return (
    <article className="mb-4 rounded-card border border-brand/40 bg-gradient-to-b from-brand-soft to-surface px-[17px] py-[17px]">
      <div className="mb-2.5 flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.11em] text-brand-deep">
        <span className="h-[7px] w-[7px] rounded-full bg-brand ring-4 ring-brand/15" />
        Phiên đang dở
      </div>
      <div className="flex items-start gap-3">
        <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl border border-brand/25 bg-surface text-brand-deep">
          <HeadphonesIcon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{title}</h3>
            {level && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-bold text-brand-deep">
                CEFR {level}
              </span>
            )}
          </div>
          {meta.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted">
              {meta.map((item, index) => (
                <span key={item + index} className="inline-flex items-center gap-2">
                  {index > 0 && <span className="h-1 w-1 rounded-full bg-muted/60" />}
                  {item}
                </span>
              ))}
            </div>
          )}
          {detailLoading ? (
            <Skeleton className="mt-2 h-[42px] w-full" />
          ) : lastMessage ? (
            <p className="mt-2 line-clamp-2 rounded-r-[10px] border-l-[3px] border-brand bg-surface px-3 py-2 text-[12.5px] italic leading-relaxed text-muted">
              “{lastMessage}”
            </p>
          ) : detailError ? (
            <p className="mt-2 text-[11.5px] text-muted">Không tải được tin nhắn cuối.</p>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 sm:pl-[58px]">
        <button
          type="button"
          onClick={onResume}
          disabled={resumeBusy || endBusy}
          className="rounded-xl bg-brand px-4 py-2.5 text-[13px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {resumeBusy ? "Đang mở…" : "Tiếp tục cuộc gọi"}
        </button>
        <button
          type="button"
          onClick={onEnd}
          disabled={resumeBusy || endBusy}
          className="rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] font-bold text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          {endBusy ? "Đang lưu…" : "Kết thúc & lưu"}
        </button>
      </div>
    </article>
  );
}
