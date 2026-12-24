"""Generate the PWA icon set with nothing but the standard library.

Writes 512, 192, 180 and a maskable 512 into web/icons/.
Run:  python scripts/make_icons.py
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "web" / "icons"

STOPS = (
    (0.00, (11, 16, 48)),
    (0.45, (38, 84, 214)),
    (1.00, (140, 62, 240)),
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


def rounded_rect_sdf(x: float, y: float, cx: float, cy: float, half: float, radius: float) -> float:
    dx = abs(x - cx) - (half - radius)
    dy = abs(y - cy) - (half - radius)
    outside = math.hypot(max(dx, 0.0), max(dy, 0.0))
    inside = min(max(dx, dy), 0.0)
    return outside + inside - radius


def paint_sample(x: float, y: float, size: float, glyph_half: float, corner: float, maskable: bool) -> tuple[float, float, float, float]:
    u = x / size
    v = y / size
    t = u * 0.55 + v * 0.85
    r, g, b = gradient(t)

    # top-left specular glow
    glow = math.exp(-(((u - 0.26) ** 2 + (v - 0.16) ** 2) / 0.055)) * 0.55
    # lower cyan bounce
    glow2 = math.exp(-(((u - 0.82) ** 2 + (v - 1.02) ** 2) / 0.09)) * 0.32
    r = min(255.0, r + 255 * glow + 40 * glow2)
    g = min(255.0, g + 255 * glow + 190 * glow2)
    b = min(255.0, b + 255 * glow + 255 * glow2)

    # outer mask
    if maskable:
        alpha = 1.0
    else:
        d = rounded_rect_sdf(x, y, size / 2, size / 2, size * 0.5 - 1.0, size * 0.225)
        alpha = 1.0 - smoothstep(-1.2, 1.2, d)

    # glyph shadow then glyph
    soft = size / 512.0
    shadow = rounded_rect_sdf(x, y, size / 2, size / 2 + 7 * soft, glyph_half, glyph_half * 0.34)
    sh = (1.0 - smoothstep(-2 * soft, 10 * soft, shadow)) * 0.34
    if sh > 0:
        r = r * (1 - sh)
        g = g * (1 - sh)
        b = b * (1 - sh)

    glyph = rounded_rect_sdf(x, y, size / 2, size / 2, glyph_half, glyph_half * 0.34)
    ga = 1.0 - smoothstep(-1.4 * soft, 1.4 * soft, glyph)
    if ga > 0:
        # subtle vertical sheen inside the glyph
        sheen = 0.84 + 0.16 * (1.0 - (y / size))
        lr, lg, lb = 255 * sheen, 255 * sheen, 255 * min(1.0, sheen + 0.04)
        r = r * (1 - ga * 0.94) + lr * ga * 0.94
        g = g * (1 - ga * 0.94) + lg * ga * 0.94
        b = b * (1 - ga * 0.94) + lb * ga * 0.94

    return r, g, b, alpha * 255.0


def render(size: int, maskable: bool) -> bytes:
    ss = 2
    s = size * ss
    glyph_half = s * (0.21 if maskable else 0.27)
    corner = s * 0.113
    acc = bytearray(size * size * 4)

    for oy in range(size):
        row = bytearray()
        ys = [((oy * ss + dy) + 0.5) for dy in range(ss)]
        for ox in range(size):
            xs = [((ox * ss + dx) + 0.5) for dx in range(ss)]
            ar = ag = ab = aa = 0.0
            for y in ys:
                for x in xs:
                    r, g, b, a = paint_sample(x, y, s, glyph_half, corner, maskable)
                    ar += r
                    ag += g
                    ab += b
                    aa += a
            n = ss * ss
            row += bytes((int(ar / n), int(ag / n), int(ab / n), int(aa / n)))
        acc[oy * size * 4 : (oy + 1) * size * 4] = row
    return bytes(acc)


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
