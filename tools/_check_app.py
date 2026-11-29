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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?fresh=1"})
time.sleep(4)
print("ready", cdp.eval("document.readyState"))
print("app", cdp.eval("Boolean(document.querySelector('#app'))"))
print("errors", json.dumps([entry for entry in cdp.console() if entry.get("type") in ("error", "exception")][-10:], ensure_ascii=False, indent=2))
print("state", cdp.eval("window.LumenDebug?.state?.catalogSource || null"))
