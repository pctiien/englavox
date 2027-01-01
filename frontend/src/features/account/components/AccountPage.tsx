"use client";

import Link from "next/link";
import { useAuth } from "@/features/auth";
import { Card, PageTitle } from "@/shared/ui/ui";
import { CheckIcon, StarIcon } from "@/shared/ui/Icons";
import { EnglaVoxMascot } from "@/shared/ui/EnglaVoxMascot";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("vi-VN");
}

function itemDays(startsAt: string, endsAt: string) {
  const ms = new Date(endsAt).getTime() - new Date(startsAt).getTime();
  return Math.max(1, Math.round(ms / 86400000));
}

function daysLeft(endsAt: string | null | undefined) {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / 86400000);
}

const PLAN_DESC: Record<string, { duration: string; perks: string[] }> = {
  PRO_WEEKLY: { duration: "7 ngày · không giới hạn", perks: ["Không giới hạn lượt chấm", "Tối đa 185 giây / câu", "Mock test đầy đủ"] },
  PRO_MONTHLY: { duration: "30 ngày · không giới hạn", perks: ["Không giới hạn lượt chấm", "Tối đa 185 giây / câu", "Mock test đầy đủ"] },
  PRO_YEARLY: { duration: "365 ngày · không giới hạn", perks: ["Không giới hạn lượt chấm", "Tối đa 185 giây / câu", "Mock test đầy đủ"] },
};

export default function AccountPage() {
  const { account, logout } = useAuth();
  const q = account?.quota;
  const proActive = !!q?.pro_active;
  const activePlan = account?.active_plan;
  const planCode = activePlan?.package_code ?? account?.plan_type ?? "FREE";
  const planName = activePlan?.display_name ?? account?.plan_name ?? (proActive ? "Pro" : "Free");
  const desc = PLAN_DESC[planCode];
  const queue = (account?.plan_queue ?? []).filter((x) => x.status !== "EXPIRED");
  const upcoming = queue.filter((x) => x.status === "QUEUED");
  const left = daysLeft(account?.plan_expires_at ?? activePlan?.ends_at);

  return (
    <div className="max-w-4xl">
      <PageTitle title="Tài khoản" />

      {proActive ? (
        <div className="relative mb-4 overflow-hidden rounded-[18px] bg-[linear-gradient(135deg,#059669_0%,#065F46_45%,#064E3B_100%)] p-6 text-white">
          <div className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" aria-hidden />
          <EnglaVoxCoreMascot
            pose="vip_crown"
            height={108}
            motion="none"
            className="pointer-events-none absolute right-4 top-3 hidden sm:block"
          />
          <div className="relative z-10">
            <div className="text-[11px] font-bold uppercase tracking-[.08em] opacity-85">GÓI HIỆN TẠI</div>
            <h2 className="mt-1.5 text-[26px] font-extrabold">{planName}</h2>
            <div className="text-[13px] opacity-90">
              Đang hoạt động{account?.plan_expires_at ? ` · hết hạn ${fmtDate(account.plan_expires_at)}` : ""}
              {left != null && left > 0 ? ` · còn ${left} ngày` : ""}
            </div>
            {desc && (
              <div className="mt-3.5 flex flex-wrap gap-2">
                {desc.perks.map((p) => (
                  <span key={p} className="rounded-full border border-white/25 bg-white/15 px-2.5 py-1.5 text-xs font-bold">
                    <CheckIcon size={12} /> {p}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-3.5 flex items-center justify-between gap-3 rounded-[18px] border border-white/30 bg-white/15 px-4 py-3.5">
              <b>Gia hạn hoặc đổi sang gói khác tiết kiệm hơn</b>
              <Link href="/pricing" className="rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-[#064E3B]">
                Bảng giá →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative mb-4 overflow-hidden rounded-[18px] border border-line bg-surface p-5">
          <EnglaVoxMascot
            state="shy"
            size={112}
            motion="float"
            className="pointer-events-none absolute -bottom-4 right-5 hidden sm:block"
          />
          <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">GÓI HIỆN TẠI</div>
          <h2 className="mt-1.5 text-2xl font-extrabold">Free</h2>
          <div className="text-[13px] text-muted">
            {account?.trial_ends_at ? `Dùng thử đến ${fmtDate(account.trial_ends_at)}` : "Gói miễn phí"} · {q?.free_daily_limit ?? 7} lượt miễn phí mỗi ngày
          </div>
          <Link href="/pricing" className="mt-3 inline-flex rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white">
            Xem gói Pro →
          </Link>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
            <h3 className="text-[15px] font-extrabold text-ink">Sắp áp dụng</h3>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-extrabold text-brand-deep">
                {upcoming.length} gói đang chờ
              </span>
            </div>
          </div>
          <div className="relative space-y-2.5 pl-6">
            <span className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-brand-soft" aria-hidden />
            {upcoming.map((item, idx) => {
              const next = idx === 0;
              return (
                <div key={item.id} className="relative">
                  <span
                    className={`absolute -left-6 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-[3px] bg-surface ${
                      next ? "border-amber" : "border-brand"
                    }`}
                    style={{ boxShadow: `0 0 0 3px ${next ? "rgb(var(--amber-soft))" : "rgb(var(--brand-soft))"}` }}
                    aria-hidden
                  />
                  <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3">
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] text-xs font-extrabold ${
                        next ? "bg-amber-soft text-amber-deep" : "bg-brand-soft text-brand-deep"
                      }`}
                    >
                      {item.package_code === "PRO_WEEKLY" ? "7" : item.package_code === "PRO_YEARLY" ? "365" : <StarIcon size={14} />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-extrabold text-ink">{item.display_name}</div>
                      <div className="mt-0.5 text-[12px] text-muted">
                        Từ {fmtDate(item.starts_at)} · đến {fmtDate(item.ends_at)} ({itemDays(item.starts_at, item.ends_at)} ngày)
                      </div>
                    </div>
                    <div className="ml-auto shrink-0 text-right">
                      <b className={`block text-[12px] font-extrabold ${next ? "text-amber-deep" : "text-brand-deep"}`}>
                        {next ? "Tiếp theo" : "Xếp sau"}
                      </b>
                      <span className="text-[11px] text-muted">
                        {next ? (proActive ? `Sau ${planName}` : "Khi gói miễn phí kết thúc") : `Sau ${upcoming[idx - 1].display_name}`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2.5 px-0.5 text-[12.5px] text-muted">
            Thứ tự theo thời điểm mua. Khi gói hiện tại hết hạn, hệ thống tự chuyển sang gói kế tiếp — bạn không cần làm gì.
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-2 text-xs font-semibold text-muted">Hồ sơ</h3>
          <b className="block">{account?.email ?? "—"}</b>
          <div className="text-xs text-muted">Đăng nhập bằng Google</div>
        </Card>
        <Card className="p-4">
          <h3 className="mb-2 text-xs font-semibold text-muted">Hôm nay</h3>
          <b className="tabular">{q ? (proActive ? "Không giới hạn" : `${q.free_remaining_today} / ${q.free_daily_limit}`) : "—"}</b>
          <div className="text-xs text-muted">{proActive ? "lượt chấm" : "lượt miễn phí còn lại"}</div>
        </Card>
        <Card className="p-4">
          <h3 className="mb-2 text-xs font-semibold text-muted">Lịch sử thanh toán</h3>
          <Link href="/payments" className="text-sm font-bold text-brand-deep">
            Xem tất cả đơn thanh toán →
          </Link>
        </Card>
        {account?.role === "ADMIN" && (
          <Card className="p-4">
            <h3 className="mb-2 text-xs font-semibold text-muted">Quản trị</h3>
            <Link href="/admin/discounts" className="text-sm font-bold text-brand-deep">
              Quản lý khuyến mãi →
            </Link>
          </Card>
        )}
        <Card className="p-4">
          <h3 className="mb-2 text-xs font-semibold text-muted">Dữ liệu học tập</h3>
          <Link href="/account/data" className="text-sm font-bold text-brand-deep">
            Dữ liệu học tập của bạn →
          </Link>
          <div className="mt-1 text-xs text-muted">Xem thống kê và quản lý bản ghi âm.</div>
        </Card>
        <Card className="p-4">
          <h3 className="mb-2 text-xs font-semibold text-muted">Phiên</h3>
          <button type="button" onClick={() => void logout()} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold">
            Đăng xuất
          </button>
        </Card>
      </div>
    </div>
  );
}
