from __future__ import annotations
import json, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False,
})
cdp.navigate(f"http://127.0.0.1:8877/?desktop={int(time.time())}", settle=1.6)
print("home", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  size: [innerWidth, innerHeight],
  quick: document.querySelectorAll('.quick-tile').length,
  quickCols: getComputedStyle(document.querySelector('.home-quick')).gridTemplateColumns,
  search: getComputedStyle(document.querySelector('#desktop-search-form')).display,
  searchWidth: document.querySelector('#desktop-search-form')?.getBoundingClientRect().width,
  brand: getComputedStyle(document.querySelector('.mini-brand')).display,
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
  player: document.querySelector('#player-sheet')?.getBoundingClientRect().toJSON(),
  bodyScroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
})"""), ensure_ascii=False, indent=2))
print(cdp.shot("desktop-home-final.png"))

cdp.eval("document.querySelector('#desktop-search-form input').value = 'lo-fi'; document.querySelector('#desktop-search-form').dispatchEvent(new Event('submit', {bubbles:true,cancelable:true})); true")
time.sleep(1.5)
print("search", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  query: document.querySelector('#catalog-search')?.value,
  source: [...document.querySelectorAll('[data-catalog-source]')].find(b => b.classList.contains('is-active'))?.dataset.catalogSource,
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
})"""), ensure_ascii=False))
print(cdp.shot("desktop-catalog-final.png"))
print("source-style", json.dumps(cdp.eval("""(() => {
  const el = document.querySelector('.catalog-source.is-active');
  if (!el) return null;
  const cs = getComputedStyle(el);
  const before = getComputedStyle(el, '::before');
  const after = getComputedStyle(el, '::after');
  return {
    activeElement: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName,
    focus: el.matches(':focus'), focusVisible: el.matches(':focus-visible'),
    boxShadow: cs.boxShadow, outline: cs.outline, filter: cs.filter,
    background: cs.backgroundImage, border: cs.borderColor,
    before: { content: before.content, boxShadow: before.boxShadow, filter: before.filter },
    after: { content: after.content, boxShadow: after.boxShadow, filter: after.filter },
  };
})()"""), ensure_ascii=False, indent=2))

cdp.eval("document.querySelector('#desktop-settings')?.click(); true")
time.sleep(0.7)
print(cdp.shot("desktop-settings-final.png"))
print("logs", json.dumps(cdp.console()[-10:], ensure_ascii=False, indent=2))
