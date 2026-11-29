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
c.ws.settimeout(120)
c.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
print("fetch", json.dumps(c.eval("(async () => { const t = performance.now(); await LumenDebug.fetchCatalog('daft punk'); return {ms: Math.round(performance.now() - t), status: LumenDebug.state.catalogStatus, count: LumenDebug.state.catalogItems.length, error: LumenDebug.state.catalogError}; })()"), ensure_ascii=False))
print("rows", json.dumps(c.eval("[...document.querySelectorAll('#catalog-list .catalog-row')].slice(0, 3).map(r => ({text: r.innerText.replace(/\\n/g, ' | '), actions: r.querySelectorAll('.catalog-row__actions .catalog-row__add').length, save: !!r.querySelector('[data-catalog-save]'), dl: !!r.querySelector('[data-catalog-add]'), overflow: r.scrollWidth > r.clientWidth}))"), ensure_ascii=False, indent=2))
c.shot("plus-1-catalog.png")
