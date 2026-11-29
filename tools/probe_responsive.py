from __future__ import annotations
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1024, "height": 768, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?resp={int(time.time())}", settle=1.6)
print("1024", json.dumps(cdp.eval("""({
  grid: getComputedStyle(document.querySelector('#app')).gridTemplateColumns,
  scrollbar: getComputedStyle(document.querySelector('#home-scroll')).scrollbarWidth,
  overflow: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
  quickCols: getComputedStyle(document.querySelector('#home-quick')).gridTemplateColumns,
  player: document.querySelector('#player-sheet')?.getBoundingClientRect().toJSON(),
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
})"""), ensure_ascii=False, indent=2))
print(cdp.shot("resp-1024.png"))

cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
cdp.navigate(f"http://127.0.0.1:8877/?respm={int(time.time())}", settle=1.6)
print("390", json.dumps(cdp.eval("""({
  overflow: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
  scrollbar: getComputedStyle(document.querySelector('#home-scroll')).scrollbarWidth,
  head: getComputedStyle(document.querySelector('.app-head')).position,
  headTop: document.querySelector('.app-head')?.getBoundingClientRect().top,
})"""), ensure_ascii=False, indent=2))
# Scroll greeting under the sticky head.
cdp.eval("document.querySelector('#home-scroll').scrollTop = 260; true")
time.sleep(0.5)
print("sticky", json.dumps(cdp.eval("""({
  headTop: document.querySelector('.app-head')?.getBoundingClientRect().top,
  headRect: document.querySelector('.app-head')?.getBoundingClientRect().toJSON(),
  firstText: document.elementFromPoint(195, 22)?.closest('.app-head') ? 'head' : document.elementFromPoint(195, 22)?.className,
})"""), ensure_ascii=False))
print(cdp.shot("resp-390-scrolled.png"))
print("logs", json.dumps(cdp.console()[-10:], ensure_ascii=False, indent=2))
