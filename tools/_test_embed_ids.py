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
cdp.call("Emulation.setUserAgentOverride", {
    "userAgent": "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=embedtest2"})
time.sleep(5)

# Directly create a simple full-size iframe overlay page to isolate the embed.
cdp.eval("""(() => {
  document.body.innerHTML = '';
  const frame = document.createElement('iframe');
  frame.id = 'probe';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0;background:#000;z-index:99999';
  document.body.appendChild(frame);
  return true;
})()""")
for name, vid in [("song", "khnokW3Mw24"), ("zoo", "jNQXAC9IVRw"), ("rick", "dQw4w9WgXcQ"), ("onemore", "FGBhQbmPwH8")]:
    cdp.eval(f"document.querySelector('#probe').src = {json.dumps('https://www.youtube.com/embed/' + vid + '?autoplay=0&playsinline=1&rel=0&modestbranding=1')}; true")
    time.sleep(6)
    print(name, cdp.shot(f"43-embed-{name}.png"))
