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
cdp.call("Page.addScriptToEvaluateOnNewDocument", {"source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?shots=20261126.3i"})
time.sleep(5)

print("saved", json.dumps(cdp.eval("window.LumenDebug.state.userTracks.filter(t => t.provider === 'soundcloud').map(t => ({ id: t.id, title: t.title, size: t.size }))"), ensure_ascii=False)[:800])
cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(1.2)
print("rows", json.dumps(cdp.eval("[...document.querySelectorAll('.track-row[data-track-id]')].slice(0,6).map(r => ({ id: r.dataset.trackId, text: r.innerText.replace(/\\s+/g, ' ').slice(0, 100) }))"), ensure_ascii=False)[:1200])

target = cdp.eval("""(() => {
  const saved = window.LumenDebug.state.userTracks.find(t => t.provider === 'soundcloud');
  if (!saved) return null;
  const row = document.querySelector(`[data-track-id="${saved.id}"]`);
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, id: saved.id, title: saved.title };
})()""")
print("target", json.dumps(target, ensure_ascii=False)[:400])
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(3)
    print("after-click", json.dumps(cdp.eval("(() => ({ playerOpen: window.LumenDebug.state.playerOpen, current: window.LumenDebug.state.currentTrack?.title, paused: window.LumenDebug.audio.paused, currentTime: window.LumenDebug.audio.currentTime }))()"), ensure_ascii=False)[:400])
    if not cdp.eval("window.LumenDebug.state.playerOpen"):
        cdp.eval("document.querySelector('#mini-open')?.click(); true")
        time.sleep(1.5)
    print("player", json.dumps(cdp.eval("(() => ({ open: window.LumenDebug.state.playerOpen, title: document.querySelector('#player-title')?.textContent, subtitle: document.querySelector('#player-artist')?.textContent, source: window.LumenDebug.state.currentTrack?.source, provider: window.LumenDebug.state.currentTrack?.provider, format: document.querySelector('#player-format')?.textContent }))()"), ensure_ascii=False)[:500])
    print("shot", cdp.shot("36-mobile-player-offline.png"))
