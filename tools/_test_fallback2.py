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

# Current page should still have the app loaded.
print("close player", cdp.eval("document.querySelector('#player-close')?.click(); true"))
time.sleep(1)
print("switch", cdp.eval("""(async () => {
  window.LumenDebug.state.catalogSource = 'youtube';
  window.LumenDebug.state.catalogLimit = 50;
  window.LumenDebug.state.catalogCache.clear();
  window.LumenDebug.fetchCatalog('daft punk');
  return true;
})()"""))
time.sleep(2)

# Click the Instant Crush CLIP row and wait until audio starts.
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
      const deadline = Date.now() + 22000;
      while (Date.now() < deadline) {
        if (window.LumenDebug.state.currentId) {
          await new Promise(r => setTimeout(r, 2500));
          return { elapsed: 22000 - (deadline - Date.now()) };
        }
        await new Promise(r => setTimeout(r, 400));
      }
      return { timeout: true };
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
      toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
    }))()"""), ensure_ascii=False))
    print("shot", cdp.shot("50-desktop-clip-fallback.png"))

print("fake-nomatch", json.dumps(cdp.eval("""(async () => {
  const fake = { title: 'zzzz qqqq not a real song 98765', artist: 'zzzz qqqq', duration: 200, source: 'youtube', videoId: 'nomatch98765', id: 'nomatch98765' };
  const t0 = performance.now();
  const ok = await window.LumenDebug.attachFullTrackAudio(fake);
  return { ms: Math.round(performance.now() - t0), ok, hls: Boolean(fake.hlsUrl), audio: Boolean(fake.audio) };
})()"""), ensure_ascii=False))
