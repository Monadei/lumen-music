from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?audio={int(time.time())}", settle=2)
cdp.eval("localStorage.removeItem('lumen.eq.v1'); true")
cdp.navigate(f"http://127.0.0.1:8877/?audio={int(time.time())}", settle=2)
cdp.eval("document.querySelector('.tabbar [data-goto=\"catalog\"]').click(); true")
time.sleep(4)
cdp.eval("document.querySelector('[data-catalog-filter=\"archive\"]').click(); true")
time.sleep(0.5)
info = cdp.eval("""(()=>{const r=document.querySelector('#catalog-list .catalog-row'); return {title:r?.querySelector('.catalog-row__title')?.textContent, id:r?.querySelector('[data-catalog-play]')?.dataset.catalogPlay};})()""")
print("PICK", json.dumps(info, ensure_ascii=False))
cdp.eval("document.querySelector('#catalog-list [data-catalog-play]').click(); true")

def audio_state(tag):
    return cdp.eval(f"""(()=>{{const a=window.LumenDebug.audio; const s=window.LumenDebug.state; return {{
      tag:{json.dumps(tag)},
      src: a.src.slice(0,100),
      currentTime: a.currentTime,
      duration: a.duration,
      readyState: a.readyState,
      networkState: a.networkState,
      paused: a.paused,
      ended: a.ended,
      error: a.error ? {{code:a.error.code,message:a.error.message}} : null,
      uiCurrent: document.querySelector('#current-time')?.textContent,
      spinning: document.querySelector('#player-art')?.classList.contains('is-spinning'),
      eq: {{enabled:s.eq.enabled, ctx: null}},
      toast: document.querySelector('#toast')?.innerText
    }};}})()""")

for wait in [3,5,8,12,20]:
    time.sleep(wait)
    print(json.dumps(audio_state(f"t+{wait}"), ensure_ascii=False, indent=1))

# enable EQ now (fresh)
cdp.eval("document.querySelector('#player-eq')?.click(); document.querySelector('#eq-toggle').click(); true")
time.sleep(3)
print("EQ", json.dumps(audio_state("eq"), ensure_ascii=False, indent=1))
print("EQ_STORED", cdp.eval("localStorage.getItem('lumen.eq.v1')"))
print("EQ_CONTEXT", cdp.eval("(()=>{try{return document.querySelector('#eq-state')?.textContent}catch(e){return String(e)}})()"))
print("AUDIO_AFTER_EQ", json.dumps(audio_state("after-eq"), ensure_ascii=False, indent=1))
