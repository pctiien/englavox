"use client";

import type { ReactNode } from "react";
import { MicIcon } from "./Icons";

export function bandColor(band: number | null | undefined) {
  if (band == null) return "#66776D";
  if (band >= 7) return "#16A34A";
  if (band >= 5) return "#D97706";
  return "#DC2626";
}

export function BandRing({
  band,
  size = 96,
  label = "Overall",
}: {
  band: number | null | undefined;
  size?: number;
  label?: string;
}) {
  const color = bandColor(band);
  return (
    <div
      className="rounded-full grid place-items-center text-center shrink-0"
      style={{
        width: size,
        height: size,
        border: `${Math.max(6, Math.round(size / 12))}px solid ${color}`,
        color,
      }}
    >
      <span className="font-extrabold leading-none tabular" style={{ fontSize: Math.round(size / 4) }}>
        {band == null ? "—" : band.toFixed(1)}
        <small className="block text-[10px] font-semibold text-muted mt-0.5">{label}</small>
      </span>
    </div>
  );
}

export function CriterionChip({
  label,
  score,
  active,
  onClick,
  large = false,
}: {
  label: string;
  score: number | null | undefined;
  active?: boolean;
  onClick?: () => void;
  large?: boolean;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex items-center justify-between gap-2 rounded-xl font-semibold ${
        large ? "px-4 py-4 text-[15px]" : "px-3 py-3 text-[13px]"
      } ${active ? "bg-surface border border-line shadow-soft" : "bg-brand-soft"}`}
    >
      {label}
      <span
        className={`rounded-full bg-brand text-white tabular ${
          large ? "text-sm px-2.5 py-1" : "text-xs px-2 py-0.5"
        }`}
      >
        {score == null ? "—" : score.toFixed(1)}
      </span>
    </Tag>
  );
}

export function StatCard({
  title,
  value,
  sub,
}: {
  title: string;
  value: ReactNode;
  sub?: string;
}) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <h3 className="text-[13px] font-semibold text-muted mb-1">{title}</h3>
      <div className="text-[22px] font-extrabold text-ink tabular">{value}</div>
      {sub && <div className="text-xs text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`rounded-card border border-line bg-surface ${className}`}>{children}</div>;
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-2xl font-extrabold text-ink">{title}</h1>
      {sub && <p className="text-sm text-muted mt-1">{sub}</p>}
    </div>
  );
}

export function WaveBars() {
  return (
    <span className="wavebar text-brand">
      <i /><i /><i /><i /><i />
    </span>
  );
}

/** Empty-state illustration: glow + pulse ring + icon + waveform + copy + CTA */
export function EmptyIllustration({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2.5 py-8 px-4">
      <div className="relative w-[120px] h-[120px] rounded-full grid place-items-center bg-[radial-gradient(circle_at_50%_45%,#E9F7EE,transparent_70%)]">
        <span className="absolute inset-[-6px] rounded-full border-2 border-brand opacity-50 animate-pulseRing" />
        <MicIcon size={52} className="text-brand opacity-85" />
      </div>
      <WaveBars />
      <p className="text-sm text-muted max-w-[280px]">{title}</p>
      {action}
    </div>
  );
}


/**
 * History empty-state illustration: rotating dashed rings around a small notes
 * card with dimmed floating vocabulary chips (replaces the mic + waveform).
 */
export function NotesEmptyIllustration({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-8 px-4 text-center">
      <div className="relative mx-auto mb-1.5 h-[120px] w-[170px]" aria-hidden>
        <span className="absolute left-1/2 top-1/2 h-[132px] w-[132px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-soft animate-[spin_9s_linear_infinite_reverse]" />
        <span className="absolute left-1/2 top-1/2 h-[96px] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-brand/40 animate-[spin_6s_linear_infinite]" />
        <span className="absolute left-1/2 top-1/2 w-max -translate-x-[128px] -translate-y-[56px] rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand-deep opacity-55 animate-floatY">
          take my mind off
        </span>
        <span className="absolute left-1/2 top-1/2 w-max translate-x-[40px] -translate-y-[62px] rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-extrabold text-amber-deep opacity-55 animate-floatY [animation-delay:-1.2s]">
          /θɪŋk/
        </span>
        <span className="absolute left-1/2 top-1/2 w-max -translate-x-[120px] translate-y-[30px] rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-extrabold text-[#2563EB] opacity-55 animate-floatY [animation-delay:-2.1s]">
          come across
        </span>
        <span className="absolute left-1/2 top-1/2 w-max translate-x-[44px] translate-y-[26px] rounded-full bg-[#F5F3FF] px-2 py-0.5 text-[11px] font-extrabold text-[#6D28D9] opacity-55 animate-floatY [animation-delay:-3s]">
          on top of that
        </span>
        {/* notes card */}
        <div className="absolute left-1/2 top-1/2 flex h-[64px] w-[56px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-[5px] rounded-[11px] border-[1.5px] border-[#CFE8D8] bg-surface shadow-[0_8px_18px_rgba(22,163,74,.14)]">
          <span className="block h-1 w-[26px] rounded-sm bg-brand/55" />
          <span className="block h-1 w-[32px] rounded-sm bg-[#D9EEE2]" />
          <span className="block h-1 w-[22px] rounded-sm bg-[#D9EEE2]" />
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mt-0.5 text-brand" aria-hidden="true">
            <path d="M4 5.5h16M4 12h10M4 18.5h13" />
          </svg>
        </div>
      </div>
      <h4 className="text-[16px] font-normal text-muted">{title}</h4>
      {action}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

/** Floating brand decorations for hero / empty areas (spec §6 motion policy) */
export function FloatingDecor() {
  return (
    <div aria-hidden className="pointer-events-none select-none absolute inset-0 overflow-hidden">
      <span className="absolute left-[38%] top-[12%] text-[44px] font-extrabold text-brand opacity-[.14] animate-floatY">A</span>
      <span className="absolute left-[60%] top-[6%] text-[30px] font-extrabold text-amber-deep opacity-[.18] animate-floatY [animation-delay:-1.2s]">a</span>
      <span className="absolute left-[52%] bottom-[8%] text-[22px] font-bold text-brand opacity-[.22] animate-floatX">&ldquo;Hello!&rdquo;</span>
      <span className="absolute left-[4%] bottom-[14%] text-[34px] font-extrabold text-brand opacity-[.14] animate-floatY [animation-delay:-2.4s]">B</span>
      <span className="absolute left-[86%] bottom-[20%] text-[26px] font-bold text-amber-deep opacity-[.22] animate-floatY">/iː/</span>
      <MicIcon size={130} className="absolute right-[22px] bottom-[16px] text-brand opacity-[.06]" />
    </div>
  );
}
