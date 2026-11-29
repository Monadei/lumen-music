from __future__ import annotations
import json
import sys
import time

sys.path.insert(0, r"C:\Users\artem\Desktop\Lumen Music\tools")
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?rect={int(time.time())}", settle=1.2)
cdp.eval("document.querySelector('.album-card[data-album-index]')?.click(); true")
time.sleep(1.0)
print(json.dumps(cdp.eval("""(() => {
  const q=s=>document.querySelector(s);
  const rect=s=>q(s)?.getBoundingClientRect().toJSON();
  const cs=s=>getComputedStyle(q(s));
  return {
    stage:{rect:rect('.player-stage'), display:cs('.player-stage').display, cols:cs('.player-stage').gridTemplateColumns, areas:cs('.player-stage').gridTemplateAreas},
    transport:{rect:rect('.transport'), area:cs('.transport').gridArea, justify:cs('.transport').justifyContent, width:cs('.transport').width},
    seek:{rect:rect('.player-seek'), area:cs('.player-seek').gridArea, width:cs('.player-seek').width},
    bottom:{rect:rect('.player-bottom'), area:cs('.player-bottom').gridArea, width:cs('.player-bottom').width},
    volume:{rect:rect('.player-volume'), area:cs('.player-volume').gridArea, width:cs('.player-volume').width},
    meta:{rect:rect('.player-meta'), area:cs('.player-meta').gridArea, width:cs('.player-meta').width},
    art:{rect:rect('.player-art'), area:cs('.player-art').gridArea}
  };
})()"""), ensure_ascii=False, indent=2))
