from __future__ import annotations
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(60)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
print(json.dumps(cdp.eval("""(()=>{
  const pts = [[940,29],[920,29],[960,29],[900,29],[863,29],[985,29]];
  return pts.map(([x,y]) => ({
    x, y,
    els: document.elementsFromPoint(x,y).slice(0,5).map(el => ({
      tag: el.tagName, cls: el.className && String(el.className).slice(0,80),
      id: el.id, text: (el.textContent||'').trim().slice(0,40),
      rect: (r=>({l:Math.round(r.left),t:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)}))(el.getBoundingClientRect())
    }))
  }));
})()"""), ensure_ascii=False, indent=1))
print(json.dumps(cdp.eval("""(()=>{
  const brand = document.querySelector('.app-head .mini-brand span:last-child');
  const cs = getComputedStyle(brand);
  return {text: brand.textContent, transform: cs.textTransform, spacing: cs.letterSpacing, font: cs.fontFamily, size: cs.fontSize};
})()"""), ensure_ascii=False, indent=1))
