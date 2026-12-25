import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { clickPointExpression, requireClickPoint } from "./folio-rehearsal-click.mjs";

const out=path.resolve(process.env.FOLIO_PERF_DIR||"d117-perf-evidence");
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const host="folio.example";
const port=await new Promise((resolve,reject)=>{const s=createServer();s.once("error",reject);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p))})});
const root="http://"+host+":"+port;
const env={...process.env,CI:"true",NEXT_TELEMETRY_DISABLED:"1",VERCEL:"0",VERCEL_ENV:"",DATABASE_URL:"",DATABASE_URL_UNPOOLED:"",FOLIO_PAYHIP_PRODUCT_SECRET:"",NEXT_PUBLIC_FOLIO_HOST:host,NEXT_PUBLIC_FOLIO_SITE_EXPORT:"true",NEXT_PUBLIC_FOLIO_CHECKOUT_URL:"https://checkout.example.invalid/buy",NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL:""};
await mkdir(out,{recursive:true});
const profile=await mkdtemp(path.join(tmpdir(),"folio-d117-profile-"));
let server,chrome,ws,call,seq=0;
const pending=new Map(),results=[],external=[];
const norm=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const wait=async (fn,label,ms=25000)=>{let end=Date.now()+ms;while(Date.now()<end){try{const v=await fn();if(v)return v}catch{}await pause(100)}throw Error("timeout "+label)};
const evalJS=async expression=>{const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
const click=async expression=>{await wait(async()=>await evalJS("Boolean("+expression+")"),expression);const point=requireClickPoint(await evalJS(clickPointExpression(expression)),expression);for(const type of ["mousePressed","mouseReleased"])await call("Input.dispatchMouseEvent",{type,x:point[0],y:point[1],button:"left",clickCount:1});await pause(90)};
const menu=()=> "Array.from(document.querySelectorAll('[role=menuitem]')).find(b=>b.textContent.includes('Print / save as PDF'))";
try{
 const next=path.resolve("node_modules/next/dist/bin/next");
 await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[next,"build"],{env,stdio:"inherit"});p.once("error",reject);p.once("exit",c=>c===0?resolve():reject(Error("build "+c)))});
 server=spawn(process.execPath,[next,"start","--hostname","127.0.0.1","--port",String(port)],{env,stdio:"inherit"});
 await wait(async()=> (await fetch("http://127.0.0.1:"+port+"/demos/folio")).ok,"next server");
 chrome=spawn(process.env.FOLIO_REHEARSAL_BROWSER||"/usr/bin/google-chrome",["--headless","--no-first-run","--no-proxy-server","--disable-background-networking","--disable-sync","--disable-extensions","--disable-default-apps","--host-resolver-rules=MAP "+host+" 127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
 const debugPort=await wait(async()=> (await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0],"browser endpoint");
 const targets=await (await fetch("http://127.0.0.1:"+debugPort+"/json/list")).json();
 ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
 call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+" timeout"))},30000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))});
 ws.onmessage=e=>{const m=JSON.parse(e.data.toString());if(m.id){const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);return}
 if(m.method==="Fetch.requestPaused"){const {requestId,request}=m.params;if(request.url.startsWith(root+"/")||request.url.startsWith("data:")||request.url.startsWith("blob:"))void call("Fetch.continueRequest",{requestId}).catch(console.error);else{external.push(request.url);void call("Fetch.failRequest",{requestId,errorReason:"BlockedByClient"}).catch(console.error)}}};
 await call("Page.enable");await call("Runtime.enable");await call("Fetch.enable",{patterns:[{urlPattern:"*"}]});
 await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call("Emulation.setCPUThrottlingRate",{rate:4});
 await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
 await call("Page.navigate",{url:root+"/create"});
 await wait(()=>evalJS("Boolean(document.querySelector('textarea'))"),"editor");
 const source="Mara Example\nReporting professional\nmara@example.test\n\nEXPERIENCE\n"+Array.from({length:15},(_,i)=>"Analyst "+String(i+1).padStart(2,"0")+" | Sample Studio "+String(i+1).padStart(2,"0")+" | "+(2000+i)+" - "+(2001+i)+"\n- Prepared unique report "+String(i+1).padStart(2,"0")+".\n- Maintained accurate records.").join("\n\n")+"\n\nSKILLS\nExcel, SQL\n\nEDUCATION\nBA Economics | Sample College | 2012";
 await evalJS("(()=>{let e=document.querySelector('textarea');e.focus();e.select();return true})()");
 await call("Input.insertText",{text:source});
 await click("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Preview')");
 await wait(()=>evalJS("document.querySelector('article[data-theme]')?.textContent.includes('Prepared unique report 15.') && Array.from(document.querySelectorAll('#pf-experience button')).filter(b=>b.textContent.includes('Edit this job')).length===15"),"15 rendered editable jobs");
 const editorButton=i=>"Array.from(document.querySelectorAll('#pf-experience button')).filter(b=>b.textContent.includes('Edit this job'))["+i+"]";
 await evalJS(`(()=>{
   window.__d117=[];
   window.__d117Events=[];
   try{new PerformanceObserver(list=>window.__d117Events.push(...list.getEntries().map(e=>({name:e.name,duration:e.duration,startTime:e.startTime,interactionId:e.interactionId})))).observe({type:"event",buffered:true,durationThreshold:16})}catch{}
   document.addEventListener("pointerdown",e=>{
    if(!e.target.closest("button")?.textContent.includes("Edit this job"))return;
    performance.clearMeasures("d117-reclassification");
    const start=performance.now(),row={start};window.__d117.push(row);
    const frame=()=>{const d=document.querySelector('[role="dialog"]');if(d&&d.getBoundingClientRect().height>1){row.dom=performance.now()-start;requestAnimationFrame(()=>requestAnimationFrame(()=>{row.paint=performance.now()-start;row.reclass=performance.getEntriesByName("d117-reclassification").map(e=>e.duration)}))}else requestAnimationFrame(frame)};
    requestAnimationFrame(frame);
   },true);
   return true
 })()`);
 const cancel="Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.trim()==='Cancel')";
 for(let run=0;run<10;run++){
  const i=[0,7,14,0,7,14,0,7,14,0][run];
  await evalJS("(()=>{const b="+editorButton(i)+";b.scrollIntoView({block:'center'});return true})()");
  await pause(150);
  await click(editorButton(i));
  await wait(()=>evalJS("window.__d117.at(-1)?.paint>0"),"dialog painted "+run);
  await wait(()=>evalJS("Array.from(document.querySelectorAll('[role=dialog] button')).some(b=>b.textContent.includes(\"This isn't a job\")) || document.querySelector('[role=dialog]')?.textContent.includes(\"couldn't move\")"),"reclassification availability");
  const row=await evalJS("({...window.__d117.at(-1),readyMs:performance.now()-window.__d117.at(-1).start,reclassAfter:performance.getEntriesByName(\"d117-reclassification\").map(e=>e.duration),enabled:!!Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.includes(\"This isn't a job\")&&!b.disabled)})");
  row.run=run;row.job=i;results.push(row);console.log("D117_ROW "+JSON.stringify(row));
  await click(cancel);await wait(()=>evalJS("!document.querySelector('[role=dialog]')"),"dialog dismissed");
 }
 const evalResult=await evalJS("window.__d117Events");
 const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
 console.log("D117_MEASURE "+JSON.stringify({runs:results.length,medianPaint:median(results.map(x=>x.paint)),maxPaint:Math.max(...results.map(x=>x.paint)),medianReclass:median(results.map(x=>(x.reclass||[]).reduce((n,m)=>n+m,0))),maxReclass:Math.max(...results.map(x=>(x.reclass||[]).reduce((n,m)=>n+m,0))),blockedExternal:external.length}));
 // The real action remains guarded after a dirty edit; cancel preserves source.
 await evalJS("(()=>{const b="+editorButton(0)+";b.scrollIntoView({block:'center'});return true})()");
 await click(editorButton(0));await wait(()=>evalJS("!!Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.includes(\"This isn't a job\")&&!b.disabled)"),"safe reclassification available");
 await evalJS("(()=>{const input=Array.from(document.querySelectorAll('[role=dialog] label')).find(l=>l.textContent.trim()==='Job title').querySelector('input');input.focus();input.select();return true})()");
 await call("Input.insertText",{text:"Changed job title"});
 await wait(()=>evalJS("Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.includes(\"This isn't a job\"))?.disabled"),"dirty reclassification disabled");
 await click(cancel);await wait(()=>evalJS("!document.querySelector('[role=dialog]')"),"dirty canceled");
 await evalJS("(()=>{const b="+editorButton(0)+";b.scrollIntoView({block:'center'});return true})()");
 await click(editorButton(0));await wait(()=>evalJS("!!Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.includes(\"This isn't a job\")&&!b.disabled)"),"reclassification available after cancel");
 await click("Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.includes(\"This isn't a job\"))");
 await wait(()=>evalJS("!document.querySelector('[role=dialog]') && Array.from(document.querySelectorAll('#pf-experience button')).filter(b=>b.textContent.includes('Edit this job')).length===14"),"one exact job moved");
 await click("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Undo this change')");
 await wait(()=>evalJS("Array.from(document.querySelectorAll('#pf-experience button')).filter(b=>b.textContent.includes('Edit this job')).length===15"),"undo restored all jobs");
 await click("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Editor')");
 assert.equal(await evalJS("document.querySelector('textarea').value"),source);
 await writeFile(path.join(out,"measurements.json"),JSON.stringify({results,events:evalResult,external},null,2));
 console.log("D117_SAFETY PASS dirty disabled, cancel, exact move and undo; source byte-identical");
}finally{ws?.close();chrome?.kill();server?.kill()}
