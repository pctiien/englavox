/**
 * EnglaVox core mascot pose — the 2027 "core" art pack used by the approved
 * mascot UI swap mockup (mockups/englavox_mascot_ui_swap.html).
 *
 * Unlike <EnglaVoxMascot>, which renders the legacy story-pack sprite sheets,
 * core poses are individual transparent PNGs. They are sized by height so the
 * call sites can follow the mockup's height guidance exactly (236px hero,
 * 150px dashboard card, 118px streak, 88px checkout success, ...).
 *
 * The Tết 2027 poses and the poses that depend on features not built yet
 * (C7, C8, T3, T4, T6, T7) intentionally do not live here.
 */

export type EnglaVoxCorePose =
  | "vip_crown"
  | "gift"
  | "bow_trust"
  | "sad_hanky"
  | "streak_small"
  | "streak_big"
  | "wave"
  | "speak"
  | "headset"
  | "peek";

interface CorePoseAsset {
  file: string;
  width: number;
  height: number;
  label: string;
}

export const ENGLAVOX_CORE_POSES: Record<EnglaVoxCorePose, CorePoseAsset> = {
  vip_crown: {
    file: "c01_vip_crown.png",
    width: 222,
    height: 242,
    label: "Mascot đeo vương miện VIP",
  },
  gift: {
    file: "c02_gift.png",
    width: 215,
    height: 221,
    label: "Mascot cầm hộp quà",
  },
  bow_trust: {
    file: "c03_bow_trust.png",
    width: 201,
    height: 223,
    label: "Mascot cúi chào",
  },
  sad_hanky: {
    file: "c04_sad_hanky.png",
    width: 215,
    height: 222,
    label: "Mascot cầm khăn tay buồn",
  },
  streak_small: {
    file: "c05_streak_small.png",
    width: 199,
    height: 223,
    label: "Mascot cầm lửa nhỏ",
  },
  streak_big: {
    file: "c06_streak_big.png",
    width: 224,
    height: 242,
    label: "Mascot cầm lửa lớn",
  },
  wave: {
    file: "c09_wave.png",
    width: 204,
    height: 227,
    label: "Mascot đang vẫy chào",
  },
  speak: {
    file: "c10_speak.png",
    width: 227,
    height: 224,
    label: "Mascot đang nói với sóng âm",
  },
  headset: {
    file: "c11_headset.png",
    width: 201,
    height: 225,
    label: "Mascot đeo tai nghe",
  },
  peek: {
    file: "c12_peek.png",
    width: 219,
    height: 199,
    label: "Mascot nấp sau đuôi",
  },
};

export type EnglaVoxCoreMascotMotion = "none" | "float" | "pop";

export interface EnglaVoxCoreMascotProps {
  pose: EnglaVoxCorePose;
  /** Rendered height in pixels; width follows the transparent cutout ratio. */
  height?: number;
  motion?: EnglaVoxCoreMascotMotion;
  className?: string;
  /** Decorative mascots are hidden from assistive tech; meaningful ones get a label. */
  decorative?: boolean;
  label?: string;
}

export function EnglaVoxCoreMascot({
  pose,
  height = 120,
  motion = "none",
  className = "",
  decorative = true,
  label,
}: EnglaVoxCoreMascotProps) {
  const asset = ENGLAVOX_CORE_POSES[pose];
  const motionClass =
    motion === "float" ? "evx-mascot-float" : motion === "pop" ? "evx-mascot-pop" : "";

  return (
    // eslint-disable-next-line @next/next/no-img-element -- local transparent pose, sized by height
    <img
      data-mascot-pose={pose}
      src={`/brand/mascot-core/${asset.file}`}
      width={asset.width}
      height={asset.height}
      alt={decorative ? "" : label ?? asset.label}
      aria-hidden={decorative ? true : undefined}
      draggable={false}
      className={`block select-none ${motionClass} ${className}`}
      style={{ height, width: "auto", flex: "none" }}
    />
  );
}
