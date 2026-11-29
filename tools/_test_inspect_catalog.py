from __future__ import annotations

import json
import sys

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

c = CDP(9223)
c.call("Runtime.enable")
print(json.dumps(c.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  source: LumenDebug.state.catalogSource,
  query: LumenDebug.state.catalogQuery,
  status: LumenDebug.state.catalogStatus,
  error: LumenDebug.state.catalogError,
  count: LumenDebug.state.catalogItems.length,
  proxy: window.LumenProxyBase || null,
  first: LumenDebug.state.catalogItems[0] || null,
  note: document.querySelector('#catalog-state')?.innerText,
})"""), ensure_ascii=False, indent=2))
