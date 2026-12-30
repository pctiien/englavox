"use client";

import type { ReactNode } from "react";
import { MicIcon } from "./Icons";
import { EnglaVoxMascot } from "./EnglaVoxMascot";

export function bandColor(band: number | null | undefined) {
  if (band == null) return "#64748B";
  if (band >= 7) return "#10B981";
  if (band >= 5) return "#F97316";
  return "#F43F5E";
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
    <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
      <EnglaVoxMascot state="sneaky" size={132} motion="float" />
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
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
      <EnglaVoxMascot state="skeptical" size={132} motion="float" />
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
