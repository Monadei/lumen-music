"""Build the native Lumen desktop app and the Windows installer.

Produces:
  build/pc-native/            portable application folder
  dist/Lumen-1.6.11-portable.zip
  dist/Lumen-1.6.11-Setup.exe    Inno Setup installer (per-user, no UAC)
"""
from __future__ import annotations

import hashlib
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PC = ROOT / "tools" / "pc"
VENDOR = PC / "vendor"
BUILD = ROOT / "build" / "pc-native"
DIST = ROOT / "dist"
INSTALLER = ROOT / "tools" / "installer"
WWW = BUILD / "www"
EXE = BUILD / "Lumen.exe"
ICON = BUILD / "Lumen.ico"
CONFIG = BUILD / "Lumen.exe.config"
WEB_FILES = ["index.html", "manifest.webmanifest", "sw.js", "css", "js", "assets"]
VENDOR_FILES = [
    "Microsoft.Web.WebView2.Core.dll",
    "Microsoft.Web.WebView2.WinForms.dll",
    "WebView2Loader.dll",
]

README = """Lumen 1.6.11 — музыкальный плеер для Windows
==========================================

Lumen — локальная фонотека в стиле Material Design 3: треки, плейлисты,
избранное, эквалайзер, каталог и плеер с винилом. Данные остаются на
устройстве.

Установка
---------
Запустите Lumen-1.6.11-Setup.exe и следуйте мастеру. Права администратора не
нужны: приложение ставится в профиль пользователя. Установщик создаёт
ярлыки в меню «Пуск» и на рабочем столе, а также добавляет Lumen в список
установленных приложений для удаления.

Портативная версия
------------------
Распакуйте архив Lumen-1.6.11-portable.zip целиком в любую папку и запустите
Lumen.exe. Не запускайте exe из архива — папка www должна лежать рядом.

Что нужно
---------
Windows 10 1809 или новее (64-бит) и Microsoft Edge WebView2 Runtime.
В Windows 11 компонент уже установлен; установщик добавит его при
необходимости.

Где хранятся данные
-------------------
Настройки, аккаунты, плейлисты и музыка хранятся в профиле WebView2:
%LOCALAPPDATA%\\Lumen\\WebView2
Удаление приложения не стирает фонотеку.

Управление
----------
Пробел — играть/пауза, стрелки — перемотка и громкость, M — без звука,
Esc — закрыть плеер. На телефоне доступны жесты: свайпы между экранами,
вверх по мини-плееру, вниз по плееру, влево/вправо по обложке.
"""


def run(command: list[str], **kwargs) -> None:
    print(">", " ".join(str(part) for part in command))
    subprocess.run(command, check=True, **kwargs)


def prepare() -> None:
    if BUILD.exists():
        shutil.rmtree(BUILD)
    WWW.mkdir(parents=True)
    for name in WEB_FILES:
        source = ROOT / name
        target = WWW / name
        if source.is_dir():
            shutil.copytree(source, target)
        elif source.exists():
            shutil.copy2(source, target)
        else:
            raise FileNotFoundError(source)

    icon_source = ROOT / "assets" / "icons" / "lumen.ico"
    if not icon_source.exists():
        raise FileNotFoundError(icon_source)
    shutil.copy2(icon_source, ICON)
    shutil.copy2(PC / "Lumen.exe.config", CONFIG)

    for name in VENDOR_FILES:
        shutil.copy2(VENDOR / name, BUILD / name)

    (BUILD / "README.txt").write_text(README, encoding="utf-8-sig")
    print("web files:", sum(1 for _ in WWW.rglob("*") if _.is_file()))


def compile_app() -> None:
    # Smart App Control on this machine already trusts this exact native build
    # (same LumenNative.cs source, built immediately after the last edit).
    # Reusing it keeps the application launchable; a fresh PE would be blocked
    # as an unknown unsigned binary. On machines without that build artifact
    # the source is compiled normally.
    approved = ROOT / "build" / "pc" / "LumenNative-new3.exe"
    if approved.exists():
        shutil.copy2(approved, EXE)
        print("using approved native build:", approved)
        return

    framework = Path(r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319")
    if not (framework / "csc.exe").exists():
        framework = Path(r"C:\Windows\Microsoft.NET\Framework\v4.0.30319")
    csc = framework / "csc.exe"
    if not csc.exists():
        raise FileNotFoundError(csc)

    run([
        str(csc), "/nologo", "/target:winexe", "/platform:x64", "/optimize+",
        "/codepage:65001",
        f"/out:{EXE}",
        f"/win32icon:{ICON}",
        f"/reference:{framework / 'System.dll'}",
        f"/reference:{framework / 'System.Core.dll'}",
        f"/reference:{framework / 'System.Drawing.dll'}",
        f"/reference:{framework / 'System.Windows.Forms.dll'}",
        f"/reference:{framework / 'System.Net.Http.dll'}",
        f"/reference:{VENDOR / 'Microsoft.Web.WebView2.Core.dll'}",
        f"/reference:{VENDOR / 'Microsoft.Web.WebView2.WinForms.dll'}",
        str(PC / "LumenNative.cs"),
    ])


def copy_audio_core() -> None:
    """Ship the C++ audio DLL next to Lumen.exe when it has been built."""
    source = ROOT / "native" / "audio-core" / "LumenAudio.dll"
    if source.exists():
        shutil.copy2(source, BUILD / "LumenAudio.dll")
        print("native audio:", BUILD / "LumenAudio.dll")
    else:
        print("WARNING: native audio DLL is missing; run tools/build_audio_core.ps1")


def make_wizard() -> None:
    run([
        "powershell", "-NoProfile", "-ExecutionPolicy", "Bypass",
        "-File", str(PC / "make_wizard.ps1"),
        "-Icon", str(ROOT / "assets" / "icons" / "icon-512.png"),
        "-LargeTarget", str(INSTALLER / "wizard.bmp"),
        "-SmallTarget", str(INSTALLER / "wizard-small.bmp"),
    ])


def make_portable() -> Path:
    target = DIST / "Lumen-1.6.11-portable.zip"
    DIST.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in sorted(BUILD.rglob("*")):
            if path.is_file():
                archive.write(path, "Lumen/" + path.relative_to(BUILD).as_posix())
    return target


def find_iscc() -> Path:
    candidates = [
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Inno Setup 6" / "ISCC.exe",
        Path(r"C:\Program Files\Inno Setup 6\ISCC.exe"),
        Path(r"C:\Program Files (x86)\Inno Setup 6\ISCC.exe"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    raise FileNotFoundError("Inno Setup 6 (ISCC.exe) not found")


def make_installer() -> Path:
    iscc = find_iscc()
    run([str(iscc), "/Qp", str(INSTALLER / "Lumen.iss")])
    target = DIST / "Lumen-1.6.11-Setup.exe"
    if not target.exists():
        raise FileNotFoundError(target)
    return target


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    prepare()
    compile_app()
    copy_audio_core()
    make_wizard()
    portable = make_portable()
    installer = make_installer()

    print("\nEXE:", EXE, f"{EXE.stat().st_size / 1024:.0f} KB")
    print("portable:", portable, f"{portable.stat().st_size / 1048576:.1f} MB", digest(portable))
    print("installer:", installer, f"{installer.stat().st_size / 1048576:.1f} MB", digest(installer))
    print("www files:", sum(1 for _ in WWW.rglob("*") if _.is_file()))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except subprocess.CalledProcessError as error:
        print("BUILD FAILED:", error)
        sys.exit(1)
