"""Headless Chrome smoke test for the Lumen prototype (CDP, stdlib + websocket-client)."""
from __future__ import annotations

import base64
import json
import sys
import time
import urllib.request
from pathlib import Path

import websocket

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "_screens"
SHOTS.mkdir(exist_ok=True)
PORT = 9223


def http_json(path: str):
    return http_json_port(PORT, path)


def http_json_port(port: int, path: str):
    with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=10) as response:
        return json.loads(response.read().decode("utf-8"))


class CDP:
    def __init__(self, port: int = PORT):
        tabs = http_json_port(port, "/json/list")
        page = next((tab for tab in tabs if tab.get("type") == "page"), tabs[0])
        self.ws = websocket.create_connection(
            page["webSocketDebuggerUrl"], timeout=30, suppress_origin=True)
        self.seq = 0
        try:
            self.call("Network.enable")
            self.call("Network.setCacheDisabled", {"cacheDisabled": True})
        except Exception:
            pass

    def call(self, method: str, params: dict | None = None):
        self.seq += 1
        ident = self.seq
        self.ws.send(json.dumps({"id": ident, "method": method, "params": params or {}}))
        while True:
            message = json.loads(self.ws.recv())
            if message.get("id") == ident:
                if "error" in message:
                    raise RuntimeError(f"{method}: {message['error']}")
                return message.get("result", {})

    def eval(self, expression: str, await_promise: bool = True, user_gesture: bool = True):
        result = self.call("Runtime.evaluate", {
            "expression": expression,
            "awaitPromise": await_promise,
            "returnByValue": True,
            "userGesture": user_gesture,
        })
        if "exceptionDetails" in result:
            raise RuntimeError(json.dumps(result["exceptionDetails"], ensure_ascii=False)[:900])
        return result.get("result", {}).get("value")

    def navigate(self, url: str, settle: float = 2.0):
        self.call("Page.navigate", {"url": url})
        deadline = time.time() + 20
        while time.time() < deadline:
            try:
                state = self.eval("document.readyState", await_promise=False)
                if state == "complete":
                    break
            except Exception:
                pass
            time.sleep(0.2)
        time.sleep(settle)

    def shot(self, name: str):
        data = self.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        path = SHOTS / name
        path.write_bytes(base64.b64decode(data["data"]))
        return str(path)

    def console(self):
        try:
            self.call("Log.enable")
        except Exception:
            pass
        logs = []
        self.ws.settimeout(0.6)
        try:
            while True:
                message = json.loads(self.ws.recv())
                if message.get("method") == "Log.entryAdded":
                    entry = message["params"]["entry"]
                    logs.append({"level": entry.get("level"), "text": entry.get("text", "")[:300]})
                elif message.get("method") == "Runtime.exceptionThrown":
                    details = message["params"]["exceptionDetails"]
                    logs.append({"level": "exception", "text": str(details)[:300]})
        except Exception:
            pass
        finally:
            self.ws.settimeout(30)
        return logs


def main():
    cdp = CDP()
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Log.enable")
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 420, "height": 900, "deviceScaleFactor": 1, "mobile": True,
    })
    result = {}
    cdp.navigate(f"http://127.0.0.1:8877/?headless={int(time.time())}", settle=1.5)
    result["boot"] = cdp.eval("""({
      title: document.title,
      app: !!document.querySelector('#app'),
      radio: !!document.querySelector('.radio-card'),
      lead: document.querySelector('.lead')?.textContent.slice(0, 80),
      icons: [...document.querySelectorAll('[data-catalog-source] .material-symbols-rounded')].map(x => x.textContent),
    })""")
    result["home_shot"] = cdp.shot("01-home.png")

    cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
    time.sleep(4)
    result["catalog"] = cdp.eval("""({
      screen: document.querySelector('.screen.is-active')?.dataset.screen,
      rows: document.querySelectorAll('.catalog-row').length,
      count: document.querySelector('#catalog-count')?.textContent,
      source: [...document.querySelectorAll('[data-catalog-source]')].find(b => b.classList.contains('is-active'))?.dataset.catalogSource,
      first: [...document.querySelectorAll('.catalog-row')].slice(0, 3).map(r => ({
        title: r.querySelector('strong')?.textContent,
        sub: r.querySelector('.catalog-row__copy > span')?.textContent,
        duration: r.querySelector('.catalog-row__preview')?.textContent,
        full: r.querySelector('.catalog-row__preview')?.classList.contains('is-full'),
      })),
      note: document.querySelector('#catalog-note-text')?.textContent,
    })""")
    result["catalog_shot"] = cdp.shot("02-catalog-audius.png")

    cdp.eval("document.querySelector('.catalog-row [data-catalog-play]').click(); true")
    time.sleep(6)
    result["play"] = cdp.eval("""({
      title: document.querySelector('#player-title')?.textContent,
      context: document.querySelector('#player-context')?.textContent,
      current: document.querySelector('#current-time')?.textContent,
      total: document.querySelector('#total-time')?.textContent,
      playLabel: document.querySelector('#main-play')?.getAttribute('aria-label'),
      format: document.querySelector('#player-format')?.textContent,
      queue: document.querySelector('#player-queue-count')?.textContent,
      toast: document.querySelector('#toast')?.innerText,
      paused: document.querySelector('#main-play-icon')?.textContent,
    })""")
    result["player_shot"] = cdp.shot("03-player-full.png")

    # Switch to Apple previews and confirm UI + search path.
    cdp.eval("document.querySelector('#player-close')?.click(); document.querySelector('[data-catalog-source=\"apple\"]').click(); true")
    time.sleep(4)
    result["apple"] = cdp.eval("""({
      source: [...document.querySelectorAll('[data-catalog-source]')].find(b => b.classList.contains('is-active'))?.dataset.catalogSource,
      rows: document.querySelectorAll('.catalog-row').length,
      firstDuration: document.querySelector('.catalog-row__preview')?.textContent,
      note: document.querySelector('#catalog-note-text')?.textContent,
      quick: [...document.querySelectorAll('#catalog-quick .chip')].map(x => x.textContent),
      placeholder: document.querySelector('#catalog-search')?.placeholder,
    })""")
    result["apple_shot"] = cdp.shot("04-catalog-apple.png")

    # Radio on home.
    cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
    time.sleep(0.8)
    cdp.eval("document.querySelector('[data-radio-mood=\"house\"]').click(); true")
    time.sleep(7)
    result["radio"] = cdp.eval("""({
      title: document.querySelector('#player-title')?.textContent,
      context: document.querySelector('#player-context')?.textContent,
      current: document.querySelector('#current-time')?.textContent,
      total: document.querySelector('#total-time')?.textContent,
      queue: document.querySelector('#player-queue-count')?.textContent,
      playLabel: document.querySelector('#main-play')?.getAttribute('aria-label'),
      toast: document.querySelector('#toast')?.innerText,
    })""")
    result["radio_shot"] = cdp.shot("05-radio-player.png")

    result["logs"] = cdp.console()[-20:]
    result["sw"] = cdp.eval("navigator.serviceWorker.getRegistrations().then(r => r.length)")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
