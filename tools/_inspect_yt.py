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
code = """
(async () => {
  const url = 'https://music.youtube.com/search?hl=ru&gl=RU&params=EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D&q=' + encodeURIComponent('daft punk');
  const res = await fetch('http://127.0.0.1:8899/proxy?url=' + encodeURIComponent(url));
  const html = await res.text();
  let idx = html.indexOf("initialData.push({path: '/search'");
  if (idx < 0) idx = html.indexOf('initialData.push({path: "\\\\/search"');
  if (idx < 0) idx = html.indexOf('initialData.push');
  const chunk = html.slice(idx, idx + 2500000);
  const m = /data: '((?:[^'\\\\]|\\\\.)*)'/.exec(chunk);
  const raw = m ? m[1] : '';
  function decodeJsString(value) {
    const source = String(value || '');
    let output = '';
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (ch !== '\\\\') { output += ch; continue; }
      i += 1;
      const esc = source[i];
      if (esc === 'x') { output += String.fromCharCode(parseInt(source.slice(i+1, i+3), 16) || 0); i += 2; }
      else if (esc === 'u') { output += String.fromCharCode(parseInt(source.slice(i+1, i+5), 16) || 0); i += 4; }
      else { const map = { n:'\\n', r:'\\r', t:'\\t', b:'\\b', f:'\\f', v:'\\v', 0:'\\0' }; output += Object.prototype.hasOwnProperty.call(map, esc) ? map[esc] : esc; }
    }
    return output;
  }
  if (!raw) return { status: res.status, len: html.length, idx, chunkStart: chunk.slice(0, 200) };
  const data = JSON.parse(decodeJsString(raw));
  const found = [];
  (function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (node.musicResponsiveListItemRenderer) found.push(node.musicResponsiveListItemRenderer);
    for (const v of Object.values(node)) walk(v);
  })(data);
  return { status: res.status, len: html.length, idx, rawLen: raw.length, found: found.length, sample: found.slice(0, 3).map(r => ({
    col0: r?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text,
    col1: r?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text,
    colCount: r?.flexColumns?.length,
    fixed: r?.fixedColumns,
  })) };
})()
"""
print(json.dumps(cdp.eval(code), ensure_ascii=False, indent=1)[:4000])
