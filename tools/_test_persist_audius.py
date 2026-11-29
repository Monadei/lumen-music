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
    "width": 1280, "height": 900, "deviceScaleFactor": 1, "mobile": False,
})
cdp.navigate("http://127.0.0.1:8877/index.html?dev=audius-persist", settle=2.5)
cdp.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
cdp.eval("localStorage.removeItem('lumen.external.v1'); location.reload(); true")
time.sleep(4)
cdp.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
cdp.ws.settimeout(120)

added = cdp.eval("""(async () => {
  document.querySelector('[data-goto="catalog"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 400));
  document.querySelector('[data-catalog-source="audius"]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await LumenDebug.fetchCatalog('daft punk');
  const row = document.querySelector('#catalog-list .catalog-row');
  const item = LumenDebug.state.catalogItems[0];
  row?.querySelector('[data-catalog-save]')?.click();
  await new Promise((resolve) => setTimeout(resolve, 800));
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  return {
    item: { id: item?.id, title: item?.title, provider: item?.provider, external: item?.external, hasAudio: !!item?.audio },
    link: link ? { id: link.id, title: link.title, source: link.source, external: link.external, hasAudio: !!link.audio, audio: link.audio } : null,
  };
})()""")
print("added", json.dumps(added, ensure_ascii=False, indent=2))

cdp.eval("location.reload(); true")
time.sleep(4)
cdp.eval("window.LumenProxyBase = 'http://127.0.0.1:8899/proxy?url='; true")
persisted = cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  return {
    stored: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]').length,
    link: link ? { id: link.id, title: link.title, source: link.source, external: link.external, hasAudio: !!link.audio, audio: link.audio, catalogId: link.catalogId } : null,
  };
})()""")
print("persisted", json.dumps(persisted, ensure_ascii=False, indent=2))

cdp.eval("document.querySelector('[data-goto=\"library\"]')?.click(); true")
time.sleep(1.0)
library = cdp.eval("""(() => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  const row = document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"]`);
  return { rows: document.querySelectorAll('#library-list .track-row').length, row: row ? row.innerText.replace(/\\n/g, ' | ') : null };
})()""")
print("library", json.dumps(library, ensure_ascii=False, indent=2))

play = cdp.eval("""(async () => {
  const link = LumenDebug.state.externalTracks.find((track) => track.link);
  document.querySelector(`#library-list .track-row[data-track-id="${link?.id}"] .track-art`)?.click();
  const started = performance.now();
  const deadline = Date.now() + 35000;
  while (Date.now() < deadline) {
    const audio = LumenDebug.audio;
    if (LumenDebug.state.currentId === link?.id && audio.currentTime > 1) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return {
        ok: true,
        ms: Math.round(performance.now() - started),
        time: Number(audio.currentTime.toFixed(1)),
        duration: Number.isFinite(audio.duration) ? Math.round(audio.duration) : audio.duration,
        paused: audio.paused,
        context: document.querySelector('#player-context')?.textContent,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return { ok: false, currentId: LumenDebug.state.currentId, time: LumenDebug.audio.currentTime, paused: LumenDebug.audio.paused, error: LumenDebug.audio.error?.code || null, src: LumenDebug.audio.src };
})()""")
print("play", json.dumps(play, ensure_ascii=False, indent=2))

print("errors", json.dumps([e for e in cdp.console() if e.get("level") in ("error", "exception")][-8:], ensure_ascii=False)[:1600])
