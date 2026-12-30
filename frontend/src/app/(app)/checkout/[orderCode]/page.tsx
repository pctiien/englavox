"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getOrderStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { OrderStatus } from "@/lib/types";
import { Card, PageTitle } from "@/components/ui";
import { CheckIcon, CopyIcon, WaveIcon } from "@/components/Icons";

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
      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold"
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
    const t = setTimeout(() => router.push("/dashboard"), 2500);
    return () => clearTimeout(t);
  }, [paid, router]);

  const transferNote = order?.transfer_note ?? `IELTS${orderCode}`;
  const amount = order?.amount_vnd ?? 0;

  const packageTitle = useMemo(() => {
    const code = order?.package_code;
    if (code === "CREDIT_10") return "Credit 10 · +10 lượt";
    if (code === "CREDIT_30") return "Credit 30 · +30 lượt";
    if (code === "PRO_MONTHLY") return "Gói Pro · +30 ngày";
    return code ?? "";
  }, [order?.package_code]);

  const expired = order?.status === "CANCELLED" || order?.status === "EXPIRED";

  return (
    <div className="max-w-5xl">
      <div className="flex items-center gap-3 mb-4">
        <Link href="/pricing" className="text-sm font-semibold text-muted hover:text-ink">
          ← Quay lại
        </Link>
      </div>
      <PageTitle title="Thanh toán" />

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Left: order + QR */}
        <Card className="p-4 lg:p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-14 h-14 rounded-xl bg-amber-soft text-amber-deep grid place-items-center font-extrabold text-xs">
              {order?.package_code === "PRO_MONTHLY" ? "PRO" : "CR"}
            </div>
            <div>
              <b className="text-[17px]">{packageTitle}</b>
              <div className="text-xs text-muted">
                Mã đơn: <span className="font-semibold">{orderCode}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-line p-4 grid place-items-center bg-surface">
            {order?.vietqr_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={order.vietqr_url}
                alt="VietQR"
                className="w-[230px] h-[230px] object-contain"
                onClick={() => window.open(order.vietqr_url, "_blank")}
              />
            ) : (
              <div className="w-[230px] h-[230px] rounded-xl border border-dashed border-line grid place-items-center text-sm text-muted text-center p-4">
                Đang tạo mã QR…
              </div>
            )}
          </div>

          <div className="mt-3 rounded-xl border border-line bg-surface-2 p-3 text-center">
            {paid ? (
              <div className="flex items-center justify-center gap-2 text-brand-deep font-bold">
                <CheckIcon size={18} /> Đã thanh toán! Đang chuyển về trang chủ…
              </div>
            ) : expired ? (
              <div className="text-danger font-semibold">
                Đơn đã hết hạn.{" "}
                <Link href="/pricing" className="underline">
                  Tạo đơn mới
                </Link>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 text-[13px] font-semibold">
                <WaveIcon size={18} className="text-brand" />
                Đang chờ tiền về... thường dưới 1 phút
              </div>
            )}
          </div>
          <p className="text-xs text-muted mt-3">
            Tiền về là tự lên gói, kể cả khi bạn đã rời trang này.
          </p>
        </Card>

        {/* Right: transfer info */}
        <div className="space-y-4">
          <Card className="p-4 lg:p-5">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <b className="text-base">{order?.bank_name ?? "Ngân hàng"}</b>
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
                <span className="text-xs text-muted">Số tài khoản</span>
                <span className="flex items-center gap-2">
                  <b>{order?.account_number ?? "—"}</b>
                  {order?.account_number && <CopyButton text={order.account_number} label="" />}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs text-muted">Số tiền</span>
                <span className="flex items-center gap-2">
                  <b className="tabular">{amount ? `${amount.toLocaleString("vi-VN")} VND` : "—"}</b>
                  {amount > 0 && <CopyButton text={String(amount)} label="" />}
                </span>
              </div>
              <div className="py-2.5">
                <span className="text-xs text-muted">Nội dung chuyển khoản</span>
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-brand bg-brand-soft px-3 py-2.5">
                  <b className="text-brand-deep tracking-wide">{transferNote}</b>
                  <CopyButton text={transferNote} />
                </div>
              </div>
            </div>

            <div className="mt-2 rounded-xl bg-amber-soft border border-amber/40 p-3">
              <b className="text-[13px]">GIỮ NGUYÊN nội dung này, đừng sửa hay thêm chữ</b>
              <div className="text-xs text-muted mt-1">
                Dùng đúng nội dung thì tiền vào là tự lên gói.
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-semibold text-muted mb-2">Cách thanh toán</h3>
            <ol className="list-decimal pl-5 text-sm text-muted space-y-1">
              <li>Mở app ngân hàng → Quét mã QR</li>
              <li>Kiểm tra đúng số tiền &amp; nội dung</li>
              <li>Xác nhận chuyển khoản</li>
            </ol>
          </Card>

          {error && <p className="text-sm text-danger">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold">
              Cần hóa đơn ghi tên công ty?
            </button>
            <button type="button" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold">
              Chuyển rồi mà chưa được kích hoạt? Nhắn Zalo
            </button>
          </div>
          <p className="text-xs text-muted">Nhắn gửi kèm ảnh chuyển khoản và email của bạn nhé.</p>
        </div>
      </div>
    </div>
  );
}
