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
cdp.call(
    "Page.addScriptToEvaluateOnNewDocument",
    {"source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"},
)
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=20261126.3b"})
time.sleep(5)
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-6:], ensure_ascii=False)[:800])

res = cdp.eval("window.LumenDebug.searchYouTubeMusic('daft punk').then((items) => ({ count: items.length, sample: items.slice(0,3).map(i => [i.title, i.artist, i.duration]) })).catch((e) => ({ error: String(e) }))")
print("yt-search", json.dumps(res, ensure_ascii=False)[:900])

cdp.eval("window.LumenDebug.state.catalogSource='youtube'; window.LumenDebug.fetchCatalog('daft punk'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
print("yt-catalog", json.dumps(cdp.eval("(() => ({ status: window.LumenDebug.state.catalogStatus, count: window.LumenDebug.state.catalogItems.length, rows: document.querySelectorAll('.catalog-row').length, badge: document.querySelector('.catalog-row__source')?.textContent, more: !document.querySelector('#catalog-more-wrap')?.hidden }))()"), ensure_ascii=False)[:600])

cdp.eval("window.LumenDebug.state.catalogSource='soundcloud'; window.LumenDebug.state.catalogStatus='idle'; window.LumenDebug.fetchCatalog('lo-fi'); true")
for _ in range(60):
    time.sleep(1)
    if cdp.eval("['ready','empty','error'].includes(window.LumenDebug.state.catalogStatus)"):
        break
print("sc-first", json.dumps(cdp.eval("(() => ({ status: window.LumenDebug.state.catalogStatus, count: window.LumenDebug.state.catalogItems.length, limit: window.LumenDebug.state.catalogLimit, hasMore: window.LumenDebug.state.catalogHasMore, rows: document.querySelectorAll('.catalog-row').length, countText: document.querySelector('#catalog-count')?.textContent, more: !document.querySelector('#catalog-more-wrap')?.hidden, button: document.querySelector('#catalog-more')?.textContent }))()"), ensure_ascii=False)[:700])

cdp.eval("document.querySelector('#catalog-more')?.click(); true")
for _ in range(60):
    time.sleep(1)
    if not cdp.eval("window.LumenDebug.state.catalogLoadingMore"):
        break
print("sc-more", json.dumps(cdp.eval("(() => ({ status: window.LumenDebug.state.catalogStatus, count: window.LumenDebug.state.catalogItems.length, limit: window.LumenDebug.state.catalogLimit, hasMore: window.LumenDebug.state.catalogHasMore, rows: document.querySelectorAll('.catalog-row').length, countText: document.querySelector('#catalog-count')?.textContent, more: !document.querySelector('#catalog-more-wrap')?.hidden, button: document.querySelector('#catalog-more')?.textContent }))()"), ensure_ascii=False)[:700])

print("download-btn", json.dumps(cdp.eval("(() => { const row = [...document.querySelectorAll('.catalog-row')].find(r => r.querySelector('[data-catalog-add]')); const btn = row?.querySelector('[data-catalog-add]'); return { found: Boolean(row), icon: btn?.querySelector('.material-symbols-rounded')?.textContent?.trim(), label: btn?.getAttribute('aria-label'), title: row?.querySelector('.catalog-row__title')?.textContent }; })()"), ensure_ascii=False)[:500])
print("tabs", json.dumps(cdp.eval("[...document.querySelectorAll('[data-catalog-source]')].map(b => b.dataset.catalogSource)"), ensure_ascii=False))
