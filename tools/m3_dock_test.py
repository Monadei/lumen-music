from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(90)
for method in ("Page.enable", "Runtime.enable", "Log.enable", "Network.enable"):
    cdp.call(method)
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
cdp.call("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
cdp.navigate(f"http://127.0.0.1:8877/?dock={int(time.time())}", settle=2)
cdp.eval("""(async()=>{
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
  const s = JSON.parse(localStorage.getItem('lumen.settings.v2') || '{}');
  s.themeId = 'pixel-blue'; s.themeFamily = 'pixel'; s.dynamicColor = false; s.theme = 'dark';
  localStorage.setItem('lumen.settings.v2', JSON.stringify(s));
  return true;
})()""")
cdp.navigate(f"http://127.0.0.1:8877/?dock={int(time.time())}", settle=3)

out = {}

def snap(tag, expr):
    try:
        out[tag] = cdp.eval(expr)
    except Exception as e:
        out[tag] = {"error": str(e)[:800]}

snap("home", """({
  overflowX: document.documentElement.scrollWidth - innerWidth,
  dock: (()=>{const r=document.querySelector('.tabbar').getBoundingClientRect(); return {left:Math.round(r.left),w:Math.round(r.width),top:Math.round(r.top),h:Math.round(r.height),bottom:Math.round(innerHeight-r.bottom)}})(),
  active: (()=>{const b=document.querySelector('.tab.is-active'); const i=b.querySelector('.tab__indicator'); const cs=getComputedStyle(i); return {label:b.querySelector('.tab__label').textContent, color:cs.color, bg:cs.backgroundColor, shadow:cs.boxShadow.slice(0,80)}})(),
  albums: document.querySelectorAll('#recent-rail .album-card').length,
  miniHidden: !document.querySelector('#miniplayer')?.classList.contains('is-visible')
})""")
cdp.shot("80-dock-home.png")

cdp.eval("document.querySelector('#intro-demo')?.click(); true")
time.sleep(2)
snap("playing", """({
  title: document.querySelector('#player-title')?.textContent,
  mini: (()=>{const m=document.querySelector('#miniplayer'); const r=m.getBoundingClientRect(); const d=document.querySelector('.tabbar').getBoundingClientRect(); return {visible:m.classList.contains('is-visible'), top:Math.round(r.top), bottom:Math.round(r.bottom), dockTop:Math.round(d.top), gap:Math.round(d.top-r.bottom)}})(),
  pad: getComputedStyle(document.querySelector('.screen.is-active .screen-scroll')).paddingBottom
})""")
cdp.shot("81-dock-playing.png")

cdp.eval("document.querySelector('#miniplayer')?.click(); true")
time.sleep(1)
snap("player", """({open: document.querySelector('#player-sheet')?.classList.contains('is-open'), overflow: (()=>{const c=document.querySelector('.player-content'); return c.scrollHeight-c.clientHeight})()})""")
cdp.shot("82-dock-player.png")
cdp.eval("document.querySelector('#player-close')?.click(); true")
time.sleep(0.5)

cdp.eval("document.querySelector('[data-goto=\"library\"]').click(); true")
time.sleep(0.8)
snap("library", """({
  dockTop: Math.round(document.querySelector('.tabbar').getBoundingClientRect().top),
  active: document.querySelector('.tab.is-active .tab__label')?.textContent,
  pad: getComputedStyle(document.querySelector('#library-scroll')).paddingBottom,
  lastRowBottom: Math.round([...document.querySelectorAll('#library-list .track-row')].pop().getBoundingClientRect().bottom)
})""")
cdp.shot("83-dock-library.png")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
