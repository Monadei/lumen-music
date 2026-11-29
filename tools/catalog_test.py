from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?test={int(time.time())}", settle=1.5)
cdp.eval("navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))).then(()=>true)")
cdp.navigate(f"http://127.0.0.1:8877/?test={int(time.time())}", settle=1.5)
cdp.eval("document.querySelector('.tabbar [data-goto=\"catalog\"]').click(); true")
time.sleep(9)
result = {}
result["all"] = cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  status: document.querySelector('#catalog-status')?.textContent || '',
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  title: document.querySelector('#catalog-title')?.textContent,
  sources: [...document.querySelectorAll('#catalog-list .catalog-row__source')].slice(0,8).map(x=>x.textContent.trim()),
  first: [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0,4).map(r=>({
    title: r.querySelector('.catalog-row__title')?.textContent,
    artist: r.querySelector('.catalog-row__artist')?.textContent,
    source: r.querySelector('.catalog-row__source')?.textContent.trim(),
    duration: r.querySelector('.catalog-row__preview')?.textContent,
    state: document.querySelector('#catalog-state')?.innerText.slice(0,100)
  })),
})""")
print(json.dumps(result, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-20:], ensure_ascii=False, indent=2))
cdp.shot("11-catalog-all.png")
