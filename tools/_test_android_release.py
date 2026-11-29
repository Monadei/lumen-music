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
print("boot", json.dumps(cdp.eval("""({
  url: location.href,
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  proxy: window.LumenNative?.proxyBase(),
  online: navigator.onLine,
})"""), ensure_ascii=False))

# --- SoundCloud catalogue -> in-app full track ------------------------------
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(0.8)
cdp.eval("""(() => {
  const input = document.querySelector('#catalog-search');
  if (!input) return false;
  input.value = 'daft punk';
  document.querySelector('#catalog-search-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
})()""")
for _ in range(35):
    time.sleep(1)
    probe = cdp.eval("""({
      rows: document.querySelectorAll('.catalog-row').length,
      stateHidden: document.querySelector('#catalog-state')?.hidden,
      stateText: document.querySelector('#catalog-state')?.innerText || '',
      status: window.LumenDebug?.state.catalogStatus,
    })""")
    if probe and probe.get("rows"):
        break
print("catalog", json.dumps(cdp.eval("""({
  status: window.LumenDebug.state.catalogStatus,
  source: window.LumenDebug.state.catalogSource,
  count: window.LumenDebug.state.catalogItems.length,
  rows: document.querySelectorAll('.catalog-row').length,
  stateText: document.querySelector('#catalog-state')?.innerText?.slice(0, 160),
  first: [...document.querySelectorAll('.catalog-row')].slice(0, 3).map(r => r.innerText.replace(/\\n/g, ' | ')),
})"""), ensure_ascii=False, indent=2))
print("catalog-shot", shot(cdp, "android-release-catalog.png"))

cdp.eval("document.querySelector('#catalog-list .catalog-row')?.click(); true")
result = None
for _ in range(25):
    time.sleep(1)
    info = cdp.eval("""(() => {
      const s = window.LumenDebug?.state;
      const a = window.LumenDebug?.audio;
      return {
        title: s?.currentTrack?.title || null,
        artist: s?.currentTrack?.artist || null,
        source: s?.currentTrack?.source || null,
        scId: s?.currentTrack?.scId || null,
        hls: !!s?.currentTrack?.hlsUrl,
        currentTime: a ? Number(a.currentTime.toFixed(1)) : null,
        paused: a ? a.paused : null,
        ready: a ? a.readyState : null,
        error: a?.error?.code || null,
        context: document.querySelector('#player-context')?.textContent,
        miniTitle: document.querySelector('#mini-title')?.textContent,
        webplayerOpen: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
      };
    })()""")
    if info and info.get("currentTime") is not None and info["currentTime"] > 1:
        time.sleep(1.5)
        later = cdp.eval("window.LumenDebug.audio.currentTime")
        info["laterTime"] = round(later, 1) if later else later
        info["advanced"] = bool(later and later > info["currentTime"])
        result = info
        break
    result = info
print("soundcloud-play", json.dumps(result, ensure_ascii=False, indent=2))
print("play-shot", shot(cdp, "android-release-soundcloud-play.png"))
cdp.eval("document.querySelector('#player-close')?.click(); true")
time.sleep(0.5)

# --- Synthetic YouTube row must fall back to a full SoundCloud track --------
fake = {
    "id": "android-test-youtube-one-more-time",
    "trackId": "android-test-youtube-one-more-time",
    "provider": "youtube",
    "source": "youtube",
    "kind": "video",
    "external": True,
    "title": "One More Time",
    "artist": "Daft Punk",
    "album": "YouTube Music",
    "duration": 322,
    "videoId": "FGBhQbmPwH8",
    "url": "https://music.youtube.com/watch?v=FGBhQbmPwH8",
    "embed": "https://www.youtube.com/embed/FGBhQbmPwH8?autoplay=1&playsinline=1&rel=0&modestbranding=1",
}
print("fake", json.dumps(cdp.eval("""(async () => {
  const fake = %s;
  window.LumenDebug.state.runtime.set(fake.id, fake);
  window.LumenDebug.playTrack(fake.id, { autoplay: true, openPlayer: true });
  const started = performance.now();
  const deadline = Date.now() + 26000;
  while (Date.now() < deadline) {
    const a = window.LumenDebug.audio;
    if (window.LumenDebug.state.currentId === fake.id && a.currentTime > 1) {
      await new Promise(r => setTimeout(r, 1500));
      return {
        ms: Math.round(performance.now() - started),
        found: true,
        currentTime: Number(a.currentTime.toFixed(1)),
        duration: Number.isFinite(a.duration) ? Math.round(a.duration) : a.duration,
        paused: a.paused,
        hls: Boolean(window.LumenDebug.state.currentTrack?.hlsUrl),
        fullSource: window.LumenDebug.state.currentTrack?.fullTrackSource,
        fullTitle: window.LumenDebug.state.currentTrack?.fullTrackTitle,
        context: document.querySelector('#player-context')?.textContent,
        album: document.querySelector('#player-album')?.textContent,
        toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
        webplayerOpen: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
      };
    }
    await new Promise(r => setTimeout(r, 350));
  }
  const a = window.LumenDebug.audio;
  return {
    found: false,
    currentId: window.LumenDebug.state.currentId,
    currentTime: a.currentTime,
    paused: a.paused,
    ready: a.readyState,
    error: a.error?.code || null,
    fullSource: window.LumenDebug.state.currentTrack?.fullTrackSource || null,
    context: document.querySelector('#player-context')?.textContent,
    webplayerOpen: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
    toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
  };
})()""" % json.dumps(fake, ensure_ascii=False)), ensure_ascii=False, indent=2))
print("fallback-shot", shot(cdp, "android-release-fallback-play.png"))

print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-8:], ensure_ascii=False)[:1200])
