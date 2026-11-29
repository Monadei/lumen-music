from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.call("Page.enable"); cdp.call("Runtime.enable")
cdp.navigate(f"http://127.0.0.1:8877/?probe={int(time.time())}", settle=1.5)
expr = """fetch('https://api.deezer.com/search?q=daft%20punk&limit=2').then(async r=>({ok:r.ok,status:r.status,acao:r.headers.get('access-control-allow-origin'),json:(await r.json()).data?.map(x=>({title:x.title,preview:x.preview,cover:x.album.cover_xl,duration:x.duration}))})).catch(e=>({error:String(e)}))"""
print(json.dumps(cdp.eval(expr), ensure_ascii=False, indent=2))
