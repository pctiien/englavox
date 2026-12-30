"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getHistory } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { heatmapCells, streakDays } from "@/lib/stats";
import {
  Card,
  EmptyIllustration,
  Skeleton,
  StatCard,
} from "@/components/ui";
import { FlameIcon, HandIcon, MicIcon } from "@/components/Icons";
import { EnglaVoxMascot, type EnglaVoxMascotState } from "@/components/EnglaVoxMascot";

function heatClass(count: number) {
  if (count <= 0) return "bg-surface-3";
  if (count === 1) return "bg-brand-soft";
  if (count === 2) return "bg-brand/50";
  if (count === 3) return "bg-brand/75";
  return "bg-brand";
}

export default function DashboardPage() {
  const { account } = useAuth();
  const history = useQuery({ queryKey: ["history"], queryFn: getHistory });

  const items = history.data ?? [];
  const cells = heatmapCells(items);
  const streak = streakDays(items);
  const last = items[0];
  const q = account?.quota;
  const streakMascot: EnglaVoxMascotState =
    streak <= 0
      ? "sneaky"
      : streak <= 2
        ? "determined"
        : streak <= 6
          ? "victory"
          : "mind_blown";
  const streakHint =
    streak <= 0
      ? "Bắt đầu hôm nay để mở chuỗi luyện tập."
      : streak <= 2
        ? "Khởi đầu tốt — giữ nhịp mỗi ngày nhé."
        : streak <= 6
          ? "Chuỗi đang lên — cố thêm vài ngày nữa."
          : "Chuỗi bùng nổ — bạn đang giữ phong độ tuyệt vời!";

  return (
    <div className="max-w-6xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">Hôm nay</div>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-ink">
            Chào buổi sáng <HandIcon size={22} className="text-amber" />
          </h1>
          <p className="mt-1 text-sm text-muted">Hôm nay nói thứ bạn muốn — AI sẽ chỉ chỗ cần sửa.</p>
        </div>
        <Link href="/practice" className="rounded-xl bg-brand px-4 py-2.5 font-semibold text-white shadow-[0_12px_24px_-14px_rgba(5,150,105,.7)]">
          Luyện ngay
        </Link>
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="relative overflow-hidden rounded-card border border-[#A7F3D0] bg-gradient-to-br from-brand-soft to-surface p-5">
          <span className="inline-flex items-center rounded-full border border-[#A7F3D0] bg-surface px-2.5 py-1 text-[11px] font-extrabold text-brand-deep">
            Tiếp tục luyện nói
          </span>
          {last ? (
            <>
              <h2 className="mt-3 max-w-[70%] text-lg font-extrabold leading-snug text-ink">{last.question}</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                Gần nhất · {last.ielts_part} · {new Date(last.created_at).toLocaleDateString("vi-VN")}
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-lg font-extrabold text-ink">Bắt đầu câu đầu tiên của bạn</h2>
              <p className="mt-1 text-[12.5px] text-muted">Thử một câu Part 1 — chỉ 30 giây.</p>
            </>
          )}
          <Link
            href="/practice"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
          >
            <MicIcon size={16} /> {last ? "Tiếp tục luyện nói" : "Luyện nói ngay"}
          </Link>
          <EnglaVoxMascot
            state="sneaky"
            size={150}
            motion="float"
            className="pointer-events-none absolute -bottom-5 right-1 hidden sm:block"
          />
        </div>
        <div className="relative overflow-hidden rounded-card border border-[#FED7AA] bg-gradient-to-br from-amber-soft to-surface p-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.08em] text-amber-deep">
            <FlameIcon size={14} className="text-amber" /> Chuỗi luyện tập
          </div>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-[36px] font-extrabold leading-none text-amber-deep tabular">{streak}</span>
            <span className="pb-1 text-sm font-semibold text-amber-deep">ngày liên tiếp</span>
          </div>
          <p className="mt-2 max-w-full text-[12.5px] text-amber-deep/80 sm:max-w-[65%]">{streakHint}</p>
          <EnglaVoxMascot
            key={streakMascot}
            state={streakMascot}
            size={118}
            motion="float"
            className="pointer-events-none absolute -bottom-4 right-0 hidden sm:block"
          />
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatCard
          title="Lượt miễn phí hôm nay"
          value={q ? `${q.free_used_today}/${q.free_daily_limit}` : "—"}
          sub="lượt đã dùng hôm nay"
        />
        <StatCard
          title="Band gần nhất"
          value={last?.overall_band != null ? last.overall_band.toFixed(1) : "—"}
          sub={last ? `${last.ielts_part} · ${new Date(last.created_at).toLocaleDateString("vi-VN")}` : "chưa có bài"}
        />
        <StatCard
          title="Gói"
          value={account ? (q?.pro_active ? account.active_plan?.display_name ?? account.plan_name ?? "Pro" : "Free") : "—"}
          sub={
            account
              ? q?.pro_active && account.plan_expires_at
                ? `Pro đến ${new Date(account.plan_expires_at).toLocaleDateString("vi-VN")}`
                : account.trial_ends_at
                  ? `dùng thử đến ${new Date(account.trial_ends_at).toLocaleDateString("vi-VN")}`
                  : ""
              : ""
          }
        />
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[1.15fr_.85fr] [&>*]:min-w-0">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold mb-3">Luyện nhanh</h2>
          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            {[
              ["Part 1", "Câu hỏi ngắn", "part=1"],
              ["Part 2", "Cue card 2 phút", "part=2"],
              ["Part 3", "Thảo luận sâu", "part=3"],
            ].map(([t, d, param]) => (
              <div key={t} className="rounded-card border border-line bg-surface p-4">
                <b>{t}</b>
                <div className="text-xs text-muted mb-3">{d}</div>
                <Link href={`/practice?${param}`} className="inline-block rounded-lg bg-brand-soft text-brand-deep font-semibold px-3 py-1.5 text-sm">
                  Luyện
                </Link>
              </div>
            ))}
          </div>

          <h2 className="text-lg font-extrabold mb-3">Lịch sử gần đây</h2>
          {history.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : items.length === 0 ? (
            <Card>
              <EmptyIllustration
                title="Chưa có bài nào. Hãy nói câu đầu tiên của bạn."
                action={
                  <Link href="/practice" className="rounded-xl bg-brand text-white font-semibold px-4 py-2 text-sm">
                    Luyện ngay
                  </Link>
                }
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm table-fixed min-w-[480px]">
                <thead className="text-xs text-muted">
                  <tr>
                    <th className="text-left px-3 py-2">Part</th>
                    <th className="text-left px-3 py-2">Câu hỏi</th>
                    <th className="text-left px-3 py-2">Band</th>
                    <th className="text-left px-3 py-2">Ngày</th>
                  </tr>
                </thead>
                <tbody>
                  {items.slice(0, 5).map((h) => (
                    <tr key={h.job_id} className="border-t border-line">
                      <td className="px-3 py-2">{h.ielts_part}</td>
                      <td className="px-3 py-2 truncate">{h.question}</td>
                      <td className="px-3 py-2">
                        <span className="rounded-full bg-brand-soft text-brand-deep px-2 py-0.5 text-xs font-bold tabular">
                          {h.overall_band != null ? h.overall_band.toFixed(1) : h.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted">{new Date(h.created_at).toLocaleDateString("vi-VN")}</td>
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>

        <div className="min-w-0">
          <h2 className="text-lg font-extrabold mb-3">Tiến độ 20 tuần</h2>
          <Card className="p-4">
            <div className="grid grid-rows-7 grid-flow-col auto-cols-fr gap-[3px] sm:gap-1 w-full">
              {cells.map((c) => (
                <span
                  key={c.key}
                  title={`${c.date.toLocaleDateString("vi-VN")}: ${c.count} bài`}
                  className={`w-full aspect-square rounded-[4px] block ${heatClass(c.count)}`}
                />
              ))}
            </div>
            <div className="flex items-center justify-end gap-1 mt-3 text-xs text-muted">
              Ít
              <i className="w-3 h-3 rounded-[4px] bg-surface-3 block" />
              <i className="w-3 h-3 rounded-[4px] bg-brand-soft block" />
              <i className="w-3 h-3 rounded-[4px] bg-brand/50 block" />
              <i className="w-3 h-3 rounded-[4px] bg-brand block" />
              Nhiều
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
