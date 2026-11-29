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
cdp.call(
    "Page.addScriptToEvaluateOnNewDocument",
    {"source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"},
)
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=20261126.3e"})
time.sleep(5)

# Ensure catalog screen visible and SoundCloud loaded.
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(1)
cdp.eval("window.LumenDebug.state.catalogSource='soundcloud'; window.LumenDebug.state.catalogStatus='idle'; window.LumenDebug.fetchCatalog('nujabes'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break

target = cdp.eval("""(() => {
  const rows = [...document.querySelectorAll('.catalog-row')];
  const row = rows.find(r => r.querySelector('.catalog-row__title')?.textContent.includes('Aruarian') === false && r.querySelector('.catalog-row__add .material-symbols-rounded')?.textContent.trim() === 'download');
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, title: row.querySelector('.catalog-row__title')?.textContent, id: row.dataset.catalogId };
})()""")
print("target", json.dumps(target, ensure_ascii=False)[:500])
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    for _ in range(20):
        time.sleep(1)
        state = cdp.eval("(() => ({ paused: window.LumenDebug.audio.paused, current: window.LumenDebug.audio.currentTime, src: window.LumenDebug.audio.src.slice(0, 60), track: window.LumenDebug.state.currentTrack?.title, source: window.LumenDebug.state.currentTrack?.source, hls: Boolean(window.LumenDebug.state.currentTrack?.hlsUrl), resolving: window.LumenDebug.state.soundcloudResolving }))()")
        if state["current"] > 0.5:
            break
    print("play", json.dumps(state, ensure_ascii=False)[:700])

    cdp.eval("document.querySelector('#player-more')?.click(); true")
    time.sleep(1)
    print("menu", json.dumps(cdp.eval("(() => ({ hidden: document.querySelector('#track-menu-download')?.hidden, disabled: document.querySelector('#track-menu-download')?.disabled, label: document.querySelector('#track-menu-download-label')?.textContent, info: document.querySelector('#track-menu-info')?.textContent }))()"), ensure_ascii=False)[:500])
    cdp.eval("document.querySelector('#track-menu-download')?.click(); true")
    started = time.time()
    saved = None
    for _ in range(180):
        time.sleep(1)
        saved = cdp.eval("(() => { const t = window.LumenDebug.state.currentTrack; const rec = window.LumenDebug.state.userTracks.find(x => x.provider === 'soundcloud' && x.title === t?.title); return rec ? { id: rec.id, size: rec.audioBlob?.size || 0, format: rec.format, duration: rec.duration } : null; })()")
        if saved:
            break
        if time.time() - started > 20 and not cdp.eval("window.LumenDebug.state.catalogDownloads.size"):
            break
    print("menu-download", json.dumps(saved, ensure_ascii=False)[:500])
