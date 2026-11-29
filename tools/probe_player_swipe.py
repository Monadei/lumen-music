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
cdp.call("Network.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True,
})
cdp.call("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 1})
cdp.navigate(f"http://127.0.0.1:8877/?swipe={int(time.time())}", settle=1.8)


def touch_drag(x: int, y: int, dy: int, steps: int = 7, duration: float = 0.14) -> None:
    cdp.call("Input.dispatchTouchEvent", {
        "type": "touchStart",
        "touchPoints": [{"x": x, "y": y, "id": 1}],
    })
    for i in range(1, steps + 1):
        cdp.call("Input.dispatchTouchEvent", {
            "type": "touchMove",
            "touchPoints": [{"x": x, "y": int(y + dy * i / steps), "id": 1}],
        })
        time.sleep(duration / steps)
    cdp.call("Input.dispatchTouchEvent", {
        "type": "touchEnd",
        "touchPoints": [],
    })


# Play something, then open the full-screen player.
cdp.eval("document.querySelector('.album-card[data-album-index]')?.click(); true")
time.sleep(1.2)
print("mini", json.dumps(cdp.eval("""({
  hasTrack: document.querySelector('#app')?.classList.contains('has-track'),
  miniHidden: document.querySelector('#miniplayer')?.getAttribute('aria-hidden'),
  miniDisplay: getComputedStyle(document.querySelector('#miniplayer')).display,
})"""), ensure_ascii=False))
cdp.eval("document.querySelector('#mini-open')?.click(); true")
time.sleep(0.8)
print("opened", json.dumps(cdp.eval("""(() => {
  const sheet = document.querySelector('#player-sheet');
  return {
    open: sheet?.classList.contains('is-open'),
    aria: sheet?.getAttribute('aria-hidden'),
    rect: sheet?.getBoundingClientRect().toJSON(),
    grabber: document.querySelector('.player-grabber')?.getBoundingClientRect().toJSON(),
    art: document.querySelector('#player-art')?.getBoundingClientRect().toJSON(),
    titleRect: document.querySelector('#player-title')?.getBoundingClientRect().toJSON(),
  };
})()"""), ensure_ascii=False, indent=2))
print(cdp.shot("swipe-player-open.png"))

# Drag down from the title area.
title = cdp.eval("document.querySelector('#player-title')?.getBoundingClientRect().toJSON()")
if title:
    touch_drag(195, int(title["top"] + title["height"] / 2), 240)
    time.sleep(0.7)
    print("after-title-drag", json.dumps(cdp.eval("""({
      open: document.querySelector('#player-sheet')?.classList.contains('is-open'),
      aria: document.querySelector('#player-sheet')?.getAttribute('aria-hidden'),
    })"""), ensure_ascii=False))
    print(cdp.shot("swipe-player-closed.png"))

# Re-open and try from the artwork.
cdp.eval("document.querySelector('#mini-open')?.click(); true")
time.sleep(0.7)
art = cdp.eval("document.querySelector('#player-art')?.getBoundingClientRect().toJSON()")
if art:
    touch_drag(int(art["x"] + art["width"] / 2), int(art["y"] + art["height"] / 2), 260)
    time.sleep(0.7)
    print("after-art-drag", json.dumps(cdp.eval("""({
      open: document.querySelector('#player-sheet')?.classList.contains('is-open'),
      aria: document.querySelector('#player-sheet')?.getAttribute('aria-hidden'),
    })"""), ensure_ascii=False))
print("logs", json.dumps(cdp.console()[-8:], ensure_ascii=False, indent=2))
