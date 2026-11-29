from __future__ import annotations
import json, time, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from ui_test import CDP

cdp = CDP(); cdp.ws.settimeout(120)
cdp.call("Page.enable"); cdp.call("Runtime.enable"); cdp.call("Log.enable")
cdp.navigate(f"http://127.0.0.1:8877/?cap={int(time.time())}", settle=1.5)
url = "https://archive.org/download/DWK123/ProleteR_-_01_-_April_Showers.mp3"
expr = """(async()=>{
 const a=new Audio(); a.src=%s; a.preload='auto';
 const out={capture: typeof a.captureStream};
 try { await a.play(); out.play='ok'; } catch(e){ out.play=String(e); }
 out.hasCapture = typeof a.captureStream === 'function';
 if(!out.hasCapture) return out;
 const stream=a.captureStream();
 out.tracks=stream.getAudioTracks().map(t=>({kind:t.kind,ready:t.readyState,muted:t.muted,enabled:t.enabled}));
 const ctx=new (window.AudioContext||window.webkitAudioContext)();
 await ctx.resume();
 const src=ctx.createMediaStreamSource(stream);
 const an=ctx.createAnalyser(); an.fftSize=256;
 src.connect(an);
 await new Promise(r=>setTimeout(r,6000));
 const data=new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(data);
 out.time=a.currentTime; out.state=ctx.state; out.max=Math.max(...data); out.avg=data.reduce((x,y)=>x+y,0)/data.length; out.err=a.error&&a.error.code;
 a.pause(); ctx.close();
 return out;
})()""" % json.dumps(url)
print(json.dumps(cdp.eval(expr), ensure_ascii=False, indent=2))
