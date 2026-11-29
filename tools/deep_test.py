from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.call("Network.enable"); cdp.call("Network.setCacheDisabled", {"cacheDisabled": True})
cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
cdp.navigate(f"http://127.0.0.1:8877/?full={int(time.time())}", settle=2)
cdp.eval("navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))).then(()=>true)")
cdp.navigate(f"http://127.0.0.1:8877/?full={int(time.time())}", settle=2)

out = {}
def snap(tag, expr):
    try:
        out[tag] = cdp.eval(expr)
    except Exception as e:
        out[tag] = {"eval_error": str(e)[:500]}

# go to catalog, wait all
cdp.eval("document.querySelector('.tabbar [data-goto=\"catalog\"]').click(); true")
time.sleep(5)
snap("catalog_all", """({
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  sources: [...new Set([...document.querySelectorAll('.catalog-row__source')].map(x=>x.textContent.trim()))],
  firstArtist: document.querySelector('.catalog-row__artist')?.textContent,
  firstTitle: document.querySelector('.catalog-row__title')?.textContent
})""")

# artist drilldown
cdp.eval("document.querySelector('.catalog-row__artist').click(); true")
time.sleep(5)
snap("artist", """({
  open: document.querySelector('#artist-layer')?.classList.contains('is-open'),
  title: document.querySelector('#artist-title')?.textContent,
  sub: document.querySelector('#artist-sub')?.textContent,
  rows: document.querySelectorAll('#artist-list .catalog-row').length,
  status: document.querySelector('#artist-state')?.innerText.slice(0,160)
})""")
cdp.eval("document.querySelector('#artist-layer [data-close-sheet]').click(); true")

# play first archive row if present: filter archive
cdp.eval("document.querySelector('[data-catalog-filter=\"archive\"]').click(); true")
time.sleep(1)
snap("filter_archive", """({
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  sources: [...new Set([...document.querySelectorAll('.catalog-row__source')].map(x=>x.textContent.trim()))]
})""")
cdp.eval("document.querySelector('#catalog-list [data-catalog-play]').click(); true")
time.sleep(7)
snap("archive_play", """({
  title: document.querySelector('#player-title')?.textContent,
  context: document.querySelector('#player-context')?.textContent,
  current: document.querySelector('#current-time')?.textContent,
  total: document.querySelector('#total-time')?.textContent,
  playing: document.querySelector('#player-art')?.classList.contains('is-spinning'),
  paused: document.querySelector('#main-play-icon')?.textContent,
  toast: document.querySelector('#toast')?.className + '|' + document.querySelector('#toast')?.innerText,
  err: window.__lumenMediaError || null
})""")
cdp.shot("12-player-archive.png")

# EQ enable while playing archive
cdp.eval("document.querySelector('#player-eq').click(); true")
time.sleep(0.6)
snap("eq_open", """({
  open: document.querySelector('#eq-layer')?.classList.contains('is-open'),
  bands: document.querySelectorAll('#eq-bands .eq-band').length,
  presets: document.querySelectorAll('#eq-presets .chip').length,
  state: document.querySelector('#eq-state')?.textContent
})""")
cdp.eval("document.querySelector('#eq-toggle').click(); true")
time.sleep(1.5)
snap("eq_on", """({
  state: document.querySelector('#eq-state')?.textContent,
  sub: document.querySelector('#eq-sub')?.textContent,
  toast: document.querySelector('#toast')?.innerText,
  current: document.querySelector('#current-time')?.textContent,
  playing: document.querySelector('#player-art')?.classList.contains('is-spinning'),
  stored: localStorage.getItem('lumen.eq.v1')
})""")
# move a band, choose preset
cdp.eval("(()=>{const el=document.querySelector('[data-eq-band=\"2\"]'); el.value='6'; el.dispatchEvent(new Event('input',{bubbles:true})); return true;})()")
time.sleep(0.4)
snap("eq_band", """({
  presetSelected: document.querySelector('#eq-presets .chip.is-selected')?.textContent || null,
  value: document.querySelector('[data-eq-value=\"2\"]')?.textContent,
  stored: JSON.parse(localStorage.getItem('lumen.eq.v1')||'null')
})""")
cdp.eval("document.querySelector('[data-eq-preset=\"bass\"]').click(); true")
time.sleep(0.4)
snap("eq_preset", """({
  preset: document.querySelector('#eq-presets .chip.is-selected')?.textContent,
  values: [...document.querySelectorAll('[data-eq-value]')].map(x=>x.textContent),
  current: document.querySelector('#current-time')?.textContent
})""")
cdp.eval("document.querySelector('#eq-layer [data-close-sheet]').click(); document.querySelector('#player-close')?.click(); true")
time.sleep(0.4)

# books source
cdp.eval("document.querySelector('[data-catalog-source=\"books\"]').click(); true")
time.sleep(14)
snap("books", """({
  rows: document.querySelectorAll('#catalog-list .catalog-row').length,
  count: document.querySelector('#catalog-count')?.textContent,
  title: document.querySelector('#catalog-title')?.textContent,
  sources: [...new Set([...document.querySelectorAll('.catalog-row__source')].map(x=>x.textContent.trim()))],
  first: [...document.querySelectorAll('#catalog-list .catalog-row')].slice(0,3).map(r=>({
    title: r.querySelector('.catalog-row__title')?.textContent,
    artist: r.querySelector('.catalog-row__artist')?.textContent,
    duration: r.querySelector('.catalog-row__preview')?.textContent
  })),
  status: document.querySelector('#catalog-state')?.innerText.slice(0,160)
})""")
cdp.shot("13-books.png")

# books artist filter
if out.get("books", {}).get("rows", 0):
    cdp.eval("document.querySelector('#catalog-list .catalog-row__artist').click(); true")
    time.sleep(6)
    snap("book_artist", """({open:document.querySelector('#artist-layer')?.classList.contains('is-open'), rows:document.querySelectorAll('#artist-list .catalog-row').length, sub:document.querySelector('#artist-sub')?.textContent})""")
    cdp.eval("document.querySelector('#artist-layer [data-close-sheet]').click(); true")

print(json.dumps(out, ensure_ascii=False, indent=2))
print("LOGS", json.dumps(cdp.console()[-30:], ensure_ascii=False, indent=1))
