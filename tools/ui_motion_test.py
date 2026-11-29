"""Layout + motion audit at phone sizes."""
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

    def metrics(width: int, height: int):
        cdp.call("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 2,
            "mobile": True, "screenWidth": width, "screenHeight": height,
        })

    metrics(412, 915)
    cdp.navigate(f"http://127.0.0.1:8877/?motion={int(time.time())}", settle=1.6)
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
    cdp.navigate(f"http://127.0.0.1:8877/?motion={int(time.time())}", settle=1.8)

    result = {}
    result["base"] = cdp.eval("""(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.left), Math.round(b.right)]; };
      const app = document.querySelector('#app');
      const main = document.querySelector('.app-main');
      const nav = document.querySelector('.tabbar');
      return {
        screen: document.querySelector('.screen.is-active')?.dataset.screen,
        fab: !!document.querySelector('#fab-add'),
        viewport: [innerWidth, innerHeight],
        scrollWidth: document.documentElement.scrollWidth,
        appMain: r(main), nav: r(nav),
        appMainBottomGap: Math.round(nav.getBoundingClientRect().top - main.getBoundingClientRect().bottom),
        glow: r(document.querySelector('#tab-glow')),
        activeIcon: r(document.querySelector('.tab.is-active .tab__indicator')),
        albumCards: document.querySelectorAll('#recent-rail .album-card').length,
        rows: document.querySelectorAll('#recent-list .track-row').length,
      };
    })()""")
    result["home_shot"] = cdp.shot("60-home.png")

    # Directional transition + staggered content.
    cdp.eval("document.querySelector('.tab[data-goto=\"catalog\"]').click(); true")
    time.sleep(0.07)
    result["transition"] = cdp.eval("""(() => {
      const enter = document.querySelector('.screen[data-screen="catalog"]');
      const leave = document.querySelector('.screen[data-screen="home"]');
      const card = document.querySelector('.catalog-row');
      const anim = (el) => el ? { name: getComputedStyle(el).animationName, dur: getComputedStyle(el).animationDuration } : null;
      return {
        enterClasses: enter.className,
        leaveClasses: leave.className,
        enterAnim: anim(enter),
        rowAnim: anim(card),
        rowDelay: card ? getComputedStyle(card).animationDelay : null,
      };
    })()""")
    time.sleep(1.1)
    result["transition_done"] = cdp.eval("""({
      entering: document.querySelectorAll('.screen.is-entering').length,
      leaving: document.querySelectorAll('.screen.is-leaving').length,
      screen: document.querySelector('.screen.is-active')?.dataset.screen,
    })""")
    time.sleep(3.2)
    cdp.eval("document.querySelector('#catalog-scroll').scrollTop = document.querySelector('#catalog-scroll').scrollHeight; true")
    time.sleep(0.25)
    result["catalog"] = cdp.eval("""(() => {
      const scroll = document.querySelector('#catalog-scroll');
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const rows = [...document.querySelectorAll('#catalog-scroll .catalog-row')];
      const last = rows[rows.length - 1]?.getBoundingClientRect();
      return {
        rows: rows.length,
        mainBottom: Math.round(main.bottom),
        navTop: Math.round(nav.top),
        lastBottom: last ? Math.round(last.bottom) : null,
        contentClear: last ? last.bottom <= main.bottom + 1 : null,
        scrollAtEnd: Math.abs(scroll.scrollTop + scroll.clientHeight - scroll.scrollHeight) < 2,
      };
    })()""")
    result["catalog_shot"] = cdp.shot("60-catalog.png")

    # Catalog is populated now, so list staggering can be observed.
    cdp.eval("document.querySelector('.tab[data-goto=\"home\"]').click(); true")
    time.sleep(0.8)
    cdp.eval("document.querySelector('.tab[data-goto=\"catalog\"]').click(); true")
    time.sleep(0.07)
    result["list_animation"] = cdp.eval("""(() => {
      const rows = [...document.querySelectorAll('#catalog-scroll .catalog-row')].slice(0, 3);
      return rows.map(row => ({
        name: getComputedStyle(row).animationName,
        delay: getComputedStyle(row).animationDelay,
      }));
    })()""")
    time.sleep(0.9)

    cdp.eval("document.querySelector('.tab[data-goto=\"library\"]').click(); true")
    time.sleep(0.8)
    result["library"] = cdp.eval("""(() => {
      const scroll = document.querySelector('#library-scroll');
      scroll.scrollTop = scroll.scrollHeight;
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const children = [...scroll.children].filter(el => !el.hidden && getComputedStyle(el).display !== 'none');
      const last = children[children.length - 1]?.getBoundingClientRect();
      return {
        children: children.map(el => el.className).slice(-4),
        mainBottom: Math.round(main.bottom), navTop: Math.round(nav.top),
        lastBottom: last ? Math.round(last.bottom) : null,
        contentClear: last ? last.bottom <= main.bottom + 1 : null,
      };
    })()""")
    result["library_shot"] = cdp.shot("60-library.png")

    cdp.eval("document.querySelector('.tab[data-goto=\"favorites\"]').click(); true")
    time.sleep(0.8)
    result["favorites"] = cdp.eval("""(() => {
      const scroll = document.querySelector('#favorites-scroll');
      scroll.scrollTop = scroll.scrollHeight;
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const last = scroll.lastElementChild?.getBoundingClientRect();
      return {
        screen: document.querySelector('.screen.is-active')?.dataset.screen,
        mainBottom: Math.round(main.bottom), navTop: Math.round(nav.top),
        lastBottom: last ? Math.round(last.bottom) : null,
        contentClear: last ? last.bottom <= main.bottom + 1 : null,
      };
    })()""")
    result["favorites_shot"] = cdp.shot("60-favorites.png")

    cdp.eval("document.querySelector('.tab[data-goto=\"settings\"]').click(); true")
    time.sleep(0.8)
    cdp.eval("document.querySelector('#settings-scroll').scrollTop = document.querySelector('#settings-scroll').scrollHeight; true")
    time.sleep(0.2)
    result["settings"] = cdp.eval("""(() => {
      const scroll = document.querySelector('#settings-scroll');
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const last = scroll.lastElementChild?.getBoundingClientRect();
      const glow = document.querySelector('#tab-glow').getBoundingClientRect();
      const active = document.querySelector('.tab.is-active .tab__indicator').getBoundingClientRect();
      return {
        mainBottom: Math.round(main.bottom), navTop: Math.round(nav.top),
        lastBottom: last ? Math.round(last.bottom) : null,
        contentClear: last ? last.bottom <= main.bottom + 1 : null,
        glow: [Math.round(glow.left), Math.round(glow.top)],
        activeIcon: [Math.round(active.left), Math.round(active.top)],
        glowAligned: Math.abs(glow.left - active.left) <= 1 && Math.abs(glow.top - active.top) <= 1,
      };
    })()""")
    result["settings_shot"] = cdp.shot("60-settings.png")

    # Simulated mini-player dock geometry (transitions settled).
    result["dock"] = cdp.eval("""(async () => {
      const app = document.querySelector('#app');
      const miniEl = document.querySelector('#miniplayer');
      app.classList.add('has-track');
      miniEl.classList.add('is-visible');
      await new Promise(r => setTimeout(r, 600));
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      const mini = miniEl.getBoundingClientRect();
      const result = {
        mainBottom: Math.round(main.bottom),
        mini: [Math.round(mini.top), Math.round(mini.bottom)],
        navTop: Math.round(nav.top),
        gapAboveMini: Math.round(mini.top - main.bottom),
        gapMiniToNav: Math.round(nav.top - mini.bottom),
      };
      app.classList.remove('has-track');
      miniEl.classList.remove('is-visible');
      await new Promise(r => setTimeout(r, 600));
      return result;
    })()""")

    # Motion toggle should silence transitions and animations.
    result["no_animations"] = cdp.eval("""(async () => {
      const toggle = document.querySelector('#animations-toggle');
      toggle.checked = false;
      toggle.dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('.tab[data-goto="home"]').click();
      await new Promise(r => setTimeout(r, 60));
      const enter = document.querySelector('.screen[data-screen="home"]');
      const navGlow = document.querySelector('#tab-glow');
      const result = {
        htmlClass: document.documentElement.className,
        enterDuration: getComputedStyle(enter).animationDuration,
        glowDuration: getComputedStyle(navGlow).transitionDuration,
      };
      toggle.checked = true;
      toggle.dispatchEvent(new Event('change', { bubbles: true }));
      return result;
    })()""")
    time.sleep(0.7)

    # Narrow phone must not overflow horizontally.
    metrics(360, 800)
    time.sleep(0.6)
    result["narrow"] = cdp.eval("""(() => {
      const main = document.querySelector('.app-main').getBoundingClientRect();
      const nav = document.querySelector('.tabbar').getBoundingClientRect();
      return {
        viewport: [innerWidth, innerHeight],
        scrollWidth: document.documentElement.scrollWidth,
        noOverflow: document.documentElement.scrollWidth <= innerWidth,
        mainBottom: Math.round(main.bottom),
        navTop: Math.round(nav.top),
      };
    })()""")
    result["narrow_shot"] = cdp.shot("60-narrow.png")

    result["logs"] = cdp.console()[-15:]
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
