"""Small picture helpers the set code needs: sRGB to linear light and back, opening a picture with its transparency, and laying one over another."""
from __future__ import annotations

import numpy as np
from PIL import Image

MAX_PIXELS = 40_000_000


def to_linear(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * (c ** (1 / 2.4)) - 0.055)


def load_rgba(path: str) -> np.ndarray:
    im = Image.open(path)
    if im.width * im.height > MAX_PIXELS:
        raise SystemExit("That picture is too large to work on.")
    return np.asarray(im.convert("RGBA"), dtype=np.float32) / 255.0


def over(fg: np.ndarray, bg_rgb: np.ndarray, opacity: float = 1.0) -> np.ndarray:
    """Straight RGBA `fg` over an RGB picture, in linear light with premultiplied alpha. Returns RGB 0..1 (sRGB)."""
    a = np.clip(fg[..., 3:4], 0, 1) * opacity
    f, b = to_linear(fg[..., :3]), to_linear(bg_rgb)
    return to_srgb(f * a + b * (1 - a))
