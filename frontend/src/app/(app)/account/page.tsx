"use client";

import { useAuth } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

function fmt(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("vi-VN");
}

export default function AccountPage() {
  const { account, logout } = useAuth();
  const q = account?.quota;

  return (
    <div className="max-w-4xl">
      <PageTitle title="Tài khoản" />
      <div className="grid md:grid-cols-2 gap-4">
        <Card className="p-4">
          <h3 className="text-xs font-semibold text-muted mb-2">Hồ sơ</h3>
          <b className="block">{account?.email ?? "—"}</b>
          <div className="text-xs text-muted">Đăng nhập bằng Google</div>
        </Card>
        <Card className="p-4">
          <h3 className="text-xs font-semibold text-muted mb-2">Gói hiện tại</h3>
          <b>{account ? (q?.pro_active ? "Pro" : "Free") : "—"}</b>
          <div className="text-xs text-muted">
            {account?.plan_expires_at ? `Hết hạn ${fmt(account.plan_expires_at)}` : `Dùng thử đến ${fmt(account?.trial_ends_at)}`}
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="text-xs font-semibold text-muted mb-2">Credits</h3>
          <div className="text-2xl font-extrabold tabular">{account?.paid_credits ?? 0}</div>
          <div className="text-xs text-muted">lượt trả phí</div>
        </Card>
        <Card className="p-4">
          <h3 className="text-xs font-semibold text-muted mb-2">Hôm nay</h3>
          <b className="tabular">
            {q ? `${q.free_remaining_today} / ${q.free_daily_limit}` : "—"}
          </b>
          <div className="text-xs text-muted">lượt miễn phí còn lại</div>
        </Card>
        <Card className="p-4 md:col-span-2">
          <h3 className="text-xs font-semibold text-muted mb-2">Phiên</h3>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-xl border border-line px-4 py-2 text-sm font-semibold"
          >
            Đăng xuất
          </button>
        </Card>
      </div>
    </div>
  );
}
