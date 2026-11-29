from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP(); cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?features={int(time.time())}", settle=2)
cdp.eval("navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))).then(()=>true)")
cdp.eval("localStorage.clear(); sessionStorage.clear(); true")
cdp.navigate(f"http://127.0.0.1:8877/?features={int(time.time())}", settle=2)

out = {}
def snap(tag, expr):
    out[tag] = cdp.eval(expr)

# 1. Profile registration
cdp.eval("document.querySelector('#home-profile').click(); true")
time.sleep(0.5)
snap("profile_open", "({open:document.querySelector('#profile-layer').classList.contains('is-open'), guest:!document.querySelector('#profile-guest').hidden, title:document.querySelector('#profile-title').textContent})")
cdp.eval("document.querySelector('[data-profile-tab=\\\"register\\\"]').click(); true")
snap("profile_tab", "({loginHidden:document.querySelector('#profile-login-form').hidden, registerHidden:document.querySelector('#profile-register-form').hidden})")
cdp.eval("""(()=>{
  document.querySelector('#profile-register-name').value='Артём';
  document.querySelector('#profile-register-email').value='artem';
  document.querySelector('#profile-register-password').value='lumen1234';
  document.querySelector('#profile-register-form').requestSubmit();
  return true;
})()""")
time.sleep(1.5)
snap("profile_registered", """({
  account: !document.querySelector('#profile-account').hidden,
  guest: document.querySelector('#profile-guest').hidden,
  title: document.querySelector('#profile-title').textContent,
  subtitle: document.querySelector('#profile-subtitle').textContent,
  stats: document.querySelector('#profile-stats').innerText,
  stored: JSON.parse(localStorage.getItem('lumen.accounts.v1')||'[]').map(a=>({name:a.name,login:a.login,hash:(a.hash||'').slice(0,12)})),
  session: localStorage.getItem('lumen.session.v1'),
  homeAvatarHidden: document.querySelector('#home-avatar').hidden,
  coverEdit: !!document.querySelector('#profile-cover-edit'),
  avatarBtn: !!document.querySelector('#profile-avatar-button'),
  wallpaperBtn: !!document.querySelector('#profile-wallpaper')
})""")
cdp.eval("document.querySelector('#profile-layer [data-close-sheet]').click(); true")
time.sleep(0.4)

# logout and login again
cdp.eval("document.querySelector('#home-profile').click(); true")
time.sleep(0.3)
cdp.eval("document.querySelector('#profile-logout').click(); true")
time.sleep(0.4)
snap("profile_logout", "({guest:!document.querySelector('#profile-guest').hidden, session:localStorage.getItem('lumen.session.v1')})")
cdp.eval("""(()=>{
  document.querySelector('#profile-login-name').value='artem';
  document.querySelector('#profile-login-password').value='lumen1234';
  document.querySelector('#profile-login-form').requestSubmit();
  return true;
})()""")
time.sleep(1.2)
snap("profile_login", "({account:!document.querySelector('#profile-account').hidden, title:document.querySelector('#profile-title').textContent, toast:document.querySelector('#toast').innerText})")
cdp.eval("document.querySelector('#profile-layer [data-close-sheet]').click(); true")
time.sleep(0.3)

# 2. Playlists create
cdp.eval("document.querySelector('.tabbar [data-goto=\\\"library\\\"]').click(); true")
time.sleep(0.6)
snap("library", "({screen:document.querySelector('.screen.is-active')?.dataset.screen, rows:document.querySelectorAll('#library-list .track-row').length, playlists:document.querySelectorAll('#playlist-rail .playlist-card').length})")
cdp.eval("document.querySelector('#playlist-create').click(); true")
time.sleep(0.4)
snap("playlist_editor", "({open:document.querySelector('#playlist-edit-layer').classList.contains('is-open'), title:document.querySelector('#playlist-edit-title').textContent})")
cdp.eval("""(()=>{
  document.querySelector('#playlist-name').value='Ночная поездка';
  document.querySelector('#playlist-desc').value='Для теста';
  document.querySelector('#playlist-form').requestSubmit();
  return true;
})()""")
time.sleep(0.6)
snap("playlist_created", """({
  playlists: document.querySelectorAll('#playlist-rail .playlist-card').length,
  names: [...document.querySelectorAll('#playlist-rail .playlist-card__title, #playlist-rail .playlist-card strong')].map(x=>x.textContent),
  stored: JSON.parse(localStorage.getItem('lumen.playlists.v1')||'[]').map(p=>({name:p.name,tracks:p.tracks?.length})),
  toast: document.querySelector('#toast').innerText
})""")

# 3. Add demo track to playlist via menu
snap("menu_button", "!!document.querySelector('#library-list .track-row [data-action=\\\"menu\\\"]')")
cdp.eval("document.querySelector('#library-list .track-row [data-action=\\\"menu\\\"]').click(); true")
time.sleep(0.4)
cdp.eval("document.querySelector('#track-menu-playlist').click(); true")
time.sleep(0.5)
snap("picker", "({open:document.querySelector('#playlist-pick-layer').classList.contains('is-open'), picks:document.querySelectorAll('#playlist-pick-list [data-playlist-pick]').length})")
cdp.eval("document.querySelector('#playlist-pick-list [data-playlist-pick]').click(); true")
time.sleep(0.6)
snap("playlist_added", """({
  stored: JSON.parse(localStorage.getItem('lumen.playlists.v1')||'[]').map(p=>({name:p.name,tracks:p.tracks?.length})),
  pickerOpen:document.querySelector('#playlist-pick-layer').classList.contains('is-open'),
  toast: document.querySelector('#toast').innerText
})""")

# open playlist from rail
cdp.eval("document.querySelector('#playlist-rail [data-playlist-open]').click(); true")
time.sleep(0.5)
snap("playlist_open", "({open:document.querySelector('#playlist-layer').classList.contains('is-open'), title:document.querySelector('#playlist-title').textContent, summary:document.querySelector('#playlist-summary').textContent, rows:document.querySelectorAll('#playlist-tracks .track-row').length})")
cdp.eval("document.querySelector('#playlist-layer [data-close-sheet]').click(); true")
time.sleep(0.3)

# 4. Settings profile card
cdp.eval("document.querySelector('.tabbar [data-goto=\\\"settings\\\"]').click(); true")
time.sleep(0.4)
snap("settings", """({
  name:document.querySelector('#settings-profile-name')?.textContent,
  note:document.querySelector('#settings-profile-note')?.textContent,
  eq:document.querySelector('#settings-eq-note')?.textContent,
  profileBtn:!!document.querySelector('#settings-profile')
})""")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-25:], ensure_ascii=False, indent=1))
cdp.shot("15-profile-playlists.png")
