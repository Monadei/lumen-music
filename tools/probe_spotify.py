from __future__ import annotations
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP


def shot(name: str):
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
cdp.navigate(f"http://127.0.0.1:8877/?parity={int(time.time())}", settle=2.0)
print("desktop-empty", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  backGlyph: Math.round(document.querySelector('#desktop-back .material-symbols-rounded')?.getBoundingClientRect().width || 0),
  backDisabled: document.querySelector('#desktop-back')?.disabled,
  forwardDisabled: document.querySelector('#desktop-forward')?.disabled,
  quick: document.querySelectorAll('.quick-tile').length,
  chips: [...document.querySelectorAll('.home-chip')].map(c => c.innerText),
  sidebarRows: document.querySelectorAll('#sidebar-playlists .rail-item').length,
  playerPointer: getComputedStyle(document.querySelector('#player-sheet')).pointerEvents,
  miniplayer: getComputedStyle(document.querySelector('#miniplayer')).display,
  grid: getComputedStyle(document.querySelector('#app')).gridTemplateColumns,
  bodyScroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
})"""), ensure_ascii=False, indent=2))
print(shot("parity-desktop-empty.png"))

# Filter chips.
cdp.eval("document.querySelector('[data-home-filter=\"playlists\"]').click(); true")
time.sleep(0.4)
print("filter", json.dumps(cdp.eval("""({
  active: document.querySelector('.home-chip.is-active')?.dataset.homeFilter,
  history: document.querySelector('#history-section')?.classList.contains('is-filtered-out'),
  playlists: document.querySelector('#home-playlists-section')?.classList.contains('is-filtered-out'),
  recent: document.querySelector('#recent-section')?.classList.contains('is-filtered-out'),
  radio: document.querySelector('.radio-card')?.classList.contains('is-filtered-out'),
})"""), ensure_ascii=False))
print(shot("parity-desktop-filter.png"))
cdp.eval("document.querySelector('[data-home-filter=\"all\"]').click(); true")

# Play from the recently played rail, then exercise desktop player controls.
cdp.eval("document.querySelector('.album-card[data-album-index]')?.click(); true")
time.sleep(1.4)
print("desktop-playing", json.dumps(cdp.eval("""({
  hasTrack: document.querySelector('#app')?.classList.contains('has-track'),
  title: document.querySelector('#player-title')?.innerText,
  empty: getComputedStyle(document.querySelector('#player-empty')).display,
  content: getComputedStyle(document.querySelector('.player-content')).visibility,
  playRect: document.querySelector('.transport__play')?.getBoundingClientRect().toJSON(),
  volumeRect: document.querySelector('#volume')?.getBoundingClientRect().toJSON(),
})"""), ensure_ascii=False, indent=2))
print(shot("parity-desktop-playing.png"))

# Back / forward.
cdp.eval("document.querySelector('#desktop-settings')?.click(); true")
time.sleep(0.5)
cdp.eval("document.querySelector('#desktop-back')?.click(); true")
time.sleep(0.6)
print("history", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  backDisabled: document.querySelector('#desktop-back')?.disabled,
  forwardDisabled: document.querySelector('#desktop-forward')?.disabled,
})"""), ensure_ascii=False))
cdp.eval("document.querySelector('#desktop-forward')?.click(); true")
time.sleep(0.5)
print("forward", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
})"""), ensure_ascii=False))

# Phone.
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True,
})
cdp.navigate(f"http://127.0.0.1:8877/?paritym={int(time.time())}", settle=1.8)
print("mobile-empty", json.dumps(cdp.eval("""({
  cols: getComputedStyle(document.querySelector('#home-quick')).gridTemplateColumns,
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
  tabs: [...document.querySelectorAll('.tab')].map(t => t.innerText.trim()),
  mini: getComputedStyle(document.querySelector('#miniplayer')).display,
  moodWrap: getComputedStyle(document.querySelector('.radio-moods')).flexWrap,
  moodOverflow: document.querySelector('.radio-moods')?.scrollWidth - document.querySelector('.radio-moods')?.clientWidth,
  bodyScroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
})"""), ensure_ascii=False, indent=2))
print(shot("parity-mobile-empty.png"))

cdp.eval("document.querySelector('.album-card[data-album-index]')?.click(); true")
time.sleep(1.4)
print("mobile-playing", json.dumps(cdp.eval("""({
  hasTrack: document.querySelector('#app')?.classList.contains('has-track'),
  mini: document.querySelector('#miniplayer')?.className,
  miniRect: document.querySelector('#miniplayer')?.getBoundingClientRect().toJSON(),
  dockTop: document.querySelector('.tabbar')?.getBoundingClientRect().top,
  title: document.querySelector('#mini-title')?.innerText,
})"""), ensure_ascii=False, indent=2))
print(shot("parity-mobile-playing.png"))

print("logs", json.dumps(cdp.console()[-12:], ensure_ascii=False, indent=2))
