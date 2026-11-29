from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(90)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Network.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
cdp.call("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})

cdp.navigate(f"http://127.0.0.1:8877/?mob={int(time.time())}", settle=2)
cdp.eval("""(async()=>{
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
  const s = JSON.parse(localStorage.getItem('lumen.settings.v2') || '{}');
  s.themeId = 'pixel-blue'; s.themeFamily = 'pixel'; s.dynamicColor = false; s.theme = 'dark'; s.liquidGlass = false;
  localStorage.setItem('lumen.settings.v2', JSON.stringify(s));
  return true;
})()""")
cdp.navigate(f"http://127.0.0.1:8877/?mob={int(time.time())}", settle=3)

out = {}

def snap(tag, expr):
    try:
        out[tag] = cdp.eval(expr)
    except Exception as e:
        out[tag] = {"error": str(e)[:800]}

def touch(kind, x, y):
    cdp.call("Input.dispatchTouchEvent", {
        "type": kind,
        "touchPoints": [] if kind == "touchEnd" else [
            {"x": x, "y": y, "radiusX": 6, "radiusY": 6, "force": 1, "id": 0}
        ],
    })

def swipe(x1, y1, x2, y2, steps=8, hold=0.02):
    touch("touchStart", x1, y1)
    for i in range(1, steps + 1):
        touch("touchMove", x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps)
        time.sleep(hold)
    touch("touchEnd", x2, y2)
    time.sleep(0.9)

snap("home", """({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  theme: getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim(),
  mode: document.documentElement.dataset.theme,
  width: innerWidth, height: innerHeight,
  overflowX: document.documentElement.scrollWidth - innerWidth,
  iconWidth: (()=>{const s=document.querySelector('#home-player .material-symbols-rounded'); const r=s.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height)}})(),
  head: (()=>{const b=document.querySelector('.mini-brand').getBoundingClientRect(); const a=document.querySelector('.head-actions').getBoundingClientRect(); return {brandRight:Math.round(b.right), actionsLeft:Math.round(a.left), gap:Math.round(a.left-b.right)}})(),
  tabbar: (()=>{const r=document.querySelector('.tabbar').getBoundingClientRect(); return {top:Math.round(r.top), h:Math.round(r.height), bottom:Math.round(innerHeight-r.bottom)}})(),
  miniHidden: !document.querySelector('#miniplayer')?.classList.contains('is-visible'),
  navActive: document.querySelector('.tab.is-active .tab__label')?.textContent,
  scrollH: document.querySelector('.screen.is-active .screen-scroll')?.scrollHeight
})""")
cdp.shot("50-m3-mobile-home.png")

# library via swipe left on radio card (screen gesture)
swipe(300, 250, 90, 250)
snap("swipe_to_library", """({screen: document.querySelector('.screen.is-active')?.dataset.screen, nav: document.querySelector('.tab.is-active .tab__label')?.textContent})""")
cdp.shot("51-m3-mobile-library.png")

# swipe right back home
swipe(90, 250, 300, 250)
snap("swipe_back_home", """({screen: document.querySelector('.screen.is-active')?.dataset.screen})""")

# open player from app bar
cdp.eval("document.querySelector('#home-player').click(); true")
time.sleep(1.2)
snap("player", """({
  open: document.querySelector('#app').classList.contains('has-track'),
  playerOpenClass: document.querySelector('#player-sheet')?.className,
  title: document.querySelector('#player-title')?.textContent,
  art: (()=>{const r=document.querySelector('#player-art').getBoundingClientRect(); return {w:Math.round(r.width), h:Math.round(r.height), top:Math.round(r.top), bottom:Math.round(r.bottom)}})(),
  contentOverflow: (()=>{const c=document.querySelector('.player-content'); return c.scrollHeight - c.clientHeight})(),
  playBtn: (()=>{const r=document.querySelector('#main-play').getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height)}})()
})""")
cdp.shot("52-m3-mobile-player.png")

# swipe art left -> next track
swipe(280, 330, 80, 330)
snap("swipe_next", """({title: document.querySelector('#player-title')?.textContent, artist: document.querySelector('#player-artist')?.textContent})""")

# swipe down on the player sheet to close
swipe(10, 520, 10, 700)
snap("swipe_close_player", """({open: document.querySelector('#app').classList.contains('has-track'), playerOpen: document.querySelector('#player-sheet')?.classList.contains('is-open')})""")

# swipe up on miniplayer to open player
cdp.eval("document.querySelector('#miniplayer')?.click(); true")
time.sleep(0.6)
cdp.eval("window.LumenDebug.state.playerOpen = false; document.querySelector('#app').classList.remove('has-track'); document.querySelector('#player-sheet')?.classList.remove('is-open'); document.querySelector('#miniplayer')?.classList.add('is-visible'); true")
time.sleep(0.3)
mini = cdp.eval("(()=>{const r=document.querySelector('#miniplayer').getBoundingClientRect(); return {x:Math.round(r.left+r.width/2), y:Math.round(r.top+r.height/2), vis:document.querySelector('#miniplayer').className}})()")
out["mini_rect"] = mini
swipe(mini["x"], mini["y"], mini["x"], mini["y"] - 120)
snap("swipe_up_mini", """({open: document.querySelector('#app').classList.contains('has-track'), title: document.querySelector('#player-title')?.textContent})""")
cdp.shot("53-m3-mobile-miniplayer-open.png")
cdp.eval("document.querySelector('#player-close')?.click(); true")
time.sleep(0.6)

# Catalog
cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
time.sleep(4.5)
snap("catalog", """({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  overflowX: document.documentElement.scrollWidth - innerWidth,
  sourceRow: (()=>{const r=document.querySelector('.catalog-sources').getBoundingClientRect(); return {w:Math.round(r.width), scroll:document.querySelector('.catalog-sources').scrollWidth}})(),
  clearIcon: document.querySelector('#catalog-search-clear .material-symbols-rounded')?.textContent
})""")
cdp.shot("54-m3-mobile-catalog.png")

# Settings
cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(1)
snap("settings", """({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  glass: !!document.querySelector('#glass-toggle'),
  themes: document.querySelectorAll('#theme-gallery .theme-card').length,
  selected: document.querySelector('#theme-gallery .theme-card.is-selected .theme-card__label')?.textContent,
  overflowX: document.documentElement.scrollWidth - innerWidth
})""")
cdp.shot("55-m3-mobile-settings.png")

# Light theme
cdp.eval("""(()=>{const s=JSON.parse(localStorage.getItem('lumen.settings.v2')||'{}'); s.theme='light'; localStorage.setItem('lumen.settings.v2', JSON.stringify(s)); return true})()""")
cdp.navigate(f"http://127.0.0.1:8877/?light={int(time.time())}", settle=2.5)
snap("light_home", """({
  mode: document.documentElement.dataset.theme,
  surface: getComputedStyle(document.documentElement).getPropertyValue('--md-surface').trim(),
  onSurface: getComputedStyle(document.documentElement).getPropertyValue('--md-on-surface').trim(),
  overflowX: document.documentElement.scrollWidth - innerWidth
})""")
cdp.shot("56-m3-mobile-light-home.png")
cdp.eval("document.querySelector('#intro-demo')?.click(); true")
time.sleep(2)
cdp.shot("57-m3-mobile-light-player.png")
snap("light_player", """({title: document.querySelector('#player-title')?.textContent, bg: getComputedStyle(document.querySelector('#player-sheet')).backgroundColor})""")

# 412x915 dark
cdp.eval("""(()=>{const s=JSON.parse(localStorage.getItem('lumen.settings.v2')||'{}'); s.theme='dark'; localStorage.setItem('lumen.settings.v2', JSON.stringify(s)); return true})()""")
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 412, "height": 915, "deviceScaleFactor": 1, "mobile": True})
cdp.navigate(f"http://127.0.0.1:8877/?wide={int(time.time())}", settle=2.5)
snap("wide_home", """({
  width: innerWidth, overflowX: document.documentElement.scrollWidth - innerWidth,
  gap: (()=>{const b=document.querySelector('.mini-brand').getBoundingClientRect(); const a=document.querySelector('.head-actions').getBoundingClientRect(); return Math.round(a.left-b.right)})(),
  tabTop: Math.round(document.querySelector('.tabbar').getBoundingClientRect().top)
})""")
cdp.shot("58-m3-mobile-412-home.png")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
