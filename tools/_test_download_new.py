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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=20261126.3c"})
time.sleep(5)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:600])

res = cdp.eval("window.LumenDebug.searchYouTubeMusic('daft punk').then((items) => ({ count: items.length, sample: items.slice(0,4).map(i => [i.title, i.artist, i.duration]) })).catch((e) => ({ error: String(e) }))")
print("yt-search", json.dumps(res, ensure_ascii=False)[:800])

cdp.eval("window.LumenDebug.state.catalogSource='youtube'; window.LumenDebug.fetchCatalog('daft punk'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
print("yt-catalog", json.dumps(cdp.eval("(() => ({ status: window.LumenDebug.state.catalogStatus, count: window.LumenDebug.state.catalogItems.length, rows: document.querySelectorAll('.catalog-row').length, titles: [...document.querySelectorAll('.catalog-row__title')].slice(0,4).map(n => n.textContent), artists: [...document.querySelectorAll('.catalog-row__meta')].slice(0,4).map(n => n.textContent) }))()"), ensure_ascii=False)[:900])

# YouTube row playback opens embed
print("yt-open", json.dumps(cdp.eval("(() => { const row = document.querySelector('.catalog-row'); row?.click(); return true; })()")))
time.sleep(3)
print("yt-player", json.dumps(cdp.eval("(() => ({ open: window.LumenDebug.state.playerOpen, source: window.LumenDebug.state.currentTrack?.source, embed: window.LumenDebug.state.currentTrack?.embed, iframe: document.querySelector('.webplayer-stage iframe')?.src || null }))()"), ensure_ascii=False)[:700])

# SoundCloud download
cdp.eval("window.LumenDebug.state.catalogSource='soundcloud'; window.LumenDebug.state.catalogStatus='idle'; window.LumenDebug.fetchCatalog('nujabes'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
print("sc-status", json.dumps(cdp.eval("(() => ({ status: window.LumenDebug.state.catalogStatus, count: window.LumenDebug.state.catalogItems.length, downloadButtons: document.querySelectorAll('[data-catalog-add]').length, saved: [...document.querySelectorAll('[data-catalog-add] .material-symbols-rounded')].slice(0,3).map(n => n.textContent.trim()) }))()"), ensure_ascii=False)[:600])

target = cdp.eval("(() => { const btn = [...document.querySelectorAll('[data-catalog-add]')].find(b => b.querySelector('.material-symbols-rounded')?.textContent.trim() === 'download'); return btn ? { trackId: btn.dataset.catalogAdd, title: btn.closest('.catalog-row')?.querySelector('.catalog-row__title')?.textContent } : null; })()")
print("sc-target", json.dumps(target, ensure_ascii=False)[:400])
if target:
    before = cdp.eval("window.LumenDebug.state.userTracks.length")
    cdp.eval(f"document.querySelector('[data-catalog-add=\"{target['trackId']}\"]')?.click(); true")
    final = None
    started = time.time()
    for _ in range(180):
        time.sleep(1)
        state = cdp.eval("(() => { const tid = %s; const saved = window.LumenDebug.state.userTracks.find(t => t.storeId === tid); return { downloading: window.LumenDebug.state.catalogDownloads.has(tid), saved: saved ? { id: saved.id, provider: saved.provider, size: saved.audioBlob?.size || 0, format: saved.format, duration: saved.duration, title: saved.title } : null, count: window.LumenDebug.state.userTracks.length }; })()" % json.dumps(target["trackId"]))
        if not state["downloading"] and state["saved"]:
            final = state
            break
        if not state["downloading"] and not state["saved"] and time.time() - started > 12:
            final = state
            break
    print("sc-download", json.dumps(final, ensure_ascii=False)[:800])
    print("sc-row-state", json.dumps(cdp.eval("(() => { const row = document.querySelector('.catalog-row'); return { icon: row?.querySelector('[data-catalog-add] .material-symbols-rounded')?.textContent.trim(), label: row?.querySelector('[data-catalog-add]')?.getAttribute('aria-label') }; })()"), ensure_ascii=False)[:400])
    if final and final.get("saved"):
        offline_saved_id = final["saved"]["id"]
        cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
        time.sleep(1.5)
        # Offline mode: play the saved copy from the library, must use blob and advance.
        cdp.call("Network.enable")
        cdp.call("Network.emulateNetworkConditions", {"offline": True, "latency": 0, "downloadThroughput": 0, "uploadThroughput": 0})
        cdp.eval(f"document.querySelector('[data-track-id=\"{offline_saved_id}\"]')?.click(); true")
        time.sleep(3)
        print("offline-play", json.dumps(cdp.eval("(() => ({ paused: window.LumenDebug.audio.paused, src: window.LumenDebug.audio.src.slice(0, 24), current: window.LumenDebug.audio.currentTime, duration: window.LumenDebug.audio.duration, source: window.LumenDebug.state.currentTrack?.source, provider: window.LumenDebug.state.currentTrack?.provider, id: window.LumenDebug.state.currentTrack?.id, screen: window.LumenDebug.state.screen }))()"), ensure_ascii=False)[:700])
        time.sleep(2)
        print("offline-advance", json.dumps(cdp.eval("(() => ({ current: window.LumenDebug.audio.currentTime, paused: window.LumenDebug.audio.paused }))()"), ensure_ascii=False)[:300])
        cdp.call("Network.emulateNetworkConditions", {"offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})
