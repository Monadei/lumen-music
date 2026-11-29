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


pid = adb("shell", "pidof", "com.lumen.player").strip().splitlines()[0]
adb("forward", "--remove", "tcp:9333")
adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid}")
time.sleep(1)
cdp = CDP(9333)
cdp.call("Runtime.enable")
cdp.ws.settimeout(60)

fake = {
    "id": "geom-fake",
    "trackId": "geom-fake",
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

script = """(async () => {
  const fake = %s;
  window.LumenDebug.state.runtime.set(fake.id, fake);
  window.LumenDebug.state.fullTrackCache.set('youtube:geom-fake', []);
  document.querySelector('#player-close')?.click();
  window.LumenDebug.playTrack(fake.id, { autoplay: true, openPlayer: false });
  for (let i = 0; i < 40; i += 1) {
    if (document.querySelector('#webplayer-layer')?.classList.contains('is-open')) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  await new Promise((resolve) => setTimeout(resolve, 1200));
  const r = (sel) => {
    const n = document.querySelector(sel);
    if (!n) return null;
    const b = n.getBoundingClientRect();
    const cs = getComputedStyle(n);
    return {
      rect: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) },
      display: cs.display, visibility: cs.visibility, opacity: cs.opacity,
      overflow: cs.overflow, maxHeight: cs.maxHeight, flex: cs.flex,
      transform: cs.transform, bg: cs.backgroundColor, position: cs.position, z: cs.zIndex,
    };
  };
  return {
    layer: r('#webplayer-layer'), sheet: r('.sheet--webplayer'), head: r('.webplayer-head'),
    stage: r('.webplayer-stage'), frame: r('#webplayer-frame'), actions: r('.webplayer-actions'),
    note: r('#webplayer-note'), find: r('#webplayer-find'), viewport: [innerWidth, innerHeight],
  };
})()""" % json.dumps(fake, ensure_ascii=False)

print(json.dumps(cdp.eval(script), ensure_ascii=False, indent=2))
data = subprocess.run([str(ADB), "exec-out", "screencap", "-p"], capture_output=True).stdout
(ROOT / "_screens" / "android-webplayer-geom.png").write_bytes(data)
