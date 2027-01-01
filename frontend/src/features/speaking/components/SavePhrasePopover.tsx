"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  addEntry,
  createNotebook,
  loadEntries,
  loadNotebooks,
  saveEntries,
  saveNotebooks,
  suggestNotebook,
  type VocabEntry,
  type VocabNotebook,
  type VocabSource,
} from "@/features/vocabulary/lib/vocab";
import { CheckIcon } from "@/shared/ui/Icons";

/**
 * Small popover anchored to a phrase's save icon (not a centered modal).
 * Lists the user's notebooks, pre-ticks the AI-suggested one (with a small
 * "AI gợi ý" badge), and offers a new-notebook input prefilled with an
 * AI-suggested name + "Tạo mới" button.
 */
export function SavePhrasePopover({
  phrase,
  meaning,
  source,
  question,
  onClose,
  onSaved,
  anchorRect,
}: {
  phrase: string;
  meaning?: string;
  source?: VocabSource;
  question?: string;
  onClose: () => void;
  onSaved?: (entry: VocabEntry, notebook: VocabNotebook) => void;
  /** Position of the save icon (viewport coordinates) to anchor the popover. */
  anchorRect?: { left: number; top: number; right: number; bottom: number } | null;
}) {
  const [notebooks, setNotebooks] = useState<VocabNotebook[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [aiSuggestedId, setAiSuggestedId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);

  // Initial load: notebooks + suggestion.
  useEffect(() => {
    const nbs = loadNotebooks();
    const sug = suggestNotebook(phrase, nbs);
    setNotebooks(nbs);
    if (sug.aiSuggestedId) {
      setSelectedId(sug.aiSuggestedId);
      setAiSuggestedId(sug.aiSuggestedId);
    } else if (sug.notebookId) {
      setSelectedId(sug.notebookId);
    }
    setNewName(sug.suggestedName ?? "");
  }, [phrase]);

  // Close when clicking outside the popover.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Anchor positioning: the popover sits right under the clicked chip, left
  // aligned with the chip (with a small arrow pointing up at it). Near the
  // right edge it shifts left; near the bottom edge it opens above the chip.
  // Measured popover height (after first render) for an accurate flip.
  const [measuredH, setMeasuredH] = useState<number | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const h = ref.current.getBoundingClientRect().height;
    if (h && h !== measuredH) setMeasuredH(h);
  }, [measuredH, notebooks.length, newName]);

  const GAP = 8;
  const { style, arrowLeft, above } = useMemo(() => {
    const width = 268;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const popH = measuredH ?? 190; // estimated until measured
    if (!anchorRect) {
      return {
        style: { position: "fixed" as const, right: 24, top: 120, width, zIndex: 60 },
        arrowLeft: 22,
        above: false,
      };
    }
    // Left-aligned with the chip; clamp to viewport.
    const chipCenter = (anchorRect.left + anchorRect.right) / 2;
    let left = anchorRect.left;
    if (left + width > vw - 12) left = vw - width - 12;
    if (left < 12) left = 12;
    // Prefer below the chip; open above only when there is no room below.
    const belowTop = anchorRect.bottom + GAP;
    const roomBelow = vh - belowTop;
    const openAbove = roomBelow < popH + 12 && anchorRect.top - GAP - popH > 12;
    const top = openAbove ? anchorRect.top - GAP - popH : belowTop;
    const arrow = Math.max(12, Math.min(width - 24, chipCenter - left - 5));
    return {
      style: { position: "fixed" as const, left, top, width, zIndex: 60 },
      arrowLeft: arrow,
      above: openAbove,
    };
  }, [anchorRect, measuredH]);

  const createAndSelect = () => {
    const name = newName.trim();
    if (!name) return;
    const existing = notebooks.find((n) => n.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      setSelectedId(existing.id);
      return;
    }
    const n = createNotebook(name, true);
    setNotebooks((prev) => [...prev, n]);
    setSelectedId(n.id);
    setNewName("");
  };

  const save = () => {
    let nb = notebooks.find((n) => n.id === selectedId);
    if (!nb) {
      // No selected notebook: create from input if possible.
      const name = newName.trim();
      if (!name) return;
      nb = createNotebook(name, true);
      setNotebooks([...loadNotebooks()]);
    }
    const entry = addEntry({
      notebookId: nb.id,
      phrase,
      meaning,
      source,
      question,
    });
    onSaved?.(entry, nb);
    onClose();
  };

  // Prevent duplicate entries for the same phrase in the same notebook.
  const already = loadEntries().some(
    (e) =>
      e.notebookId === selectedId &&
      e.phrase.trim().toLowerCase() === phrase.trim().toLowerCase()
  );

  return (
    <div
      ref={ref}
      style={style}
      className="rounded-[13px] border border-line bg-surface p-2 shadow-card"
      role="dialog"
      aria-label="Lưu vào sổ từ vựng"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute h-[10px] w-[10px] rotate-45 border border-line bg-surface"
        style={{
          left: arrowLeft,
          ...(above
            ? { bottom: -6, borderRight: "none", borderBottom: "none" }
            : { top: -6, borderLeft: "none", borderBottom: "none" }),
        }}
      />
      <div className="px-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-[.04em] text-muted">
        Lưu vào sổ từ vựng
      </div>
      <div className="max-h-[220px] space-y-1.5 overflow-y-auto">
        {notebooks.length === 0 && (
          <p className="px-1 py-1.5 text-[12px] text-muted">Chưa có sổ nào. Tạo sổ mới bên dưới.</p>
        )}
        {notebooks.map((n, i) => {
          const sel = selectedId === n.id;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedId(n.id)}
              className={`flex w-full items-center gap-2 rounded-[9px] border px-2 py-1.5 text-left text-[12.5px] ${
                sel ? "border-brand bg-brand-soft" : "border-line hover:bg-surface-2"
              }`}
            >
              <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[6px] bg-surface-3 text-[11px] font-bold text-brand-deep">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[12.5px] leading-tight text-ink">{n.name}</b>
                {aiSuggestedId === n.id && (
                  <span className="text-[10px] font-extrabold text-amber-deep">AI gợi ý</span>
                )}
              </span>
              {sel && <CheckIcon size={14} className="text-brand-deep" />}
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tên sổ mới"
          className="min-w-0 flex-1 rounded-[8px] border border-line bg-surface px-2 py-1.5 text-[12px]"
          onKeyDown={(e) => {
            if (e.key === "Enter") createAndSelect();
          }}
        />
        <button
          type="button"
          onClick={createAndSelect}
          className="shrink-0 rounded-[8px] bg-brand-soft px-2.5 text-[12px] font-extrabold text-brand-deep"
        >
          Tạo mới
        </button>
      </div>
      <div className="mt-2 flex justify-end gap-1.5">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11.5px] font-bold text-ink"
        >
          Huỷ
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!selectedId || already}
          className="rounded-lg bg-brand px-3 py-1 text-[11.5px] font-bold text-white disabled:opacity-50"
        >
          {already ? "Đã lưu" : "Lưu"}
        </button>
      </div>
    </div>
  );
}
