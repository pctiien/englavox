"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getHistory } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { heatmapCells, streakDays } from "@/lib/stats";
import {
  Card,
  EmptyIllustration,
  PageTitle,
  Skeleton,
  StatCard,
} from "@/components/ui";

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

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <PageTitle title="Xin chào" sub="Hôm nay nói thứ bạn muốn — AI sẽ chỉ chỗ cần sửa." />
        <Link href="/practice" className="rounded-xl bg-brand text-white font-semibold px-4 py-2.5">
          Luyện ngay
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
        <StatCard
          title="Percent"
          value={q ? `${q.free_used_today}/${q.free_daily_limit}` : "—"}
          sub="lượt đã dùng hôm nay"
        />
        <StatCard title="Streak" value={`${streak} ngày`} sub="liên tiếp" />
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

      <div className="grid lg:grid-cols-[1.15fr_.85fr] gap-5">
        <div>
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

        <div>
          <h2 className="text-lg font-extrabold mb-3">Tiến độ 20 tuần</h2>
          <Card className="p-4">
            <div className="grid grid-rows-7 grid-flow-col gap-[3px] w-fit mx-auto">
              {cells.map((c) => (
                <span
                  key={c.key}
                  title={`${c.date.toLocaleDateString("vi-VN")}: ${c.count} bài`}
                  className={`w-2.5 h-2.5 rounded-sm block ${heatClass(c.count)}`}
                />
              ))}
            </div>
            <div className="flex items-center justify-end gap-1 mt-3 text-xs text-muted">
              Ít
              <i className="w-2.5 h-2.5 rounded-sm bg-surface-3 block" />
              <i className="w-2.5 h-2.5 rounded-sm bg-brand-soft block" />
              <i className="w-2.5 h-2.5 rounded-sm bg-brand/50 block" />
              <i className="w-2.5 h-2.5 rounded-sm bg-brand block" />
              Nhiều
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
