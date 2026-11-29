from __future__ import annotations
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP


def shot(name):
    data = cdp.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
    path = ROOT / "_screens" / name
    path.write_bytes(__import__("base64").b64decode(data["data"]))
    return str(path)


cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False,
})
cdp.navigate(f"http://127.0.0.1:8877/?spotify={int(time.time())}", settle=2.2)
print(shot("desk-spotify-empty.png"))
print(json.dumps(cdp.eval("""({
  quick: [...document.querySelectorAll('.quick-tile')].map(t => t.innerText.replace(/\\n/g,' | ')),
  search: !!document.querySelector('#desktop-search'),
  grid: getComputedStyle(document.querySelector('#app')).gridTemplateColumns,
  sheet: getComputedStyle(document.querySelector('#player-sheet')).display,
  empty: getComputedStyle(document.querySelector('#player-empty')).display,
  rows: document.querySelectorAll('.quick-tile').length,
})"""), ensure_ascii=False, indent=2))

cdp.eval("document.querySelector('.track-row[data-track-id]')?.click(); true")
time.sleep(1.2)
print(shot("desk-spotify-playing.png"))

# Mobile check: the new search bar and quick tiles must stay compact.
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True,
})
cdp.navigate(f"http://127.0.0.1:8877/?spotifym={int(time.time())}", settle=1.8)
print(shot("mobile-spotify.png"))
print(json.dumps(cdp.eval("""({
  search: getComputedStyle(document.querySelector('#desktop-search-form')).display,
  quickCols: getComputedStyle(document.querySelector('#home-quick')).gridTemplateColumns,
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
  quick: [...document.querySelectorAll('.quick-tile')].map(t => t.innerText.replace(/\\n/g,' | ')),
})"""), ensure_ascii=False, indent=2))
print(json.dumps(cdp.console(), ensure_ascii=False, indent=2))
