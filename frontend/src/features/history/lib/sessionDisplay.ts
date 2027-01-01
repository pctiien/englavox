const CLOCK = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const DATE = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function parse(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatClock(value: string | null | undefined) {
  const date = parse(value);
  return date ? CLOCK.format(date) : "—";
}

export function formatDate(value: string | null | undefined) {
  const date = parse(value);
  return date ? DATE.format(date) : "—";
}

/** Header style: "19:32, 01/01/2027". */
export function formatDateTime(value: string | null | undefined) {
  const date = parse(value);
  return date ? `${CLOCK.format(date)}, ${DATE.format(date)}` : "—";
}

/** Info-card style separator: "19:32 · 01/01/2027". */
export function formatInfoDateTime(value: string | null | undefined) {
  const date = parse(value);
  return date ? `${CLOCK.format(date)} · ${DATE.format(date)}` : "—";
}

function relativeDay(date: Date) {
  const today = startOfDay(new Date());
  const day = startOfDay(date);
  if (day === today) return "today";
  if (day === today - 86_400_000) return "yesterday";
  return "earlier";
}

/** Active-session card: "Bắt đầu 21:04 hôm nay". */
export function formatStarted(value: string | null | undefined) {
  const date = parse(value);
  if (!date) return "Bắt đầu —";
  const day = relativeDay(date);
  if (day === "today") return `Bắt đầu ${CLOCK.format(date)} hôm nay`;
  if (day === "yesterday") return `Bắt đầu ${CLOCK.format(date)} hôm qua`;
  return `Bắt đầu ${CLOCK.format(date)}, ${DATE.format(date)}`;
}

/** Ended roleplay list row: "2 giờ trước" / "Hôm qua" / "19:32, 01/01/2027". */
export function formatListMoment(value: string | null | undefined) {
  const date = parse(value);
  if (!date) return "—";
  const diff = Date.now() - date.getTime();
  if (diff >= 0 && diff < 60 * 60 * 1000) {
    const minutes = Math.max(1, Math.floor(diff / 60_000));
    return `${minutes} phút trước`;
  }
  const day = relativeDay(date);
  if (diff >= 0 && day === "today") {
    return `${Math.floor(diff / 3_600_000)} giờ trước`;
  }
  if (day === "yesterday") return "Hôm qua";
  return `${CLOCK.format(date)}, ${DATE.format(date)}`;
}

/** Mock history rows in the approved mockup use clock + date, or "Hôm qua". */
export function formatMockMoment(value: string | null | undefined) {
  const date = parse(value);
  if (!date) return "—";
  if (relativeDay(date) === "yesterday") return "Hôm qua";
  return `${CLOCK.format(date)}, ${DATE.format(date)}`;
}

/** Short label for the meta row, e.g. "01/01/2027". */
export function formatDayLabel(value: string | null | undefined) {
  const date = parse(value);
  if (!date) return "—";
  const day = relativeDay(date);
  if (day === "today") return "Hôm nay";
  if (day === "yesterday") return "Hôm qua";
  return DATE.format(date);
}

export function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export function formatSize(bytes: number | null) {
  if (bytes == null || !Number.isFinite(bytes)) return "—";
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

const MOCK_MODE_LABELS: Record<string, string> = {
  full: "Thi thử · Full test",
  part1: "Thi thử · Part 1",
  part2: "Thi thử · Part 2",
  part23: "Thi thử · Part 2 & 3",
};

export function mockModeLabel(mode: string) {
  return MOCK_MODE_LABELS[mode] ?? mode;
}

export function mockModeShort(mode: string) {
  return MOCK_MODE_LABELS[mode]?.replace("Thi thử · ", "") ?? mode;
}

export function mockStatusLabel(status: string) {
  return status === "completed" ? "Đã hoàn thành" : "Chưa hoàn thành";
}
