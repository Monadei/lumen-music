from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

c = CDP(9223)
c.call("Runtime.enable")
data = c.eval("""({
  raw: JSON.parse(localStorage.getItem('lumen.external.v1') || '[]'),
  state: LumenDebug.state.externalTracks,
})""")
print(json.dumps(data, ensure_ascii=False, indent=2))
