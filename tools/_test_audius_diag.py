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
c.navigate("http://127.0.0.1:8877/index.html?dev=audius-diag", settle=4)
c.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
print("boot", json.dumps(c.eval("({screen: document.querySelector('.screen.is-active')?.dataset.screen, debug: typeof LumenDebug, source: LumenDebug.state.catalogSource, status: LumenDebug.state.catalogStatus})"), ensure_ascii=False))
print("click-catalog", c.eval("(() => { const node = document.querySelector('[data-goto=\"catalog\"]'); if (!node) return 'missing'; node.click(); return 'clicked'; })()"))
time.sleep(0.7)
print("after-catalog", json.dumps(c.eval("({screen: document.querySelector('.screen.is-active')?.dataset.screen, source: LumenDebug.state.catalogSource, sourceButtons: document.querySelectorAll('[data-catalog-source]').length})"), ensure_ascii=False))
print("click-audius", c.eval("(() => { const node = document.querySelector('[data-catalog-source=\"audius\"]'); if (!node) return 'missing'; node.click(); return 'clicked'; })()"))
time.sleep(1.0)
print("after-audius", json.dumps(c.eval("({screen: document.querySelector('.screen.is-active')?.dataset.screen, source: LumenDebug.state.catalogSource, status: LumenDebug.state.catalogStatus, count: LumenDebug.state.catalogItems.length})"), ensure_ascii=False))
print("fetch", json.dumps(c.eval("(async () => { const t = performance.now(); await LumenDebug.fetchCatalog('daft punk'); return {ms: Math.round(performance.now() - t), source: LumenDebug.state.catalogSource, status: LumenDebug.state.catalogStatus, count: LumenDebug.state.catalogItems.length, error: LumenDebug.state.catalogError, first: LumenDebug.state.catalogItems[0] ? {id: LumenDebug.state.catalogItems[0].id, title: LumenDebug.state.catalogItems[0].title, provider: LumenDebug.state.catalogItems[0].provider, external: LumenDebug.state.catalogItems[0].external, hasAudio: !!LumenDebug.state.catalogItems[0].audio} : null}; })()"), ensure_ascii=False, indent=2))
print("rows", json.dumps(c.eval("[...document.querySelectorAll('#catalog-list .catalog-row')].slice(0,2).map(r => r.innerText.replace(/\\n/g, ' | '))"), ensure_ascii=False, indent=2))
