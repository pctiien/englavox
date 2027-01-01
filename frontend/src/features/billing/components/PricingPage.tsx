"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/client";
import { createOrder, getPackages } from "@/features/billing/api";
import { useAuth } from "@/features/auth";
import type { PackageInfo } from "@/shared/types";
import { Card, PageTitle } from "@/shared/ui/ui";
import { CheckIcon, FlameIcon, SparklesIcon, StarIcon } from "@/shared/ui/Icons";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";

const PLAN_META: Record<
  string,
  { icon: ReactNode; iconBg: string; iconColor: string; ribbon?: string; badge?: string; perks: string[]; cta: string; hot?: boolean }
> = {
  PRO_WEEKLY: {
    icon: "7",
    iconBg: "bg-brand-soft",
    iconColor: "text-brand-deep",
    perks: ["Không giới hạn lượt chấm", "Thời lượng tối đa 185 giây", "Mock test đầy đủ"],
    cta: "Nâng cấp Tuần",
  },
  PRO_MONTHLY: {
    icon: <StarIcon size={20} />,
    iconBg: "bg-brand",
    iconColor: "text-white",
    ribbon: "Phổ biến nhất",
    perks: ["Mọi quyền lợi gói Tuần", "Tiết kiệm hơn 30 ngày", "Dùng cho mock test"],
    cta: "Nâng cấp Tháng",
    hot: true,
  },
  PRO_YEARLY: {
    icon: "365",
    iconBg: "bg-brand-soft",
    iconColor: "text-brand-deep",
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
          ? "-translate-y-1 border-brand bg-gradient-to-b from-brand-soft via-surface-2 to-surface"
          : meta.hot
            ? "border-brand/30 bg-gradient-to-b from-brand-soft to-surface shadow-[0_8px_22px_rgba(16,185,129,.10)] hover:-translate-y-[2px] hover:shadow-card"
            : "border-line hover:-translate-y-[3px] hover:shadow-card"
      }`}
      style={highlighted ? { animation: "planGlow 2.4s ease-in-out infinite" } : undefined}
    >
      {highlighted && (
        <>
          {/* Animated sheen sweeping across the selected card (clipped to card bounds) */}
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]" aria-hidden>
            <span
              className="absolute inset-y-0 left-0 w-1/3"
              style={{
                background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,var(--plan-sheen)), rgba(255,255,255,0))",
                animation: "planShine 3.2s ease-in-out infinite",
              }}
            />
          </span>
          {/* Sparkles near the top-right corner */}
          <span
            className="pointer-events-none absolute right-5 top-4 text-[18px] leading-none text-[#10B981]"
            style={{ animation: "sparkle 2s ease-in-out infinite" }}
            aria-hidden
          >
            <SparklesIcon size={18} />
          </span>
          <span
            className="pointer-events-none absolute right-12 top-10 text-[12px] leading-none text-[#6EE7B7]"
            style={{ animation: "sparkle 2.6s .5s ease-in-out infinite" }}
            aria-hidden
          >
            <SparklesIcon size={12} />
          </span>
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]" aria-hidden>
            <span className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#10B981]/15 blur-2xl" />
            <span className="absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-[#10B981]/10 blur-2xl" />
          </span>
        </>
      )}
      {meta.ribbon && (
        <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#FB923C] to-[#FB923C] px-3 py-1 text-[12px] font-extrabold text-white shadow-[0_6px_14px_rgba(249,115,22,.35)]">
          <FlameIcon size={13} />
          {meta.ribbon}
        </span>
      )}
      {meta.badge && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#10B981] to-[#047857] px-3 py-1 text-[12px] font-extrabold text-white shadow-[0_6px_14px_rgba(16,185,129,.35)]">
          {meta.badge}
        </span>
      )}
      <div className="flex items-center gap-2.5">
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-1 text-[12px] font-extrabold text-brand-deep whitespace-nowrap">
            Giảm {pkg.discount_type === "PERCENT" ? `${pkg.discount_value}%` : fmtVnd(pkg.discount_value ?? 0)}
            {countdown && (
              <>
                {" "}· còn <b className="text-brand-deep">{countdown}</b>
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
            <span className="mt-[2px] grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#D1FAE5] text-[11px] font-extrabold leading-none text-[#047857]">
              <CheckIcon size={12} />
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
      <style jsx global>{`
        @keyframes planGlow { 0%,100% { box-shadow: 0 0 0 3px rgba(16,185,129,.18), 0 18px 34px rgba(16,185,129,.18), 0 0 30px rgba(16,185,129,.22); } 50% { box-shadow: 0 0 0 5px rgba(16,185,129,.26), 0 22px 40px rgba(16,185,129,.26), 0 0 46px rgba(16,185,129,.36); } }
        @keyframes planShine { 0% { transform: translateX(-120%) skewX(-18deg); opacity: 0; } 15% { opacity: .65; } 55% { opacity: .45; } 100% { transform: translateX(220%) skewX(-18deg); opacity: 0; } }
        @keyframes sparkle { 0%,100% { transform: scale(.6) rotate(0); opacity: 0; } 50% { transform: scale(1) rotate(90deg); opacity: 1; } }
      `}</style>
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
      <div className="relative mb-5 overflow-hidden rounded-[24px] bg-gradient-to-r from-[#064E3B] via-[#065F46] to-brand px-8 pt-8 pb-7 text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <i className="absolute -right-12 -top-20 h-52 w-52 rounded-full bg-white/10" />
          <i className="absolute -bottom-14 right-28 h-28 w-28 rounded-full bg-white/10" />
          <i className="absolute right-80 top-5 h-16 w-16 rounded-full bg-[#F97316]/20" />
        </div>
        <EnglaVoxCoreMascot
          pose="vip_crown"
          height={128}
          motion="float"
          className="pointer-events-none absolute bottom-0 right-5 z-10 hidden sm:block"
        />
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
                period === code ? "bg-white text-[#064E3B]" : "text-white/85 hover:bg-white/10 hover:text-white"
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
