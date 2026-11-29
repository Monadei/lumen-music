from __future__ import annotations
import json, sys, time, urllib.request
from pathlib import Path
import websocket

ROOT = Path(__file__).resolve().parent.parent
PORT = 9333


def tabs():
    with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/list", timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))


def connect(tab):
    ws = websocket.create_connection(tab["webSocketDebuggerUrl"], timeout=20, suppress_origin=True)
    seq = 0

    def call(method, params=None):
        nonlocal seq
        seq += 1
        ws.send(json.dumps({"id": seq, "method": method, "params": params or {}}))
        while True:
            msg = json.loads(ws.recv())
            if msg.get("id") == seq:
                return msg.get("result", {})

    def evaluate(expr):
        result = call("Runtime.evaluate", {"expression": expr, "returnByValue": True, "awaitPromise": True, "userGesture": True})
        if "exceptionDetails" in result:
            raise RuntimeError(result["exceptionDetails"].get("exception", {}).get("description", "eval failed"))
        return result.get("result", {}).get("value")

    call("Runtime.enable")
    return ws, evaluate


tabs_before = tabs()
print("tabs before", [(t.get("url"), t.get("title")) for t in tabs_before])
tab = next(t for t in tabs_before if "127.0.0.1" in t.get("url", ""))
ws, evaluate = connect(tab)
print("before", evaluate("({screen:document.querySelector('.screen.is-active')?.dataset.screen, logo:document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset||null})"))
evaluate("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(0.8)
evaluate("document.querySelector('[data-logo-preset=\"wave\"]')?.click(); true")
try:
    ws.close()
except Exception:
    pass
time.sleep(7)
tabs_after = tabs()
print("tabs after", [(t.get("url"), t.get("title")) for t in tabs_after])
tab = next((t for t in tabs_after if "127.0.0.1" in t.get("url", "")), tabs_after[0])
ws, evaluate = connect(tab)
print("after", evaluate("({screen:document.querySelector('.screen.is-active')?.dataset.screen, logo:document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset||null, toast:document.querySelector('#toast')?.innerText})"))
ws.close()
