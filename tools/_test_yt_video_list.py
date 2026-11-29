from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Page.addScriptToEvaluateOnNewDocument", {
    "source": "window.LumenProxyBase='http://127.0.0.1:8899/proxy?url=';"
})
cdp.call("Page.navigate", {"url": "http://127.0.0.1:8877/index.html?dev=ytvideo2"})
time.sleep(4)
res = cdp.eval("""
(async () => {
  const base = 'https://music.youtube.com/search?hl=ru&gl=RU&params=EgWKAQIQAWoKEAkQChAFEAMQBA%3D%3D&q=';
  const url = base + encodeURIComponent('daft punk');
  const html = await fetch('http://127.0.0.1:8899/proxy?url=' + encodeURIComponent(url)).then(r => r.text());
  const items = window.LumenDebug.parseYouTubeMusicHtml(html);
  return { total: items.length, clips: items.filter(i => i.kind === 'video').length, items: items.map(i => [i.title, i.artist, i.kind, i.videoId]) };
})().catch(e => ({ error: String(e) }))
""")
print(json.dumps(res, ensure_ascii=False)[:4000])
