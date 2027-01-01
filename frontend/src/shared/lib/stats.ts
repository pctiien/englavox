import type { HistoryItem } from "@/shared/types";

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function streakDays(history: HistoryItem[]): number {
  const days = new Set(history.map((h) => dayKey(new Date(h.created_at))));
  let s = 0;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  while (days.has(dayKey(d))) {
    s += 1;
    d.setDate(d.getDate() - 1);
  }
  return s;
}

export interface HeatCell {
  key: string;
  count: number;
  date: Date;
}

export function heatmapCells(history: HistoryItem[], weeks = 20): HeatCell[] {
  const counts = new Map<string, number>();
  for (const h of history) {
    const k = dayKey(new Date(h.created_at));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const cells: HeatCell[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const total = weeks * 7;
  const start = new Date(today);
  start.setDate(start.getDate() - (total - 1));
  for (let i = 0; i < total; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push({ key: dayKey(d), count: counts.get(dayKey(d)) ?? 0, date: d });
  }
  return cells;
}
