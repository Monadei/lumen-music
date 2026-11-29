from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.ws.settimeout(120)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Page.addScriptToEvaluateOnNewDocument", {
    "source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"
})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=perf1"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(5)
print("loaded", cdp.eval("Boolean(window.LumenDebug && window.LumenProxyBase)"))

print(json.dumps(cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]').click();
  window.LumenDebug.state.catalogSource = 'youtube';
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  const t0 = performance.now();
  await window.LumenDebug.fetchCatalog('daft punk discovery');
  return {
    ms: Math.round(performance.now() - t0),
    status: window.LumenDebug.state.catalogStatus,
    count: window.LumenDebug.state.catalogItems.length,
    songs: window.LumenDebug.state.catalogItems.filter(i => i.kind === 'track').length,
    videos: window.LumenDebug.state.catalogItems.filter(i => i.kind === 'video').length,
    rows: [...document.querySelectorAll('.catalog-row')].slice(0, 5).map(r => r.querySelector('.catalog-row__title')?.textContent),
  };
})()"""), ensure_ascii=False, indent=2))
print("shot", cdp.shot("54-desktop-catalog-after-perf.png"))
