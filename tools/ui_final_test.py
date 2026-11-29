"""Check the final mobile polish: placeholders, radio toast, visualizer motion."""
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
        "width": 412, "height": 915, "deviceScaleFactor": 2, "mobile": True,
        "screenWidth": 412, "screenHeight": 915,
    })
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
    cdp.navigate(f"http://127.0.0.1:8877/?final={int(time.time())}", settle=1.8)

    result = {}
    result["home_cards"] = cdp.eval("""[...document.querySelectorAll('#recent-rail .album-card')].map(card => ({
      title: card.querySelector('strong')?.textContent,
      artist: card.querySelector('strong + span')?.textContent,
    }))""")
    result["home_shot"] = cdp.shot("20-home-final.png")

    cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
    time.sleep(4.5)
    result["covers"] = cdp.eval("""[...document.querySelectorAll('.catalog-row__art img')].slice(0, 8).map(img => ({
      src: img.currentSrc.split('/').slice(-1)[0],
      loaded: img.complete && img.naturalWidth > 0,
      width: img.naturalWidth,
    }))""")
    result["catalog_shot"] = cdp.shot("21-catalog-final.png")

    cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
    time.sleep(0.7)
    cdp.eval("document.querySelector('[data-radio-mood=\"house\"]').click(); true")
    time.sleep(2.5)
    result["toast"] = cdp.eval("""(() => {
      const toast = document.querySelector('#toast').getBoundingClientRect();
      const transport = document.querySelector('.transport').getBoundingClientRect();
      return {
        text: document.querySelector('#toast-text')?.textContent,
        visible: document.querySelector('#toast').classList.contains('is-visible'),
        toast: [Math.round(toast.top), Math.round(toast.bottom)],
        transport: [Math.round(transport.top), Math.round(transport.bottom)],
        overlap: toast.bottom > transport.top && toast.top < transport.bottom,
      };
    })()""")
    result["radio_shot"] = cdp.shot("22-radio-final.png")

    # Visualizer must change between frames while audio plays.
    def canvas_stats():
        return cdp.eval("""(() => {
          const c = document.querySelector('#player-viz');
          const ctx = c.getContext('2d');
          const data = ctx.getImageData(0, 0, c.width, c.height).data;
          let sum = 0, lit = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] > 8) { lit += 1; sum = (sum + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7) % 1000000007; }
          }
          return { sum, lit, current: document.querySelector('#current-time')?.textContent };
        })()""")

    first = canvas_stats()
    time.sleep(0.9)
    second = canvas_stats()
    result["viz"] = {"first": first, "second": second, "changed": first["sum"] != second["sum"]}
    result["logs"] = cdp.console()[-12:]
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
