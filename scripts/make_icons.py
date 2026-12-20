"""Draw the ReachDesk app icons (PNG) with the standard library only. Run: python scripts/make_icons.py

Full-bleed squares (iOS rounds the corners itself; transparent corners would show black), a blue gradient and a
white paper plane inside the central safe zone, so the same file also works as a maskable Android icon."""
from __future__ import annotations

import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "reachdesk" / "web" / "icons"
C1, C2 = (0x1C, 0x2B, 0x6B), (0x4C, 0x6E, 0xF5)
PLANE = [(3, 12), (21, 4), (14, 22), (11, 15)]          # the same shape as the in-app icon (24-unit grid)
FOLD = [(11, 15), (21, 4)]


def inside(px: float, py: float, poly) -> bool:
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % len(poly)]
        if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1:
            c = not c
    return c


def near_line(px, py, a, b, w):
    (x1, y1), (x2, y2) = a, b
    dx, dy = x2 - x1, y2 - y1
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    return (px - x1 - t * dx) ** 2 + (py - y1 - t * dy) ** 2 <= w * w


def render(size: int) -> bytes:
    ss = 4
    scale = size * 0.56 / 24.0                              # plane fills the central ~56% (maskable safe zone)
    off = (size - 24 * scale) / 2 + size * 0.02
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            bg = [C1[i] + (C2[i] - C1[i]) * t for i in range(3)]
            cover = fold = 0
            for sy in range(ss):
                for sx in range(ss):
                    gx = ((x + (sx + .5) / ss) - off) / scale
                    gy = ((y + (sy + .5) / ss) - off) / scale
                    if inside(gx, gy, PLANE):
                        cover += 1
                        if near_line(gx, gy, FOLD[0], FOLD[1], 0.55):
                            fold += 1
            a = cover / (ss * ss)
            f = fold / (ss * ss)
            px = [bg[i] * (1 - a) + 255 * a for i in range(3)]
            px = [px[i] * (1 - f) + (C2[i] * 0.85) * f for i in range(3)]
            row += bytes(int(round(v)) for v in px)
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) +
            chunk(b"IDAT", raw) + chunk(b"IEND", b""))


SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#1c2b6b"/><stop offset="1" stop-color="#4c6ef5"/></linearGradient></defs>
<rect width="24" height="24" rx="5" fill="url(#g)"/><g transform="translate(5.3 5.6) scale(.56)"><path d="M3 12l18-8-7 18-3-7-8-3z"
fill="#fff"/><path d="M11 15L21 4" stroke="#4c6ef5" stroke-width="1.2" stroke-linecap="round"/></g></svg>
"""

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for n in (180, 192, 512):
        (OUT / f"icon-{n}.png").write_bytes(render(n))
    (OUT / "icon.svg").write_text(SVG, encoding="utf-8")
    print("icons written to", OUT)
