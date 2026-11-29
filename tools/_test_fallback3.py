from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.ws.settimeout(90)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Page.addScriptToEvaluateOnNewDocument", {
    "source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"
})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=fallback3"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(6)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-5:], ensure_ascii=False)[:700])

print("load", json.dumps(cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]')?.click();
  window.LumenDebug.state.catalogSource = 'youtube';
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  window.LumenDebug.state.catalogStatus = 'idle';
  document.querySelectorAll('[data-catalog-source]').forEach(b => b.classList.toggle('is-active', b.dataset.catalogSource === 'youtube'));
  await window.LumenDebug.fetchCatalog('daft punk');
  return { screen: window.LumenDebug.state.screen, count: window.LumenDebug.state.catalogItems.length, clips: window.LumenDebug.state.catalogItems.filter(i => i.kind === 'video').length };
})()"""), ensure_ascii=False))

target = cdp.eval("""(() => {
  const item = window.LumenDebug.state.catalogItems.find(i => i.videoId === 'a5uQMwRMHcs');
  if (!item) return null;
  const row = document.querySelector(`.catalog-row[data-catalog-id="${CSS.escape(item.trackId || item.id)}"]`);
  if (!row) return { noRow: true, id: item.id, title: item.title };
  row.scrollIntoView({ block: 'center' });
  const rect = (row.querySelector('[data-catalog-play]') || row).getBoundingClientRect();
  return { id: item.id, title: item.title, kind: item.kind, duration: item.duration, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()""")
print("target", json.dumps(target, ensure_ascii=False))
if target and target.get("x"):
    started = time.time()
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    result = cdp.eval("""(async () => {
      const started = performance.now();
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline) {
        if (window.LumenDebug.state.currentId) {
          await new Promise(r => setTimeout(r, 2500));
          return { elapsedMs: Math.round(performance.now() - started), id: window.LumenDebug.state.currentId };
        }
        await new Promise(r => setTimeout(r, 300));
      }
      return { timeout: true, elapsedMs: Math.round(performance.now() - started) };
    })()""")
    print("wait", json.dumps(result), "wall", round(time.time() - started, 1))
    print("playback", json.dumps(cdp.eval("""(() => ({
      id: window.LumenDebug.state.currentId,
      title: window.LumenDebug.state.currentTrack?.title,
      artist: window.LumenDebug.state.currentTrack?.artist,
      source: window.LumenDebug.state.currentTrack?.source,
      kind: window.LumenDebug.state.currentTrack?.kind,
      fullTrackSource: window.LumenDebug.state.currentTrack?.fullTrackSource,
      fullTrackTitle: window.LumenDebug.state.currentTrack?.fullTrackTitle,
      hls: Boolean(window.LumenDebug.state.currentTrack?.hlsUrl),
      src: window.LumenDebug.audio.src.slice(0, 80),
      currentTime: window.LumenDebug.audio.currentTime,
      duration: window.LumenDebug.audio.duration,
      paused: window.LumenDebug.audio.paused,
      readyState: window.LumenDebug.audio.readyState,
      playerOpen: window.LumenDebug.state.playerOpen,
      context: document.querySelector('#player-context')?.textContent,
      album: document.querySelector('#player-album')?.textContent,
      miniArtist: document.querySelector('#mini-artist')?.textContent,
      rowSub: document.querySelector('.catalog-row.is-current .catalog-row__sub')?.textContent?.replace(/\\s+/g, ' ').trim(),
      toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("51-desktop-clip-fallback2.png"))
    cdp.eval("document.querySelector('#player-close')?.click(); true")
    time.sleep(1)

print("badge", json.dumps(cdp.eval("""(() => {
  const b = document.querySelector('[data-catalog-video]');
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { id: b.dataset.catalogVideo, text: b.textContent, x: r.left + r.width / 2, y: r.top + r.height / 2 };
})()"""), ensure_ascii=False))
badge = cdp.eval("""(() => { const b = document.querySelector('[data-catalog-video]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()""")
if badge:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": badge["x"], "y": badge["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": badge["x"], "y": badge["y"], "button": "left", "clickCount": 1})
    time.sleep(2)
    print("webplayer", json.dumps(cdp.eval("""(() => ({
      open: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
      title: document.querySelector('#webplayer-title')?.textContent,
      source: document.querySelector('#webplayer-source')?.textContent,
      findHidden: document.querySelector('#webplayer-find')?.hidden,
      note: document.querySelector('#webplayer-note')?.textContent,
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("52-desktop-webplayer-clip.png"))
    cdp.eval("document.querySelector('[data-close-sheet=\"webplayer\"]')?.click(); true")
    time.sleep(0.5)

print("fake-nomatch", json.dumps(cdp.eval("""(async () => {
  const fake = { title: 'zzzz qqqq not a real song 98765', artist: 'zzzz qqqq', duration: 200, source: 'youtube', videoId: 'nomatch98765', id: 'nomatch98765' };
  const t0 = performance.now();
  const ok = await window.LumenDebug.attachFullTrackAudio(fake);
  return { ms: Math.round(performance.now() - t0), ok, hls: Boolean(fake.hlsUrl), audio: Boolean(fake.audio) };
})()"""), ensure_ascii=False))
