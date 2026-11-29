from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?probe={int(time.time())}", settle=2)
print("boot", cdp.eval("({back: typeof window.LumenBack, screen: document.querySelector('.screen.is-active')?.dataset.screen, playlists: document.querySelectorAll('#playlist-rail .playlist-card').length})"))
cdp.eval("document.querySelector('.tabbar [data-goto=\"catalog\"]').click(); true")
for wait in [2,4,8,14,22]:
    time.sleep(wait)
    info = cdp.eval("""({
      stateHidden: document.querySelector('#catalog-state')?.hidden,
      stateText: document.querySelector('#catalog-state')?.innerText.slice(0,200),
      skeleton: document.querySelectorAll('.catalog-skeleton').length,
      rows: document.querySelectorAll('#catalog-list .catalog-row').length,
      count: document.querySelector('#catalog-count')?.textContent,
      resources: performance.getEntriesByType('resource').filter(r=>/audius|archive|itunes/.test(r.name)).slice(-8).map(r=>({n:r.name.slice(0,110),d:Math.round(r.duration),s:r.transferSize}))
    })""")
    print(wait, json.dumps(info, ensure_ascii=False, indent=1))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
