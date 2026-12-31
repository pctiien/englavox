"""Refine mascot cutouts: replace the hard 1px white JPEG fringe with a soft,
white-decontaminated alpha edge. Run from the mockups/ directory.

The original cutouts were thresholded from white-background JPEG sheets, which
left an opaque, near-white ring around every pose (clearly visible on the dark
landing hero). This script keeps the artwork opaque, rebuilds an anti-aliased
alpha ramp on the outermost 1-2 pixel rings, and removes the white matte
contribution from their colour.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent / "new"

# Outline colours on these sheets have a darkest channel around 20-40/255.
# Using that as the opaque end of the blend recovers a natural alpha ramp.
DARK_OUTLINE = 25.0
WHITE_FLOOR = 170.0  # only touch second-ring pixels that are clearly white-ish


def dilate(mask: np.ndarray) -> np.ndarray:
    out = mask.copy()
    out[1:, :] |= mask[:-1, :]
    out[:-1, :] |= mask[1:, :]
    out[:, 1:] |= mask[:, :-1]
    out[:, :-1] |= mask[:, 1:]
    return out


def clean(path: Path) -> tuple[int, int]:
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im, dtype=np.float32)
    rgb, alpha = arr[..., :3], arr[..., 3]

    foreground = alpha > 0
    background = ~foreground
    ring1 = dilate(background) & foreground
    ring2 = dilate(dilate(background)) & foreground & ~ring1

    whiteness = rgb.min(axis=2)
    estimate = np.clip((255.0 - whiteness) / (255.0 - DARK_OUTLINE), 0.0, 1.0)

    touched = ring1 | (ring2 & (whiteness >= WHITE_FLOOR))
    # Treat essentially white pixels as fully transparent; keep a floor on alpha
    # so decontamination never divides by near-zero.
    effective = np.where(touched, estimate, 1.0)
    cleaned_rgb = (rgb - (1.0 - effective[..., None]) * 255.0) / np.maximum(effective[..., None], 0.02)
    cleaned_rgb = np.clip(cleaned_rgb, 0.0, 255.0)

    new_alpha = alpha.copy()
    new_alpha[touched] = np.where(estimate[touched] < 0.03, 0.0, estimate[touched] * 255.0)
    new_rgb = np.where(touched[..., None], cleaned_rgb, rgb)

    out = np.dstack([new_rgb, new_alpha]).round().clip(0, 255).astype(np.uint8)
    Image.fromarray(out, "RGBA").save(path, optimize=True)
    return int(ring1.sum()), int(ring2.sum())


def main() -> None:
    total = 0
    for path in sorted(ROOT.rglob("*.png")):
        ring1, ring2 = clean(path)
        total += 1
        print(f"{path.name}: cleaned {ring1} edge px (+{ring2} second ring checked)")
    print(f"done: {total} cutouts")


if __name__ == "__main__":
    main()
