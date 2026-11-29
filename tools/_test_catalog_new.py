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
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=20261126.3"})
time.sleep(5)
print("errors", json.dumps([entry for entry in cdp.console() if entry.get("type") in ("error", "exception")][-8:], ensure_ascii=False, indent=2))
print("debug", cdp.eval("Object.keys(window.LumenDebug || {})"))

# Direct YouTube Music search
result = cdp.eval("window.LumenDebug.searchYouTubeMusic('daft punk').then((items) => ({ count: items.length, first: items.slice(0, 5) })).catch((error) => ({ error: String(error) }))")
print("yt-search", json.dumps(result, ensure_ascii=False, indent=2)[:3000])

# YouTube catalog rendering
cdp.eval("window.LumenDebug.state.catalogSource='youtube'; window.LumenDebug.state.catalogLimit=50; window.LumenDebug.fetchCatalog('daft punk'); true")
for _ in range(60):
    time.sleep(1)
    status = cdp.eval("window.LumenDebug.state.catalogStatus")
    if status in ("ready", "empty", "error"):
        break
print("yt-catalog", json.dumps(cdp.eval("""(() => ({
  status: window.LumenDebug.state.catalogStatus,
  count: window.LumenDebug.state.catalogItems.length,
  hasMore: window.LumenDebug.state.catalogHasMore,
  rows: document.querySelectorAll('.catalog-row').length,
  first: document.querySelector('.catalog-row__title')?.textContent || null,
  moreVisible: !document.querySelector('#catalog-more-wrap')?.hidden,
  error: window.LumenDebug.state.catalogError,
}))()"""), ensure_ascii=False, indent=2))

# SoundCloud page size and load more
cdp.eval("window.LumenDebug.state.catalogSource='soundcloud'; window.LumenDebug.state.catalogLimit=50; window.LumenDebug.state.catalogStatus='idle'; window.LumenDebug.fetchCatalog('lo-fi'); true")
for _ in range(60):
    time.sleep(1)
    status = cdp.eval("window.LumenDebug.state.catalogStatus")
    if status in ("ready", "empty", "error"):
        break
print("sc-first", json.dumps(cdp.eval("""(() => ({
  status: window.LumenDebug.state.catalogStatus,
  count: window.LumenDebug.state.catalogItems.length,
  limit: window.LumenDebug.state.catalogLimit,
  hasMore: window.LumenDebug.state.catalogHasMore,
  rows: document.querySelectorAll('.catalog-row').length,
  countText: document.querySelector('#catalog-count')?.textContent,
  moreVisible: !document.querySelector('#catalog-more-wrap')?.hidden,
  button: document.querySelector('#catalog-more')?.textContent,
  error: window.LumenDebug.state.catalogError,
}))()"""), ensure_ascii=False, indent=2))
cdp.eval("document.querySelector('#catalog-more')?.click(); true")
for _ in range(60):
    time.sleep(1)
    state = cdp.eval("window.LumenDebug.state.catalogLoadingMore")
    if not state:
        break
print("sc-more", json.dumps(cdp.eval("""(() => ({
  status: window.LumenDebug.state.catalogStatus,
  count: window.LumenDebug.state.catalogItems.length,
  limit: window.LumenDebug.state.catalogLimit,
  hasMore: window.LumenDebug.state.catalogHasMore,
  rows: document.querySelectorAll('.catalog-row').length,
  countText: document.querySelector('#catalog-count')?.textContent,
  moreVisible: !document.querySelector('#catalog-more-wrap')?.hidden,
  button: document.querySelector('#catalog-more')?.textContent,
  error: window.LumenDebug.state.catalogError,
}))()"""), ensure_ascii=False, indent=2))
