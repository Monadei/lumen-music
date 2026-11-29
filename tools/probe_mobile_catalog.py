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
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
cdp.navigate(f"http://127.0.0.1:8877/?mcat={int(time.time())}", settle=1.6)
cdp.eval("document.querySelector('.tabbar [data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.8)
print("catalog", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  sources: [...document.querySelectorAll('[data-catalog-source]')].map(b => ({id:b.dataset.catalogSource, active:b.classList.contains('is-active'), rect:b.getBoundingClientRect().toJSON(), shadow:getComputedStyle(b).boxShadow, outline:getComputedStyle(b).outline, filter:getComputedStyle(b).filter})),
  cols: getComputedStyle(document.querySelector('.catalog-sources')).gridTemplateColumns,
  bodyScroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
})"""), ensure_ascii=False, indent=2))
print(cdp.shot("parity-mobile-catalog.png"))

# Library tab structure
cdp.eval("document.querySelector('.tabbar [data-goto=\"library\"]')?.click(); true")
time.sleep(0.6)
print(cdp.shot("parity-mobile-library.png"))
print("library", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
  heading: document.querySelector('.screen.is-active .screen-heading')?.innerText.replace(/\\n/g,' | '),
})"""), ensure_ascii=False))
print("logs", json.dumps(cdp.console()[-10:], ensure_ascii=False, indent=2))
