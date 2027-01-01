"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getPaymentHistory } from "@/features/billing/api";
import { Card, PageTitle, Skeleton } from "@/shared/ui/ui";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";

const STATUS_LABEL: Record<string, string> = {
  PAID: "Đã thanh toán",
  PENDING: "Đang chờ",
  CANCELLED: "Đã huỷ",
  EXPIRED: "Hết hạn",
};

const STATUS_CLASS: Record<string, string> = {
  PAID: "bg-brand-soft text-brand-deep",
  PENDING: "bg-amber-soft text-amber-deep",
  CANCELLED: "bg-surface-3 text-muted",
  EXPIRED: "bg-danger-soft text-danger",
};

function fmtTime(v: string | null) {
  if (!v) return "—";
  return new Date(v).toLocaleString("vi-VN", { hour12: false });
}

export default function PaymentsPage() {
  const q = useQuery({ queryKey: ["payment-history"], queryFn: getPaymentHistory });
  const items = q.data ?? [];

  return (
    <div className="max-w-4xl">
      <div className="mb-4 flex items-center gap-3">
        <Link href="/account" className="text-sm font-semibold text-muted hover:text-ink">
          ← Tài khoản
        </Link>
      </div>
      <PageTitle title="Lịch sử thanh toán" sub="Các đơn hàng và gói đã mua của bạn." />

      {q.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <div className="flex flex-col items-center py-5 text-center">
            <EnglaVoxCoreMascot pose="sad_hanky" height={136} motion="float" />
            <p className="mt-2 text-sm text-muted">
              Bạn chưa có đơn thanh toán nào.{" "}
              <Link href="/pricing" className="font-bold text-brand-deep">
                Xem bảng giá →
              </Link>
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((o) => (
            <Card key={o.order_code} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <b className="block text-[15px]">{o.package_name}</b>
                <div className="text-xs text-muted">
                  Mã đơn {o.order_code} · tạo lúc {fmtTime(o.created_at)}
                  {o.paid_at ? ` · thanh toán ${fmtTime(o.paid_at)}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <b className="tabular text-[15px]">{o.amount_vnd.toLocaleString("vi-VN")}đ</b>
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_CLASS[o.status] ?? "bg-surface-3 text-muted"}`}>
                  {STATUS_LABEL[o.status] ?? o.status}
                </span>
                {o.status === "PENDING" && (
                  <Link href={`/checkout/${o.order_code}`} className="text-xs font-bold text-brand-deep">
                    Xem QR →
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
