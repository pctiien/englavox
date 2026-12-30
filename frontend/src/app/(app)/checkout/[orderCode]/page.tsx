"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getOrderStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { OrderStatus } from "@/lib/types";
import { Card, PageTitle } from "@/components/ui";
import { CheckIcon, CopyIcon, WaveIcon } from "@/components/Icons";
import { EnglaVoxMascot } from "@/components/EnglaVoxMascot";

interface FullOrderStatus extends OrderStatus {
  transfer_note?: string;
  vietqr_url?: string;
  bank_name?: string;
  account_number?: string;
  account_name?: string;
  credits_granted?: number;
  plan_extension_days?: number;
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink"
      title="Sao chép"
    >
      {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
      {label ?? (copied ? "Đã chép" : "Sao chép")}
    </button>
  );
}

export default function CheckoutPage() {
  const params = useParams<{ orderCode: string }>();
  const orderCode = params.orderCode;
  const router = useRouter();
  const { refreshAccount } = useAuth();

  const [order, setOrder] = useState<FullOrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  const check = useCallback(async () => {
    try {
      const s = (await getOrderStatus(orderCode)) as FullOrderStatus;
      setOrder(s);
      if (s.status === "PAID") {
        setPaid(true);
        stopPolling();
        void refreshAccount();
      }
      if (s.status === "CANCELLED" || s.status === "EXPIRED") {
        stopPolling();
      }
    } catch {
      /* transient */
    }
  }, [orderCode, refreshAccount, stopPolling]);

  useEffect(() => {
    void check();
    pollRef.current = setInterval(() => void check(), 3000);
    return () => stopPolling();
  }, [check, stopPolling]);

  useEffect(() => {
    if (!paid) return;
    const t = setTimeout(() => setShowSuccess(true), 350);
    return () => clearTimeout(t);
  }, [paid]);

  const transferNote = order?.transfer_note ?? `IELTS${orderCode}`;
  const amount = order?.amount_vnd ?? 0;

  const packageTitle = useMemo(() => {
    const code = order?.package_code;
    if (code === "PRO_WEEKLY") return "Pro Tuần · 7 ngày";
    if (code === "PRO_MONTHLY") return "Pro Tháng · 30 ngày";
    if (code === "PRO_YEARLY") return "Pro Năm · 365 ngày";
    return order?.package_name ?? code ?? "";
  }, [order?.package_code, order?.package_name]);

  const expired = order?.status === "CANCELLED" || order?.status === "EXPIRED";
  const planLabel = order?.package_code === "PRO_WEEKLY" ? "Pro Tuần" : order?.package_code === "PRO_YEARLY" ? "Pro Năm" : "Pro Tháng";

  return (
    <div className="max-w-5xl">
      <style jsx global>{`
        @keyframes qrscan { 0% { top: -46px; opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { top: calc(100% + 4px); opacity: 0; } }
        @keyframes qrring { 0% { transform: scale(.97); opacity: .85; } 100% { transform: scale(1.07); opacity: 0; } }
        @keyframes qrpop { 0% { transform: scale(.86); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes qrburst { 0% { transform: scale(.4); opacity: 0; } 60% { transform: scale(1.08); } 100% { transform: scale(1); opacity: 1; } }
        @keyframes qrfall { 0% { transform: translateY(-10px) rotate(0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translateY(150px) rotate(220deg); opacity: 0; } }
        @keyframes qrdraw { to { stroke-dashoffset: 0; } }
        @keyframes qrbounce { 0%,60%,100% { transform: translateY(0); opacity: .45; } 30% { transform: translateY(-4px); opacity: 1; } }
        @keyframes qrwave { 0%,100% { transform: scaleY(.5); } 50% { transform: scaleY(1); } }
      `}</style>
      <div className="mb-4 flex items-center gap-3">
        <Link href="/pricing" className="text-sm font-semibold text-muted hover:text-ink">
          ← Quay lại
        </Link>
      </div>
      <PageTitle title="Thanh toán" />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: order + QR */}
        <Card className="p-4 lg:p-5">
          <div className="mb-3 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-amber-soft text-[12px] font-extrabold text-amber-deep">
              PRO
            </div>
            <div>
              <b className="text-[16px]">{packageTitle}</b>
              <div className="text-xs text-muted">
                Mã đơn: <b>{orderCode}</b>
              </div>
            </div>
            <span
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                paid ? "bg-brand-soft text-brand-deep" : expired ? "bg-danger-soft text-danger" : "bg-amber-soft text-amber-deep"
              }`}
            >
              {!paid && !expired && (
                <span className="flex items-center gap-0.5">
                  {[0, 0.15, 0.3].map((d) => (
                    <i key={d} className="h-[5px] w-[5px] rounded-full bg-[#10B981]" style={{ animation: `qrbounce 1.2s ${d}s infinite` }} />
                  ))}
                </span>
              )}
              {paid ? "Đã thanh toán" : expired ? "Hết hạn" : "Đang chờ tiền về"}
            </span>
          </div>

          <div className="relative flex flex-col items-center gap-3.5 overflow-hidden rounded-[18px] border border-line bg-surface-2 p-4">
            <div className="relative grid h-[240px] w-[240px] place-items-center rounded-2xl border border-line bg-surface">
              {!paid && !expired && (
                <div
                  className="pointer-events-none absolute -inset-[7px] rounded-[22px] border-2 border-[rgba(16,185,129,.45)]"
                  style={{ animation: "qrring 2.4s ease-out infinite" }}
                  aria-hidden
                />
              )}
              {order?.vietqr_url ? (
                <div className="relative h-[230px] w-[230px] overflow-hidden rounded-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.vietqr_url}
                    alt="VietQR"
                    className="h-full w-full object-contain"
                    onClick={() => window.open(order.vietqr_url, "_blank")}
                  />
                  {/* Scan line clipped strictly inside the QR image */}
                  {!paid && !expired && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
                      <div
                        className="absolute left-0 right-0 h-[46px] border-b-2 border-[#10B981]"
                        style={{
                          background: "linear-gradient(180deg, rgba(16,185,129,0), rgba(16,185,129,.30) 72%, rgba(16,185,129,.55))",
                          animation: "qrscan 2.8s cubic-bezier(.45,.05,.55,.95) infinite",
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid h-[230px] w-[230px] place-items-center rounded-xl border border-dashed border-line text-center text-sm text-muted">
                  Đang tạo mã QR…
                </div>
              )}
            </div>

            {paid ? (
              <div className="flex items-center justify-center gap-2 font-bold text-brand-deep">
                <CheckIcon size={18} /> Đã thanh toán!
              </div>
            ) : expired ? (
              <div className="font-semibold text-danger">
                Đơn đã hết hạn.{" "}
                <Link href="/pricing" className="underline">
                  Tạo đơn mới
                </Link>
              </div>
            ) : (
              <div className="flex w-full items-center gap-2 text-[12.5px] text-muted">
                <span className="flex h-[18px] items-end gap-[3px]" aria-hidden>
                  {[6, 12, 18, 9, 14, 7].map((h, i) => (
                    <i
                      key={i}
                      className="block w-[3px] rounded-[2px] bg-[#10B981]"
                      style={{ height: h, animation: `qrwave 1.1s ${i * 0.1}s ease-in-out infinite` }}
                    />
                  ))}
                </span>
                Đang chờ xác nhận thanh toán…
                <EnglaVoxMascot
                  state="analyzing"
                  size={56}
                  motion="float"
                  className="ml-auto hidden shrink-0 sm:block"
                />
              </div>
            )}
            <p className="m-0 text-center text-xs text-muted">Tiền về là tự lên gói, kể cả khi bạn đã rời trang này.</p>
          </div>
        </Card>

        {/* Right: transfer info */}
        <div className="space-y-4">
          <Card className="p-4 lg:p-5">
            <div className="mb-2 flex items-start justify-between gap-3">
              <div>
                <b className="text-[15px]">{order?.bank_name ?? "Ngân hàng"}</b>
                <div className="text-xs text-muted">{order?.account_name ?? ""}</div>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  paid ? "bg-brand-soft text-brand-deep" : expired ? "bg-danger-soft text-danger" : "bg-amber-soft text-amber-deep"
                }`}
              >
                {paid ? "Đã thanh toán" : expired ? "Hết hạn" : "Đang chờ thanh toán"}
              </span>
            </div>

            <div className="divide-y divide-line">
              <div className="flex items-center justify-between py-2.5">
                <div>
                  <div className="text-xs text-muted">Số tài khoản</div>
                  <span className="flex items-center gap-2">
                    <b>{order?.account_number ?? "—"}</b>
                  </span>
                </div>
                {order?.account_number && <CopyButton text={order.account_number} />}
              </div>
              <div className="flex items-center justify-between py-2.5">
                <div>
                  <div className="text-xs text-muted">Số tiền</div>
                  <b className="tabular">{amount ? `${amount.toLocaleString("vi-VN")} VND` : "—"}</b>
                </div>
                {amount > 0 && <CopyButton text={String(amount)} />}
              </div>
              <div className="py-2.5">
                <span className="text-xs text-muted">Nội dung chuyển khoản</span>
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-brand bg-brand-soft px-3 py-2.5">
                  <b className="tracking-wide text-brand-deep">{transferNote}</b>
                  <CopyButton text={transferNote} />
                </div>
              </div>
            </div>

            <div className="mt-2 rounded-xl border border-amber/40 bg-amber-soft p-3 text-[#9A3412]">
              <b className="text-[13px]">GIỮ NGUYÊN nội dung này</b> — đừng sửa hay thêm chữ. Tiền vào là tự lên gói.
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-xs font-semibold text-muted">CÁCH THANH TOÁN</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              <li>Mở app ngân hàng → Quét mã QR</li>
              <li>Kiểm tra đúng số tiền &amp; nội dung</li>
              <li>Xác nhận chuyển khoản</li>
            </ol>
          </Card>

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      </div>

      {showSuccess && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-[rgba(15,23,42,.5)] p-5">
          <div
            className="relative w-full max-w-[380px] overflow-hidden rounded-3xl bg-surface px-6 pb-5 pt-7 text-center shadow-[0_30px_70px_rgba(15,23,42,.32)]"
            style={{ animation: "qrpop .5s cubic-bezier(.2,1.2,.3,1)" }}
          >
            <div className="pointer-events-none absolute inset-0" aria-hidden>
              {[
                ["12%", "#10B981", ".1s"],
                ["22%", "#F97316", ".45s"],
                ["34%", "#10B981", ".2s"],
                ["48%", "#F97316", ".6s"],
                ["60%", "#10B981", ".35s"],
                ["72%", "#FB923C", ".05s"],
                ["84%", "#10B981", ".5s"],
                ["90%", "#10B981", ".25s"],
              ].map(([left, bg, delay], i) => (
                <i
                  key={i}
                  className="absolute -top-2.5 h-3 w-2 rounded-[2px]"
                  style={{ left, background: bg, animation: `qrfall 1.6s ${delay} ease-in infinite` }}
                />
              ))}
            </div>
            <div
              className="relative mx-auto grid h-[88px] w-[88px] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#6EE7B7,#10B981_60%,#047857)]"
              style={{ animation: "qrburst .7s cubic-bezier(.2,1.4,.4,1)" }}
            >
              <svg viewBox="0 0 48 48" className="h-[42px] w-[42px]">
                <circle cx="24" cy="24" r="21" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="4" />
                <path
                  d="M14 25l7 7 14-15"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ strokeDasharray: 40, strokeDashoffset: 40, animation: "qrdraw .55s .2s ease-out forwards" }}
                />
              </svg>
            </div>
            <h3 className="mt-3 text-[22px] font-extrabold text-ink">Thanh toán thành công!</h3>
            <p className="text-sm text-muted">{planLabel} đã được kích hoạt vào tài khoản của bạn.</p>
            <div className="my-2.5 text-[26px] font-extrabold text-brand-deep">{amount.toLocaleString("vi-VN")} VND</div>
            <p className="text-xs text-muted">
              Mã đơn {orderCode}
              {order?.paid_at ? ` · ${new Date(order.paid_at).toLocaleString("vi-VN", { hour12: false })}` : ""}
            </p>
            <EnglaVoxMascot state="victory" size={88} motion="pop" className="mx-auto -mt-1 mb-1" />
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => router.push("/practice")}
                className="w-full rounded-xl bg-brand px-3.5 py-2.5 text-sm font-bold text-white"
              >
                Tiếp tục luyện nói →
              </button>
              <button
                type="button"
                onClick={() => router.push("/payments")}
                className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-bold text-ink"
              >
                Xem lịch sử thanh toán
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
