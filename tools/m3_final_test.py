from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(120)
for method in ("Page.enable", "Runtime.enable", "Log.enable", "Network.enable"):
    cdp.call(method)
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})

cdp.navigate(f"http://127.0.0.1:8877/?fin={int(time.time())}", settle=2)
cdp.eval("""(async()=>{
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
  const s = JSON.parse(localStorage.getItem('lumen.settings.v2') || '{}');
  s.themeId = 'pixel-blue'; s.themeFamily = 'pixel'; s.dynamicColor = false; s.theme = 'dark'; s.liquidGlass = false;
  localStorage.setItem('lumen.settings.v2', JSON.stringify(s));
  return true;
})()""")
cdp.navigate(f"http://127.0.0.1:8877/?fin={int(time.time())}", settle=3)

out = {}

def snap(tag, expr):
    try:
        out[tag] = cdp.eval(expr)
    except Exception as e:
        out[tag] = {"error": str(e)[:800]}

snap("home", """({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  mode: document.documentElement.dataset.theme,
  primary: getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim(),
  font: getComputedStyle(document.body).fontFamily,
  overflowX: document.documentElement.scrollWidth - innerWidth,
  headGap: (()=>{const b=document.querySelector('.mini-brand').getBoundingClientRect(); return Math.round(document.querySelector('.head-actions').getBoundingClientRect().left - b.right)})(),
  fallbackIcons: [...document.querySelectorAll('.material-symbols-rounded')].filter(el => el.getBoundingClientRect().width > 30).map(el => el.textContent.trim()),
  tabbar: (()=>{const r=document.querySelector('.tabbar').getBoundingClientRect(); return {l:Math.round(r.left), w:Math.round(r.width), h:Math.round(r.height)}})(),
  resumeBg: getComputedStyle(document.querySelector('#resume-card')).backgroundColor,
  resumeH: Math.round(document.querySelector('#resume-card').getBoundingClientRect().height),
  pillRadius: getComputedStyle(document.querySelector('#intro-add')).borderRadius,
  scrollPad: getComputedStyle(document.querySelector('.screen.is-active .screen-scroll')).padding
})""")
cdp.shot("60-m3-final-desktop-home.png")

cdp.eval("document.querySelector('[data-goto=\"library\"]').click(); true")
time.sleep(1)
snap("library", """({
  rows: document.querySelectorAll('#library-list .track-row').length,
  padBottom: getComputedStyle(document.querySelector('#library-scroll')).paddingBottom,
  singleCover: (()=>{const img=document.querySelector('.playlist-card__art img'); if(!img) return null; const r=img.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height)}})(),
  artBox: (()=>{const a=document.querySelector('.playlist-card__art').getBoundingClientRect(); return {w:Math.round(a.width),h:Math.round(a.height)}})()
})""")
cdp.shot("61-m3-final-desktop-library.png")

cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
time.sleep(4.5)
snap("catalog", """({rows: document.querySelectorAll('#catalog-list .catalog-row').length, overflowX: document.documentElement.scrollWidth-innerWidth})""")
cdp.shot("62-m3-final-desktop-catalog.png")

cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('#settings-scroll')?.scrollTo({top: 260}); true")
time.sleep(0.5)
snap("settings", """({
  cards: document.querySelectorAll('#settings-scroll .settings-card').length,
  themes: document.querySelectorAll('#theme-gallery .theme-card').length,
  selected: document.querySelector('#theme-gallery .theme-card.is-selected .theme-card__label')?.textContent,
  chipRadius: getComputedStyle(document.querySelector('.theme-families .chip')).borderRadius,
  segRadius: getComputedStyle(document.querySelector('.theme-segment')).borderRadius,
  glass: !!document.querySelector('#glass-toggle')
})""")
cdp.shot("63-m3-final-desktop-settings.png")

# player
cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
time.sleep(0.6)
cdp.eval("document.querySelector('#intro-demo')?.click(); true")
time.sleep(2.5)
snap("player", """({
  title: document.querySelector('#player-title')?.textContent,
  bg: getComputedStyle(document.querySelector('#player-sheet')).backgroundColor,
  artW: Math.round(document.querySelector('#player-art').getBoundingClientRect().width),
  playW: Math.round(document.querySelector('#main-play').getBoundingClientRect().width),
  vinyl: getComputedStyle(document.querySelector('#player-vinyl')).display,
  fallbackIcons: [...document.querySelectorAll('#player-sheet .material-symbols-rounded')].filter(el => el.getBoundingClientRect().width > 30).map(el => el.textContent.trim())
})""")
cdp.shot("64-m3-final-desktop-player.png")

# light
cdp.eval("""(()=>{const s=JSON.parse(localStorage.getItem('lumen.settings.v2')||'{}'); s.theme='light'; localStorage.setItem('lumen.settings.v2', JSON.stringify(s)); return true})()""")
cdp.navigate(f"http://127.0.0.1:8877/?light={int(time.time())}", settle=2.5)
snap("light", """({
  mode: document.documentElement.dataset.theme,
  surface: getComputedStyle(document.documentElement).getPropertyValue('--md-surface').trim(),
  tooltip: document.querySelector('.app-head')?.getBoundingClientRect().height
})""")
cdp.shot("65-m3-final-desktop-light-home.png")
cdp.eval("document.querySelector('#intro-demo')?.click(); true")
time.sleep(2)
cdp.shot("66-m3-final-desktop-light-player.png")

# 1024
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1024, "height": 768, "deviceScaleFactor": 1, "mobile": False})
cdp.eval("""(()=>{const s=JSON.parse(localStorage.getItem('lumen.settings.v2')||'{}'); s.theme='dark'; localStorage.setItem('lumen.settings.v2', JSON.stringify(s)); return true})()""")
cdp.navigate(f"http://127.0.0.1:8877/?mid={int(time.time())}", settle=2.5)
snap("mid", """({
  overflowX: document.documentElement.scrollWidth - innerWidth,
  cols: getComputedStyle(document.querySelector('#app')).gridTemplateColumns,
  headOverlap: (()=>{const b=document.querySelector('.mini-brand').getBoundingClientRect(); return Math.round(document.querySelector('.head-actions').getBoundingClientRect().left - b.right)})(),
  playerW: Math.round(document.querySelector('#player-sheet').getBoundingClientRect().width)
})""")
cdp.shot("67-m3-final-1024-home.png")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
