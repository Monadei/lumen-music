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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=fallback1"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(6)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:900])

print("load", cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]')?.click();
  window.LumenDebug.state.catalogSource = 'youtube';
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  window.LumenDebug.state.catalogStatus = 'idle';
  document.querySelectorAll('[data-catalog-source]').forEach(b => b.classList.toggle('is-active', b.dataset.catalogSource === 'youtube'));
  await window.LumenDebug.fetchCatalog('daft punk');
  return { count: window.LumenDebug.state.catalogItems.length, clips: window.LumenDebug.state.catalogItems.filter(i => i.kind === 'video').length };
})()"""))

target = cdp.eval("""(() => {
  const item = window.LumenDebug.state.catalogItems.find(i => i.videoId === 'FGBhQbmPwH8');
  if (!item) return null;
  const row = document.querySelector(`.catalog-row[data-catalog-id="${CSS.escape(item.trackId || item.id)}"]`);
  if (!row) return { noRow: true, id: item.id, title: item.title };
  row.scrollIntoView({ block: 'center' });
  const rect = (row.querySelector('[data-catalog-play]') || row).getBoundingClientRect();
  return { id: item.id, title: item.title, artist: item.artist, duration: item.duration, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()""")
print("target", json.dumps(target, ensure_ascii=False))
if target and not target.get("noRow"):
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(12)
    print("playback", json.dumps(cdp.eval("""(() => ({
      id: window.LumenDebug.state.currentId,
      title: window.LumenDebug.state.currentTrack?.title,
      source: window.LumenDebug.state.currentTrack?.source,
      fullTrackSource: window.LumenDebug.state.currentTrack?.fullTrackSource,
      fullTrackTitle: window.LumenDebug.state.currentTrack?.fullTrackTitle,
      hls: Boolean(window.LumenDebug.state.currentTrack?.hlsUrl),
      audio: Boolean(window.LumenDebug.state.currentTrack?.audio),
      src: window.LumenDebug.audio.src,
      currentTime: window.LumenDebug.audio.currentTime,
      duration: window.LumenDebug.audio.duration,
      paused: window.LumenDebug.audio.paused,
      readyState: window.LumenDebug.audio.readyState,
      playerOpen: window.LumenDebug.state.playerOpen,
      context: document.querySelector('#player-context')?.textContent,
      album: document.querySelector('#player-album')?.textContent,
      toast: document.querySelector('.toast')?.textContent,
      rowMeta: (() => { const r = document.querySelector('.catalog-row.is-current .catalog-row__sub'); return r ? r.textContent.replace(/\\s+/g, ' ').trim() : null; })(),
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("47-desktop-youtube-fallback.png"))
    cdp.eval("document.querySelector('#player-close')?.click(); true")
    time.sleep(1)

print("clip badge", cdp.eval("""(() => {
  const badge = document.querySelector('[data-catalog-video]');
  if (!badge) return null;
  const rect = badge.getBoundingClientRect();
  return { id: badge.dataset.catalogVideo, text: badge.textContent, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()"""))
badge = cdp.eval("""(() => {
  const b = document.querySelector('[data-catalog-video]');
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
})()""")
if badge:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": badge["x"], "y": badge["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": badge["x"], "y": badge["y"], "button": "left", "clickCount": 1})
    time.sleep(3)
    print("webplayer", json.dumps(cdp.eval("""(() => ({
      open: !document.querySelector('#webplayer-layer')?.hidden,
      title: document.querySelector('#webplayer-title')?.textContent,
      source: document.querySelector('#webplayer-source')?.textContent,
      findHidden: document.querySelector('#webplayer-find')?.hidden,
      findText: document.querySelector('#webplayer-find')?.textContent,
      note: document.querySelector('#webplayer-note')?.textContent,
      src: document.querySelector('#webplayer-frame')?.src,
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("48-desktop-webplayer-find.png"))
    cdp.eval("document.querySelector('#webplayer-find')?.click(); true")
    time.sleep(10)
    print("after find", json.dumps(cdp.eval("""(() => ({
      screen: window.LumenDebug.state.screen,
      source: window.LumenDebug.state.catalogSource,
      query: window.LumenDebug.state.catalogQuery,
      status: window.LumenDebug.state.catalogStatus,
      count: window.LumenDebug.state.catalogItems.length,
      input: document.querySelector('#catalog-search')?.value,
      webplayerOpen: !document.querySelector('#webplayer-layer')?.hidden,
      rows: [...document.querySelectorAll('.catalog-row')].slice(0, 4).map(r => r.querySelector('.catalog-row__title')?.textContent),
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("49-desktop-soundcloud-find.png"))
