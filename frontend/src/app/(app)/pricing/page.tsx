"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, createOrder } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

const PACKAGES = [
  { code: "CREDIT_10", name: "Credit 10", price: "49.000đ", desc: "10 lượt chấm", hot: false },
  { code: "CREDIT_30", name: "Credit 30", price: "129.000đ", desc: "30 lượt chấm", hot: true },
  { code: "PRO_MONTHLY", name: "Pro Monthly", price: "199.000đ", desc: "30 ngày · không giới hạn", hot: false },
];

export default function PricingPage() {
  const router = useRouter();
  const { account } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = account?.quota;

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
    <div className="max-w-5xl">
      <PageTitle title="Chọn gói" sub="Chuyển khoản xong, trang tự cập nhật sau vài giây." />

      {account && (
        <Card className="p-4 mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-muted">Đang là gói</div>
              <b className="text-lg">{q?.pro_active ? "Pro" : "Free"}</b>
              <div className="text-xs text-muted">
                {account.email}
                {account.plan_expires_at ? ` · hết hạn ${new Date(account.plan_expires_at).toLocaleDateString("vi-VN")}` : account.trial_ends_at ? ` · dùng thử đến ${new Date(account.trial_ends_at).toLocaleDateString("vi-VN")}` : ""}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted">Credits</div>
              <b className="text-lg tabular">{account.paid_credits}</b>
            </div>
          </div>
        </Card>
      )}

      {error && <p className="text-sm text-danger mb-3">{error}</p>}

      <div className="grid md:grid-cols-3 gap-4">
        {PACKAGES.map((p) => (
          <div
            key={p.code}
            className={`relative rounded-card bg-surface p-5 border ${
              p.hot ? "border-brand shadow-card" : "border-line"
            }`}
          >
            {p.hot && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand text-white text-[11px] font-bold px-3 py-1">
                Phổ biến nhất
              </span>
            )}
            <b>{p.name}</b>
            <div className="text-3xl font-extrabold my-1.5">{p.price}</div>
            <div className="text-sm text-muted mb-4">{p.desc}</div>
            <button
              type="button"
              disabled={busy === p.code}
              onClick={() => void pay(p.code)}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60 ${
                p.hot ? "bg-brand text-white" : "border border-line"
              }`}
            >
              {busy === p.code ? "Đang tạo đơn…" : "Thanh toán"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
