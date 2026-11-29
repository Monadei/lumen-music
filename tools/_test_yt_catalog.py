from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Page.addScriptToEvaluateOnNewDocument", {
    "source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"
})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=ytvideo3"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(6)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:700])

res = cdp.eval("""(async () => {
  window.LumenDebug.state.catalogSource = 'youtube';
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  window.LumenDebug.state.catalogStatus = 'idle';
  const started = Date.now();
  await window.LumenDebug.fetchCatalog('daft punk');
  const items = window.LumenDebug.state.catalogItems;
  const direct = await window.LumenDebug.searchYouTubeMusic('daft punk');
  return {
    elapsed: Math.round((Date.now() - started) / 100) / 10,
    status: window.LumenDebug.state.catalogStatus,
    count: items.length,
    clips: items.filter(i => i.kind === 'video').length,
    kinds: items.slice(0, 8).map(i => [i.title, i.artist, i.kind, i.trackId]),
    directCount: direct.length,
    directClips: direct.filter(i => i.kind === 'video').length,
    cacheKeys: [...window.LumenDebug.state.catalogCache.keys()],
  };
})().catch(e => ({ error: String(e), stack: String(e.stack || '') }))
""")
print(json.dumps(res, ensure_ascii=False)[:2500])
