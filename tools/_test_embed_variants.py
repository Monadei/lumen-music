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
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 430, "height": 900, "deviceScaleFactor": 2, "mobile": True})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=embedtest1"})
time.sleep(5)

variants = [
    ("current", "https://www.youtube.com/embed/a5uQMwRMHcs?autoplay=1&playsinline=1&rel=0&modestbranding=1"),
    ("origin", "https://www.youtube.com/embed/a5uQMwRMHcs?autoplay=1&playsinline=1&rel=0&modestbranding=1&origin=http%3A%2F%2F127.0.0.1%3A8877"),
    ("nocookie", "https://www.youtube-nocookie.com/embed/a5uQMwRMHcs?autoplay=1&playsinline=1&rel=0&modestbranding=1"),
    ("enablejsapi", "https://www.youtube.com/embed/a5uQMwRMHcs?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=http%3A%2F%2F127.0.0.1%3A8877"),
]

# Open the webplayer through the catalog flow so the sheet is visible.
cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]')?.click();
  window.LumenDebug.state.catalogSource = 'youtube';
  window.LumenDebug.state.catalogStatus = 'idle';
  window.LumenDebug.state.catalogCache.clear();
  await window.LumenDebug.fetchCatalog('daft punk');
  return true;
})()""")
time.sleep(1.5)
target = cdp.eval("""(() => {
  const row = [...document.querySelectorAll('.catalog-row')].find(r => r.querySelector('.catalog-row__source')?.textContent.includes('Клип'));
  if (!row) return null;
  row.scrollIntoView({ block: 'center' });
  const rect = row.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
})()""")
if target:
    cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": target["x"], "y": target["y"], "button": "left", "clickCount": 1})
    time.sleep(2)

for name, url in variants:
    cdp.eval(f"document.querySelector('#webplayer-frame').src = {json.dumps(url)}; true")
    time.sleep(7)
    print(name, cdp.shot(f"42-embed-{name}.png"))
