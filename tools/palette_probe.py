from __future__ import annotations
import json, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(60)
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?probe={int(time.time())}", settle=2)
print(json.dumps(cdp.eval("""(()=>{
 const cs = getComputedStyle(document.documentElement);
 const card = getComputedStyle(document.querySelector('.radio-card'));
 const prop = n => cs.getPropertyValue(n).trim();
 return {
   mode: document.documentElement.dataset.theme,
   primary: prop('--md-primary'),
   primaryContainer: prop('--md-primary-container'),
   onPrimaryContainer: prop('--md-on-primary-container'),
   secondaryContainer: prop('--md-secondary-container'),
   cardBg: card.backgroundColor,
   cardBgImage: card.backgroundImage.slice(0, 120),
   themeId: window.LumenDebug?.state?.settings?.themeId,
   scheme: window.LumenDebug?.state?.settings?.themeScheme,
   dynamic: window.LumenDebug?.state?.settings?.dynamicColor
 };
})()"""), ensure_ascii=False, indent=1))
