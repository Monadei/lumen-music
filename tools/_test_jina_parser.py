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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=20261126.3d"})
time.sleep(5)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:600])

res = cdp.eval("window.LumenDebug.searchYouTubeMusicReader('daft punk').then((items) => ({ count: items.length, sample: items.slice(0,5).map(i => [i.title, i.artist, i.videoId, Boolean(i.cover)]) })).catch((e) => ({ error: String(e) }))")
print("jina-search", json.dumps(res, ensure_ascii=False)[:1200])

# SoundCloud track -> open player -> more -> menu download item
cdp.eval("window.LumenDebug.state.catalogSource='soundcloud'; window.LumenDebug.state.catalogStatus='idle'; window.LumenDebug.fetchCatalog('nujabes'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
print("sc-status", cdp.eval("window.LumenDebug.state.catalogStatus"))
cdp.eval("document.querySelector('.catalog-row')?.click(); true")
time.sleep(3)
print("played", json.dumps(cdp.eval("(() => ({ id: window.LumenDebug.state.currentTrack?.id, external: window.LumenDebug.state.currentTrack?.external, source: window.LumenDebug.state.currentTrack?.source, scId: window.LumenDebug.state.currentTrack?.scId }))()"), ensure_ascii=False)[:400])
cdp.eval("document.querySelector('#player-more')?.click(); true")
time.sleep(1)
print("menu", json.dumps(cdp.eval("(() => ({ open: !document.querySelector('#track-layer')?.hidden, hidden: document.querySelector('#track-menu-download')?.hidden, label: document.querySelector('#track-menu-download-label')?.textContent, trackMenuId: window.LumenDebug.state.trackMenuId }))()"), ensure_ascii=False)[:400])
