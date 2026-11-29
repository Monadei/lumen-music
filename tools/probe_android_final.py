from __future__ import annotations
import base64, json, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ADB = Path(r"C:\Users\artem\AppData\Local\AstraAndroid\sdk\platform-tools\adb.exe")
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP


def adb(*args: str) -> str:
    r = subprocess.run([str(ADB), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return (r.stdout or "") + (r.stderr or "")


def forward() -> str:
    pid = adb("shell", "pidof", "com.lumen.player").strip().splitlines()
    if not pid:
        return ""
    adb("forward", "--remove", "tcp:9333")
    adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid[0]}")
    return pid[0]


def connect(retries: int = 18):
    last = None
    for _ in range(retries):
        try:
            c = CDP(9333)
            c.call("Runtime.enable")
            state = c.eval("typeof document === 'undefined' ? 'loading' : document.readyState")
            if state in ("interactive", "complete"):
                return c
        except Exception as error:
            last = error
        time.sleep(1)
    raise RuntimeError(f"CDP unavailable: {last}")


def enabled_aliases() -> list[str]:
    out = adb("shell", "dumpsys", "package", "com.lumen.player")
    active = False
    found = []
    for line in out.splitlines():
        if "enabledComponents" in line:
            active = True
            continue
        if active:
            if "com.lumen.player." in line:
                found.append(line.strip())
            elif line.strip() and not line.startswith(" "):
                break
    return found


def shot(cdp, name: str) -> str:
    data = subprocess.run([str(ADB), "exec-out", "screencap", "-p"], capture_output=True).stdout
    path = ROOT / "_screens" / name
    path.write_bytes(data)
    return str(path)


forward()
cdp = connect()
cdp.call("Page.enable")
print("boot", json.dumps(cdp.eval("""({
  url: location.href,
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  native: !!window.LumenNative,
  proxy: typeof window.LumenNative?.proxyBase === 'function' ? window.LumenNative.proxyBase() : null,
  online: navigator.onLine,
  size: [innerWidth, innerHeight, devicePixelRatio],
  quick: document.querySelectorAll('.quick-tile').length,
  quickCols: getComputedStyle(document.querySelector('.home-quick')).gridTemplateColumns,
  dock: document.querySelector('.tabbar')?.getBoundingClientRect().toJSON(),
  glass: document.documentElement.classList.contains('glass-on'),
})"""), ensure_ascii=False))
print("home", shot(cdp, "android-home-final.png"))

# --- Liquid glass toggle -----------------------------------------------------
cdp.eval("document.querySelector('#home-settings')?.click(); true")
time.sleep(0.8)
before = cdp.eval("""({
  glass: document.documentElement.classList.contains('glass-on'),
  checked: document.querySelector('#glass-toggle')?.checked,
  blur: getComputedStyle(document.querySelector('.settings-card')).backdropFilter,
})""")
cdp.eval("document.querySelector('#glass-toggle')?.click(); true")
time.sleep(0.6)
after = cdp.eval("""({
  glass: document.documentElement.classList.contains('glass-on'),
  checked: document.querySelector('#glass-toggle')?.checked,
  blur: getComputedStyle(document.querySelector('.settings-card')).backdropFilter,
})""")
print("glass", json.dumps({"before": before, "after": after}, ensure_ascii=False))
cdp.eval("document.querySelector('#glass-toggle')?.click(); true")
time.sleep(0.3)

# --- Library playback and miniplayer ---------------------------------------
cdp.eval("document.querySelector('[data-goto=\"library\"]').click(); true")
time.sleep(0.8)
print("library rows", cdp.eval("document.querySelectorAll('.track-row[data-track-id]').length"))
cdp.eval("document.querySelector('.track-row[data-track-id]')?.click(); true")
time.sleep(1.5)
print("miniplayer", json.dumps(cdp.eval("""(() => {
  const mini = document.querySelector('#miniplayer');
  const play = document.querySelector('#mini-play');
  const icon = play?.querySelector('.material-symbols-rounded');
  return {
    visible: mini ? !mini.hidden && mini.getAttribute('aria-hidden') !== 'true' : false,
    title: document.querySelector('#mini-title')?.textContent,
    label: play?.getAttribute('aria-label'),
    icon: icon?.textContent,
    color: play ? getComputedStyle(play).color : null,
    bg: play ? getComputedStyle(play).backgroundColor : null,
    rect: play?.getBoundingClientRect().toJSON(),
  };
})()"""), ensure_ascii=False))
print("mini", shot(cdp, "android-miniplayer-final.png"))
cdp.eval("document.querySelector('#mini-play')?.click(); true")
time.sleep(0.6)
print("paused", json.dumps(cdp.eval("""({
  label: document.querySelector('#mini-play')?.getAttribute('aria-label'),
  icon: document.querySelector('#mini-play .material-symbols-rounded')?.textContent,
})"""), ensure_ascii=False))

# --- Full-screen player: swipe down to close --------------------------------
cdp.eval("document.querySelector('#mini-open')?.click(); true")
time.sleep(0.8)
title = cdp.eval("document.querySelector('#player-title')?.getBoundingClientRect().toJSON()")
if title:
    x = int(title["x"] + title["width"] / 2)
    y = int(title["top"] + title["height"] / 2)
    cdp.call("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 1}]})
    for step in range(1, 8):
        cdp.call("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y + int(240 * step / 7), "id": 1}]})
        time.sleep(0.02)
    cdp.call("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    time.sleep(0.7)
print("swipe-down", json.dumps(cdp.eval("""({
  grabber: document.querySelector('.player-grabber')?.getBoundingClientRect().toJSON(),
  open: document.querySelector('#player-sheet')?.classList.contains('is-open'),
  aria: document.querySelector('#player-sheet')?.getAttribute('aria-hidden'),
})"""), ensure_ascii=False))
print("swipe-shot", shot(cdp, "android-player-swiped-final.png"))

# --- SoundCloud catalogue via native proxy --------------------------------
cdp.eval("document.querySelector('[data-goto=\"catalog\"]').click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(0.6)
cdp.eval("""(() => {
  const input = document.querySelector('#catalog-search');
  if (!input) return false;
  input.value = 'lo-fi';
  document.querySelector('#catalog-search-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
})()""")
for _ in range(30):
    time.sleep(1)
    probe = cdp.eval("""({
      rows: document.querySelectorAll('.catalog-row').length,
      hidden: document.querySelector('#catalog-state')?.hidden,
      text: document.querySelector('#catalog-state')?.innerText || '',
    })""")
    if probe and (probe.get("rows") or (probe.get("hidden") is False and probe.get("text") and "Загруз" not in probe["text"])):
        break
print("catalog", json.dumps(cdp.eval("""({
  status: document.querySelector('#catalog-state')?.className,
  hidden: document.querySelector('#catalog-state')?.hidden,
  text: document.querySelector('#catalog-state')?.innerText.slice(0, 240),
  rows: document.querySelectorAll('.catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  first: [...document.querySelectorAll('.catalog-row')].slice(0, 2).map(r => r.innerText.replace(/\\n/g, ' | ')),
})"""), ensure_ascii=False, indent=2))
print("catalog-shot", shot(cdp, "android-catalog-final.png"))

# --- SoundCloud in-app full-track playback --------------------------------
cdp.eval("document.querySelector('#catalog-list .catalog-row')?.click(); true")
play = None
for _ in range(30):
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
        audioSrc: (a?.src || '').slice(0, 80),
        currentTime: a ? Number(a.currentTime.toFixed(1)) : null,
        paused: a ? a.paused : null,
        ready: a ? a.readyState : null,
        error: a?.error?.code || null,
        miniTitle: document.querySelector('#mini-title')?.textContent,
        miniHidden: document.querySelector('#miniplayer')?.getAttribute('aria-hidden'),
        webplayerOpen: document.querySelector('#webplayer-layer')?.classList.contains('is-open'),
      };
    })()""")
    if info and info.get("source") == "soundcloud":
        time.sleep(2.0)
        advanced = cdp.eval("""(() => {
          const a = window.LumenDebug?.audio;
          return { time: a ? Number(a.currentTime.toFixed(1)) : null, paused: a ? a.paused : null };
        })()""")
        info["laterTime"] = (advanced or {}).get("time")
        info["advanced"] = info["laterTime"] is not None and info["currentTime"] is not None and info["laterTime"] > info["currentTime"]
        play = info
        break
    play = info
print("sc-play", json.dumps(play, ensure_ascii=False, indent=2))
print("sc-shot", shot(cdp, "android-soundcloud-play-final.png"))

# --- Launcher icon switch with automatic return ---------------------------
cdp.eval("document.querySelector('#home-settings')?.click(); true")
time.sleep(0.8)
print("logo before", cdp.eval("document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset || null"))
cdp.eval("document.querySelector('[data-logo-preset=\"wave\"]')?.click(); true")
time.sleep(12)
forward()
cdp = connect()
print("logo after", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  selected: document.querySelector('.logo-preset.is-selected')?.dataset.logoPreset || null,
})"""), ensure_ascii=False))
print("aliases", enabled_aliases())
print("top", [l.strip() for l in adb("shell", "dumpsys", "activity", "activities").splitlines() if "topResumedActivity" in l][:1])
print("icon-shot", shot(cdp, "android-icon-wave-final.png"))
print("logs", json.dumps(cdp.console()[-8:], ensure_ascii=False, indent=2))
