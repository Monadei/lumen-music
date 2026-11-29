from __future__ import annotations
import sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False,
})
cdp.navigate(f"http://127.0.0.1:8877/?desk2={int(time.time())}", settle=2.2)
cdp.eval("document.querySelector('.track-row[data-track-id]')?.click(); true")
time.sleep(1.2)
print(cdp.shot("desk-home-playing.png"))
print(cdp.eval("""({
  hasTrack: document.querySelector('#app').classList.contains('has-track'),
  grid: getComputedStyle(document.querySelector('#app')).gridTemplateColumns,
  sheetDisplay: getComputedStyle(document.querySelector('#player-sheet')).display,
  sheetRect: document.querySelector('#player-sheet').getBoundingClientRect().toJSON(),
  emptyDisplay: getComputedStyle(document.querySelector('#player-empty')).display,
  title: document.querySelector('#player-title')?.textContent,
  art: document.querySelector('#player-art img')?.src,
})"""))
