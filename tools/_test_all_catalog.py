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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=allcat1"})
time.sleep(3)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(5)
print("loaded", cdp.eval("Boolean(window.LumenDebug && window.LumenProxyBase)"))

print("catalog", json.dumps(cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]').click();
  window.LumenDebug.state.catalogSource = 'all';
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  window.LumenDebug.state.catalogStatus = 'idle';
  window.LumenDebug.state.catalogQuery = 'daft punk';
  const t0 = performance.now();
  await window.LumenDebug.fetchCatalog('daft punk');
  const items = window.LumenDebug.state.catalogItems;
  return {
    ms: Math.round(performance.now() - t0),
    status: window.LumenDebug.state.catalogStatus,
    count: items.length,
    bySource: items.reduce((acc, item) => { acc[item.source] = (acc[item.source] || 0) + 1; return acc; }, {}),
    sample: items.slice(0, 8).map(i => ({ source: i.source, title: i.title, artist: i.artist, duration: i.duration })),
  };
})()"""), ensure_ascii=False, indent=2))
print("shot", cdp.shot("55-desktop-all-catalog.png"))

target = cdp.eval("""(() => {
  const item = window.LumenDebug.state.catalogItems.find(i => i.source === 'soundcloud' && i.scId);
  if (!item) return null;
  const row = document.querySelector('.catalog-row[data-catalog-id="' + item.id + '"]');
  if (!row) return { noRow: true, id: item.id, title: item.title };
  row.scrollIntoView({ block: 'center' });
  const rect = (row.querySelector('[data-catalog-play]') || row).getBoundingClientRect();
  return { id: item.id, title: item.title, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()""")
print("target", json.dumps(target, ensure_ascii=False))
if target and target.get("x"):
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    print("wait", cdp.eval("""(async () => {
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline) {
        const a = window.LumenDebug.audio;
        if (window.LumenDebug.state.currentId && (a.currentTime > 0 || a.readyState >= 2)) {
          await new Promise(r => setTimeout(r, 1500));
          return { ok: true, id: window.LumenDebug.state.currentId };
        }
        await new Promise(r => setTimeout(r, 300));
      }
      return { ok: false, id: window.LumenDebug.state.currentId };
    })()"""))
    print("playback", json.dumps(cdp.eval("""(() => ({
      id: window.LumenDebug.state.currentId,
      title: window.LumenDebug.state.currentTrack?.title,
      source: window.LumenDebug.state.currentTrack?.source,
      fullSource: window.LumenDebug.state.currentTrack?.fullTrackSource,
      hls: Boolean(window.LumenDebug.state.currentTrack?.hlsUrl),
      currentTime: window.LumenDebug.audio.currentTime,
      duration: window.LumenDebug.audio.duration,
      paused: window.LumenDebug.audio.paused,
      readyState: window.LumenDebug.audio.readyState,
      context: document.querySelector('#player-context')?.textContent,
      album: document.querySelector('#player-album')?.textContent,
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("56-desktop-all-play.png"))
