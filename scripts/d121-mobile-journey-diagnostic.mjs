import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { clickPointExpression, requireClickPoint } from "./folio-rehearsal-click.mjs";

const out=path.resolve(process.env.FOLIO_PERF_DIR||"d121-journey-evidence");
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const host="folio.example";
const port=await new Promise((resolve,reject)=>{const s=createServer();s.once("error",reject);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p))})});
const root="http://"+host+":"+port;
const env={...process.env,CI:"true",NEXT_TELEMETRY_DISABLED:"1",VERCEL:"0",VERCEL_ENV:"",DATABASE_URL:"",DATABASE_URL_UNPOOLED:"",FOLIO_PAYHIP_PRODUCT_SECRET:"",NEXT_PUBLIC_FOLIO_HOST:host,NEXT_PUBLIC_FOLIO_SITE_EXPORT:"true",NEXT_PUBLIC_FOLIO_CHECKOUT_URL:"https://checkout.example.invalid/buy",NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL:""};
await mkdir(out,{recursive:true});
let profile;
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
 for(const journey of ["paste","pdf","example"]){
 profile=await mkdtemp(path.join(tmpdir(),"folio-d121-profile-"));
 chrome=spawn(process.env.FOLIO_REHEARSAL_BROWSER||"/usr/bin/google-chrome",["--headless","--no-first-run","--no-proxy-server","--disable-background-networking","--disable-sync","--disable-extensions","--disable-default-apps","--host-resolver-rules=MAP "+host+" 127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
 const debugPort=await wait(async()=> (await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0],"browser endpoint");
 const targets=await (await fetch("http://127.0.0.1:"+debugPort+"/json/list")).json();
 ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
 call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+" timeout"))},30000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))});
 ws.onmessage=e=>{const m=JSON.parse(e.data.toString());if(m.id){const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(JSON.stringify(m.error)));else p.resolve(m.result);return}
 if(m.method==="Fetch.requestPaused"){const {requestId,request}=m.params;if(request.url.startsWith(root+"/")||request.url.startsWith("data:")||request.url.startsWith("blob:"))void call("Fetch.continueRequest",{requestId}).catch(console.error);else{external.push(request.url);void call("Fetch.failRequest",{requestId,errorReason:"BlockedByClient"}).catch(console.error)}}};
 await call("Page.enable");await call("DOM.enable");await call("Network.enable");await call("Runtime.enable");await call("Fetch.enable",{patterns:[{urlPattern:"*"}]});
 await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call("Emulation.setCPUThrottlingRate",{rate:4});
 await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});

 const started=performance.now();
 const rows=[];
 const mark=async(label)=>{
   const page=await evalJS(`(()=>({path:location.pathname+location.hash,title:document.title,viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY,document.documentElement.scrollWidth,document.documentElement.scrollHeight],text:document.body.innerText.slice(0,4500),buttons:Array.from(document.querySelectorAll('button,a')).filter(e=>{let r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight}).map(e=>({text:e.innerText||e.getAttribute('aria-label')||'',size:[Math.round(e.getBoundingClientRect().width),Math.round(e.getBoundingClientRect().height)],disabled:!!e.disabled})),article:document.querySelector('article[data-theme]')?.innerText?.slice(0,900),sourceLength:document.querySelector('textarea')?.value.length,storage:{local:localStorage.length,session:sessionStorage.length}}))()`);
   const png=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
   const n=journey+"-"+String(rows.length+1).padStart(2,"0")+"-"+label;
   await writeFile(path.join(out,n+".png"),Buffer.from(png.data,"base64"));
   const row={label,elapsedMs:Math.round(performance.now()-started),...page,file:n+".png"};
   rows.push(row);console.log("D121_STEP "+JSON.stringify({journey,label,elapsedMs:row.elapsedMs,sourceLength:row.sourceLength,visibleButtons:row.buttons.map(b=>b.text)})); 
 };
 try{
  await call("Page.navigate",{url:root+"/"});
  await wait(()=>evalJS("!!document.querySelector('#hero-title') && document.body.innerText.includes('$19')"),"home");
  assert.deepEqual(await evalJS("(async()=>[localStorage.length,sessionStorage.length,(await indexedDB.databases()).length])()"),[0,0,0],"fresh storage before editor");
  await mark("home");
  if(journey==="example"){
    await click("Array.from(document.querySelectorAll('a')).find(a=>a.textContent.trim()==='See the example')");
    await wait(()=>evalJS("location.hash==='#example'"),"home example");
    await mark("home-example");
    // Explicitly return to the free-preview action, rather than invent a navigation link.
    await evalJS("window.scrollTo(0,0)");await pause(250);
  }
  await click("Array.from(document.querySelectorAll('a')).find(a=>a.textContent.trim()==='Try the free preview')");
  await wait(()=>evalJS("location.pathname==='/create' && !!document.querySelector('#resume-source')"),"editor ready");
  await mark("editor-default");
  if(journey==="paste"){
    await click("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Use my résumé')");
    await wait(()=>evalJS("document.querySelector('#resume-source').value===''"),"empty source");
    await mark("empty-editor");
    const source="Mara Example\nCashier\nmara@example.test\n\nEXPERIENCE\nCashier | Sample Market | 2020 - 2024\n- Balanced cash drawers.\n- Helped customers.\n\nSKILLS\nCash handling, customer service\n\nEDUCATION\nSample High School\nHigh School Diploma, 2019";
    await evalJS("document.querySelector('#resume-source').focus()");
    // Dispatch a browser paste event, then insert text using the browser's input channel.
    // This models text paste, not the OS clipboard chooser.
    await evalJS(`(()=>{const e=document.querySelector('#resume-source'),d=new DataTransfer();d.setData("text/plain",${JSON.stringify(source)});e.dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}));return true})()`);
    await call("Input.insertText",{text:source});
    await wait(()=>evalJS("document.querySelector('#resume-source').value.includes('Balanced cash drawers.')"),"pasted");
    await mark("pasted");
  }else if(journey==="pdf"){
    await call("Page.setInterceptFileChooserDialog",{enabled:true});
    await click("document.querySelector('button[aria-label=\"Import file\"]')");
    const {root:dom}=await call("DOM.getDocument");
    const {nodeId}=await call("DOM.querySelector",{nodeId:dom.nodeId,selector:"input[type=file]"});
    await call("DOM.setFileInputFiles",{nodeId,files:[path.resolve("src/parser/d93-fixtures/09-single.pdf")]});
    await wait(()=>evalJS("document.querySelector('#resume-source').value.includes('Quinn Example')"),"PDF conversion");
    await mark("imported-pdf");
  }else{
    await click("document.querySelector('button[aria-label=Example]')");
    await wait(()=>evalJS("Array.from(document.querySelectorAll('[role=menuitem]')).some(e=>e.textContent.includes('Registered nurse'))"),"example menu");
    await mark("example-menu");
    await click("Array.from(document.querySelectorAll('[role=menuitem]')).find(e=>e.textContent.includes('Registered nurse'))");
    await wait(()=>evalJS("document.querySelector('#resume-source').value.includes('Registered Nurse') || document.querySelector('#resume-source').value.includes('Registered nurse')"),"sample loaded");
    await mark("example-loaded");
  }
  await click("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Preview')");
  await wait(()=>evalJS("!!document.querySelector('article[data-theme]')?.querySelector('h1')"),"rendered preview");
  const expected=journey==="paste"?"Mara Example":journey==="pdf"?"Quinn Example":"Registered Nurse";
  await wait(()=>evalJS("document.querySelector('article[data-theme]')?.innerText.toLowerCase().includes("+JSON.stringify(expected.toLowerCase())+")"),"expected preview content");
  await mark("finished-preview");
  await click("Array.from(document.querySelectorAll('button')).find(b=>['Export','Saved'].includes(b.textContent.trim()))");
  await wait(()=>evalJS("Array.from(document.querySelectorAll('[role=menuitem]')).some(e=>e.textContent.includes('Print / save as PDF'))"),"export options");
  await mark("export-options");
  results.push({journey,status:"pass",rows});
 }catch(e){console.log("D121_ROUTE_ERROR "+journey+" "+e.stack);try{await mark("error")}catch{}results.push({journey,status:"diagnostic-error",error:String(e),rows})}
 finally{ws?.close();chrome?.kill();await pause(200)}
 }
 await writeFile(path.join(out,"journeys.json"),JSON.stringify({results,external},null,2));
 console.log("D121_RESULT "+JSON.stringify({routes:results.map(r=>({journey:r.journey,status:r.status,steps:r.rows.length,elapsed:r.rows.at(-1)?.elapsedMs})),external}));
 if(results.some(r=>r.status!=="pass")||external.length)process.exitCode=1;
}finally{ws?.close();chrome?.kill();server?.kill()}
