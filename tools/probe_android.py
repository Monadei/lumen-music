from __future__ import annotations
import base64, json, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9333)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")

def shot(name):
    data = cdp.call("Page.captureScreenshot", {"format": "png"})
    path = ROOT / "_screens" / name
    path.write_bytes(base64.b64decode(data["data"]))
    return str(path)

print("boot", json.dumps(cdp.eval("""({
  url: location.href,
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  native: !!window.LumenNative,
  proxy: typeof window.LumenNative?.proxyBase === 'function' ? window.LumenNative.proxyBase() : null,
  online: navigator.onLine,
  size: [innerWidth, innerHeight, devicePixelRatio],
  quick: document.querySelectorAll('.quick-tile').length,
  quickCols: getComputedStyle(document.querySelector('.home-quick')).gridTemplateColumns,
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
})""", await_promise=True), ensure_ascii=False))

cdp.eval("document.querySelector('[data-goto=\"settings\"]').click(); true")
time.sleep(1)
print("logo before", cdp.eval("document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset || null", await_promise=False))
cdp.eval("document.querySelector('[data-logo-preset=\"wave\"]')?.click(); true")
time.sleep(2)
print("logo after", cdp.eval("""({
  selected: document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset || null,
  toast: document.querySelector('#toast')?.innerText,
  mark: document.querySelector('[data-logo-mark] use')?.getAttribute('href'),
})""", await_promise=True))
print(shot("android-settings-logo.png"))

cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
time.sleep(1)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(1)
cdp.eval("""(() => {
  const input = document.querySelector('#catalog-search');
  if (!input) return false;
  input.value = 'lo-fi';
  document.querySelector('#catalog-search-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
})()""")
for _ in range(20):
    time.sleep(1)
    status = cdp.eval("document.querySelector('#catalog-state')?.hidden === false ? document.querySelector('#catalog-state')?.className : 'list'", await_promise=False)
    if status != 'list':
        break
print("catalog", json.dumps(cdp.eval("""({
  status: document.querySelector('#catalog-state')?.className,
  hidden: document.querySelector('#catalog-state')?.hidden,
  text: document.querySelector('#catalog-state')?.innerText.slice(0, 220),
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  first: [...document.querySelectorAll('.catalog-row')].slice(0, 2).map(r => r.innerText.replace(/\\n/g, ' | ')),
})""", await_promise=True), ensure_ascii=False, indent=2))
print(shot("android-catalog-soundcloud.png"))

cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
time.sleep(0.8)
print(shot("android-home.png"))
print("logs", json.dumps(cdp.console()[-12:], ensure_ascii=False, indent=2))
