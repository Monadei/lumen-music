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
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=ytclips1"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(6)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:600])

cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.8)
cdp.eval("""(async () => {
  window.LumenDebug.state.catalogSource = 'youtube';
  document.querySelectorAll('[data-catalog-source]').forEach(b => b.classList.toggle('is-active', b.dataset.catalogSource === 'youtube'));
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  window.LumenDebug.state.catalogStatus = 'idle';
  await window.LumenDebug.fetchCatalog('daft punk');
  return true;
})()""")
time.sleep(1.5)
print("desktop", json.dumps(cdp.eval("""(() => ({
  status: window.LumenDebug.state.catalogStatus,
  count: window.LumenDebug.state.catalogItems.length,
  clips: window.LumenDebug.state.catalogItems.filter(i => i.kind === 'video').length,
  countText: document.querySelector('#catalog-count')?.textContent,
  rows: [...document.querySelectorAll('.catalog-row')].slice(0, 10).map(r => ({
    title: r.querySelector('.catalog-row__title')?.textContent,
    badge: r.querySelector('.catalog-row__source')?.textContent,
    sub: r.querySelector('.catalog-row__sub')?.textContent?.replace(/\\s+/g, ' ').trim(),
  })),
}))()"""), ensure_ascii=False)[:2400])
print("shot-desktop", cdp.shot("38-desktop-youtube-clips.png"))

target = cdp.eval("""(() => {
  const row = [...document.querySelectorAll('.catalog-row')].find(r => r.querySelector('.catalog-row__source')?.textContent.includes('Клип'));
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, title: row.querySelector('.catalog-row__title')?.textContent };
})()""")
print("target", json.dumps(target, ensure_ascii=False)[:300])
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(3)
    print("player", json.dumps(cdp.eval("""(() => ({
      open: !document.querySelector('#webplayer-layer')?.hidden,
      source: document.querySelector('#webplayer-source')?.textContent,
      title: document.querySelector('#webplayer-title')?.textContent,
      src: document.querySelector('#webplayer-frame')?.src,
      video: window.LumenDebug.state.catalogItems.find(i => i.title === document.querySelector('#webplayer-title')?.textContent)?.kind,
    }))()"""), ensure_ascii=False)[:800])
    print("shot-player", cdp.shot("39-desktop-youtube-clip-player.png"))
    cdp.eval("document.querySelector('[data-close-sheet=\"webplayer\"]')?.click(); true")
    time.sleep(0.8)

cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
time.sleep(1.5)
print("shot-mobile", cdp.shot("40-mobile-youtube-clips.png"))
target = cdp.eval("""(() => {
  const row = [...document.querySelectorAll('.catalog-row')].find(r => r.querySelector('.catalog-row__source')?.textContent.includes('Клип'));
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, title: row.querySelector('.catalog-row__title')?.textContent };
})()""")
print("mobile-target", json.dumps(target, ensure_ascii=False)[:300])
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(3)
    print("mobile-player", json.dumps(cdp.eval("""(() => ({
      open: !document.querySelector('#webplayer-layer')?.hidden,
      source: document.querySelector('#webplayer-source')?.textContent,
      title: document.querySelector('#webplayer-title')?.textContent,
      src: document.querySelector('#webplayer-frame')?.src,
      stage: document.querySelector('.webplayer-stage')?.getBoundingClientRect().toJSON(),
    }))()"""), ensure_ascii=False)[:800])
    print("shot-mobile-player", cdp.shot("41-mobile-youtube-clip-player.png"))
