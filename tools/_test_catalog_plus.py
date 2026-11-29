from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 412,
    "height": 818,
    "deviceScaleFactor": 2.625,
    "mobile": True,
})
cdp.call("Page.addScriptToEvaluateOnNewDocument", {
    "source": "window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url=';",
})
cdp.eval("localStorage.removeItem('lumen.external.v1'); true", await_promise=False)
cdp.navigate("http://127.0.0.1:8877/index.html?dev=plus1", settle=2.5)
cdp.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
cdp.ws.settimeout(90)

print("boot", json.dumps(cdp.eval("""({
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  version: document.querySelector('.about-version, #about-version, .profile-version')?.textContent || null,
  width: innerWidth,
})"""), ensure_ascii=False))

cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.6)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(0.6)
cdp.eval("""(async () => {
  const input = document.querySelector('#catalog-search');
  if (input) input.value = 'daft punk';
  await window.LumenDebug.fetchCatalog('daft punk');
  return true;
})()""")

for _ in range(40):
    time.sleep(1)
    if cdp.eval("document.querySelectorAll('#catalog-list .catalog-row').length"):
        break

probe = """(() => {
  const rows = [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0, 3);
  return {
    status: window.LumenDebug.state.catalogStatus,
    count: window.LumenDebug.state.catalogItems.length,
    rows: rows.map((row) => ({
      text: row.innerText.replace(/\\n/g, ' | '),
      actions: row.querySelectorAll('.catalog-row__actions .catalog-row__add').length,
      save: !!row.querySelector('[data-catalog-save]'),
      download: !!row.querySelector('[data-catalog-add]'),
      saveIcon: row.querySelector('[data-catalog-save] .material-symbols-rounded')?.textContent,
      saveSaved: row.querySelector('[data-catalog-save]')?.classList.contains('is-saved'),
      overflow: row.scrollWidth > row.clientWidth,
    })),
  };
})()"""
print("catalog", json.dumps(cdp.eval(probe), ensure_ascii=False, indent=2))
cdp.shot("plus-1-catalog.png")

first = cdp.eval("""(() => {
  const row = document.querySelector('#catalog-list .catalog-row');
  return {
    itemId: window.LumenDebug.state.catalogItems[0]?.id,
    title: window.LumenDebug.state.catalogItems[0]?.title,
    beforeTracks: window.LumenDebug.state.externalTracks.length,
  };
})()""")
print("first", json.dumps(first, ensure_ascii=False))

clicked = cdp.eval("""(() => {
  const row = document.querySelector('#catalog-list .catalog-row');
  const button = row?.querySelector('[data-catalog-save]');
  if (!button) return false;
  button.click();
  return true;
})()""")
time.sleep(1.2)

after = """(() => {
  const link = window.LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector('#catalog-list .catalog-row');
  return {
    tracks: window.LumenDebug.state.externalTracks.length,
    link: link ? {
      id: link.id, title: link.title, artist: link.artist, source: link.source,
      external: link.external, scId: link.scId, duration: link.duration,
      hasAudio: !!link.audio, url: link.url,
    } : null,
    saveSaved: row?.querySelector('[data-catalog-save]')?.classList.contains('is-saved'),
    saveIcon: row?.querySelector('[data-catalog-save] .material-symbols-rounded')?.textContent,
    toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
    stored: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]').length,
  };
})()"""
print("after-add", json.dumps(cdp.eval(after), ensure_ascii=False, indent=2))
cdp.shot("plus-2-added.png")

cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(1.0)
library = """(() => {
  const rows = [...document.querySelectorAll('#library-list .track-row')];
  const link = window.LumenDebug.state.externalTracks.find((track) => track.link);
  const row = rows.find((node) => node.dataset.trackId === link?.id);
  return {
    rows: rows.length,
    titles: rows.slice(0, 4).map((node) => node.innerText.replace(/\\n/g, ' | ')),
    linkRow: row ? row.innerText.replace(/\\n/g, ' | ') : null,
    duration: row?.querySelector('.track-duration')?.textContent,
    source: row?.querySelector('.track-format')?.textContent,
  };
})()"""
print("library", json.dumps(cdp.eval(library), ensure_ascii=False, indent=2))
cdp.shot("plus-3-library.png")

played = """(async () => {
  const link = window.LumenDebug.state.externalTracks.find((track) => track.link);
  if (!link) return { error: 'no-link' };
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link.id}"] .track-art`);
  row?.click();
  const started = performance.now();
  const deadline = Date.now() + 24000;
  while (Date.now() < deadline) {
    const audio = window.LumenDebug.audio;
    if (window.LumenDebug.state.currentId === link.id && audio.currentTime > 1) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return {
        ok: true,
        ms: Math.round(performance.now() - started),
        currentTime: Number(audio.currentTime.toFixed(1)),
        duration: Number.isFinite(audio.duration) ? Math.round(audio.duration) : audio.duration,
        paused: audio.paused,
        context: document.querySelector('#player-context')?.textContent,
        title: window.LumenDebug.state.currentTrack?.title,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return {
    ok: false,
    currentId: window.LumenDebug.state.currentId,
    time: window.LumenDebug.audio.currentTime,
    paused: window.LumenDebug.audio.paused,
    error: window.LumenDebug.audio.error?.code || null,
    toast: document.querySelector('.toast')?.textContent,
  };
})()"""
print("play", json.dumps(cdp.eval(played), ensure_ascii=False, indent=2))
cdp.shot("plus-4-play.png")

# Check removal from the library menu deletes the link.
removed = """(async () => {
  document.querySelector('#player-close')?.click();
  await new Promise((resolve) => setTimeout(resolve, 300));
  const link = window.LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`);
  row?.querySelector('[data-action="menu"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 300));
  const label = document.querySelector('#track-menu-delete span:last-child')?.textContent;
  document.querySelector('#track-menu-delete')?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  const confirmTitle = document.querySelector('#confirm-title')?.textContent;
  document.querySelector('#confirm-ok')?.click();
  await new Promise((resolve) => setTimeout(resolve, 600));
  return {
    label,
    confirmTitle,
    tracks: window.LumenDebug.state.externalTracks.length,
    stored: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]').length,
    rowGone: !document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`),
  };
})()"""
print("remove", json.dumps(cdp.eval(removed), ensure_ascii=False, indent=2))

print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-10:], ensure_ascii=False)[:1600])
