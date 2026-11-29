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


def shot(name: str) -> str:
    data = subprocess.run([str(ADB), "exec-out", "screencap", "-p"], capture_output=True).stdout
    path = ROOT / "_screens" / name
    path.write_bytes(data)
    return str(path)


def connect() -> CDP:
    last = None
    for _ in range(30):
        pid = adb("shell", "pidof", "com.lumen.player").strip().splitlines()
        if pid:
            adb("forward", "--remove", "tcp:9333")
            adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid[0]}")
            try:
                cdp = CDP(9333)
                cdp.call("Runtime.enable")
                if cdp.eval("document.readyState") in ("interactive", "complete"):
                    return cdp
            except Exception as error:  # noqa: BLE001
                last = error
        time.sleep(1)
    raise RuntimeError(f"CDP unavailable: {last}")


cdp = connect()
cdp.ws.settimeout(120)
print("boot", json.dumps(cdp.eval("""({
  url: location.href,
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  proxy: window.LumenNative?.proxyBase(),
  version: document.querySelector('.about-version, #about-version, .profile-version')?.textContent || null,
  width: innerWidth,
})"""), ensure_ascii=False))

cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.5)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(0.6)
print("fetch", json.dumps(cdp.eval("""(async () => {
  const started = performance.now();
  const input = document.querySelector('#catalog-search');
  if (input) input.value = 'daft punk';
  await LumenDebug.fetchCatalog('daft punk');
  return {
    ms: Math.round(performance.now() - started),
    status: LumenDebug.state.catalogStatus,
    count: LumenDebug.state.catalogItems.length,
    error: LumenDebug.state.catalogError,
  };
})()"""), ensure_ascii=False))

probe = """(() => {
  const rows = [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0, 3);
  return rows.map((row) => ({
    text: row.innerText.replace(/\\n/g, ' | '),
    actions: row.querySelectorAll('.catalog-row__actions .catalog-row__add').length,
    save: !!row.querySelector('[data-catalog-save]'),
    download: !!row.querySelector('[data-catalog-add]'),
    saveIcon: row.querySelector('[data-catalog-save] .material-symbols-rounded')?.textContent,
    overflow: row.scrollWidth > row.clientWidth + 1,
  }));
})()"""
print("rows", json.dumps(cdp.eval(probe), ensure_ascii=False, indent=2))
cdp.eval("document.querySelector('#catalog-list .catalog-row')?.scrollIntoView({ block: 'center' }); true")
time.sleep(0.6)
print("catalog-shot", shot("android-156-catalog-plus.png"))

print("add", json.dumps(cdp.eval("""(() => {
  const row = document.querySelector('#catalog-list .catalog-row');
  const item = LumenDebug.state.catalogItems[0];
  row?.querySelector('[data-catalog-save]')?.click();
  return { id: item?.id, title: item?.title, artist: item?.artist, provider: item?.provider };
})()"""), ensure_ascii=False))
time.sleep(1.2)
print("added", json.dumps(cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector('#catalog-list .catalog-row');
  return {
    tracks: LumenDebug.state.externalTracks.length,
    stored: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]').length,
    link: link ? { id: link.id, title: link.title, source: link.source, external: link.external, scId: link.scId, duration: link.duration } : null,
    saveSaved: row?.querySelector('[data-catalog-save]')?.classList.contains('is-saved'),
    saveIcon: row?.querySelector('[data-catalog-save] .material-symbols-rounded')?.textContent,
    toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
  };
})()"""), ensure_ascii=False, indent=2))
print("added-shot", shot("android-156-added.png"))

cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(1.0)
print("library", json.dumps(cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`);
  return {
    rows: document.querySelectorAll('#library-list .track-row').length,
    row: row ? row.innerText.replace(/\\n/g, ' | ') : null,
    duration: row?.querySelector('.track-duration')?.textContent,
  };
})()"""), ensure_ascii=False, indent=2))
print("library-shot", shot("android-156-library-plus.png"))

print("play", json.dumps(cdp.eval("""(async () => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"] .track-art`)?.click();
  const started = performance.now();
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const audio = LumenDebug.audio;
    if (LumenDebug.state.currentId === link?.id && audio.currentTime > 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return {
        ok: true,
        ms: Math.round(performance.now() - started),
        time: Number(audio.currentTime.toFixed(1)),
        duration: Number.isFinite(audio.duration) ? Math.round(audio.duration) : audio.duration,
        paused: audio.paused,
        context: document.querySelector('#player-context')?.textContent,
        title: LumenDebug.state.currentTrack?.title,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return { ok: false, currentId: LumenDebug.state.currentId, time: LumenDebug.audio.currentTime, paused: LumenDebug.audio.paused, error: LumenDebug.audio.error?.code || null, toast: document.querySelector('.toast')?.textContent };
})()"""), ensure_ascii=False, indent=2))
print("play-shot", shot("android-156-play-plus.png"))

print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-8:], ensure_ascii=False)[:1200])
