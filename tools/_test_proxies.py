from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP(9223)
cdp.call("Runtime.enable")

script = r"""
(async () => {
  const target = 'https://music.youtube.com/search?hl=ru&gl=RU&q=daft%20punk';
  const enc = encodeURIComponent(target);
  const urls = [
    ['corslol', 'https://api.cors.lol/?url=' + enc],
    ['allorigins', 'https://api.allorigins.win/raw?url=' + enc],
    ['corsproxy', 'https://corsproxy.io/?url=' + enc],
    ['codetabs', 'https://api.codetabs.com/v1/proxy?quest=' + enc],
    ['isomorphic', 'https://cors.isomorphic-git.org/' + target],
    ['thingproxy', 'https://thingproxy.freeboard.io/fetch/' + target],
    ['whateverorigin', 'http://www.whateverorigin.org/get?url=' + enc],
    ['jina', 'https://r.jina.ai/http://music.youtube.com/search?hl=ru&gl=RU&q=daft%20punk'],
  ];
  const out = [];
  await Promise.all(urls.map(async ([name, url]) => {
    const started = Date.now();
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const text = await res.text();
      out.push({ name, status: res.status, ms: Date.now() - started, len: text.length, hasSearch: text.includes('initialData.push'), head: text.slice(0, 50) });
    } catch (error) {
      out.push({ name, error: String(error), ms: Date.now() - started });
    }
  }));
  return out.sort((a, b) => (a.name > b.name ? 1 : -1));
})()
"""
print(json.dumps(cdp.eval(script), ensure_ascii=False, indent=1)[:4000])
