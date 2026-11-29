from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(120)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Network.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?m3={int(time.time())}", settle=2)
cdp.eval("""(async()=>{
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
  return true;
})()""")
cdp.navigate(f"http://127.0.0.1:8877/?m3={int(time.time())}", settle=3)

out = {}

def snap(tag, expr):
    try:
        out[tag] = cdp.eval(expr)
    except Exception as e:
        out[tag] = {"error": str(e)[:800]}

snap("boot", """({
  ready: document.readyState,
  fonts: document.fonts.status,
  roboto: getComputedStyle(document.body).fontFamily,
  primary: getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim(),
  surface: getComputedStyle(document.documentElement).getPropertyValue('--md-surface').trim(),
  glassClass: document.documentElement.classList.contains('glass'),
  m3: [...document.styleSheets].some(s => (s.href||'').includes('m3.css')),
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  tabs: document.querySelectorAll('.tab').length,
  headIcons: [...document.querySelectorAll('.head-actions .material-symbols-rounded')].map(n=>n.textContent),
  errors: window.__errors || []
})""")
cdp.shot("40-m3-desktop-home.png")

# Library + search clearing
cdp.eval("document.querySelector('[data-goto=\"library\"]').click(); true")
time.sleep(1.0)
snap("library", """({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  title: document.querySelector('.screen.is-active h1')?.textContent,
  rows: document.querySelectorAll('#library-list .track-row').length,
  fontTitle: getComputedStyle(document.querySelector('.screen.is-active h1')).fontSize
})""")
cdp.eval("""(()=>{const i=document.querySelector('#library-search'); i.value='after'; i.dispatchEvent(new Event('input',{bubbles:true})); return true})()""")
time.sleep(0.5)
snap("library_search", "({value:document.querySelector('#library-search').value, has:document.querySelector('#library-search-form').classList.contains('has-value'), rows:document.querySelectorAll('#library-list .track-row').length})")
cdp.eval("document.querySelector('#library-search-clear').click(); true")
time.sleep(0.5)
snap("library_cleared", "({value:document.querySelector('#library-search').value, has:document.querySelector('#library-search-form').classList.contains('has-value'), rows:document.querySelectorAll('#library-list .track-row').length})")

# Catalog + clear. Wait for results.
cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
time.sleep(5)
snap("catalog", """({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  query: document.querySelector('#catalog-search').value,
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  sources: document.querySelectorAll('.catalog-source').length
})""")
cdp.eval("""(()=>{const i=document.querySelector('#catalog-search'); i.value='jazz'; i.dispatchEvent(new Event('input',{bubbles:true})); i.closest('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})); return true})()""")
time.sleep(5)
snap("catalog_search", "({value:document.querySelector('#catalog-search').value, has:document.querySelector('#catalog-search-form').classList.contains('has-value'), title:document.querySelector('#catalog-title')?.textContent})")
cdp.eval("document.querySelector('#catalog-search-clear').click(); true")
time.sleep(4)
snap("catalog_cleared", "({value:document.querySelector('#catalog-search').value, has:document.querySelector('#catalog-search-form').classList.contains('has-value'), title:document.querySelector('#catalog-title')?.textContent, rows:document.querySelectorAll('#catalog-list .catalog-row').length})")
cdp.shot("41-m3-desktop-catalog.png")

# Favorites + settings
cdp.eval("document.querySelector('[data-goto=\"favorites\"]').click(); true")
time.sleep(0.8)
cdp.shot("42-m3-desktop-favorites.png")
cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(0.8)
snap("settings", """({
  cards: document.querySelectorAll('#settings-scroll .settings-card').length,
  glassRow: !!document.querySelector('#glass-toggle'),
  themes: document.querySelectorAll('#theme-gallery .theme-card').length,
  selected: document.querySelector('#theme-gallery .theme-card.is-selected .theme-card__label')?.textContent,
  segmented: getComputedStyle(document.querySelector('.theme-segment button')).borderRadius,
  cardBg: getComputedStyle(document.querySelector('#settings-scroll .settings-card')).backgroundColor
})""")
cdp.shot("43-m3-desktop-settings.png")

# Player with demo
cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
time.sleep(0.7)
cdp.eval("document.querySelector('#intro-demo')?.click(); true")
time.sleep(2.5)
snap("player", """({
  open: document.querySelector('#app').classList.contains('has-track'),
  title: document.querySelector('#player-title')?.textContent,
  art: document.querySelector('#player-cover')?.src?.slice(0,40),
  playing: document.querySelector('#app').classList.contains('is-playing'),
  bodyFont: getComputedStyle(document.body).fontFamily,
  playerBg: getComputedStyle(document.querySelector('#player-sheet')).backgroundColor
})""")
cdp.shot("44-m3-desktop-player.png")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
