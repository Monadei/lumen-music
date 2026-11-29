from __future__ import annotations
import json, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9333)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
print("before", cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  selected: document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset || null,
})""", await_promise=True))
cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('[data-logo-preset=\"wave\"]')?.click(); true")
time.sleep(4)
for attempt in range(5):
    try:
        cdp2 = CDP(9333)
        cdp2.call("Runtime.enable")
        print("after", cdp2.eval("""({
          screen: document.querySelector('.screen.is-active')?.dataset.screen,
          selected: document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset || null,
          toast: document.querySelector('#toast')?.innerText,
        })""", await_promise=True))
        break
    except Exception as error:
        print("reconnect", attempt, repr(error)[:120])
        time.sleep(1.5)
