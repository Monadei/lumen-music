"""Verify the real mini-player dock and toast clearance."""
from __future__ import annotations

import json
import sys
import time

from ui_test import CDP


def main() -> int:
    cdp = CDP()
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Log.enable")
    cdp.call("Network.enable")
    cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 412, "height": 915, "deviceScaleFactor": 2,
        "mobile": True, "screenWidth": 412, "screenHeight": 915,
    })
    cdp.navigate(f"http://127.0.0.1:8877/?mini={int(time.time())}", settle=1.8)

    result = {"start": cdp.eval("document.querySelector('.screen.is-active')?.dataset.screen")}
    cdp.eval("document.querySelector('#resume-card').click(); true")
    time.sleep(1.5)
    result["playing"] = cdp.eval("""({
      hasTrack: document.querySelector('#app').classList.contains('has-track'),
      playerOpen: document.querySelector('#player-sheet').classList.contains('is-open'),
      title: document.querySelector('#player-title')?.textContent,
      current: document.querySelector('#current-time')?.textContent,
      miniVisible: document.querySelector('#miniplayer').classList.contains('is-visible'),
    })""")
    cdp.eval("document.querySelector('#player-close').click(); true")
    time.sleep(0.8)
    result["dock"] = cdp.eval("""(() => {
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const miniEl = document.querySelector('#miniplayer');
      const mini = miniEl.getBoundingClientRect();
      return {
        hasTrack: document.querySelector('#app').classList.contains('has-track'),
        miniVisible: miniEl.classList.contains('is-visible'),
        mainBottom: Math.round(main.bottom),
        mini: [Math.round(mini.top), Math.round(mini.bottom)],
        navTop: Math.round(nav.top),
        gapAboveMini: Math.round(mini.top - main.bottom),
        gapMiniToNav: Math.round(nav.top - mini.bottom),
        title: document.querySelector('#mini-title')?.textContent,
      };
    })()""")
    result["mini_shot"] = cdp.shot("61-miniplayer.png")

    cdp.eval("document.querySelector('.tab[data-goto=\"settings\"]').click(); true")
    time.sleep(0.8)
    cdp.eval("document.querySelector('#settings-scroll').scrollTop = document.querySelector('#settings-scroll').scrollHeight; true")
    time.sleep(0.2)
    result["settings_with_track"] = cdp.eval("""(() => {
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const mini = document.querySelector('#miniplayer').getBoundingClientRect();
      const last = document.querySelector('#settings-scroll').lastElementChild?.getBoundingClientRect();
      return {
        mainBottom: Math.round(main.bottom),
        miniTop: Math.round(mini.top),
        navTop: Math.round(nav.top),
        lastBottom: last ? Math.round(last.bottom) : null,
        contentClearsDock: last ? last.bottom <= main.bottom + 1 : null,
      };
    })()""")
    result["settings_shot"] = cdp.shot("61-settings-with-track.png")

    result["toast"] = cdp.eval("""(() => {
      const toast = document.querySelector('#toast');
      toast.classList.add('is-visible');
      const t = toast.getBoundingClientRect();
      const mini = document.querySelector('#miniplayer').getBoundingClientRect();
      const r = {
        toast: [Math.round(t.top), Math.round(t.bottom)],
        mini: [Math.round(mini.top), Math.round(mini.bottom)],
        overlap: t.bottom > mini.top && t.top < mini.bottom,
      };
      toast.classList.remove('is-visible');
      return r;
    })()""")
    result["logs"] = cdp.console()[-12:]
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
