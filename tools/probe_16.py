"""Lumen 1.6 probe: load the app in headless Chrome and collect everything it reports.

Usage (dev server on 8877, Chrome with --remote-debugging-port=9223):
    python tools/probe_16.py [shot-prefix]

Prints console errors, exceptions, failed requests and a few screenshots.
"""
from __future__ import annotations

import base64
import json
import sys
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path

import websocket

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "_screens"
PORT = 9223
BASE = "http://127.0.0.1:8877"


class Harness:
    """A fresh Chrome tab with buffered Runtime/Log/Network events.

    A single reader thread owns the socket; command replies are handed to the
    waiting caller by id, everything else is appended to the timeline.
    """

    def __init__(self, width: int = 393, height: int = 852, mobile: bool = True, port: int = PORT):
        self.port = port
        # Newer Chrome builds accept target creation as PUT only.
        target = json.loads(urllib.request.urlopen(urllib.request.Request(
            f"http://127.0.0.1:{port}/json/new?about:blank", method="PUT"), timeout=10).read().decode("utf-8"))
        self.target_id = target["id"]
        self.ws = websocket.create_connection(target["webSocketDebuggerUrl"], timeout=30, suppress_origin=True)
        self.seq = 0
        self.pending: dict[int, dict] = {}
        self.timeline: list[dict] = []
        self.requests: dict[str, dict] = {}
        self.started = time.time()
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()
        for domain in ("Page", "Runtime", "Log", "Network"):
            self.call(f"{domain}.enable")
        self.call("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 2 if mobile else 1,
            "mobile": mobile, "screenWidth": width, "screenHeight": height,
        })
        if mobile:
            self.call("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
        self.call("Emulation.setLocaleOverride", {"locale": "ru-RU"})
        self.call("Emulation.setTimezoneOverride", {"timezoneId": "Europe/Moscow"})

    def _read(self):
        while True:
            try:
                message = json.loads(self.ws.recv())
            except Exception:
                return
            slot = self.pending.get(message.get("id"))
            if slot is not None:
                slot["message"] = message
                slot["event"].set()
                continue
            self._event(message.get("method"), message.get("params", {}))

    def _event(self, method, params):
        stamp = round(time.time() - self.started, 2)
        if method == "Runtime.consoleAPICalled":
            if params.get("type") in ("error", "warning", "assert"):
                text = " ".join(str(arg.get("value", arg.get("description", "")))[:400]
                                for arg in params.get("args", []))
                self.timeline.append({"t": stamp, "kind": f"console.{params['type']}", "text": text})
        elif method == "Runtime.exceptionThrown":
            details = params["exceptionDetails"]
            desc = details.get("exception", {}).get("description", "") or details.get("text", "")
            frame = (details.get("stackTrace", {}).get("callFrames") or [{}])[0]
            where = f"{frame.get('url', '').split('/')[-1]}:{frame.get('lineNumber', -1) + 1}"
            self.timeline.append({"t": stamp, "kind": "exception", "text": f"{desc.splitlines()[0][:300]} @{where}"})
        elif method == "Log.entryAdded":
            entry = params["entry"]
            if entry.get("level") in ("error", "warning"):
                self.timeline.append({"t": stamp, "kind": f"log.{entry['level']}",
                                      "text": f"{entry.get('text', '')[:240]} {entry.get('url', '')[-80:]}"})
        elif method == "Network.requestWillBeSent":
            self.requests[params["requestId"]] = {
                "url": params["request"]["url"], "method": params["request"]["method"], "t": stamp,
                "type": params.get("type", ""), "status": 0, "done": 0,
            }
        elif method == "Network.responseReceived":
            request = self.requests.setdefault(params["requestId"], {"url": params["response"]["url"]})
            request["status"] = params["response"]["status"]
            request["type"] = request.get("type") or params.get("type", "")
            request["mime"] = params["response"].get("mimeType", "")
        elif method == "Network.loadingFinished":
            request = self.requests.get(params["requestId"])
            if request:
                request["done"] = stamp
                request["bytes"] = params.get("encodedDataLength", 0)
        elif method == "Network.loadingFailed":
            request = self.requests.get(params["requestId"])
            if request and not params.get("canceled"):
                request["failed"] = params.get("errorText", "")
                self.timeline.append({"t": stamp, "kind": "network",
                                      "text": f"{params.get('errorText')} {request['url'][-110:]}"})

    def call(self, method: str, params: dict | None = None, timeout: float = 40):
        self.seq += 1
        ident = self.seq
        slot = {"event": threading.Event()}
        self.pending[ident] = slot
        self.ws.send(json.dumps({"id": ident, "method": method, "params": params or {}}))
        if not slot["event"].wait(timeout):
            self.pending.pop(ident, None)
            raise TimeoutError(method)
        del self.pending[ident]
        message = slot["message"]
        if "error" in message:
            raise RuntimeError(f"{method}: {message['error']}")
        return message.get("result", {})

    def eval(self, expression: str, await_promise: bool = True):
        result = self.call("Runtime.evaluate", {
            "expression": expression, "awaitPromise": await_promise,
            "returnByValue": True, "userGesture": True,
        })
        if "exceptionDetails" in result:
            raise RuntimeError(json.dumps(result["exceptionDetails"], ensure_ascii=False)[:900])
        return result.get("result", {}).get("value")

    def goto(self, url: str, settle: float = 1.5):
        self.call("Page.navigate", {"url": url})
        deadline = time.time() + 20
        while time.time() < deadline:
            try:
                if self.eval("document.readyState", await_promise=False) == "complete":
                    break
            except Exception:
                pass
            time.sleep(0.2)
        time.sleep(settle)

    def shot(self, name: str) -> Path:
        SHOTS.mkdir(exist_ok=True)
        data = self.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        path = SHOTS / name
        path.write_bytes(base64.b64decode(data["data"]))
        return path

    def tap(self, selector: str, settle: float = 0.4):
        ok = self.eval(f"""(() => {{
          const node = document.querySelector({json.dumps(selector)});
          if (!node) return false;
          node.click();
          return true;
        }})()""", await_promise=False)
        time.sleep(settle)
        return ok

    def problems(self) -> list[dict]:
        return [entry for entry in self.timeline if entry["kind"].startswith(("console.error", "exception", "log.error", "network"))]

    def warnings(self) -> list[dict]:
        return [entry for entry in self.timeline if entry["kind"].endswith("warning")]

    def summary(self) -> dict:
        requests = [request for request in self.requests.values() if request.get("t")]
        return {
            "problems": self.problems(),
            "warnings": self.warnings(),
            "requests": len(requests),
            "failed": [
                {"status": request.get("status"), "failed": request.get("failed"),
                 "url": urllib.parse.unquote(request["url"])[:140],
                 "ms": round((request.get("done", request["t"]) - request["t"]) * 1000)}
                for request in requests if request.get("failed") or request.get("status", 0) >= 400
            ],
            "slowest": [
                {"url": urllib.parse.unquote(request["url"])[:110],
                 "ms": round((request["done"] - request["t"]) * 1000), "status": request.get("status")}
                for request in sorted((r for r in requests if r.get("done")), key=lambda item: item["done"] - item["t"], reverse=True)[:12]
            ],
        }

    def close(self):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{self.port}/json/close/{self.target_id}", timeout=5).read()
        except Exception:
            pass
        try:
            self.ws.close()
        except Exception:
            pass


def report(title: str, data) -> None:
    print(f"\n===== {title} =====")
    print(json.dumps(data, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    prefix = sys.argv[1] if len(sys.argv) > 1 else "16-base"
    app = Harness()
    try:
        app.goto(f"{BASE}/?probe={int(time.time())}")
        report("boot", app.summary())
        app.shot(f"{prefix}-home.png")
        app.tap('.tab[data-goto="catalog"]', settle=9)
        report("catalog", app.summary())
        app.shot(f"{prefix}-catalog.png")
        report("catalog dom", app.eval("""({
          active: document.querySelector('.screen.is-active')?.dataset.screen,
          rows: document.querySelectorAll('.catalog-row').length,
          count: document.querySelector('#catalog-count')?.textContent,
          note: document.querySelector('#catalog-note-text')?.textContent.slice(0, 120),
          first: [...document.querySelectorAll('.catalog-row')].slice(0, 4).map(r => r.innerText.replace(/\\s+/g, ' ').slice(0, 110)),
        })"""))
        app.tap("#home-settings", settle=1)
        app.tap("#settings-profile", settle=1)
        app.shot(f"{prefix}-profile.png")
        report("profile", app.summary())
    finally:
        app.close()
