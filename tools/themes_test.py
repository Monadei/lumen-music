from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP(); cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?themes={int(time.time())}", settle=2)
cdp.eval("localStorage.removeItem('lumen.settings.v2'); true")
cdp.navigate(f"http://127.0.0.1:8877/?themes={int(time.time())}", settle=2)
cdp.eval("document.querySelector('.tabbar [data-goto=\\\"settings\\\"]').click(); true")
time.sleep(0.8)
out = {}
def snap(tag, expr): out[tag] = cdp.eval(expr)

snap("default", """({
  cards: document.querySelectorAll('#theme-gallery .theme-card').length,
  first: document.querySelector('#theme-gallery .theme-card__label')?.textContent,
  selected: document.querySelector('#theme-gallery .theme-card.is-selected .theme-card__label')?.textContent,
  current: document.querySelector('#theme-current')?.textContent,
  title: document.querySelector('#theme-family-title')?.textContent,
  hint: document.querySelector('#theme-family-hint')?.textContent,
  chips: [...document.querySelectorAll('#theme-families .chip')].map(c=>c.textContent),
  dynamic: document.querySelector('#dynamic-color')?.checked,
  primary: getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim(),
  stored: localStorage.getItem('lumen.settings.v2')
})""")
for fam, expected in [("material", 7), ("lumen", 12), ("pixel", 11)]:
    cdp.eval(f"document.querySelector('[data-theme-family=\\\"{fam}\\\"]').click(); true")
    time.sleep(0.35)
    snap(f"family_{fam}", "({cards:document.querySelectorAll('#theme-gallery .theme-card').length, title:document.querySelector('#theme-family-title')?.textContent, selected:document.querySelector('#theme-gallery .theme-card.is-selected .theme-card__label')?.textContent||null, hint:document.querySelector('#theme-family-hint')?.textContent})")

cdp.eval("document.querySelector('[data-theme-id=\\\"pixel-mint\\\"]').click(); true")
time.sleep(0.8)
snap("mint", """({
  selected: document.querySelector('#theme-gallery .theme-card.is-selected .theme-card__label')?.textContent,
  current: document.querySelector('#theme-current')?.textContent,
  primary: getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim(),
  surface: getComputedStyle(document.documentElement).getPropertyValue('--md-surface').trim(),
  toast: document.querySelector('#toast')?.innerText,
  stored: JSON.parse(localStorage.getItem('lumen.settings.v2')||'{}')
})""")
cdp.shot("20-themes-pixel.png")

cdp.eval("document.querySelector('[data-theme-value=\\\"light\\\"]').click(); true")
time.sleep(1.2)
snap("light", "({theme:document.documentElement.dataset.theme, primary:getComputedStyle(document.documentElement).getPropertyValue('--md-primary').trim(), surface:getComputedStyle(document.documentElement).getPropertyValue('--md-surface').trim()})")
cdp.shot("21-themes-light.png")
cdp.eval("document.querySelector('[data-theme-value=\\\"dark\\\"]').click(); true")
time.sleep(0.8)
print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-20:], ensure_ascii=False, indent=1))
