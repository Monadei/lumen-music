"""End-to-end checks for the Windows Lumen.exe launcher."""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from ui_test import CDP

ROOT = Path(__file__).resolve().parent.parent
EXE = ROOT / "dist" / "Lumen.exe"
LOCAL = Path(os.environ["LOCALAPPDATA"]) / "Lumen"
READY = LOCAL / "server-ready.txt"
LOG = LOCAL / "lumen.log"
BASE = "http://127.0.0.1:8791"


def wait_for(predicate, timeout: float, interval: float = 0.25):
    deadline = time.time() + timeout
    while time.time() < deadline:
        value = predicate()
        if value:
            return value
        time.sleep(interval)
    return None


def get(path: str, headers: dict | None = None):
    request = urllib.request.Request(BASE + path, headers=headers or {})
    return urllib.request.urlopen(request, timeout=10)


def main() -> int:
    if not EXE.exists():
        raise FileNotFoundError(EXE)
    if READY.exists():
        READY.unlink()

    server = subprocess.Popen([str(EXE), "--server-only"])
    result = {}
    try:
        if not wait_for(lambda: READY.exists() and READY.read_text().strip() == "8791", 15):
            raise RuntimeError("server-ready.txt did not appear")
        result["ready"] = True

        with get("/") as response:
            body = response.read().decode("utf-8")
            result["index"] = {
                "status": response.status,
                "lumen": "Lumen" in body,
                "version": "?v=20261122.2" in body,
                "themes": 'id="theme-gallery"' in body,
                "glass": 'id="glass-toggle"' in body,
                "logo": 'id="logo-input"' in body,
                "material_color": "js/material-color.js" in body,
                "length": len(body),
            }

        with get("/sw.js") as response:
            sw = response.read().decode("utf-8")
            result["sw"] = {
                "status": response.status,
                "v10": "lumen-shell-v10" in sw,
            }

        with get("/assets/audio/afterglow.wav", {"Range": "bytes=100-999"}) as response:
            payload = response.read()
            result["range"] = {
                "status": response.status,
                "length": len(payload),
                "content_range": response.headers.get("Content-Range"),
                "accept_ranges": response.headers.get("Accept-Ranges"),
                "ok": response.status == 206 and len(payload) == 900,
            }

        try:
            get("/missing-file.js")
            result["missing"] = "unexpected 200"
        except urllib.error.HTTPError as error:
            result["missing"] = {"status": error.code, "ok": error.code == 404}

        with get("/__lumen") as response:
            result["marker"] = response.read().decode("utf-8")

        # Every shell asset must be reachable through the embedded zip.
        shell = re.findall(r'"(\./[^"]+)"', sw)
        broken = []
        for item in shell:
            path = item[1:]
            try:
                with get(path) as response:
                    response.read()
                    if response.status != 200:
                        broken.append([path, response.status])
            except Exception as error:
                broken.append([path, repr(error)])
        result["shell_assets"] = {"count": len(shell), "broken": broken}

        cdp = CDP()
        cdp.call("Page.enable")
        cdp.call("Runtime.enable")
        cdp.call("Log.enable")
        cdp.call("Network.enable")
        cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
        cdp.call("Emulation.setDeviceMetricsOverride", {
            "width": 412, "height": 915, "deviceScaleFactor": 2,
            "mobile": True, "screenWidth": 412, "screenHeight": 915,
        })
        cdp.navigate(BASE + f"/?exe={int(time.time())}", settle=1.8)
        result["chrome_boot"] = cdp.eval("""({
          screen: document.querySelector('.screen.is-active')?.dataset.screen,
          mainBottom: Math.round(document.querySelector('.app-main').getBoundingClientRect().bottom),
          navTop: Math.round(document.querySelector('.tabbar').getBoundingClientRect().top),
          sw: !!navigator.serviceWorker.controller || !!navigator.serviceWorker,
          title: document.title,
        })""")
        cdp.eval("document.querySelector('#resume-card').click(); true")
        time.sleep(1.8)
        result["chrome_play"] = cdp.eval("""({
          current: document.querySelector('#current-time')?.textContent,
          title: document.querySelector('#player-title')?.textContent,
          paused: document.querySelector('#main-play-icon')?.textContent,
          hasTrack: document.querySelector('#app').classList.contains('has-track'),
        })""")
        result["chrome_logs"] = cdp.console()[-10:]
        result["chrome_shot"] = cdp.shot("70-pc-exe.png")
    finally:
        server.kill()
        try:
            server.wait(timeout=5)
        except Exception:
            pass

    closed = wait_for(lambda: not port_open(), 5)
    result["server_stopped"] = bool(closed)

    # Launch the real exe and make sure the Edge app window comes up.
    edge_test = subprocess.Popen([str(EXE)])
    try:
        running = wait_for(lambda: probe(), 15)
        result["edge_server"] = bool(running)
        command = (
            "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | "
            "Where-Object { $_.CommandLine -like '*Lumen\\edge-profile*' -and "
            "$_.CommandLine -notlike '*--type=*' } | "
            "Select-Object ProcessId, CommandLine | ConvertTo-Json -Compress"
        )
        process_output = subprocess.run(
            ["powershell", "-NoProfile", "-Command", command],
            capture_output=True, text=True, timeout=30,
        ).stdout.strip()
        result["edge_main"] = process_output[:500]
        if process_output:
            payload = json.loads(process_output)
            if isinstance(payload, dict):
                payload = [payload]
            for item in payload:
                subprocess.run(
                    ["powershell", "-NoProfile", "-Command", f"Stop-Process -Id {item['ProcessId']} -Force"],
                    capture_output=True, timeout=30,
                )
        exited = wait_for(lambda: edge_test.poll() is not None, 20)
        result["launcher_exited"] = bool(exited)
    finally:
        if edge_test.poll() is None:
            edge_test.kill()
            try:
                edge_test.wait(timeout=5)
            except Exception:
                pass

    if LOG.exists():
        result["log_tail"] = LOG.read_text(encoding="utf-8", errors="replace").splitlines()[-14:]
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


def port_open() -> bool:
    try:
        with urllib.request.urlopen(BASE + "/__lumen", timeout=1) as response:
            return response.status == 200
    except Exception:
        return False


def probe() -> bool:
    if not port_open():
        return False
    try:
        with urllib.request.urlopen(BASE + "/", timeout=2) as response:
            return response.status == 200
    except Exception:
        return False


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
