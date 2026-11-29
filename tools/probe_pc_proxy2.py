from __future__ import annotations
import json, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9224)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
print("controller1", cdp.eval("navigator.serviceWorker.controller?.scriptURL || null", await_promise=False))
print("unregister", cdp.eval("navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(x => x.length)"))
time.sleep(1)
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(4)
print("controller2", cdp.eval("navigator.serviceWorker.controller?.scriptURL || null", await_promise=False))
target = "https://api-v2.soundcloud.com/search/tracks?q=lo-fi&client_id=Hpp4j7peQTPimFlKMjTX3y3mK2946b7y&limit=2"
print("fetch", cdp.eval("""(async () => {
  try {
    const url = window.LumenProxyBase + encodeURIComponent(%s);
    const r = await fetch(url);
    const text = await r.text();
    return { status: r.status, len: text.length, head: text.slice(0, 120) };
  } catch (error) { return { error: String(error) }; }
})()""" % json.dumps(target), await_promise=True))
