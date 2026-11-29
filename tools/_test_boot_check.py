from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

c = CDP(9223)
c.call("Runtime.enable")
c.ws.settimeout(60)
c.navigate("http://127.0.0.1:8877/index.html?dev=plus2", settle=2.5)
c.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
print(json.dumps(c.eval("({debug: typeof LumenDebug, screen: document.querySelector('.screen.is-active')?.dataset.screen, app: !!document.querySelector('#app'), native: !!window.LumenNative})"), ensure_ascii=False))
print("errors", json.dumps([e for e in c.console() if e.get("level") in ("error", "exception")][-5:], ensure_ascii=False))
