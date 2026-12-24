"""Generate the NSpace Browser Agent icon set with nothing but the standard library.

Writes 512, 192, 180 (apple-touch) and a maskable 512 into public/icons/.
Run:  python scripts/make_icons.py
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"

STOPS = (
    (0.00, (4, 42, 38)),
    (0.45, (7, 94, 84)),
    (1.00, (46, 148, 132)),
)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def gradient(t: float) -> tuple[int, int, int]:
    t = min(max(t, 0.0), 1.0)
    for (p0, c0), (p1, c1) in zip(STOPS, STOPS[1:]):
        if t <= p1:
            k = (t - p0) / (p1 - p0)
            return (
                int(lerp(c0[0], c1[0], k)),
                int(lerp(c0[1], c1[1], k)),
                int(lerp(c0[2], c1[2], k)),
            )
    return STOPS[-1][1]


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge0 == edge1:
        return 0.0 if x < edge0 else 1.0
    t = min(max((x - edge0) / (edge1 - edge0), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def rounded_rect_sdf(x: float, y: float, cx: float, cy: float, half_w: float, half_h: float, radius: float) -> float:
    dx = abs(x - cx) - (half_w - radius)
    dy = abs(y - cy) - (half_h - radius)
    outside = math.hypot(max(dx, 0.0), max(dy, 0.0))
    inside = min(max(dx, dy), 0.0)
    return outside + inside - radius


def glyph_alpha(x: float, y: float, size: float, scale: float) -> float:
    """Three stacked glyph bars, the middle one inset: the NSpace layers mark."""
    cx = size / 2
    cy = size / 2
    bar_half_h = size * 0.055 * scale
    bar_half_w = size * 0.27 * scale
    radius = size * 0.05 * scale
    gap = size * 0.165 * scale
    alpha = 0.0
    for index, offset in enumerate((-gap, 0.0, gap)):
        half_w = bar_half_w if index != 1 else bar_half_w * 0.62
        d = rounded_rect_sdf(x, y, cx, cy + offset, half_w, bar_half_h, radius)
        a = 1.0 - smoothstep(-1.4 * scale, 1.4 * scale, d)
        alpha = max(alpha, a)
    return alpha


def paint_sample(x: float, y: float, size: float, maskable: bool) -> tuple[float, float, float, float]:
    u = x / size
    v = y / size
    t = u * 0.5 + v * 0.9
    r, g, b = gradient(t)

    glow = math.exp(-(((u - 0.28) ** 2 + (v - 0.2) ** 2) / 0.06)) * 0.4
    r = min(255.0, r + 255 * glow * 0.7)
    g = min(255.0, g + 255 * glow * 0.8)
    b = min(255.0, b + 255 * glow * 0.75)

    if maskable:
        alpha = 1.0
    else:
        d = rounded_rect_sdf(x, y, size / 2, size / 2, size * 0.5 - 1.0, size * 0.5 - 1.0, size * 0.225)
        alpha = 1.0 - smoothstep(-1.2, 1.2, d)

    soft = size / 512.0
    scale = 1.0 if not maskable else 0.78
    ga = glyph_alpha(x, y, size, scale)
    if ga > 0:
        sheen = 0.86 + 0.14 * (1.0 - v)
        lr, lg, lb = 255 * sheen, 255 * sheen, 255 * min(1.0, sheen + 0.02)
        r = r * (1 - ga * 0.96) + lr * ga * 0.96
        g = g * (1 - ga * 0.96) + lg * ga * 0.96
        b = b * (1 - ga * 0.96) + lb * ga * 0.96

    # amber accent dot on the top bar
    dot = rounded_rect_sdf(x, y, size * 0.5 + size * 0.16 * scale, size * 0.5 - size * 0.165 * scale, size * 0.04 * scale, size * 0.04 * scale, size * 0.04 * scale)
    da = 1.0 - smoothstep(-1.2 * soft, 1.2 * soft, dot)
    if da > 0:
        r = r * (1 - da) + 245 * da
        g = g * (1 - da) + 158 * da
        b = b * (1 - da) + 11 * da

    return r, g, b, alpha * 255.0


def render(size: int, maskable: bool) -> bytes:
    ss = 2
    s = size * ss
    out = bytearray(size * size * 4)
    for oy in range(size):
        row = bytearray()
        ys = [(oy * ss + dy) + 0.5 for dy in range(ss)]
        for ox in range(size):
            xs = [(ox * ss + dx) + 0.5 for dx in range(ss)]
            ar = ag = ab = aa = 0.0
            for y in ys:
                for x in xs:
                    r, g, b, a = paint_sample(x, y, s, maskable)
                    ar += r
                    ag += g
                    ab += b
                    aa += a
            n = ss * ss
            row += bytes((int(ar / n), int(ag / n), int(ab / n), int(aa / n)))
        out[oy * size * 4 : (oy + 1) * size * 4] = row
    return bytes(out)


def write_png(path: Path, size: int, rgba: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    rows = b"".join(b"\x00" + rgba[y * size * 4 : (y + 1) * size * 4] for y in range(size))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(rows, 9))
    png += chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)
    print(f"wrote {path.name} ({size}x{size}, {len(png)} bytes)")


def main() -> None:
    targets = (
        ("icon-512.png", 512, False),
        ("icon-192.png", 192, False),
        ("apple-touch-icon.png", 180, True),
        ("icon-maskable-512.png", 512, True),
    )
    for name, size, maskable in targets:
        write_png(OUT / name, size, render(size, maskable))


if __name__ == "__main__":
    main()
