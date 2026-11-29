"""Verify full-track download and offline playback in headless Chrome."""
from __future__ import annotations

import json
import sys
import time

from ui_test import CDP


def main():
    cdp = CDP()
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Log.enable")
    cdp.call("Network.enable")
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 420, "height": 900, "deviceScaleFactor": 1, "mobile": False,
    })
    cdp.navigate(f"http://127.0.0.1:8877/?save={int(time.time())}", settle=1.5)
    cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
    time.sleep(4)

    picked = cdp.eval("""(() => {
      const rows = [...document.querySelectorAll('.catalog-row')];
      const chosen = rows.find(r => {
        const [m, s] = (r.querySelector('.catalog-row__preview')?.textContent || '0:00').split(':').map(Number);
        return m * 60 + s <= 130 && m * 60 + s > 50;
      }) || rows[0];
      chosen?.querySelector('[data-catalog-add]')?.click();
      return {
        title: chosen?.querySelector('strong')?.textContent,
        duration: chosen?.querySelector('.catalog-row__preview')?.textContent,
        storeId: chosen?.querySelector('[data-catalog-add]')?.dataset.catalogAdd,
      };
    })()""")
    print("picked:", json.dumps(picked, ensure_ascii=False))

    saved = None
    for _ in range(180):
        saved = cdp.eval("""(() => {
          const row = document.querySelector('.catalog-row.is-saved');
          return row ? {
            title: row.querySelector('strong')?.textContent,
            button: row.querySelector('[data-catalog-add]')?.className,
            toast: document.querySelector('#toast')?.innerText,
          } : null;
        })()""")
        if saved:
            break
        time.sleep(1)
    print("saved:", json.dumps(saved, ensure_ascii=False))
    if not saved:
        print("DOWNLOAD FAILED")
        return 1

    db = cdp.eval("""(async () => {
      const all = await window.Lumen.db.all();
      return all.map(r => ({ title: r.title, source: r.source, provider: r.provider, duration: r.duration, bytes: r.size, format: r.format, preview: r.preview }));
    })()""")
    print("indexeddb:", json.dumps(db, ensure_ascii=False))

    cdp.call("Network.emulateNetworkConditions", {
        "offline": True, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1,
    })
    cdp.eval("""(() => {
      const row = document.querySelector('.catalog-row.is-saved');
      row?.querySelector('[data-catalog-play]')?.click();
      return true;
    })()""")
    time.sleep(5)
    offline = cdp.eval("""({
      title: document.querySelector('#player-title')?.textContent,
      current: document.querySelector('#current-time')?.textContent,
      total: document.querySelector('#total-time')?.textContent,
      playLabel: document.querySelector('#main-play')?.getAttribute('aria-label'),
      context: document.querySelector('#player-context')?.textContent,
      toast: document.querySelector('#toast')?.innerText,
    })""")
    print("offline:", json.dumps(offline, ensure_ascii=False))
    cdp.call("Network.emulateNetworkConditions", {
        "offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1,
    })
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
