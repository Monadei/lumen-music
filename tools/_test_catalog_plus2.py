from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {
    "width": 412,
    "height": 818,
    "deviceScaleFactor": 2.625,
    "mobile": True,
})
cdp.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
cdp.ws.settimeout(120)

# --- Audius native track: plus adds a playable stream link ------------------
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.4)
cdp.eval("document.querySelector('[data-catalog-source=\"audius\"]')?.click(); true")
time.sleep(0.6)
print("audius-fetch", json.dumps(cdp.eval("(async () => { const t = performance.now(); await LumenDebug.fetchCatalog('daft punk'); return {ms: Math.round(performance.now() - t), status: LumenDebug.state.catalogStatus, count: LumenDebug.state.catalogItems.length, error: LumenDebug.state.catalogError}; })()"), ensure_ascii=False))
print("audius-rows", json.dumps(cdp.eval("[...document.querySelectorAll('#catalog-list .catalog-row')].slice(0, 2).map(r => ({text: r.innerText.replace(/\\n/g, ' | '), actions: r.querySelectorAll('.catalog-row__actions .catalog-row__add').length, save: !!r.querySelector('[data-catalog-save]'), dl: !!r.querySelector('[data-catalog-add]')}))"), ensure_ascii=False, indent=2))
cdp.shot("plus-audius-1.png")

added = cdp.eval("""(() => {
  const row = document.querySelector('#catalog-list .catalog-row');
  const item = LumenDebug.state.catalogItems[0];
  row?.querySelector('[data-catalog-save]')?.click();
  return { id: item?.id, title: item?.title, artist: item?.artist, provider: item?.provider };
})()""")
time.sleep(1.0)
print("audius-added", json.dumps(added, ensure_ascii=False))
print("audius-link", json.dumps(cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  return link ? { id: link.id, title: link.title, source: link.source, external: link.external, hasAudio: !!link.audio, duration: link.duration, audio: link.audio } : null;
})()"""), ensure_ascii=False, indent=2))

cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(0.8)
print("audius-library", json.dumps(cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`);
  return { row: row ? row.innerText.replace(/\\n/g, ' | ') : null, rows: document.querySelectorAll('#library-list .track-row').length };
})()"""), ensure_ascii=False, indent=2))
cdp.shot("plus-audius-2-library.png")

played = cdp.eval("""(async () => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"] .track-art`)?.click();
  const started = performance.now();
  const deadline = Date.now() + 22000;
  while (Date.now() < deadline) {
    const audio = LumenDebug.audio;
    if (LumenDebug.state.currentId === link?.id && audio.currentTime > 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return { ok: true, ms: Math.round(performance.now() - started), time: Number(audio.currentTime.toFixed(1)), duration: Number.isFinite(audio.duration) ? Math.round(audio.duration) : audio.duration, paused: audio.paused, context: document.querySelector('#player-context')?.textContent };
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return { ok: false, currentId: LumenDebug.state.currentId, time: LumenDebug.audio.currentTime, paused: LumenDebug.audio.paused, error: LumenDebug.audio.error?.code || null, toast: document.querySelector('.toast')?.textContent };
})()""")
print("audius-play", json.dumps(played, ensure_ascii=False, indent=2))
cdp.shot("plus-audius-3-play.png")

# --- SoundCloud 30s row: plus + download should leave only the offline track
cdp.eval("document.querySelector('#player-close')?.click(); true")
cdp.eval("document.querySelector('[data-goto=\"catalog\"]')?.click(); true")
time.sleep(0.4)
cdp.eval("document.querySelector('[data-catalog-source=\"soundcloud\"]')?.click(); true")
time.sleep(0.5)
print("sc-fetch", json.dumps(cdp.eval("(async () => { await LumenDebug.fetchCatalog('daft punk'); return {status: LumenDebug.state.catalogStatus, count: LumenDebug.state.catalogItems.length}; })()"), ensure_ascii=False))
print("sc-plus", json.dumps(cdp.eval("""(() => {
  const row = [...document.querySelectorAll('#catalog-list .catalog-row')].find((node) => node.querySelector('.catalog-row__preview')?.textContent === '0:30');
  const item = LumenDebug.state.catalogItems.find((entry) => String(entry.trackId) === row?.dataset.catalogId);
  row?.querySelector('[data-catalog-save]')?.click();
  return { catalogId: row?.dataset.catalogId, title: item?.title, trackId: item?.trackId, scId: item?.scId };
})()"""), ensure_ascii=False))
time.sleep(0.8)
print("sc-about-download", json.dumps(cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link && track.source === 'soundcloud');
  const row = [...document.querySelectorAll('#catalog-list .catalog-row')].find((node) => node.dataset.catalogId === link?.trackId);
  row?.querySelector('[data-catalog-add]')?.click();
  return { linkId: link?.id, trackId: link?.trackId, clicked: !!row?.querySelector('[data-catalog-add]') };
})()"""), ensure_ascii=False))

deadline = time.time() + 90
result = None
while time.time() < deadline:
    time.sleep(2)
    result = cdp.eval("""(() => {
      const link = LumenDebug.state.externalTracks.find((track) => track.link && track.source === 'soundcloud');
      const saved = LumenDebug.state.userTracks.find((track) => track.provider === 'soundcloud');
      return {
        links: LumenDebug.state.externalTracks.filter((track) => track.link).length,
        hasLink: !!link,
        saved: saved ? { id: saved.id, title: saved.title, duration: saved.duration, source: saved.source } : null,
        downloads: [...LumenDebug.state.catalogDownloads.keys()],
        toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
      };
    })()""")
    if result and result.get("saved"):
        break
print("sc-download", json.dumps(result, ensure_ascii=False, indent=2))
cdp.shot("plus-sc-4-downloaded.png")

print("errors", json.dumps([e for e in cdp.console() if e.get("type") in ("error", "exception")][-10:], ensure_ascii=False)[:1600])
