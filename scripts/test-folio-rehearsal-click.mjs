// Actual local browser fixture — no provider, product or external website.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clickPointExpression, requireClickPoint } from "./folio-rehearsal-click.mjs";

const chrome = process.env.FOLIO_REHEARSAL_BROWSER;
assert.ok(chrome, "Set FOLIO_REHEARSAL_BROWSER to an installed Chromium executable");
const selector = 'document.querySelector("#buy")';
const html = `<!doctype html><style>
body{height:2500px;margin:0} #buy{position:absolute;left:100px;top:1250px;width:160px;height:50px}
#overlay{position:fixed;display:none;width:160px;height:50px;z-index:100;background:#aaa}
</style><button id="buy">Synthetic target</button><div id="overlay">Obstruction</div><script>
window.targetClicks=0;window.overlayClicks=0;
const buy=document.querySelector("#buy"), overlay=document.querySelector("#overlay");
buy.onclick=()=>window.targetClicks++; overlay.onclick=()=>window.overlayClicks++;
window.cover=()=>{buy.scrollIntoView({block:"center",behavior:"instant"});const r=buy.getBoundingClientRect();overlay.style.left=r.left+"px";overlay.style.top=r.top+"px";overlay.style.display="block"};
const nativeScroll=buy.scrollIntoView.bind(buy);
window.reflow=()=>{overlay.style.display="none";buy.style.transform="";buy.scrollIntoView=(options)=>{nativeScroll(options);requestAnimationFrame(()=>{buy.style.transform="translateX(220px)"})}};
</script>`;
const server = createServer((_request, response) => {
  response.setHeader("Content-Type", "text/html");
  response.end(html);
});
await new Promise((resolve, reject) => server.once("error", reject).listen(0,"127.0.0.1",resolve));
const profile = await mkdtemp(join(tmpdir(),"folio-click-fixture-"));
const proc = spawn(chrome, ["--headless","--disable-background-networking","--no-proxy-server","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"], {stdio:"ignore"});
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
let socket;
try {
  let port;
  for (let attempt=0;attempt<100;attempt++) {
    try { port = (await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0]; break; } catch { await pause(100); }
  }
  assert.ok(port,"Chromium debugging endpoint");
  const pages=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket=new WebSocket(pages.find(page=>page.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
  let id=0;const pending=new Map();
  socket.onmessage=event=>{
    const msg=JSON.parse(event.data);
    if(!msg.id)return;
    const p=pending.get(msg.id);if(!p)return;
    pending.delete(msg.id);clearTimeout(p.timeout);
    if(msg.error)p.reject(Error(JSON.stringify(msg.error)));else p.resolve(msg.result);
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const n=++id; const timeout=setTimeout(()=>{pending.delete(n);reject(Error(method+" timeout"));},5000);
    pending.set(n,{resolve,reject,timeout});socket.send(JSON.stringify({id:n,method,params}));
  });
  const evalBrowser=async expression=>{
    const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
    return r.result.value;
  };
  const dispatch=async ([x,y])=>{
    for(const type of ["mousePressed","mouseReleased"]) await call("Input.dispatchMouseEvent",{type,x,y,button:"left",clickCount:1});
  };
  await call("Page.enable");
  await call("Emulation.setDeviceMetricsOverride",{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await call("Page.navigate",{url:`http://127.0.0.1:${server.address().port}/`});
  for(let i=0;i<60&&!await evalBrowser("Boolean(window.cover)");i++)await pause(100);
  assert.ok(await evalBrowser("Boolean(window.cover)"));
  const oldExpression = `(()=>{const e=${selector};e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`;
  await evalBrowser("cover()");
  await dispatch(await evalBrowser(oldExpression));
  assert.deepEqual(await evalBrowser("[targetClicks,overlayClicks]"),[0,1],"old pointer selects obstruction");
  const covered = await evalBrowser(clickPointExpression(selector));
  assert.throws(()=>requireClickPoint(covered,selector),/Rehearsal click target not ready/);
  assert.deepEqual(await evalBrowser("[targetClicks,overlayClicks]"),[0,1],"new guard emits no covered-target click");
  console.log("PASS actual browser: obstruction clicked by old method, safely rejected by new guard");
  await evalBrowser("reflow()");
  const stale=await evalBrowser(oldExpression);
  await evalBrowser("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  assert.equal(await evalBrowser(`document.elementFromPoint(${stale[0]},${stale[1]})?.id`)==="buy",false,"old coordinates stale after layout frame");
  await evalBrowser("reflow()");
  const fresh=requireClickPoint(await evalBrowser(clickPointExpression(selector)),selector);
  await dispatch(fresh);
  assert.deepEqual(await evalBrowser("[targetClicks,overlayClicks]"),[1,1]);
  console.log("PASS actual browser: two-frame reflow gets fresh hit-tested point, one correct click");
} finally {
  socket?.close(); proc.kill(); server.close();
}
