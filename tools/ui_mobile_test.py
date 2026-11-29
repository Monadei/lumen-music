"""Verify the phone layout, full-track playback, visualizer and radio."""
from __future__ import annotations

import json
import sys
import time

from ui_test import CDP


def wait_for(cdp, expression: str, timeout: float = 30.0, interval: float = 0.4):
    deadline = time.time() + timeout
    while time.time() < deadline:
        value = cdp.eval(expression)
        if value:
            return value
        time.sleep(interval)
    return None


def main() -> int:
    cdp = CDP()
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Log.enable")
    cdp.call("Network.enable")
    cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 412, "height": 915, "deviceScaleFactor": 2, "mobile": True,
        "screenWidth": 412, "screenHeight": 915,
    })
    cdp.call("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
    try:
        cdp.eval("""(async () => {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map(r => r.unregister()));
          const keys = await caches.keys();
          await Promise.all(keys.map(k => caches.delete(k)));
          return true;
        })()""")
    except Exception:
        pass
    cdp.navigate(f"http://127.0.0.1:8877/?mobile={int(time.time())}", settle=1.8)

    result = {}
    result["layout"] = cdp.eval("""({
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      intro: getComputedStyle(document.querySelector('.intro')).display,
      phone: (() => { const r = document.querySelector('.phone').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      app: (() => { const r = document.querySelector('#app').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      overflowX: document.documentElement.scrollWidth > innerWidth,
      tabbar: (() => { const r = document.querySelector('.tabbar').getBoundingClientRect(); return [Math.round(r.bottom), Math.round(r.left), Math.round(r.right)]; })(),
      heading: document.querySelector('.home-intro h1')?.innerText,
      miniVisible: document.querySelector('#miniplayer')?.classList.contains('is-visible'),
    })""")
    result["home_shot"] = cdp.shot("10-mobile-home.png")

    cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
    rows = wait_for(cdp, "document.querySelectorAll('.catalog-row').length >= 10 && document.querySelectorAll('.catalog-row').length", timeout=35)
    result["catalog"] = cdp.eval("""({
      rows: document.querySelectorAll('.catalog-row').length,
      count: document.querySelector('#catalog-count')?.textContent,
      source: [...document.querySelectorAll('[data-catalog-source]')].find(b => b.classList.contains('is-active'))?.dataset.catalogSource,
      overflowX: document.documentElement.scrollWidth > innerWidth,
      first: [...document.querySelectorAll('.catalog-row')].slice(0, 2).map(r => ({
        title: r.querySelector('strong')?.textContent,
        duration: r.querySelector('.catalog-row__preview')?.textContent,
        top: Math.round(r.getBoundingClientRect().top),
      })),
    })""")
    result["rows_wait"] = rows
    result["catalog_shot"] = cdp.shot("11-mobile-catalog.png")

    cdp.eval("document.querySelector('.catalog-row [data-catalog-play]').click(); true")
    wait_for(cdp, "document.querySelector('#total-time')?.textContent !== '0:00'", timeout=30)
    first_current = cdp.eval("document.querySelector('#current-time')?.textContent")
    time.sleep(3)
    result["play"] = cdp.eval("""({
      title: document.querySelector('#player-title')?.textContent,
      context: document.querySelector('#player-context')?.textContent,
      current: document.querySelector('#current-time')?.textContent,
      total: document.querySelector('#total-time')?.textContent,
      label: document.querySelector('#main-play')?.getAttribute('aria-label'),
      queue: document.querySelector('#player-queue-count')?.textContent,
      sheet: (() => { const r = document.querySelector('#player-sheet').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      art: (() => { const r = document.querySelector('#player-cover').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
      viz: (() => {
        const c = document.querySelector('#player-viz');
        if (!c) return null;
        const ctx = c.getContext('2d');
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let lit = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 8) lit += 1;
        return { width: c.width, height: c.height, lit };
      })(),
    })""")
    result["first_current"] = first_current
    result["player_shot"] = cdp.shot("12-mobile-player.png")

    cdp.eval("document.querySelector('#player-close').click(); document.querySelector('[data-goto=\"home\"]').click(); true")
    time.sleep(1)
    cdp.eval("document.querySelector('[data-radio-mood=\"house\"]').click(); true")
    wait_for(cdp, "document.querySelector('#player-title')?.textContent && document.querySelector('#player-title')?.textContent !== '—'", timeout=35)
    time.sleep(3)
    result["radio"] = cdp.eval("""({
      title: document.querySelector('#player-title')?.textContent,
      context: document.querySelector('#player-context')?.textContent,
      current: document.querySelector('#current-time')?.textContent,
      total: document.querySelector('#total-time')?.textContent,
      queue: document.querySelector('#player-queue-count')?.textContent,
      label: document.querySelector('#main-play')?.getAttribute('aria-label'),
    })""")
    result["radio_shot"] = cdp.shot("13-mobile-radio.png")

    result["logs"] = cdp.console()[-15:]

    # Desktop presentation check.
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 1478, "height": 900, "deviceScaleFactor": 1, "mobile": False,
    })
    cdp.navigate(f"http://127.0.0.1:8877/?desktop={int(time.time())}", settle=1.8)
    result["desktop"] = cdp.eval("""({
      intro: getComputedStyle(document.querySelector('.intro')).display,
      phone: (() => { const r = document.querySelector('.phone').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
      site: (() => { const r = document.querySelector('.site').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
      overflowX: document.documentElement.scrollWidth > innerWidth,
    })""")
    result["desktop_shot"] = cdp.shot("14-desktop-home.png")

    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
