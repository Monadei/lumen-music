from __future__ import annotations
import json, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9224)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Network.enable")
cdp.call("Log.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
target = "https://api-v2.soundcloud.com/search/tracks?q=lo-fi&client_id=Hpp4j7peQTPimFlKMjTX3y3mK2946b7y&limit=2"
expr = """(async () => {
  try {
    const url = window.LumenProxyBase + encodeURIComponent(%s);
    const r = await fetch(url);
    const text = await r.text();
    return { status: r.status, len: text.length, head: text.slice(0, 120) };
  } catch (error) { return { error: String(error) }; }
})()""" % json.dumps(target)
# Send evaluate and collect network events until the matching response.
cdp.seq += 1
ident = cdp.seq
cdp.ws.send(json.dumps({"id": ident, "method": "Runtime.evaluate", "params": {
    "expression": expr, "awaitPromise": True, "returnByValue": True, "userGesture": True,
}}))
cdp.ws.settimeout(30)
events = []
result = None
while True:
    message = json.loads(cdp.ws.recv())
    if message.get("id") == ident:
        result = message
        break
    method = message.get("method", "")
    if method.startswith("Network.") and ("__proxy" in json.dumps(message) or method == "Network.loadingFailed"):
        events.append(message)
print("RESULT", json.dumps(result, ensure_ascii=False)[:1000])
print("EVENTS", json.dumps(events, ensure_ascii=False, indent=1)[:6000])
