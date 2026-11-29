from __future__ import annotations
import json, time, urllib.request, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable")
cdp.call("Runtime.enable")
cdp.call("Log.enable")
cdp.call("Network.enable")
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?test={int(time.time())}", settle=2.0)
# clear SW and caches
try:
    cdp.eval("Promise.all([navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))), caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k))))]).then(()=>true)")
    cdp.navigate(f"http://127.0.0.1:8877/?test={int(time.time())}", settle=2.0)
except Exception as e:
    print("sw clear error", e)
logs = cdp.console()
state = cdp.eval("""({
  app: !!document.querySelector('#app'),
  screen: document.querySelector('.screen.is-active')?.dataset.screen,
  catalogStatus: document.querySelector('#catalog-state')?.hidden,
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  playlists: document.querySelectorAll('#playlist-rail .playlist-card').length,
  eqBands: document.querySelectorAll('#eq-bands .eq-band').length,
  profileGuest: !document.querySelector('#profile-guest')?.hidden,
  homeAvatar: document.querySelector('#home-avatar')?.hidden,
  errors: window.__errors || [],
})""")
print(json.dumps({"state": state, "logs": logs[-15:]}, ensure_ascii=False, indent=2))
cdp.shot("10-boot.png")
