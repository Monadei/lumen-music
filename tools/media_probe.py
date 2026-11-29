from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP()
cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.navigate(f"http://127.0.0.1:8877/?media={int(time.time())}", settle=1.5)
url = "https://archive.org/download/DWK123/ProleteR_-_01_-_April_Showers.mp3"
print("FETCH", json.dumps(cdp.eval("""(async()=>{try{const r=await fetch(%s,{headers:{Range:'bytes=0-500'}});return {ok:r.ok,status:r.status,type:r.headers.get('content-type'),acao:r.headers.get('access-control-allow-origin'),url:r.url};}catch(e){return {error:String(e)}}})()""" % json.dumps(url)), ensure_ascii=False, indent=2))
print("PLAIN", json.dumps(cdp.eval("""new Promise((resolve)=>{const a=new Audio();a.preload='auto';const t=setTimeout(()=>resolve({timeout:true,readyState:a.readyState,networkState:a.networkState,error:a.error&&a.error.code}),20000);a.addEventListener('loadedmetadata',()=>{clearTimeout(t);resolve({ok:true,duration:a.duration,readyState:a.readyState,networkState:a.networkState});},{once:true});a.addEventListener('error',()=>{clearTimeout(t);resolve({error:a.error&&a.error.code,msg:a.error&&a.error.message,networkState:a.networkState});},{once:true});a.src=%s;})""" % json.dumps(url)), ensure_ascii=False, indent=2))
print("CORS", json.dumps(cdp.eval("""new Promise((resolve)=>{const a=new Audio();a.preload='auto';a.crossOrigin='anonymous';const t=setTimeout(()=>resolve({timeout:true,readyState:a.readyState,networkState:a.networkState,error:a.error&&a.error.code}),20000);a.addEventListener('loadedmetadata',()=>{clearTimeout(t);resolve({ok:true,duration:a.duration,readyState:a.readyState,networkState:a.networkState});},{once:true});a.addEventListener('error',()=>{clearTimeout(t);resolve({error:a.error&&a.error.code,msg:a.error&&a.error.message,networkState:a.networkState});},{once:true});a.src=%s;})""" % json.dumps(url)), ensure_ascii=False, indent=2))
