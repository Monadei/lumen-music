"""Render the monochrome Lumen app icon and all platform sizes.

The artwork is a pure SVG spark on a black squircle, rasterised by the
already running headless Chrome so every size stays perfectly sharp.
"""
from __future__ import annotations

import base64
import struct
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP  # noqa: E402

ICONS = ROOT / "assets" / "icons"
ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"
PC_BUILD = ROOT / "build" / "pc-native"
PAGE = "http://127.0.0.1:8877/tools/icon_gen.html"
LOGO_PRESETS = ("spark", "wave", "disc", "moon", "flower", "orbit", "heart", "equalizer", "star", "prism")


def png_color_type(data: bytes) -> int:
    return data[25]


def render(cdp: CDP, kind: str, size: int, logo: str = "spark") -> bytes:
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": size,
        "height": size,
        "deviceScaleFactor": 1,
        "mobile": False,
        "screenWidth": size,
        "screenHeight": size,
    })
    cdp.call("Emulation.setDefaultBackgroundColorOverride", {
        "color": {"r": 0, "g": 0, "b": 0, "a": 0},
    })
    cdp.navigate(f"{PAGE}?type={kind}&logo={logo}&t={time.time_ns()}", settle=0.12)
    result = cdp.call("Page.captureScreenshot", {
        "format": "png",
        "captureBeyondViewport": False,
        "fromSurface": True,
    })
    data = base64.b64decode(result["data"])
    if kind != "maskable" and png_color_type(data) != 6:
        raise RuntimeError(f"{kind} {size}: expected RGBA, got PNG color type {png_color_type(data)}")
    return data


def write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    print(f"{path.relative_to(ROOT)}  {len(data)} bytes")


def make_ico(images: list[tuple[int, bytes]]) -> bytes:
    header = struct.pack("<HHH", 0, 1, len(images))
    entries = bytearray()
    payload = bytearray()
    offset = 6 + len(images) * 16
    for size, data in images:
        entries += struct.pack(
            "<BBBBHHII",
            0 if size >= 256 else size,
            0 if size >= 256 else size,
            0,
            0,
            1,
            32,
            len(data),
            offset,
        )
        payload += data
        offset += len(data)
    return header + bytes(entries) + bytes(payload)


def main() -> int:
    cdp = CDP()
    cdp.ws.settimeout(90)
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Network.enable")
    cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})

    # PWA icons.
    regular = {size: render(cdp, "regular", size) for size in (192, 512)}
    write(ICONS / "icon-192.png", regular[192])
    write(ICONS / "icon-512.png", regular[512])
    write(ICONS / "icon-maskable-512.png", render(cdp, "maskable", 512))

    # Android legacy launcher icons (API 24-25 and fallback).
    legacy_sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for density, size in legacy_sizes.items():
        write(ANDROID_RES / f"mipmap-{density}" / "ic_launcher.png", render(cdp, "regular", size))

    # Adaptive foreground: transparent spark, monochrome-safe.
    foreground_sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
    for density, size in foreground_sizes.items():
        write(ANDROID_RES / f"mipmap-{density}" / "ic_launcher_foreground.png", render(cdp, "adaptive", size))

    # Windows icon: all common shell sizes.
    windows_sizes = (16, 24, 32, 48, 64, 128, 256)
    windows_images = [(size, render(cdp, "regular", size)) for size in windows_sizes]
    ico = make_ico(windows_images)
    write(PC_BUILD / "Lumen.ico", ico)
    write(ROOT / "assets" / "icons" / "lumen.ico", ico)

    # Optional launcher / shortcut icons for every preset.
    for logo in LOGO_PRESETS:
        for density, size in legacy_sizes.items():
            write(ANDROID_RES / f"mipmap-{density}" / f"ic_launcher_{logo}.png",
                  render(cdp, "regular", size, logo))
        for density, size in foreground_sizes.items():
            write(ANDROID_RES / f"mipmap-{density}" / f"ic_launcher_foreground_{logo}.png",
                  render(cdp, "adaptive", size, logo))
        if logo != "spark":
            adaptive = (
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@color/ic_launcher_background"/>\n'
                f'    <foreground android:drawable="@mipmap/ic_launcher_foreground_{logo}"/>\n'
                '</adaptive-icon>\n'
            )
            write(ANDROID_RES / "mipmap-anydpi-v26" / f"ic_launcher_{logo}.xml",
                  adaptive.encode("utf-8"))
        images = [(size, render(cdp, "regular", size, logo)) for size in windows_sizes]
        preset_ico = make_ico(images)
        write(ROOT / "assets" / "icons" / f"logo-{logo}.ico", preset_ico)

    # A standalone SVG for documentation and future exports.
    spark = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
        '<rect width="512" height="512" rx="116" fill="#000"/>'
        '<path fill="#fff" d="M256 78C266 188 324 246 434 256 324 266 266 324 256 434 '
        '246 324 188 266 78 256 188 246 246 188 256 78Z"/></svg>'
    )
    write(ICONS / "icon.svg", spark.encode("utf-8"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
