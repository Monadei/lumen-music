from __future__ import annotations
import sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False,
})
cdp.navigate(f"http://127.0.0.1:8877/?desk={int(time.time())}", settle=2.2)
for screen in ("home", "catalog", "settings"):
    cdp.eval(f"document.querySelector('[data-goto=\"{screen}\"]')?.click(); true")
    time.sleep(0.8)
    print(cdp.shot(f"desk-{screen}.png"))
