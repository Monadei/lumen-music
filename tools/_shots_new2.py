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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?shots=20261126.3h"})
time.sleep(5)

# Mobile catalog, YouTube Music with a real query.
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('[data-catalog-source=\"youtube\"]')?.click(); true")
for _ in range(30):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("(() => { const input = document.querySelector('#catalog-search'); input.value = 'daft punk'; document.querySelector('#catalog-search-form').requestSubmit(); return true; })()")
for _ in range(40):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("document.querySelector('#catalog-scroll')?.scrollTo({top: 0}); true")
time.sleep(1)
print("yt-mobile", json.dumps(cdp.eval("""(() => ({
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  icon: document.querySelector('[data-catalog-source="youtube"] .material-symbols-rounded')?.textContent,
  badgeIcon: document.querySelector('.catalog-row__source .material-symbols-rounded')?.textContent,
  first: document.querySelector('.catalog-row__title')?.textContent,
  artist: document.querySelector('.catalog-row__artist')?.textContent,
}))()"""), ensure_ascii=False)[:700])
print("shot-yt", cdp.shot("34-mobile-catalog-youtube.png"))

# SoundCloud external -> player -> menu with download entry.
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
for _ in range(40):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("document.querySelector('#catalog-scroll')?.scrollTo({top: 0}); true")
time.sleep(0.6)
target = cdp.eval("""(() => {
  const row = [...document.querySelectorAll('.catalog-row')].find(r => r.querySelector('.catalog-row__add .material-symbols-rounded')?.textContent.trim() === 'download');
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, title: row.querySelector('.catalog-row__title')?.textContent };
})()""")
print("sc-target", json.dumps(target, ensure_ascii=False)[:400])
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(4)
    cdp.eval("document.querySelector('#mini-open')?.click(); true")
    time.sleep(1)
    cdp.eval("document.querySelector('#player-more')?.click(); true")
    time.sleep(1)
    print("menu", json.dumps(cdp.eval("(() => ({ current: window.LumenDebug.state.currentTrack?.title, hidden: document.querySelector('#track-menu-download')?.hidden, label: document.querySelector('#track-menu-download-label')?.textContent }))()"), ensure_ascii=False)[:400])
    print("shot-menu", cdp.shot("35-mobile-track-menu-download.png"))
    cdp.eval("document.querySelector('#track-menu-close')?.click(); true")
    time.sleep(0.8)
    cdp.eval("document.querySelector('#player-close')?.click(); true")
    time.sleep(0.8)

# Library -> saved offline SoundCloud -> full player.
cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(1.2)
saved = cdp.eval("""(() => {
  const row = [...document.querySelectorAll('.track-row[data-track-id]')].find(r => r.textContent.includes('скачано офлайн') || r.textContent.includes('офлайн'));
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, id: row.dataset.trackId, text: row.innerText.slice(0, 120) };
})()""")
print("saved", json.dumps(saved, ensure_ascii=False)[:500])
if saved:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": saved["x"], "y": saved["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": saved["x"], "y": saved["y"], "button": "left", "clickCount": 1})
    time.sleep(3)
    cdp.eval("document.querySelector('#mini-open')?.click(); true")
    time.sleep(1.5)
    print("player", json.dumps(cdp.eval("(() => ({ open: window.LumenDebug.state.playerOpen, title: document.querySelector('#player-title')?.textContent, source: window.LumenDebug.state.currentTrack?.source, provider: window.LumenDebug.state.currentTrack?.provider, playing: !window.LumenDebug.audio.paused, current: window.LumenDebug.audio.currentTime }))()"), ensure_ascii=False)[:500])
    print("shot-player", cdp.shot("36-mobile-player-offline.png"))
