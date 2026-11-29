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
    for _ in range(40):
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


adb("shell", "am", "force-stop", "com.lumen.player")
time.sleep(1)
adb("shell", "monkey", "-p", "com.lumen.player", "-c", "android.intent.category.LAUNCHER", "1")
time.sleep(4)

cdp = connect()
cdp.ws.settimeout(120)
time.sleep(2)
print("boot", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  tracks: LumenDebug.state.externalTracks.length,
  stored: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]').length,
  links: LumenDebug.state.externalTracks.filter((track) => track.link).map((track) => ({ id: track.id, title: track.title, source: track.source, hasAudio: !!track.audio })),
})"""), ensure_ascii=False, indent=2))

cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(1.2)
print("library", json.dumps(cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`);
  return {
    rows: document.querySelectorAll('#library-list .track-row').length,
    row: row ? row.innerText.replace(/\\n/g, ' | ') : null,
    duration: row?.querySelector('.track-duration')?.textContent,
  };
})()"""), ensure_ascii=False, indent=2))
print("library-shot", shot("android-156-persist-library.png"))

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
print("play-shot", shot("android-156-persist-play.png"))

print("remove", json.dumps(cdp.eval("""(async () => {
  document.querySelector('#player-close')?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`);
  row?.querySelector('[data-action="menu"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  const label = document.querySelector('#track-menu-delete span:last-child')?.textContent;
  document.querySelector('#track-menu-delete')?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  const confirmTitle = document.querySelector('#confirm-title')?.textContent;
  document.querySelector('#confirm-ok')?.click();
  await new Promise((resolve) => setTimeout(resolve, 700));
  return {
    label,
    confirmTitle,
    tracks: LumenDebug.state.externalTracks.length,
    stored: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]').length,
    rowGone: !document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`),
  };
})()"""), ensure_ascii=False, indent=2))
print("remove-shot", shot("android-156-removed.png"))

print("re-add", json.dumps(cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  document.querySelector('[data-catalog-source="soundcloud"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await LumenDebug.fetchCatalog('daft punk');
  const row = document.querySelector('#catalog-list .catalog-row');
  const item = LumenDebug.state.catalogItems[0];
  row?.querySelector('[data-catalog-save]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 800));
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  return {
    catalog: LumenDebug.state.catalogItems.length,
    added: link ? { id: link.id, title: link.title, source: link.source, external: link.external, scId: link.scId } : null,
    saved: row?.querySelector('[data-catalog-save]')?.classList.contains('is-saved'),
    tracks: LumenDebug.state.externalTracks.length,
  };
})()"""), ensure_ascii=False, indent=2))
print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-8:], ensure_ascii=False)[:1200])
