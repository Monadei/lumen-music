from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP(); cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?eqtest={int(time.time())}", settle=2)
cdp.eval("localStorage.removeItem('lumen.eq.v1'); true")
cdp.navigate(f"http://127.0.0.1:8877/?eqtest={int(time.time())}", settle=2)
cdp.eval("document.querySelector('.tabbar [data-goto=\\\"catalog\\\"]').click(); true")
rows = 0
for _ in range(20):
    time.sleep(1)
    rows = cdp.eval("document.querySelectorAll('#catalog-list .catalog-row').length")
    if rows:
        break
print("ROWS", rows)
cdp.eval("document.querySelector('[data-catalog-filter=\\\"archive\\\"]').click(); true")
time.sleep(0.8)
info = cdp.eval("(()=>{const r=document.querySelector('#catalog-list .catalog-row'); return {title:r?.querySelector('.catalog-row__title')?.textContent, id:r?.querySelector('[data-catalog-play]')?.dataset.catalogPlay};})()")
print("PICK", json.dumps(info, ensure_ascii=False))
cdp.eval("document.querySelector('#catalog-list [data-catalog-play]').click(); true")

def snap(tag):
    return cdp.eval("""(()=>{const a=window.LumenDebug.audio; const s=window.LumenDebug.state; return {
      tag:%s, currentTime:a.currentTime, duration:a.duration, readyState:a.readyState,
      paused:a.paused, error:a.error?{code:a.error.code,msg:a.error.message}:null,
      ui:document.querySelector('#current-time')?.textContent,
      spinning:document.querySelector('#player-art')?.classList.contains('is-spinning'),
      eqEnabled:s.eq.enabled, eqStored:localStorage.getItem('lumen.eq.v1'),
      eqState:document.querySelector('#eq-state')?.textContent,
      toast:document.querySelector('#toast')?.innerText
    };})()""" % json.dumps(tag))

for wait in [2, 5, 9, 14]:
    time.sleep(wait)
    print(json.dumps(snap(f"t+{wait}"), ensure_ascii=False))

cdp.eval("document.querySelector('#player-eq')?.click(); true")
time.sleep(0.5)
print("BEFORE_TOGGLE", json.dumps(snap("before"), ensure_ascii=False))
cdp.eval("document.querySelector('#eq-toggle').click(); true")
for wait in [0.5, 1.5, 3, 6]:
    time.sleep(wait)
    print(json.dumps(snap(f"eq+{wait}"), ensure_ascii=False))
cdp.shot("14-eq-playing.png")
print("LOGS", json.dumps(cdp.console()[-20:], ensure_ascii=False))
