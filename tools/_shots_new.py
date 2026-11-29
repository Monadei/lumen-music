from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Page.addScriptToEvaluateOnNewDocument", {"source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?shots=20261126.3g"})
time.sleep(5)

# Desktop catalog: SoundCloud
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(1)
cdp.eval("window.LumenDebug.state.catalogSource='soundcloud'; window.LumenDebug.state.catalogStatus='idle'; window.LumenDebug.fetchCatalog('nujabes'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("document.querySelector('#catalog-scroll')?.scrollTo({top: 0}); true")
time.sleep(1)
print("desktop-sc", json.dumps(cdp.eval("""(() => ({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  moreVisible: !document.querySelector('#catalog-more-wrap')?.hidden,
  moreText: document.querySelector('#catalog-more')?.textContent,
  tabs: [...document.querySelectorAll('[data-catalog-source]')].map(b => [b.dataset.catalogSource, b.getBoundingClientRect().width, b.getBoundingClientRect().top]),
  firstIcon: document.querySelector('.catalog-row__add .material-symbols-rounded')?.textContent.trim(),
  note: document.querySelector('#catalog-note-text')?.textContent?.slice(0, 120),
  overflow: document.documentElement.scrollWidth > window.innerWidth,
}))()"""), ensure_ascii=False)[:1600])
print("shot-sc", cdp.shot("30-desktop-catalog-soundcloud.png"))

# YouTube tab
cdp.eval("document.querySelector('[data-catalog-source=\"youtube\"]')?.click(); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
time.sleep(1)
print("desktop-yt", json.dumps(cdp.eval("""(() => ({
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  badge: document.querySelector('.catalog-row__source')?.textContent,
  first: document.querySelector('.catalog-row__title')?.textContent,
  artist: document.querySelector('.catalog-row__copy > span')?.textContent,
  icon: document.querySelector('.catalog-row__add .material-symbols-rounded')?.textContent.trim(),
  note: document.querySelector('#catalog-note-text')?.textContent?.slice(0, 140),
}))()"""), ensure_ascii=False)[:1000])
print("shot-yt", cdp.shot("31-desktop-catalog-youtube.png"))

# Mobile catalog SoundCloud
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
time.sleep(1.5)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("document.querySelector('#catalog-scroll')?.scrollTo({top: 0}); true")
time.sleep(1)
print("mobile-sc", json.dumps(cdp.eval("""(() => ({
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  more: !document.querySelector('#catalog-more-wrap')?.hidden,
  tabs: [...document.querySelectorAll('[data-catalog-source]')].map(b => [b.dataset.catalogSource, Math.round(b.getBoundingClientRect().left), Math.round(b.getBoundingClientRect().top)]),
  overflow: document.documentElement.scrollWidth > window.innerWidth,
  dock: document.querySelector('.bottom-nav')?.getBoundingClientRect().toJSON(),
}))()"""), ensure_ascii=False)[:1600])
print("shot-mobile-sc", cdp.shot("32-mobile-catalog-soundcloud.png"))

# Mobile YouTube tab
cdp.eval("document.querySelector('[data-catalog-source=\"youtube\"]')?.click(); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
cdp.eval("document.querySelector('#catalog-scroll')?.scrollTo({top: 0}); true")
time.sleep(1)
print("shot-mobile-yt", cdp.shot("33-mobile-catalog-youtube.png"))
