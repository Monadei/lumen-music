from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

c = CDP(9223)
c.call("Runtime.enable")
c.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
c.ws.settimeout(120)


def show_catalog() -> None:
    c.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
    time.sleep(0.4)
    c.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
    time.sleep(0.4)
    c.eval("(async () => { await LumenDebug.fetchCatalog('daft punk'); return true; })()")
    time.sleep(0.5)
    c.eval("document.querySelector('#catalog-list')?.scrollIntoView({ block: 'center' }); true")
    time.sleep(0.5)


c.call("Emulation.setDeviceMetricsOverride", {
    "width": 412, "height": 818, "deviceScaleFactor": 2.625, "mobile": True,
})
show_catalog()
print("mobile", json.dumps(c.eval("""(() => {
  const rows = [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0, 3);
  return rows.map((row) => {
    const actions = row.querySelector('.catalog-row__actions');
    const plus = row.querySelector('[data-catalog-save]');
    const dl = row.querySelector('[data-catalog-add]');
    const box = (node) => { if (!node) return null; const r = node.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      title: row.querySelector('.catalog-row__title')?.textContent,
      actions: box(actions), plus: box(plus), download: box(dl),
      overflow: row.scrollWidth > row.clientWidth + 1,
      plusIcon: plus?.innerText.trim(), downloadIcon: dl?.innerText.trim(),
    };
  });
})()"""), ensure_ascii=False, indent=2))
c.shot("plus-mobile-rows.png")

c.call("Emulation.setDeviceMetricsOverride", {
    "width": 1280, "height": 900, "deviceScaleFactor": 1, "mobile": False,
})
time.sleep(0.8)
show_catalog()
print("desktop", json.dumps(c.eval("""(() => {
  const rows = [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0, 3);
  return rows.map((row) => {
    const box = (node) => { if (!node) return null; const r = node.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      title: row.querySelector('.catalog-row__title')?.textContent,
      actions: box(row.querySelector('.catalog-row__actions')),
      plus: box(row.querySelector('[data-catalog-save]')),
      download: box(row.querySelector('[data-catalog-add]')),
      overflow: row.scrollWidth > row.clientWidth + 1,
    };
  });
})()"""), ensure_ascii=False, indent=2))
c.shot("plus-desktop-rows.png")
