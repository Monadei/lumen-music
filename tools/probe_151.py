"""Probe Lumen 1.5.1 catalog, glass and miniplayer contrast changes."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP  # noqa: E402


def main() -> int:
    cdp = CDP()
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Log.enable")
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True,
    })
    cdp.navigate(f"http://127.0.0.1:8877/?probe151={int(time.time())}", settle=2)

    result = {}
    result["sources"] = cdp.eval("""
      [...document.querySelectorAll('[data-catalog-source]')].map(b => ({
        id: b.dataset.catalogSource,
        text: b.innerText.replace(/\\n/g, ' '),
        mark: b.querySelector('.source-mark')?.className || '',
      }))
    """)
    result["glass"] = cdp.eval("""(() => {
      const root = document.documentElement;
      return {
        defaultOn: root.classList.contains('glass-on'),
        toggle: !!document.querySelector('#glass-toggle'),
        checked: document.querySelector('#glass-toggle')?.checked,
      };
    })()""")

    cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
    time.sleep(1)
    result["glass_before"] = cdp.eval("""(() => {
      const bar = document.querySelector('.tabbar');
      const head = document.querySelector('.app-head');
      return {
        on: document.documentElement.classList.contains('glass-on'),
        tabbarBg: getComputedStyle(bar).backgroundColor,
        tabbarBlur: getComputedStyle(bar).backdropFilter,
        headBg: getComputedStyle(head).backgroundColor,
      };
    })()""")
    cdp.eval("""(() => {
      const t = document.querySelector('#glass-toggle');
      t.checked = false;
      t.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()""")
    time.sleep(0.4)
    result["glass_after"] = cdp.eval("""(() => {
      const bar = document.querySelector('.tabbar');
      return {
        on: document.documentElement.classList.contains('glass-on'),
        tabbarBg: getComputedStyle(bar).backgroundColor,
        tabbarBlur: getComputedStyle(bar).backdropFilter,
        toast: document.querySelector('#toast')?.innerText,
      };
    })()""")

    # Play a demo track so the miniplayer appears.
    cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
    time.sleep(0.4)
    cdp.eval("document.querySelector('.track-row[data-track-id]')?.click(); true")
    time.sleep(1.6)
    result["miniplayer"] = cdp.eval("""(() => {
      const btn = document.querySelector('.miniplayer__play');
      const bar = document.querySelector('.miniplayer');
      if (!btn) return null;
      const style = getComputedStyle(btn);
      return {
        visible: bar?.classList.contains('is-visible') || getComputedStyle(bar).visibility === 'visible',
        barRect: bar?.getBoundingClientRect().toJSON(),
        color: style.color,
        background: style.backgroundColor,
        icon: btn.textContent.trim(),
        rect: btn.getBoundingClientRect().toJSON(),
        playing: !document.querySelector('#audio')?.paused,
      };
    })()""")

    # Catalog tabs: Spotify and SoundCloud.
    cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
    time.sleep(0.8)
    result["sources_visible"] = cdp.eval("""
      [...document.querySelectorAll('[data-catalog-source]')].map(b => ({
        id: b.dataset.catalogSource,
        text: b.innerText.replace(/\\n/g, ' '),
        mark: b.querySelector('.source-mark')?.className || '',
      }))
    """)
    cdp.eval("document.querySelector('[data-catalog-source=\"spotify\"]').click(); true")
    time.sleep(0.5)
    result["spotify_loading"] = cdp.eval("""({
      source: document.querySelector('.catalog-source.is-active')?.dataset.catalogSource,
      hint: document.querySelector('#catalog-source-hint')?.textContent,
      placeholder: document.querySelector('#catalog-search')?.placeholder,
      status: document.querySelector('#catalog-state')?.className,
      text: document.querySelector('#catalog-state')?.innerText.slice(0, 160),
    })""")
    # Wait for the online search, but do not fail the probe if the proxy is rate limited.
    for _ in range(40):
        status = cdp.eval("document.querySelector('#catalog-state')?.className || ''", await_promise=False)
        if "is-loading" not in status:
            break
        time.sleep(0.5)
    result["spotify"] = cdp.eval("""({
      rows: document.querySelectorAll('.catalog-row').length,
      first: [...document.querySelectorAll('.catalog-row')].slice(0, 2).map(r => ({
        title: r.querySelector('.catalog-row__title')?.textContent,
        badge: r.querySelector('.catalog-row__source')?.textContent,
        add: r.querySelector('[data-catalog-link-add]')?.getAttribute('aria-label') || '',
      })),
      state: document.querySelector('#catalog-state')?.innerText.slice(0, 200),
      count: document.querySelector('#catalog-count')?.textContent,
    })""")

    cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]').click(); true")
    time.sleep(0.5)
    for _ in range(50):
        status = cdp.eval("document.querySelector('#catalog-state')?.className || ''", await_promise=False)
        if "is-loading" not in status:
            break
        time.sleep(0.5)
    result["soundcloud"] = cdp.eval("""({
      rows: document.querySelectorAll('.catalog-row').length,
      first: [...document.querySelectorAll('.catalog-row')].slice(0, 2).map(r => ({
        title: r.querySelector('.catalog-row__title')?.textContent,
        badge: r.querySelector('.catalog-row__source')?.textContent,
        add: r.querySelector('[data-catalog-link-add]')?.getAttribute('aria-label') || '',
      })),
      state: document.querySelector('#catalog-state')?.innerText.slice(0, 200),
    })""")

    result["console"] = cdp.console()
    output = ROOT / "_screens" / "probe151.json"
    output.parent.mkdir(exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "sources": result["sources_visible"],
        "glass": result["glass_after"],
        "miniplayer": result["miniplayer"],
        "spotify": result["spotify"],
        "soundcloud": result["soundcloud"],
        "console": result["console"],
    }, ensure_ascii=False, indent=2))
    print("saved", output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
