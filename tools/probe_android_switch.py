from __future__ import annotations
import json, subprocess, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ADB = Path(r"C:\Users\artem\AppData\Local\AstraAndroid\sdk\platform-tools\adb.exe")
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP


def adb(*args: str) -> str:
    result = subprocess.run([str(ADB), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return (result.stdout or "") + (result.stderr or "")


def enabled_aliases() -> list[str]:
    out = adb("shell", "dumpsys", "package", "com.lumen.player")
    active = False
    found = []
    for line in out.splitlines():
        if "enabledComponents" in line:
            active = True
            continue
        if active:
            if "com.lumen.player." in line:
                found.append(line.strip())
            elif line.strip() and not line.startswith(" "):
                break
    return found


def pid() -> str:
    return adb("shell", "pidof", "com.lumen.player").strip()


def forward() -> None:
    current = pid()
    if not current:
        print("no app pid")
        return
    adb("forward", "--remove", "tcp:9333")
    adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{current}")
    print("pid", current)


print("aliases before", enabled_aliases())
cdp = CDP(9333)
cdp.call("Runtime.enable")
cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(0.7)
print("settings", cdp.eval("({screen:document.querySelector('.screen.is-active')?.dataset.screen, selected:document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset||null})"))
cdp.eval("document.querySelector('[data-logo-preset=\"wave\"]')?.click(); true")
time.sleep(3.5)
print("aliases after", enabled_aliases())
print("pid after", pid())
print("top", [l.strip() for l in adb("shell", "dumpsys", "activity", "activities").splitlines() if "topResumedActivity" in l][:1])
