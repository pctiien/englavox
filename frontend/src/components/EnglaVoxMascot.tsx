import type { CSSProperties } from "react";

/**
 * EnglaVox mascot — one reusable CSS-sprite component for the 20 approved poses.
 *
 * The two source sheets (1344×756) have a header strip followed by a 2×5 grid.
 * Each pose is rendered by shifting a transparent PNG sprite with percentage
 * background positions; no per-pose image files are needed.
 *
 * Crop window: 266×252px, columns 253.25px apart, centred vertically per sheet.
 * Assets are RGBA PNGs, so no mix-blend-mode is required and the mascot keeps
 * its true colours on white, tinted and gradient surfaces.
 */

export type EnglaVoxMascotState =
  | "grumpy"
  | "disappointed"
  | "crying"
  | "skeptical"
  | "dizzy"
  | "determined"
  | "shocked"
  | "sneaky"
  | "exhausted"
  | "victory"
  | "listening"
  | "coaching"
  | "analyzing"
  | "roleplay_call"
  | "vocab_review"
  | "mind_blown"
  | "impatient"
  | "audio_error"
  | "shy"
  | "farewell";

export type EnglaVoxMascotMotion = "none" | "float" | "pop" | "run";

interface MascotPose {
  sheet: 1 | 2;
  col: number;
  row: 0 | 1;
}

export const MASCOT_POSES: Record<EnglaVoxMascotState, MascotPose> = {
  grumpy: { sheet: 1, col: 0, row: 0 },
  disappointed: { sheet: 1, col: 1, row: 0 },
  crying: { sheet: 1, col: 2, row: 0 },
  skeptical: { sheet: 1, col: 3, row: 0 },
  dizzy: { sheet: 1, col: 4, row: 0 },
  determined: { sheet: 1, col: 0, row: 1 },
  shocked: { sheet: 1, col: 1, row: 1 },
  sneaky: { sheet: 1, col: 2, row: 1 },
  exhausted: { sheet: 1, col: 3, row: 1 },
  victory: { sheet: 1, col: 4, row: 1 },
  listening: { sheet: 2, col: 0, row: 0 },
  coaching: { sheet: 2, col: 1, row: 0 },
  analyzing: { sheet: 2, col: 2, row: 0 },
  roleplay_call: { sheet: 2, col: 3, row: 0 },
  vocab_review: { sheet: 2, col: 4, row: 0 },
  mind_blown: { sheet: 2, col: 0, row: 1 },
  impatient: { sheet: 2, col: 1, row: 1 },
  audio_error: { sheet: 2, col: 2, row: 1 },
  shy: { sheet: 2, col: 3, row: 1 },
  farewell: { sheet: 2, col: 4, row: 1 },
};

/** Accessible labels used when a mascot carries meaning instead of decoration. */
export const MASCOT_LABELS: Record<EnglaVoxMascotState, string> = {
  grumpy: "Mascot đang cau có",
  disappointed: "Mascot đang thất vọng",
  crying: "Mascot đang khóc",
  skeptical: "Mascot đang nghi ngờ",
  dizzy: "Mascot đang choáng",
  determined: "Mascot đang quyết tâm",
  shocked: "Mascot đang bất ngờ",
  sneaky: "Mascot đang lén nhìn",
  exhausted: "Mascot đang kiệt sức",
  victory: "Mascot đang ăn mừng chiến thắng",
  listening: "Mascot đang lắng nghe",
  coaching: "Mascot đang hướng dẫn phát âm",
  analyzing: "Mascot đang phân tích",
  roleplay_call: "Mascot đang gọi thoại nhập vai",
  vocab_review: "Mascot đang đọc sách từ vựng",
  mind_blown: "Mascot đang kinh ngạc",
  impatient: "Mascot đang chờ đợi",
  audio_error: "Mascot báo lỗi âm thanh",
  shy: "Mascot đang ngại ngùng",
  farewell: "Mascot đang tạm biệt",
};

export interface EnglaVoxMascotProps {
  state: EnglaVoxMascotState;
  /** Rendered width in pixels (height follows the sprite cell ratio). */
  size?: number;
  motion?: EnglaVoxMascotMotion;
  className?: string;
  /** Decorative mascots are hidden from assistive tech; meaningful ones get a label. */
  decorative?: boolean;
  label?: string;
}

export function EnglaVoxMascot({
  state,
  size = 120,
  motion = "none",
  className = "",
  decorative = true,
  label,
}: EnglaVoxMascotProps) {
  const pose = MASCOT_POSES[state];
  const x = 3.71 + pose.col * 23.4926;
  const y = pose.sheet === 1 ? 48.71 + pose.row * 48.41 : 46.13 + pose.row * 50.4;
  const style: CSSProperties = {
    width: size,
    aspectRatio: "266 / 252",
    flex: "none",
    backgroundImage: `url('/brand/mascot-sheet-${pose.sheet}.png')`,
    backgroundRepeat: "no-repeat",
    backgroundSize: "505.263% 300%",
    backgroundPosition: `${x}% ${y}%`,
    mixBlendMode: "normal",
  };
  const motionClass =
    motion === "float"
      ? "evx-mascot-float"
      : motion === "pop"
        ? "evx-mascot-pop"
        : motion === "run"
          ? "evx-mascot-run-bob"
          : "";

  return (
    <span
      data-mascot-state={state}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label ?? MASCOT_LABELS[state]}
      aria-hidden={decorative ? true : undefined}
      className={`block select-none bg-no-repeat ${motionClass} ${className}`}
      style={style}
    />
  );
}

/**
 * Empty-state runner: one mascot crossing a track with a single trailing ghost.
 * Only use in genuinely empty areas (never while recording, calling AI, or over
 * a primary CTA). Decorative by design and reduced-motion friendly (global CSS).
 */
export function EnglaVoxMascotRun({
  state = "impatient",
  height = 96,
  className = "",
}: {
  state?: EnglaVoxMascotState;
  height?: number;
  className?: string;
}) {
  const size = Math.max(56, Math.round(height * 0.72));
  const ghostSize = Math.round(size * 0.82);
  const style = { height, "--evx-run-size": `${size}px` } as CSSProperties;
  return (
    <span className={`evx-run-track ${className}`} style={style} aria-hidden="true">
      <span className="evx-run-ghost">
        <EnglaVoxMascot state={state} size={ghostSize} motion="run" />
      </span>
      <span className="evx-runner">
        <EnglaVoxMascot state={state} size={size} motion="run" />
      </span>
    </span>
  );
}
