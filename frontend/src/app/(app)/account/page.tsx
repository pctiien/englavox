"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("vi-VN");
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
  const left = daysLeft(account?.plan_expires_at ?? activePlan?.ends_at);

  return (
    <div className="max-w-4xl">
      <PageTitle title="Tài khoản" />

      {proActive ? (
        <div className="relative mb-4 overflow-hidden rounded-[18px] bg-gradient-to-br from-brand via-brand-deep to-[#0A6A2D] p-6 text-white">
          <div className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10" aria-hidden />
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
                    ✓ {p}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-white/30 bg-white/15 px-3.5 py-3">
              <b>Gia hạn hoặc đổi sang gói Năm — tiết kiệm hơn</b>
              <Link href="/pricing" className="rounded-[10px] bg-white px-3 py-1.5 text-sm font-bold text-[#0E3D24]">
                Bảng giá →
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-4 rounded-[18px] border border-line bg-surface p-5">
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

      {queue.length > 1 && (
        <Card className="mb-4 p-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-[.06em] text-brand-deep">Hàng đợi gói của bạn</div>
          <div className="space-y-2">
            {queue.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                <b>{item.display_name}</b>
                <span className="text-xs text-muted">
                  {item.status === "ACTIVE" ? "Đang hiệu lực" : "Xếp sau"} · từ {fmtDate(item.starts_at)} đến {fmtDate(item.ends_at)}
                </span>
              </div>
            ))}
          </div>
        </Card>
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
          <h3 className="mb-2 text-xs font-semibold text-muted">Phiên</h3>
          <button type="button" onClick={() => void logout()} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold">
            Đăng xuất
          </button>
        </Card>
      </div>
    </div>
  );
}
