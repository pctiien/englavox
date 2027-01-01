"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/client";
import { createDiscount, deleteDiscount, getDiscounts, toggleDiscount, updateDiscount } from "@/features/admin/api";
import type { DiscountInfo } from "@/shared/types";
import { Card, PageTitle } from "@/shared/ui/ui";
import { useAuth } from "@/features/auth";
import { CheckIcon } from "@/shared/ui/Icons";

const PACKAGES = [
  { code: "PRO_WEEKLY", name: "Pro Tuần" },
  { code: "PRO_MONTHLY", name: "Pro Tháng" },
  { code: "PRO_YEARLY", name: "Pro Năm" },
];

function toLocalInput(v: string | null) {
  if (!v) return "";
  const d = new Date(v);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string) {
  if (!v) return null;
  return new Date(v).toISOString();
}

export default function DiscountsPage() {
  const qc = useQueryClient();
  const { account } = useAuth();
  const isAdmin = account?.role === "ADMIN";
  const q = useQuery({ queryKey: ["admin-discounts"], queryFn: getDiscounts, enabled: isAdmin });
  const list = q.data ?? [];
  const [editing, setEditing] = useState<DiscountInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [name, setName] = useState("Khuyến mãi Pro Tháng");
  const [type, setType] = useState<"PERCENT" | "AMOUNT">("PERCENT");
  const [value, setValue] = useState("20");
  const [pkg, setPkg] = useState<string>("PRO_MONTHLY");
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [code, setCode] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setName("Khuyến mãi Pro Tháng");
    setType("PERCENT");
    setValue("20");
    setPkg("PRO_MONTHLY");
    setStarts("");
    setEnds("");
    setMaxUses("");
    setCode("");
    setEnabled(true);
    setErr(null);
  };

  const loadIntoForm = (d: DiscountInfo) => {
    setEditing(d);
    setName(d.name);
    setType(d.discount_type);
    setValue(String(d.discount_value));
    setPkg(d.package_code ?? "ALL");
    setStarts(toLocalInput(d.starts_at));
    setEnds(toLocalInput(d.ends_at));
    setMaxUses(d.max_uses == null ? "" : String(d.max_uses));
    setCode(d.code ?? "");
    setEnabled(d.enabled);
    setErr(null);
  };

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const body: Record<string, unknown> = {
        name: name.trim(),
        discount_type: type,
        discount_value: Number(value),
        package_code: pkg === "ALL" ? null : pkg,
        starts_at: fromLocalInput(starts),
        ends_at: fromLocalInput(ends),
        max_uses: maxUses.trim() ? Number(maxUses) : null,
        code: code.trim() || null,
        enabled,
      };
      if (editing) await updateDiscount(editing.id, body);
      else await createDiscount(body);
      await qc.invalidateQueries({ queryKey: ["admin-discounts"] });
      await qc.invalidateQueries({ queryKey: ["packages"] });
      resetForm();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Không lưu được khuyến mãi.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { setErr(null); }, [editing]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[1100px]">
        <PageTitle title="Khuyến mãi" />
        <Card className="p-5 text-sm text-muted">Bạn không có quyền truy cập trang quản trị này.</Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageTitle title="Khuyến mãi" sub="Cấu hình giảm giá linh hoạt — bật/tắt ngay, áp dụng khi tạo đơn." />

      <div className="grid gap-4 lg:grid-cols-[1.05fr_.95fr]">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <b className="text-[15px]">Khuyến mãi</b>
            <div className="flex items-center gap-2.5 text-xs font-bold">
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-deep">{enabled ? "ĐANG BẬT" : "ĐANG TẮT"}</span>
              <button
                type="button"
                onClick={() => setEnabled((v) => !v)}
                aria-pressed={enabled}
                aria-label={enabled ? "Tắt chương trình khuyến mãi" : "Bật chương trình khuyến mãi"}
                className={`relative h-6 w-[42px] rounded-full transition-colors ${enabled ? "bg-brand" : "bg-line"}`}
              >
                <i className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-all ${enabled ? "left-[21px]" : "left-[3px]"}`} />
              </button>
            </div>
          </div>

          <label htmlFor="discount-name" className="mb-1 block text-xs font-bold text-muted">Tên chương trình</label>
          <input
            id="discount-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mb-3 w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13.5px] text-ink outline-none focus:border-brand"
          />

          <div className="mb-1 text-xs font-bold text-muted">Kiểu giảm giá</div>
          <div className="mb-3 inline-flex gap-1 rounded-[10px] bg-surface-3 p-1 text-xs font-bold">
            {(["PERCENT", "AMOUNT"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-lg px-3 py-1.5 ${type === t ? "bg-surface text-brand-deep shadow" : "text-muted"}`}
              >
                {t === "PERCENT" ? "Giảm %" : "Giảm số tiền"}
              </button>
            ))}
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            <div className="min-w-[140px] flex-1 rounded-xl border border-line p-2.5 text-xs text-muted">
              Giá trị
              <div className="mt-1 flex items-center gap-1">
                <input
                  aria-label="Giá trị giảm giá"
                  value={value}
                  onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))}
                  inputMode="decimal"
                  className="w-full bg-transparent text-[15px] font-extrabold text-ink outline-none"
                />
                <span className="text-[13px] font-bold text-muted">{type === "PERCENT" ? "%" : "đ"}</span>
              </div>
            </div>
          </div>

          <div className="mb-1 text-xs font-bold text-muted">Gói áp dụng</div>
          <div className="mb-3 flex flex-wrap gap-2">
            {PACKAGES.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => setPkg(p.code)}
                className={`rounded-[10px] border px-3 py-2 text-[12.5px] font-bold ${
                  pkg === p.code ? "border-brand bg-brand-soft text-brand-deep ring-2 ring-brand/15" : "border-line bg-surface text-muted"
                }`}
              >
                {pkg === p.code ? <CheckIcon size={13} className="mr-1 inline" /> : null}
                {p.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPkg("ALL")}
              className={`rounded-[10px] border px-3 py-2 text-[12.5px] font-bold ${
                pkg === "ALL" ? "border-brand bg-brand-soft text-brand-deep ring-2 ring-brand/15" : "border-line bg-surface text-muted"
              }`}
            >
              {pkg === "ALL" ? <CheckIcon size={13} className="mr-1 inline" /> : null}Tất cả gói
            </button>
          </div>

          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="discount-starts" className="mb-1 block text-xs font-bold text-muted">Bắt đầu</label>
              <input id="discount-starts" type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} className="w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px] text-ink" />
            </div>
            <div>
              <label htmlFor="discount-ends" className="mb-1 block text-xs font-bold text-muted">Kết thúc</label>
              <input id="discount-ends" type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} className="w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px] text-ink" />
            </div>
          </div>
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="discount-max-uses" className="mb-1 block text-xs font-bold text-muted">Giới hạn lượt dùng</label>
              <input id="discount-max-uses" value={maxUses} onChange={(e) => setMaxUses(e.target.value.replace(/[^0-9]/g, ""))} placeholder="Không giới hạn" className="w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px] text-ink placeholder:text-muted/60" />
            </div>
            <div>
              <label htmlFor="discount-code" className="mb-1 block text-xs font-bold text-muted">Mã coupon (tuỳ chọn)</label>
              <input id="discount-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Không dùng mã" className="w-full rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[13px] text-ink placeholder:text-muted/60" />
            </div>
          </div>

          {err && <p className="mb-2 text-sm text-danger">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={resetForm} className="rounded-[10px] border border-line px-3 py-2 text-sm font-bold text-ink">Huỷ</button>
            <button type="button" disabled={busy} onClick={() => void save()} className="rounded-[10px] bg-brand px-3 py-2 text-sm font-bold text-white disabled:opacity-60">
              {busy ? "Đang lưu…" : "Lưu khuyến mãi"}
            </button>
          </div>
        </Card>

        <div className="space-y-3.5">
          <Card className="border-dashed border-[#A7F3D0] bg-brand-soft p-4">
            <div className="text-xs font-extrabold uppercase tracking-[.06em] text-brand-deep">DANH SÁCH KHUYẾN MÃI</div>
            {q.isLoading ? (
              <p className="mt-2 text-sm text-muted">Đang tải…</p>
            ) : list.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Chưa có chương trình nào.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {list.map((d) => (
                  <div key={d.id} className="rounded-xl border border-line bg-surface p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <b className="text-[13.5px] text-ink">{d.name}</b>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${d.active_now ? "bg-brand-soft text-brand-deep" : "bg-surface-3 text-muted"}`}>
                        {d.active_now ? "Đang chạy" : d.enabled ? "Chưa tới giờ / hết lượt" : "Đã tắt"}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      {d.discount_type === "PERCENT" ? `Giảm ${d.discount_value}%` : `Giảm ${d.discount_value.toLocaleString("vi-VN")}đ`} ·{" "}
                      {d.package_code ? PACKAGES.find((p) => p.code === d.package_code)?.name ?? d.package_code : "Tất cả gói"}
                      {d.max_uses != null ? ` · ${d.used_count}/${d.max_uses} lượt` : ` · đã dùng ${d.used_count}`}
                      {d.ends_at ? ` · đến ${new Date(d.ends_at).toLocaleString("vi-VN", { hour12: false })}` : ""}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => loadIntoForm(d)} className="rounded-lg border border-line px-2.5 py-1 text-[12px] font-bold text-ink">Sửa</button>
                      <button
                        type="button"
                        onClick={() => void toggleDiscount(d.id, !d.enabled).then(() => qc.invalidateQueries({ queryKey: ["admin-discounts"] })).then(() => qc.invalidateQueries({ queryKey: ["packages"] }))}
                        className="rounded-lg border border-line px-2.5 py-1 text-[12px] font-bold text-ink"
                      >
                        {d.enabled ? "Tắt" : "Bật"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteDiscount(d.id).then(() => qc.invalidateQueries({ queryKey: ["admin-discounts"] })).then(() => qc.invalidateQueries({ queryKey: ["packages"] }))}
                        className="rounded-lg border border-line px-2.5 py-1 text-[12px] font-bold text-danger"
                      >
                        Xoá
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
