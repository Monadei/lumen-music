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

script = r"""
(async () => {
  const tests = [];
  const tryFetch = async (name, url, options) => {
    try {
      const res = await fetch(url, options);
      const text = await res.text();
      tests.push({ name, status: res.status, type: res.type, cors: res.headers.get('access-control-allow-origin'), len: text.length, head: text.slice(0, 100) });
      return { res, text };
    } catch (error) {
      tests.push({ name, error: String(error) });
      return null;
    }
  };
  await tryFetch('innertube-music', 'https://music.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20240101.01.00', hl: 'ru', gl: 'RU' } }, query: 'daft punk', params: 'EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D' }),
  });
  await tryFetch('innertube-web', 'https://www.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'ru', gl: 'RU' } }, query: 'daft punk' }),
  });
  await tryFetch('piped', 'https://pipedapi.kavin.rocks/search?q=daft%20punk&filter=music_songs');
  await tryFetch('invidious', 'https://inv.nadeko.net/api/v1/search?q=daft%20punk&type=video');
  return tests;
})()
"""
print(json.dumps(cdp.eval(script), ensure_ascii=False, indent=1)[:5000])
