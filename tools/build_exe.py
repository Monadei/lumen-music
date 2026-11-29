"""Build the single-file Lumen desktop launcher for Windows.

The exe embeds the web app as a zip and serves it on a loopback HTTP port.
The UI opens in a chromeless Edge app window on a dedicated profile, which
keeps IndexedDB, service-worker cache and imported tracks between launches.
"""
from __future__ import annotations

import hashlib
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PC = ROOT / "tools" / "pc"
BUILD = ROOT / "build" / "pc"
DIST = ROOT / "dist"
APP_ZIP = BUILD / "app.zip"
ICON = BUILD / "lumen.ico"
EXE = DIST / "Lumen.exe"
WEB_FILES = ["index.html", "manifest.webmanifest", "sw.js", "css", "js", "assets"]


def prepare() -> None:
    if BUILD.exists():
        shutil.rmtree(BUILD)
    www = BUILD / "www"
    www.mkdir(parents=True)
    for name in WEB_FILES:
        source = ROOT / name
        target = www / name
        if source.is_dir():
            shutil.copytree(source, target)
        elif source.exists():
            shutil.copy2(source, target)
        else:
            raise FileNotFoundError(source)

    with zipfile.ZipFile(APP_ZIP, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in sorted(www.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(www).as_posix())

    source_icon = ROOT / "assets" / "icons" / "icon-512.png"
    subprocess.run([
        "powershell", "-NoProfile", "-ExecutionPolicy", "Bypass",
        "-File", str(PC / "make_icon.ps1"),
        "-Source", str(source_icon),
        "-Target", str(ICON),
    ], check=True)

    print("web files:", sum(1 for _ in www.rglob("*") if _.is_file()))
    print("app zip:", APP_ZIP.stat().st_size, "bytes")
    print("icon:", ICON.stat().st_size, "bytes")


def build() -> None:
    framework = Path(r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319")
    if not (framework / "csc.exe").exists():
        framework = Path(r"C:\Windows\Microsoft.NET\Framework\v4.0.30319")
    csc = framework / "csc.exe"
    if not csc.exists():
        raise FileNotFoundError(csc)

    DIST.mkdir(parents=True, exist_ok=True)
    command = [
        str(csc), "/nologo", "/target:winexe", "/platform:anycpu", "/optimize+",
        "/codepage:65001",
        f"/out:{EXE}",
        f"/win32icon:{ICON}",
        f"/resource:{APP_ZIP},LumenApp.zip",
        f"/reference:{framework / 'System.IO.Compression.dll'}",
        f"/reference:{framework / 'System.IO.Compression.FileSystem.dll'}",
        f"/reference:{framework / 'System.Windows.Forms.dll'}",
        f"/reference:{framework / 'System.Drawing.dll'}",
        str(PC / "LumenLauncher.cs"),
    ]
    print(">", " ".join(command))
    subprocess.run(command, check=True)

    digest = hashlib.sha256(EXE.read_bytes()).hexdigest()
    print("EXE:", EXE)
    print("size:", f"{EXE.stat().st_size / 1024 / 1024:.1f} MB")
    print("sha256:", digest)


if __name__ == "__main__":
    try:
        prepare()
        build()
    except Exception as error:
        print("BUILD FAILED:", repr(error))
        sys.exit(1)
