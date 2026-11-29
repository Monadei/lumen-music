from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.navigate(f"http://127.0.0.1:8877/?probe={int(time.time())}", settle=2)
print("online", cdp.eval("navigator.onLine"))
for url in [
    "https://itunes.apple.com/search?term=daft%20punk&media=music&entity=song&limit=2&country=ru&lang=ru_ru",
    "https://api.audius.co",
    "https://archive.org/advancedsearch.php?q=collection%3Alibrivoxaudio&fl%5B%5D=identifier&rows=2&output=json",
]:
    expr = f"""fetch({json.dumps(url)}, {{headers:{{Accept:'application/json'}}}}).then(async r => ({{ok:r.ok,status:r.status,type:r.headers.get('content-type'),text:(await r.text()).slice(0,180)}})).catch(e => ({{error:String(e)}}))"""
    try:
        print(url, json.dumps(cdp.eval(expr), ensure_ascii=False))
    except Exception as e:
        print(url, "EVALERR", e)
