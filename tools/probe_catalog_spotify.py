from __future__ import annotations
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Network.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?catalog={int(time.time())}", settle=1.8)
cdp.eval("document.querySelector('.tabbar [data-goto=\"catalog\"]').click(); true")
time.sleep(1.0)

# Switch to SoundCloud.
cdp.eval("""(() => {
  const b = [...document.querySelectorAll('[data-catalog-source]')].find(x => x.dataset.catalogSource === 'soundcloud');
  b?.click();
  return !!b;
})()""")
for wait in (3, 6, 10):
    time.sleep(wait)
    info = cdp.eval("""({
      source: [...document.querySelectorAll('[data-catalog-source]')].find(b => b.classList.contains('is-active'))?.dataset.catalogSource,
      status: window.LumenDebug?.state?.catalogStatus,
      error: window.LumenDebug?.state?.catalogError,
      rows: document.querySelectorAll('#catalog-list .catalog-row').length,
      count: document.querySelector('#catalog-count')?.textContent,
      note: document.querySelector('#catalog-note-text')?.textContent,
      first: [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0,3).map(r => r.innerText.replace(/\\n/g, ' | ').slice(0,120)),
    })""")
    print(wait, json.dumps(info, ensure_ascii=False, indent=1))
    if (info or {}).get("rows"):
        break
print(cdp.shot("parity-desktop-catalog-sc.png"))

# Click the first streaming row and see whether a real stream is prepared.
cdp.eval("document.querySelector('#catalog-list .catalog-row')?.click(); true")
for wait in (2, 5, 9):
    time.sleep(wait)
    info = cdp.eval("""({
      current: window.LumenDebug?.state?.currentTrack ? {
        title: window.LumenDebug.state.currentTrack.title,
        source: window.LumenDebug.state.currentTrack.source,
        scId: window.LumenDebug.state.currentTrack.scId,
        hls: !!window.LumenDebug.state.currentTrack.hlsUrl,
        audio: !!window.LumenDebug.state.currentTrack.audio,
      } : null,
      audioSrc: (window.LumenDebug?.audio?.src || '').slice(0, 60),
      hlsReady: window.LumenDebug?.audio?.readyState,
      paused: window.LumenDebug?.audio?.paused,
      error: window.LumenDebug?.audio?.error?.code || null,
      rows: document.querySelectorAll('#catalog-list .catalog-row').length,
      webplayerOpen: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
    })""")
    print("play", wait, json.dumps(info, ensure_ascii=False, indent=1))
    if (info or {}).get("current"):
        break
print(cdp.shot("parity-desktop-catalog-playing.png"))
print("logs", json.dumps(cdp.console()[-20:], ensure_ascii=False, indent=2))
