"""Functional checks: import, Apple previews, offline shell."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from ui_test import CDP, ROOT


def wait_for(cdp, expression: str, timeout: float = 30.0, interval: float = 0.4):
    deadline = time.time() + timeout
    while time.time() < deadline:
        value = cdp.eval(expression)
        if value:
            return value
        time.sleep(interval)
    return None


def main() -> int:
    cdp = CDP()
    cdp.call("Page.enable")
    cdp.call("Runtime.enable")
    cdp.call("Log.enable")
    cdp.call("Network.enable")
    cdp.call("DOM.enable")
    cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.call("Emulation.setDeviceMetricsOverride", {
        "width": 412, "height": 915, "deviceScaleFactor": 2, "mobile": True,
    })
    cdp.navigate(f"http://127.0.0.1:8877/?func={int(time.time())}", settle=1.8)
    result = {}

    # Import a local WAV through the real file input.
    doc = cdp.call("DOM.getDocument", {"depth": -1})
    node = cdp.call("DOM.querySelector", {"nodeId": doc["root"]["nodeId"], "selector": "#file-input"})
    wav = ROOT / "assets" / "audio" / "afterglow.wav"
    cdp.call("DOM.setFileInputFiles", {"files": [str(wav)], "nodeId": node["nodeId"]})
    imported = wait_for(cdp, "document.querySelector('#toast-text')?.textContent?.includes('добавлен') && document.querySelector('#toast-text').textContent", timeout=30)
    result["import_toast"] = imported
    time.sleep(1)
    result["import_state"] = cdp.eval("""({
      userTracks: window.Lumen.state?.userTracks?.length,
      libraryRows: document.querySelectorAll('#library-list .track-row').length,
      title: document.querySelector('#library-list .track-row .track-title span')?.textContent,
    })""")

    # Apple previews.
    cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
    time.sleep(1)
    cdp.eval("document.querySelector('[data-catalog-source=\"apple\"]').click(); true")
    time.sleep(5)
    result["apple"] = cdp.eval("""({
      source: [...document.querySelectorAll('[data-catalog-source]')].find(b => b.classList.contains('is-active'))?.dataset.catalogSource,
      rows: document.querySelectorAll('.catalog-row').length,
      first: document.querySelector('.catalog-row strong')?.textContent,
      duration: document.querySelector('.catalog-row__preview')?.textContent,
      previewClass: document.querySelector('.catalog-row__preview')?.classList.contains('is-preview'),
      note: document.querySelector('#catalog-note-text')?.textContent,
    })""")
    result["apple_shot"] = cdp.shot("30-apple-final.png")

    # Service worker offline reload.
    cdp.eval("document.querySelector('[data-goto=\"home\"]').click(); true")
    ready = cdp.eval("navigator.serviceWorker.ready.then(r => ({ active: !!r.active, script: r.active?.scriptURL }))")
    result["sw_ready"] = ready
    if ready:
        cdp.navigate(f"http://127.0.0.1:8877/?online={int(time.time())}", settle=1.5)
        cdp.eval("navigator.serviceWorker.ready.then(() => true)")
        result["controlled_before"] = cdp.eval("Boolean(navigator.serviceWorker.controller)")
        cdp.call("Network.emulateNetworkConditions", {
            "offline": True, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1,
        })
        try:
            cdp.call("Page.reload", {"ignoreCache": True})
        except Exception:
            pass
        time.sleep(2.5)
        result["offline_boot"] = cdp.eval("""({
          title: document.title,
          app: !!document.querySelector('#app'),
          screen: document.querySelector('.screen.is-active')?.dataset.screen,
          rows: document.querySelectorAll('.track-row').length,
          text: document.querySelector('.home-intro h1')?.textContent,
        })""")
        result["offline_shot"] = cdp.shot("31-offline-final.png")
        cdp.call("Network.emulateNetworkConditions", {
            "offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1,
        })

    result["logs"] = cdp.console()[-15:]
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as error:
        print("TEST FAILED:", repr(error))
        sys.exit(1)
