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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=ytvideo1"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(6)
print("proxy", cdp.eval("window.LumenProxyBase || null"))
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:700])

started = time.time()
res = cdp.eval("window.LumenDebug.searchYouTubeMusic('daft punk').then((items) => ({ count: items.length, clips: items.filter(i => i.kind === 'video').length, sample: items.slice(0,8).map(i => [i.title, i.artist, i.kind, i.videoId]) })).catch((e) => ({ error: String(e) }))")
print("yt-merge", round(time.time() - started, 1), json.dumps(res, ensure_ascii=False)[:1600])

cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(1)
cdp.eval("document.querySelector('[data-catalog-source=\"youtube\"]')?.click(); true")
for _ in range(30):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("(() => { const input = document.querySelector('#catalog-search'); input.value = 'daft punk'; document.querySelector('#catalog-search-form').requestSubmit(); return true; })()")
for _ in range(40):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
time.sleep(1)
print("catalog", json.dumps(cdp.eval("""(() => ({
  status: window.LumenDebug.state.catalogStatus,
  count: window.LumenDebug.state.catalogItems.length,
  clips: window.LumenDebug.state.catalogItems.filter(i => i.kind === 'video').length,
  rows: [...document.querySelectorAll('.catalog-row')].slice(0, 6).map(r => ({
    title: r.querySelector('.catalog-row__title')?.textContent,
    badge: r.querySelector('.catalog-row__source')?.textContent,
    sub: r.querySelector('.catalog-row__sub')?.textContent?.replace(/\\s+/g, ' ').trim(),
  })),
  countText: document.querySelector('#catalog-count')?.textContent,
}))()"""), ensure_ascii=False)[:2000])

target = cdp.eval("""(() => {
  const row = [...document.querySelectorAll('.catalog-row')].find(r => r.querySelector('.catalog-row__source')?.textContent.includes('Клип'));
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, title: row.querySelector('.catalog-row__title')?.textContent };
})()""")
print("target", json.dumps(target, ensure_ascii=False)[:400])
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(3)
    print("webplayer", json.dumps(cdp.eval("""(() => ({
      open: !document.querySelector('#webplayer-layer')?.hidden,
      source: document.querySelector('#webplayer-source')?.textContent,
      title: document.querySelector('#webplayer-title')?.textContent,
      src: document.querySelector('#webplayer-frame')?.src,
      note: document.querySelector('#webplayer-note')?.textContent,
    }))()"""), ensure_ascii=False)[:900])
    print("shot", cdp.shot("37-desktop-youtube-clip.png"))
