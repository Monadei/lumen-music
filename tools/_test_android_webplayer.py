from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ADB = Path(r"C:\Users\artem\AppData\Local\AstraAndroid\sdk\platform-tools\adb.exe")
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP


def adb(*args: str) -> str:
    result = subprocess.run(
        [str(ADB), *args], capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    return (result.stdout or "") + (result.stderr or "")


def forward() -> str:
    pid = adb("shell", "pidof", "com.lumen.player").strip().splitlines()
    if not pid:
        raise RuntimeError("Lumen is not running")
    adb("forward", "--remove", "tcp:9333")
    adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid[0]}")
    return pid[0]


def connect() -> CDP:
    last = None
    for _ in range(20):
        try:
            cdp = CDP(9333)
            cdp.call("Runtime.enable")
            if cdp.eval("document.readyState") in ("interactive", "complete"):
                return cdp
        except Exception as error:  # noqa: BLE001
            last = error
        time.sleep(1)
    raise RuntimeError(f"CDP unavailable: {last}")


def shot(cdp: CDP, name: str) -> str:
    data = subprocess.run([str(ADB), "exec-out", "screencap", "-p"], capture_output=True).stdout
    path = ROOT / "_screens" / name
    path.write_bytes(data)
    return str(path)


forward()
cdp = connect()
cdp.ws.settimeout(90)
cdp.eval("document.querySelector('#player-close')?.click(); true")

fake = {
    "id": "android-test-youtube-nomatch",
    "trackId": "android-test-youtube-nomatch",
    "provider": "youtube",
    "source": "youtube",
    "kind": "video",
    "external": True,
    "title": "zzzz qqqq unplayable 98765",
    "artist": "zzzz qqqq",
    "album": "YouTube Music",
    "duration": 200,
    "videoId": "nomatch98765",
    "url": "https://music.youtube.com/watch?v=nomatch98765",
    "embed": "https://www.youtube.com/embed/nomatch98765?autoplay=1&playsinline=1&rel=0&modestbranding=1",
}
print("launch", json.dumps(cdp.eval("""(async () => {
  const fake = %s;
  window.LumenDebug.state.runtime.set(fake.id, fake);
  window.LumenDebug.playTrack(fake.id, { autoplay: true, openPlayer: false });
  const started = performance.now();
  const deadline = Date.now() + 18000;
  while (Date.now() < deadline) {
    if (document.querySelector('#webplayer-layer')?.classList.contains('is-open')) {
      await new Promise(r => setTimeout(r, 700));
      return {
        ms: Math.round(performance.now() - started),
        open: true,
        title: document.querySelector('#webplayer-title')?.textContent,
        source: document.querySelector('#webplayer-source')?.textContent,
        findHidden: document.querySelector('#webplayer-find')?.hidden,
        findText: document.querySelector('#webplayer-find')?.textContent,
        note: document.querySelector('#webplayer-note')?.textContent,
        currentId: window.LumenDebug.state.currentId,
      };
    }
    await new Promise(r => setTimeout(r, 300));
  }
  return {
    open: false,
    currentId: window.LumenDebug.state.currentId,
    toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
  };
})()""" % json.dumps(fake, ensure_ascii=False)), ensure_ascii=False, indent=2))
print("webplayer-shot", shot(cdp, "android-release-webplayer.png"))

print("find", json.dumps(cdp.eval("""(async () => {
  document.querySelector('#webplayer-find')?.click();
  await new Promise(r => setTimeout(r, 1400));
  return {
    screen: document.querySelector('.screen.is-active')?.dataset.screen,
    source: window.LumenDebug.state.catalogSource,
    query: window.LumenDebug.state.catalogQuery,
    input: document.querySelector('#catalog-search')?.value,
    webplayerOpen: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
    status: window.LumenDebug.state.catalogStatus,
  };
})()"""), ensure_ascii=False, indent=2))
time.sleep(2)
print("find-shot", shot(cdp, "android-release-find.png"))
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-8:], ensure_ascii=False)[:1200])
