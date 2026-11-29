"""Generate Lumen PWA icons without external imaging libraries."""
from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3 - 2 * t)


def star_alpha(x: float, y: float, cx: float, cy: float, rv: float, rh: float) -> float:
    """Four-point sparkle made from two tapered diamonds."""
    dx = abs(x - cx)
    dy = abs(y - cy)
    vertical = max(0.0, 1.0 - dy / rv - (dx / rh) ** 0.72)
    horizontal = max(0.0, 1.0 - dx / rh - (dy / rv) ** 0.72)
    return max(vertical, horizontal)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def render(size: int, safe: bool = False) -> bytes:
    ss = 3
    n = size * ss
    star_scale = 0.74 if safe else 0.94
    full = bytearray(n * n * 4)
    pos = 0
    for py in range(n):
        for px in range(n):
            x = (px + 0.5) / n
            y = (py + 0.5) / n
            dx = x - 0.5
            dy = y - 0.42
            dist = math.hypot(x - 0.5, y - 0.44)

            # Deep warm background with a soft diagonal lift.
            diagonal = max(0.0, min(1.0, (x + y) / 2))
            base_r = lerp(20, 42, diagonal)
            base_g = lerp(11, 20, diagonal)
            base_b = lerp(8, 12, diagonal)

            # Peach halo behind the star.
            halo = math.exp(-((dist / 0.34) ** 2))
            rr = base_r + 86 * halo
            gg = base_g + 44 * halo
            bb = base_b + 24 * halo

            # Luminous star: wide glow + bright core.
            glow = star_alpha(x, y, 0.5, 0.44, 0.44 * star_scale, 0.145 * star_scale)
            core = star_alpha(x, y, 0.5, 0.44, 0.335 * star_scale, 0.092 * star_scale)
            spark = min(1.0, core + glow * 0.42)

            edge_r, edge_g, edge_b = 255, 176, 122
            core_r, core_g, core_b = 255, 247, 234
            mix = max(0.0, min(1.0, core * 1.15))
            star_r = lerp(edge_r, core_r, mix)
            star_g = lerp(edge_g, core_g, mix)
            star_b = lerp(edge_b, core_b, mix)

            rr = rr * (1 - spark) + star_r * spark
            gg = gg * (1 - spark) + star_g * spark
            bb = bb * (1 - spark) + star_b * spark

            # Small companion spark.
            dot = math.exp(-(((x - 0.715) ** 2 + (y - 0.255) ** 2) / 0.0011))
            rr = rr * (1 - dot) + 255 * dot
            gg = gg * (1 - dot) + 214 * dot
            bb = bb * (1 - dot) + 176 * dot

            alpha = 255
            if not safe:
                radius = 0.235
                qx = max(abs(x - 0.5) - (0.5 - radius), 0)
                qy = max(abs(y - 0.5) - (0.5 - radius), 0)
                corner_dist = math.hypot(qx, qy)
                edge = smoothstep(radius + 0.002, radius - 0.002, corner_dist)
                alpha = int(255 * edge)

            full[pos:pos + 4] = bytes((
                int(min(255, rr)),
                int(min(255, gg)),
                int(min(255, bb)),
                alpha,
            ))
            pos += 4

    out = bytearray()
    for py in range(size):
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    idx = ((py * ss + sy) * n + px * ss + sx) * 4
                    for c in range(4):
                        acc[c] += full[idx + c]
            for c in range(4):
                out.append(acc[c] // (ss * ss))
    return bytes(out)


def png(size: int, safe: bool = False) -> bytes:
    pixels = render(size, safe)
    raw = bytearray()
    stride = size * 4
    for y in range(size):
        raw += b"\x00" + pixels[y * stride:(y + 1) * stride]

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    header = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return header + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for target, safe in (("icon-192.png", False), ("icon-512.png", False), ("icon-maskable-512.png", True)):
        data = png(512 if "512" in target else 192, safe)
        (OUT / target).write_bytes(data)
        print(target, len(data))
