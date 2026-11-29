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
  const res = await fetch('https://r.jina.ai/http://music.youtube.com/search?hl=ru&gl=RU&q=daft%20punk', { cache: 'no-store' });
  const text = await res.text();
  return { len: text.length, text: text.slice(0, 8000) };
})()
"""
out = cdp.eval(script)
print(out["len"])
print(out["text"])
