from __future__ import annotations
import base64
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
    result = subprocess.run([str(ADB), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return (result.stdout or "") + (result.stderr or "")


def forward() -> str:
    pid = adb("shell", "pidof", "com.lumen.player").strip().splitlines()
    if not pid:
        return ""
    adb("forward", "--remove", "tcp:9333")
    adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid[0]}")
    return pid[0]


for _ in range(30):
    if forward():
        break
    time.sleep(1)

cdp = None
for _ in range(30):
    try:
        candidate = CDP(9333)
        candidate.call("Runtime.enable")
        state = candidate.eval("typeof document === 'undefined' ? 'loading' : document.readyState")
        if state in ("interactive", "complete"):
            cdp = candidate
            break
    except Exception:
        pass
    time.sleep(1)
if cdp is None:
    raise RuntimeError("CDP unavailable")
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")


def shot(name: str):
    data = cdp.call("Page.captureScreenshot", {"format": "png"})
    path = ROOT / "_screens" / name
    path.write_bytes(base64.b64decode(data["data"]))
    return str(path)


# Go to the catalog and find SoundCloud tracks.
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(0.5)
cdp.eval("""(() => {
  const input = document.querySelector('#catalog-search');
  input.value = 'lo-fi';
  document.querySelector('#catalog-search-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
})()""")
for _ in range(30):
    time.sleep(1)
    if cdp.eval("document.querySelectorAll('.catalog-row').length"):
        break

# Instrument audio and hls.js before starting playback.
print("instrument", cdp.eval("""(() => {
  const a = window.LumenDebug.audio;
  window.__audioEvents = [];
  ['loadstart','loadedmetadata','loadeddata','canplay','canplaythrough','playing','pause','waiting','stalled','error','emptied','abort','ended'].forEach((name) => {
    a.addEventListener(name, () => window.__audioEvents.push({
      name,
      ready: a.readyState,
      network: a.networkState,
      paused: a.paused,
      time: Number(a.currentTime.toFixed(2)),
      error: a.error?.code || null,
    }));
  });
  const O = window.Hls;
  if (O && !window.__hlsPatched) {
    const W = function (...args) {
      const inst = new O(...args);
      inst.on(O.Events.MANIFEST_PARSED, () => window.__audioEvents.push({ name: 'hls-manifest' }));
      inst.on(O.Events.FRAG_LOADED, () => window.__audioEvents.push({ name: 'hls-frag' }));
      inst.on(O.Events.ERROR, (_event, data) => window.__audioEvents.push({
        name: 'hls-error',
        type: data?.type,
        details: data?.details,
        fatal: Boolean(data?.fatal),
        url: String(data?.url || '').slice(0, 90),
      }));
      return inst;
    };
    W.prototype = O.prototype;
    Object.assign(W, O);
    window.Hls = W;
    window.__hlsPatched = true;
  }
  return { supported: Boolean(O?.isSupported?.()), patched: Boolean(window.__hlsPatched) };
})()"""), ensure_ascii=False)

cdp.eval("document.querySelector('#catalog-list .catalog-row')?.click(); true")
info = None
for second in range(1, 41):
    time.sleep(1)
    info = cdp.eval("""(() => {
      const s = window.LumenDebug.state;
      const a = window.LumenDebug.audio;
      return {
        title: s.currentTrack?.title || null,
        source: s.currentTrack?.source || null,
        scId: s.currentTrack?.scId || null,
        hls: Boolean(s.currentTrack?.hlsUrl),
        src: String(a.src || '').slice(0, 40),
        paused: a.paused,
        ready: a.readyState,
        network: a.networkState,
        time: Number(a.currentTime.toFixed(2)),
        duration: Number.isFinite(a.duration) ? Number(a.duration.toFixed(1)) : null,
        volume: a.volume,
        muted: a.muted,
        loading: document.querySelector('#app')?.classList.contains('is-loading'),
        miniIcon: document.querySelector('#mini-play-icon')?.textContent,
        events: (window.__audioEvents || []).slice(-6),
      };
    })()""")
    if second in (1, 2, 3, 5, 8, 12, 16, 20, 25, 30, 35, 40):
        print(second, json.dumps(info, ensure_ascii=False))
    if info and info.get("time", 0) > 0.8 and not info.get("paused"):
        break

# If still silent, tap the play button with a real touch.
if not info or info.get("paused") or info.get("time", 0) <= 0.2:
    rect = cdp.eval("document.querySelector('#mini-play')?.getBoundingClientRect().toJSON()")
    print("tap-play", rect)
    if rect:
        x = int(rect["x"] + rect["width"] / 2)
        y = int(rect["y"] + rect["height"] / 2)
        cdp.call("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 1}]})
        time.sleep(0.08)
        cdp.call("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        for second in range(1, 16):
            time.sleep(1)
            info = cdp.eval("""(() => {
              const a = window.LumenDebug.audio;
              return {
                paused: a.paused, ready: a.readyState, network: a.networkState,
                time: Number(a.currentTime.toFixed(2)),
                miniIcon: document.querySelector('#mini-play-icon')?.textContent,
                loading: document.querySelector('#app')?.classList.contains('is-loading'),
                toast: document.querySelector('#toast')?.innerText || '',
                events: (window.__audioEvents || []).slice(-8),
              };
            })()""")
            print("post-tap", second, json.dumps(info, ensure_ascii=False))
            if info and info.get("time", 0) > 0.8 and not info.get("paused"):
                break

print("final", json.dumps(info, ensure_ascii=False, indent=2))
print("shot", shot("android-soundcloud-debug.png"))
print("logs", json.dumps(cdp.console()[-20:], ensure_ascii=False, indent=2))
