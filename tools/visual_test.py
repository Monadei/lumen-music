from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

ROOT = Path(__file__).resolve().parent.parent
UPLOADS = ROOT / "_screens" / "uploads"

cdp = CDP(); cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("DOM.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?visual={int(time.time())}", settle=2)

out = {}
def snap(tag, expr):
    out[tag] = cdp.eval(expr)

def upload(selector, path):
    doc = cdp.call("DOM.getDocument", {"depth": -1})
    node = cdp.call("DOM.querySelector", {"nodeId": doc["root"]["nodeId"], "selector": selector})
    if not node.get("nodeId"):
        return {"error": "no-node"}
    return cdp.call("DOM.setFileInputFiles", {"files": [str(path)], "nodeId": node["nodeId"]})

# profile is logged in from previous test (localStorage persists)
cdp.eval("document.querySelector('#home-profile').click(); true")
time.sleep(0.5)
snap("before_upload", "({account:!document.querySelector('#profile-account').hidden, title:document.querySelector('#profile-title').textContent})")
print("UPLOAD cover", upload("#profile-cover-input", UPLOADS / "cover.png"))
time.sleep(1)
snap("cover", "({hidden:document.querySelector('#profile-cover-img').hidden, src:document.querySelector('#profile-cover-img').src.slice(0,40), stored:JSON.parse(localStorage.getItem('lumen.accounts.v1'))[0].cover.slice(0,30)})")
print("UPLOAD avatar", upload("#profile-avatar-input", UPLOADS / "avatar.png"))
time.sleep(1)
snap("avatar", "({hidden:document.querySelector('#profile-avatar-img').hidden, iconHidden:document.querySelector('#profile-avatar-icon').hidden, src:document.querySelector('#profile-avatar-img').src.slice(0,40), homeHidden:document.querySelector('#home-avatar').hidden})")
print("UPLOAD wallpaper", upload("#profile-wallpaper-input", UPLOADS / "wallpaper.png"))
time.sleep(1.5)
snap("wallpaper", "({bodyClass:document.body.className, clearHidden:document.querySelector('#profile-wallpaper-clear').hidden, bg:getComputedStyle(document.body).backgroundImage.slice(0,80), stored:JSON.parse(localStorage.getItem('lumen.accounts.v1'))[0].wallpaper.length})")
cdp.shot("16-profile-upload.png")
cdp.eval("document.querySelector('#profile-wallpaper-clear').click(); true")
time.sleep(0.8)
snap("wallpaper_clear", "({bodyClass:document.body.className, clearHidden:document.querySelector('#profile-wallpaper-clear').hidden})")
cdp.eval("document.querySelector('#profile-layer [data-close-sheet]').click(); true")
time.sleep(0.4)

# Play a demo track and open the player
cdp.eval("document.querySelector('.tabbar [data-goto=\\\"library\\\"]').click(); true")
time.sleep(0.6)
cdp.eval("document.querySelector('#library-list .track-row [data-action=\\\"play\\\"]')?.click(); document.querySelector('#library-list .track-row').click(); true")
time.sleep(2.5)
snap("player", """({
  open:document.querySelector('#player-layer')?.classList.contains('is-open') || document.body.classList.contains('player-open'),
  title:document.querySelector('#player-title')?.textContent,
  artSpin:document.querySelector('#player-art')?.classList.contains('is-spinning'),
  vinyl:!!document.querySelector('#player-art .player-vinyl'),
  vinylAnim:getComputedStyle(document.querySelector('#player-art .player-vinyl')).animationName,
  time:document.querySelector('#current-time')?.textContent
})""")
cdp.shot("17-player-vinyl.png")

# EQ from player, close EQ keep player
cdp.eval("document.querySelector('#player-eq')?.click(); true")
time.sleep(0.5)
cdp.shot("18-eq-layer.png")
cdp.eval("document.querySelector('#eq-layer [data-close-sheet]').click(); true")
time.sleep(0.3)

# pause and check vinyl stops
cdp.eval("document.querySelector('#main-play')?.click(); true")
time.sleep(0.8)
snap("paused", "({paused:window.LumenDebug.audio.paused, spin:document.querySelector('#player-art')?.classList.contains('is-spinning'), icon:document.querySelector('#main-play-icon')?.textContent})")
cdp.shot("19-player-paused.png")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-25:], ensure_ascii=False, indent=1))
