from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(90)
for method in ("Page.enable", "Runtime.enable", "Log.enable", "Network.enable"):
    cdp.call(method)
cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True})
cdp.call("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
cdp.navigate(f"http://127.0.0.1:8877/?sheets={int(time.time())}", settle=2)
cdp.eval("""(async()=>{
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch {}
  try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
  const s = JSON.parse(localStorage.getItem('lumen.settings.v2') || '{}');
  s.themeId = 'pixel-blue'; s.themeFamily = 'pixel'; s.dynamicColor = false; s.theme = 'dark';
  localStorage.setItem('lumen.settings.v2', JSON.stringify(s));
  return true;
})()""")
cdp.navigate(f"http://127.0.0.1:8877/?sheets={int(time.time())}", settle=3)

out = {}

def snap(tag, expr):
    try:
        out[tag] = cdp.eval(expr)
    except Exception as e:
        out[tag] = {"error": str(e)[:800]}

def sheet_info(sel):
    return """(()=>{
      const sheet = document.querySelector('%s');
      if (!sheet) return null;
      const r = sheet.getBoundingClientRect();
      const cs = getComputedStyle(sheet);
      return {
        open: sheet.closest('.sheet-layer')?.classList.contains('is-open') ?? true,
        w: Math.round(r.width), h: Math.round(r.height),
        top: Math.round(r.top), bottom: Math.round(r.bottom),
        radius: cs.borderRadius, bg: cs.backgroundColor, blur: cs.backdropFilter,
        scrollable: sheet.scrollHeight - sheet.clientHeight
      };
    })()""" % sel

# Open player and EQ.
cdp.eval("document.querySelector('#intro-demo')?.click(); true")
time.sleep(2)
cdp.eval("document.querySelector('#player-eq')?.click(); true")
time.sleep(0.8)
snap("eq", sheet_info('#eq-sheet'))
snap("eq_ui", """({presets: document.querySelectorAll('.eq-presets button').length, sliders: document.querySelectorAll('.eq-band input').length, overflowX: document.documentElement.scrollWidth-innerWidth})""")
cdp.shot("70-m3-sheet-eq.png")
cdp.eval("document.querySelector('#eq-close')?.click(); true")
time.sleep(0.5)

# Queue.
cdp.eval("document.querySelector('#player-queue-open')?.click(); true")
time.sleep(0.8)
snap("queue", sheet_info('#queue-sheet'))
snap("queue_ui", """({items: document.querySelectorAll('#queue-list .queue-item').length, overflowX: document.documentElement.scrollWidth-innerWidth})""")
cdp.shot("71-m3-sheet-queue.png")
cdp.eval("document.querySelector('#queue-close')?.click(); true")
time.sleep(0.5)
cdp.eval("document.querySelector('#player-close')?.click(); true")
time.sleep(0.5)

# Profile.
cdp.eval("document.querySelector('#home-profile')?.click(); true")
time.sleep(0.8)
snap("profile", sheet_info('#profile-sheet'))
snap("profile_ui", """({title: document.querySelector('#profile-sheet h2')?.textContent, tabs: document.querySelectorAll('.profile-tabs button').length, overflowX: document.documentElement.scrollWidth-innerWidth})""")
cdp.shot("72-m3-sheet-profile.png")
cdp.eval("document.querySelector('#profile-close')?.click(); document.querySelector('[data-close-sheet]')?.click(); true")
time.sleep(0.5)

# Playlist detail.
cdp.eval("document.querySelector('[data-goto=\"library\"]').click(); true")
time.sleep(0.8)
cdp.eval("document.querySelector('[data-playlist-open]')?.click(); true")
time.sleep(0.8)
snap("playlist", sheet_info('#playlist-sheet'))
snap("playlist_ui", """({
  title: document.querySelector('#playlist-title')?.textContent,
  summary: document.querySelector('#playlist-summary')?.textContent,
  rows: document.querySelectorAll('#playlist-tracks .track-row').length,
  hero: (()=>{const a=document.querySelector('#playlist-hero-art'); if(!a)return null; const r=a.getBoundingClientRect(); const im=a.querySelector('img'); return {w:Math.round(r.width),h:Math.round(r.height),imgW:im?Math.round(im.getBoundingClientRect().width):0}})()
})""")
cdp.shot("73-m3-sheet-playlist.png")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
