from __future__ import annotations
import json, time, sys, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

with urllib.request.urlopen("https://archive.org/metadata/DWK123", timeout=20) as r:
    meta = json.load(r)
name = next(f["name"] for f in meta["files"] if f["name"].lower().endswith(".mp3") and f.get("source") == "original")
direct = f"https://{meta['server']}{meta['dir']}/{name}"
print("DIRECT", direct)
cdp = CDP(); cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable")
cdp.navigate(f"http://127.0.0.1:8877/?direct={int(time.time())}", settle=1.5)
for co in [True, False]:
    expr = """new Promise((resolve)=>{const a=new Audio();a.preload='auto';%s const t=setTimeout(()=>resolve({timeout:true,readyState:a.readyState,networkState:a.networkState,error:a.error&&a.error.code}),20000);a.addEventListener('loadedmetadata',()=>{clearTimeout(t);resolve({ok:true,duration:a.duration,readyState:a.readyState,networkState:a.networkState});},{once:true});a.addEventListener('error',()=>{clearTimeout(t);resolve({error:a.error&&a.error.code,msg:a.error&&a.error.message,networkState:a.networkState});},{once:true});a.src=%s;})""" % ("a.crossOrigin='anonymous';" if co else "", json.dumps(direct))
    print("CORS" if co else "PLAIN", json.dumps(cdp.eval(expr), ensure_ascii=False, indent=2))
