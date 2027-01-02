"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  AlertTriangleIcon,
  CardIcon,
  ExamIcon,
  FlameIcon,
  HeadphonesIcon,
  HistoryIcon,
  HomeIcon,
  MicIcon,
  SparklesIcon,
  UserIcon,
  VocabIcon,
} from "@/shared/ui/Icons";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import type { Account } from "@/shared/types";

const NAV = [
  { group: "Luyện tập", items: [
    { href: "/dashboard", label: "Trang chủ", Icon: HomeIcon },
    { href: "/practice", label: "Luyện nói", Icon: MicIcon },
    { href: "/roleplay", label: "Live AI", Icon: HeadphonesIcon },
    { href: "/mock", label: "Thi thử", Icon: ExamIcon },
    { href: "/history", label: "Lịch sử", Icon: HistoryIcon },
    { href: "/mistakes", label: "Sổ lỗi", Icon: AlertTriangleIcon },
    { href: "/vocab", label: "Sổ từ vựng", Icon: VocabIcon },
    { href: "/flashcard", label: "Flashcard", Icon: SparklesIcon },
  ]},
  { group: "Tài khoản", items: [
    { href: "/pricing", label: "Bảng giá", Icon: CardIcon },
    { href: "/account", label: "Tài khoản", Icon: UserIcon },
  ]},
];

function initials(email?: string | null) {
  if (!email) return "U";
  return email.slice(0, 2).toUpperCase();
}

function SidebarQuota({ account }: { account: Account | null }) {
  if (!account) return null;
  const q = account.quota;
  const pct = Math.min(100, Math.round((q.free_used_today / q.free_daily_limit) * 100));
  return (
    <div className="hidden lg:block rounded-[14px] border border-line bg-surface p-3.5 mb-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">Lượt hôm nay</span>
        <b className="text-[13px] font-bold text-ink tabular">
          {q.pro_active ? "Không giới hạn" : `${q.free_used_today} / ${q.free_daily_limit}`}
        </b>
      </div>
      <div className="h-1.5 rounded-full bg-surface-3 my-2 overflow-hidden">
        <span
          className="block h-full rounded-full bg-brand"
          style={{ width: `${q.pro_active ? 100 : pct}%` }}
        />
      </div>
    </div>
  );
}

function TopbarStatus({ account, streak }: { account: Account | null; streak: number }) {
  if (!account) return null;
  const q = account.quota;
  return (
    <>
      <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#FED7AA] bg-amber-soft px-2.5 py-1 text-[12px] font-extrabold text-amber-deep">
        <FlameIcon size={13} className="text-amber" />
        {streak} ngày
      </span>
      <span className="hidden md:inline-flex items-center rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[12px] font-semibold text-muted">
        {q.pro_active ? "Pro · không giới hạn" : `${q.free_used_today} / ${q.free_daily_limit} lượt`}
      </span>
    </>
  );
}

export function AppShell({
  children,
  breadcrumb,
  account,
  streak,
}: {
  children: ReactNode;
  breadcrumb?: string;
  account: Account | null;
  streak: number;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-page">
      <div className="flex">
        {/* Sidebar -> icon rail below lg */}
        <aside className="w-[84px] lg:w-[248px] shrink-0 bg-surface border-r border-line min-h-screen flex flex-col px-3.5 py-5 sticky top-0 h-screen">
          <Link href="/dashboard" className="flex items-center gap-2.5 px-2.5 pb-5 justify-center lg:justify-start" aria-label="EnglaVox — Trang chủ">
            <Image
              src="/brand/logo.png"
              alt="EnglaVox"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-[11px] object-cover"
            />
            <b className="hidden lg:inline text-[16px] tracking-tight">
              Engla<span className="text-brand">Vox</span>
            </b>
          </Link>

          {NAV.map((section) => (
            <div key={section.group}>
              <div className="hidden lg:block text-[10.5px] font-bold tracking-[.09em] uppercase text-muted px-3 pt-3.5 pb-1.5">
                {section.group}
              </div>
              {section.items.map(({ href, label, Icon }) => {
                const active = pathname === href || pathname.startsWith(href + "/");
                return (
                  <Link
                    key={href}
                    href={href}
                    title={label}
                    className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors justify-center lg:justify-start ${
                      active
                        ? "bg-brand-soft text-brand-deep font-bold"
                        : "text-muted font-medium hover:bg-surface-3 hover:text-ink"
                    }`}
                  >
                    {active && (
                      <span className="hidden lg:block absolute -left-3.5 top-2 bottom-2 w-1 rounded-r bg-brand" />
                    )}
                    <Icon size={18} className={active ? "opacity-100 text-brand" : "opacity-70"} />
                    <span className="hidden lg:inline">{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}

          <div className="flex-1" />
          <SidebarQuota account={account} />
          <div className="hidden lg:flex items-center gap-2.5 rounded-[14px] border border-line px-2.5 py-2.5">
            <span className="w-8 h-8 rounded-full bg-brand-soft text-brand-deep grid place-items-center text-xs font-extrabold">
              {initials(account?.email)}
            </span>
            <span className="min-w-0">
              <b className="block text-[13px] truncate max-w-[130px]">{account?.email ?? "—"}</b>
              <small className="block text-[11.5px] text-muted">
                {account?.quota.pro_active ? "Gói Pro" : "Gói Free"}
              </small>
            </span>
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          {/* Top bar */}
          <header className="h-14 border-b border-line bg-surface flex items-center px-4 lg:px-8 gap-3 sticky top-0 z-10">
            <nav className="text-sm text-muted truncate">{breadcrumb ?? ""}</nav>
            <div className="ml-auto flex items-center gap-3">
              <TopbarStatus account={account} streak={streak} />
              <ThemeToggle />
              <Link href="/account" className="text-sm text-muted hover:text-ink">Báo lỗi</Link>
              <Link
                href="/account"
                className="w-8 h-8 rounded-full bg-brand-soft text-brand-deep grid place-items-center text-xs font-extrabold"
              >
                {initials(account?.email)}
              </Link>
            </div>
          </header>
          <main className="px-4 py-5 lg:px-8 lg:py-6 min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
