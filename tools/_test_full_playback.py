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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=fullplay1"})
time.sleep(4)
cdp.eval("navigator.serviceWorker?.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => caches.keys()).then(keys => Promise.all(keys.map(k => caches.delete(k)))).then(() => true)")
cdp.call("Page.reload", {"ignoreCache": True})
time.sleep(6)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-5:], ensure_ascii=False)[:700])


def load(source: str, query: str):
    cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
    time.sleep(0.8)
    cdp.eval(f"""(() => {{
      window.LumenDebug.state.catalogSource = {json.dumps(source)};
      window.LumenDebug.state.catalogLimit = 50;
      window.LumenDebug.state.catalogCache.clear();
      window.LumenDebug.state.catalogStatus = 'idle';
      document.querySelectorAll('[data-catalog-source]').forEach(b => b.classList.toggle('is-active', b.dataset.catalogSource === {json.dumps(source)}));
      return true;
    }})()""")
    cdp.eval(f"window.LumenDebug.fetchCatalog({json.dumps(query)})")
    time.sleep(1.5)


def click_item(predicate: str):
    target = cdp.eval(f"""(() => {{
      const items = window.LumenDebug.state.catalogItems;
      const item = items.find((i) => {predicate});
      if (!item) return null;
      const row = document.querySelector(`.catalog-row[data-catalog-id="${{CSS.escape(item.id)}}"]`);
      if (!row) return {{ id: item.id, title: item.title, noRow: true }};
      row.scrollIntoView({{ block: 'center' }});
      const rect = (row.querySelector('[data-catalog-play]') || row).getBoundingClientRect();
      return {{ id: item.id, title: item.title, source: item.source, duration: item.duration, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }};
    }})()""")
    if not target or target.get("noRow"):
        print("target", json.dumps(target, ensure_ascii=False))
        return target
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    return target


def playback_state():
    return cdp.eval("""(() => ({
      id: window.LumenDebug.state.currentId,
      title: window.LumenDebug.state.currentTrack?.title,
      artist: window.LumenDebug.state.currentTrack?.artist,
      source: window.LumenDebug.state.currentTrack?.source,
      src: (document.querySelector('audio') || window.LumenDebug.audio)?.src,
      currentTime: window.LumenDebug.audio.currentTime,
      duration: window.LumenDebug.audio.duration,
      paused: window.LumenDebug.audio.paused,
      readyState: window.LumenDebug.audio.readyState,
      playerOpen: window.LumenDebug.state.playerOpen,
      playerTitle: document.querySelector('#player-title')?.textContent,
      playerArtist: document.querySelector('#player-artist')?.textContent,
      playerSource: document.querySelector('#player-source')?.textContent,
    }))()""")


print("\n=== SOUNDCLOUD ===")
load("soundcloud", "daft punk")
print("count", cdp.eval("window.LumenDebug.state.catalogItems.length"))
target = click_item("i.source === 'soundcloud' && Number(i.duration) > 90")
print("target", json.dumps(target, ensure_ascii=False))
time.sleep(9)
print("state", json.dumps(playback_state(), ensure_ascii=False))
cdp.eval("window.LumenDebug.audio.currentTime = 0; window.LumenDebug.audio.play().catch(() => {}); true")
time.sleep(4)
print("after4s", json.dumps(playback_state(), ensure_ascii=False))
print("shot", cdp.shot("44-desktop-soundcloud-full.png"))
cdp.eval("document.querySelector('#main-play')?.click(); true")

print("\n=== AUDIUS ===")
load("audius", "daft punk")
print("count", cdp.eval("window.LumenDebug.state.catalogItems.length"))
target = click_item("i.source === 'audius' && Number(i.duration) > 90")
print("target", json.dumps(target, ensure_ascii=False))
time.sleep(8)
print("state", json.dumps(playback_state(), ensure_ascii=False))
cdp.eval("window.LumenDebug.audio.currentTime = 0; window.LumenDebug.audio.play().catch(() => {}); true")
time.sleep(4)
print("after4s", json.dumps(playback_state(), ensure_ascii=False))
print("shot", cdp.shot("45-desktop-audius-full.png"))
cdp.eval("document.querySelector('#main-play')?.click(); true")

print("\n=== YOUTUBE ===")
load("youtube", "daft punk")
print("count", cdp.eval("window.LumenDebug.state.catalogItems.length"))
target = click_item("i.source === 'youtube' && i.kind === 'video'")
print("target", json.dumps(target, ensure_ascii=False))
time.sleep(4)
print("state", json.dumps(cdp.eval("""(() => ({
  webplayer: !document.querySelector('#webplayer-layer')?.hidden,
  source: document.querySelector('#webplayer-source')?.textContent,
  title: document.querySelector('#webplayer-title')?.textContent,
  note: document.querySelector('#webplayer-note')?.textContent,
  frame: document.querySelector('#webplayer-frame')?.src,
}))()"""), ensure_ascii=False))
print("shot", cdp.shot("46-desktop-youtube-unavailable.png"))
