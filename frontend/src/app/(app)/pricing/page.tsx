"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ApiError, createOrder, getPackages } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { PackageInfo } from "@/lib/types";
import { Card, PageTitle } from "@/components/ui";

const PLAN_META: Record<
  string,
  { icon: string; iconBg: string; iconColor: string; ribbon?: string; badge?: string; perks: string[]; cta: string; hot?: boolean }
> = {
  PRO_WEEKLY: {
    icon: "7",
    iconBg: "bg-[#EEF2FF]",
    iconColor: "text-[#4338CA]",
    perks: ["Không giới hạn lượt chấm", "Thời lượng tối đa 185 giây", "Mock test đầy đủ"],
    cta: "Nâng cấp Tuần",
  },
  PRO_MONTHLY: {
    icon: "★",
    iconBg: "bg-brand",
    iconColor: "text-white",
    ribbon: "🔥 Phổ biến nhất",
    perks: ["Mọi quyền lợi gói Tuần", "Tiết kiệm hơn 30 ngày", "Dùng cho mock test"],
    cta: "Nâng cấp Tháng",
    hot: true,
  },
  PRO_YEARLY: {
    icon: "365",
    iconBg: "bg-amber-soft",
    iconColor: "text-amber-deep",
    badge: "TIẾT KIỆM NHẤT",
    perks: ["Mọi quyền lợi gói Tháng", "Rẻ nhất theo ngày", "Dùng cả năm"],
    cta: "Nâng cấp Năm",
  },
};

function fmtVnd(v: number) {
  return `${Math.round(v).toLocaleString("vi-VN")}đ`;
}

function useCountdown(endsAt: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return null;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function PlanCard({ pkg, busy, onPay, highlighted }: { pkg: PackageInfo; busy: boolean; onPay: () => void; highlighted?: boolean }) {
  const meta = PLAN_META[pkg.code] ?? { icon: "PRO", iconBg: "bg-brand", iconColor: "text-white", perks: [], cta: "Nâng cấp" };
  const countdown = useCountdown(pkg.discount_ends_at);
  const hasDiscount = pkg.discount_vnd > 0;
  const saved = pkg.price_vnd - pkg.final_price_vnd;
  return (
    <div
      className={`relative flex flex-col rounded-[20px] border bg-surface p-6 transition-all duration-200 ${
        highlighted
          ? "-translate-y-1 border-[#9FD9B4] bg-gradient-to-b from-[#F3FBF6] to-surface shadow-[0_0_0_3px_rgba(22,163,74,.16),0_18px_34px_rgba(22,163,74,.18)]"
          : meta.hot
            ? "border-[#BCE5CC] bg-gradient-to-b from-[#F6FCF8] to-surface shadow-[0_8px_22px_rgba(22,163,74,.10)] hover:-translate-y-[2px] hover:shadow-card"
            : "border-line hover:-translate-y-[3px] hover:shadow-card"
      }`}
    >
      {meta.ribbon && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EAB308] px-3 py-1 text-[12px] font-extrabold text-white shadow-[0_6px_14px_rgba(234,179,8,.35)]">
          {meta.ribbon}
        </span>
      )}
      {meta.badge && (
        <span className="absolute right-3.5 top-3.5 rounded-full bg-[#DCFCE7] px-2.5 py-[3px] text-[12px] font-extrabold text-[#15803D]">
          {meta.badge}
        </span>
      )}
      <div className={`flex items-center gap-2.5 ${meta.badge ? "pr-16 sm:pr-0" : ""}`}>
        <div
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-[14px] font-extrabold ${meta.iconBg} ${meta.iconColor}`}
        >
          {meta.icon}
        </div>
        <div>
          <div className="text-[18px] font-extrabold text-ink">{pkg.name}</div>
          <div className="mt-0.5 text-[13px] text-muted">{pkg.description}</div>
        </div>
      </div>

      {hasDiscount && (
        <div className="mt-3 mb-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A5F3FC] bg-[#ECFEFF] px-3 py-1 text-[12px] font-extrabold text-[#0E7490] whitespace-nowrap">
            Giảm {pkg.discount_type === "PERCENT" ? `${pkg.discount_value}%` : fmtVnd(pkg.discount_value ?? 0)}
            {countdown && (
              <>
                {" "}· còn <b className="text-[#155E75]">{countdown}</b>
              </>
            )}
          </span>
        </div>
      )}

      <div className="mt-4 mb-0.5 flex items-baseline gap-2">
        <b className="text-[42px] font-extrabold leading-none tracking-[-.02em] text-ink">{fmtVnd(pkg.final_price_vnd)}</b>
        {hasDiscount && <s className="text-[15px] text-muted">{fmtVnd(pkg.price_vnd)}</s>}
      </div>
      <div className="mt-1.5 mb-4 text-[13px] text-muted">
        / {pkg.duration_days} ngày{hasDiscount ? ` · tiết kiệm ${fmtVnd(saved)}` : ""}
      </div>
      <ul className="flex-1 list-none space-y-2.5 p-0 text-[15px] text-ink">
        {meta.perks.map((x) => (
          <li key={x} className="flex items-start gap-2">
            <span className="mt-[2px] grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#DCFCE7] text-[11px] font-extrabold leading-none text-[#15803D]">
              ✓
            </span>
            {x}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={busy}
        onClick={onPay}
        className={`mt-5 w-full rounded-xl px-4 py-3.5 text-[15px] font-bold disabled:opacity-60 ${
          meta.hot ? "bg-gradient-to-br from-brand to-brand-deep text-white" : "border border-line bg-surface text-ink"
        }`}
      >
        {busy ? "Đang tạo đơn…" : meta.cta}
      </button>
    </div>
  );
}

export default function PricingPage() {
  const router = useRouter();
  const { account } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = account?.quota;
  const packages = useQuery({ queryKey: ["packages"], queryFn: getPackages });
  const list = useMemo(() => packages.data ?? [], [packages.data]);
  const [period, setPeriod] = useState<"PRO_WEEKLY" | "PRO_MONTHLY" | "PRO_YEARLY">("PRO_WEEKLY");

  const pay = async (code: string) => {
    setBusy(code);
    setError(null);
    try {
      const order = await createOrder(code);
      router.push(`/checkout/${order.order_code}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không tạo được đơn thanh toán.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="max-w-6xl">
      <PageTitle title="Chọn gói" sub="Chuyển khoản xong, trang tự cập nhật sau vài giây." />

      {account && (
        <Card className="mb-5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-muted">Đang là gói</div>
              <b className="text-lg">{q?.pro_active ? account.active_plan?.display_name ?? account.plan_name ?? "Pro" : "Free"}</b>
              <div className="text-xs text-muted">
                {account.email}
                {account.plan_expires_at
                  ? ` · hết hạn ${new Date(account.plan_expires_at).toLocaleDateString("vi-VN")}`
                  : account.trial_ends_at
                    ? ` · dùng thử đến ${new Date(account.trial_ends_at).toLocaleDateString("vi-VN")}`
                    : ""}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Hero */}
      <div className="relative mb-5 overflow-hidden rounded-[24px] bg-gradient-to-r from-[#0E3D24] via-[#128A3E] to-brand px-8 pt-8 pb-7 text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <i className="absolute -right-12 -top-20 h-52 w-52 rounded-full bg-white/10" />
          <i className="absolute -bottom-14 right-28 h-28 w-28 rounded-full bg-white/10" />
          <i className="absolute right-80 top-5 h-16 w-16 rounded-full bg-[#FACC15]/20" />
        </div>
        <h2 className="text-[30px] font-extrabold">Bảng giá luyện IELTS Speaking</h2>
        <p className="mt-1.5 text-[15px] opacity-85">Chọn gói phù hợp — thanh toán qua VietQR, kích hoạt tự động trong vài giây.</p>
        <div className="relative z-10 mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-white/25 bg-white/15 p-1 text-[13px] font-bold sm:text-[14px]">
          {([
            ["PRO_WEEKLY", "Tuần"],
            ["PRO_MONTHLY", "Tháng"],
            ["PRO_YEARLY", "Năm"],
          ] as const).map(([code, label]) => (
            <button
              key={code}
              type="button"
              aria-pressed={period === code}
              onClick={() => setPeriod(code)}
              className={`rounded-[9px] px-5 py-2 transition-colors ${
                period === code ? "bg-white text-[#0E3D24]" : "text-white/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              {label}
              {code === "PRO_YEARLY" && <small className="ml-1 font-extrabold">−17%</small>}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-3 text-sm text-danger">{error}</p>}

      {packages.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-[18px] border border-line bg-surface" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3 gap-5">
          {list.map((p) => (
            <PlanCard key={p.code} pkg={p} busy={busy === p.code} onPay={() => void pay(p.code)} highlighted={p.code === period} />
          ))}
        </div>
      )}
    </div>
  );
}
