from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

c = CDP(9223)
c.call("Runtime.enable")
print(json.dumps(c.eval("""({
  link: LumenDebug.state.externalTracks.find((track) => track.link),
  currentId: LumenDebug.state.currentId,
  current: LumenDebug.state.currentTrack,
  audio: {
    src: LumenDebug.audio.src,
    currentSrc: LumenDebug.audio.currentSrc,
    paused: LumenDebug.audio.paused,
    time: LumenDebug.audio.currentTime,
    readyState: LumenDebug.audio.readyState,
    networkState: LumenDebug.audio.networkState,
    error: LumenDebug.audio.error ? { code: LumenDebug.audio.error.code, message: LumenDebug.audio.error.message } : null,
  },
  toast: document.querySelector('.toast')?.textContent?.replace(/\\s+/g, ' ').trim(),
  context: document.querySelector('#player-context')?.textContent,
  proxy: window.LumenProxyBase || null,
})"""), ensure_ascii=False, indent=2))
print("errors", json.dumps([e for e in c.console() if e.get("level") in ("error", "exception")][-10:], ensure_ascii=False)[:2000])
