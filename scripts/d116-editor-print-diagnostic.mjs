import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { getDocument, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createServer } from "node:net";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { clickPointExpression, requireClickPoint } from "./folio-rehearsal-click.mjs";

const out=path.resolve(process.env.FOLIO_PRINT_DIR||"d116-print-evidence");
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const host="folio.example";
const port=await new Promise((resolve,reject)=>{const s=createServer();s.once("error",reject);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p))})});
const root="http://"+host+":"+port;
const env={...process.env,CI:"true",NEXT_TELEMETRY_DISABLED:"1",VERCEL:"0",VERCEL_ENV:"",DATABASE_URL:"",DATABASE_URL_UNPOOLED:"",FOLIO_PAYHIP_PRODUCT_SECRET:"",NEXT_PUBLIC_FOLIO_HOST:host,NEXT_PUBLIC_FOLIO_SITE_EXPORT:"true",NEXT_PUBLIC_FOLIO_CHECKOUT_URL:"https://checkout.example.invalid/buy",NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL:""};
await mkdir(out,{recursive:true});
const profile=await mkdtemp(path.join(tmpdir(),"folio-d116-profile-"));
const basics={name:"Mara Example",email:"mara@example.test",label:"Reporting Analyst"};
const job={name:"Example Studio",position:"Analyst",startDate:"2020-01",endDate:"2024-12",highlights:["Prepared monthly reports."]};
const skills=[{name:"Tools",keywords:["Excel","SQL"]}];
const doc=(work=[job],b=basics,s=skills)=>({basics:b,work,skills:s});
const inputs={
 "00-normal":doc(),
 "01-short":doc([{name:"Example Studio",position:"Clerk",highlights:["Filed records."]}]),
 "02-fifteen":doc(Array.from({length:15},(_,i)=>({name:"Example Organization "+String(i+1).padStart(2,"0"),position:"Reporting Analyst "+String(i+1).padStart(2,"0"),startDate:String(2000+i),endDate:String(2001+i),highlights:["Prepared unique report "+String(i+1).padStart(2,"0")+"."]}))),
 "03-longtitle":doc([{...job,position:"Principal".repeat(8)+"AnalystX"}]),
 "04-longurl":doc([job],{...basics,url:"https://example.invalid/"+"verylongpath".repeat(25)}),
 "05-nodates":doc([{name:"Example Studio",position:"Analyst",highlights:["Prepared monthly reports."]}]),
 "06-noskill":doc([job],basics,[]),
 "07-unicode":doc([job],{...basics,name:"Élodie 佐藤"}),
 "08-firstname":doc([job],{...basics,name:"Mara"}),
 "09-three-education":{...doc(Array.from({length:3},(_,i)=>({name:"Sample Workshop "+(i+1),position:"Reporting Analyst "+(i+1),startDate:String(2016+i*2),endDate:String(2018+i*2),highlights:Array.from({length:7},(_,j)=>"Prepared detailed report "+(i+1)+"-"+(j+1)+" and reviewed customer records, scheduled updates, and documented the outcome for colleagues.")}))),education:[{institution:"Sample College",studyType:"BA",area:"Economics",endDate:"2015"}]},
};
const themes={minimal:"Minimalist Monochrome",brutalist:"Tech Neo-Brutalism",glass:"Glassmorphic Dark",classic:"Warm Classic",craft:"Workshop Slate",dossier:"Academic Dossier"};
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
 await call("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
 await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
 await call("Page.navigate",{url:root+"/create"});
 await wait(()=>evalJS("Boolean(document.querySelector('textarea'))"),"editor");
 await evalJS("window.__d116Print=0;window.print=()=>{window.__d116Print++};true");
 for(const [id,fixture] of Object.entries(inputs).filter(([id])=>!process.env.D116_EXTRA_ONLY||id==="09-three-education")){
  const source=JSON.stringify(fixture);
  await evalJS("(()=>{let e=document.querySelector('textarea');e.focus();e.select();return true})()");
  await call("Input.insertText",{text:source});
  const finalJob=fixture.work.at(-1).highlights.at(-1);
  await wait(()=>evalJS("document.querySelector('textarea').value==="+JSON.stringify(source)+" && document.querySelector('article[data-theme]')?.textContent.includes("+JSON.stringify(finalJob)+") && document.querySelector('article[data-theme] h1')?.textContent.toLowerCase().includes("+JSON.stringify(fixture.basics.name.toLowerCase())+")"),"parsed "+id);
  for(const [theme,label] of Object.entries(themes)){
   await click("document.querySelector('[aria-label="+JSON.stringify(label)+"]')");
   await wait(()=>evalJS("Boolean(document.querySelector('article[data-theme="+JSON.stringify(theme)+"]'))"),"theme "+theme);
   await pause(250);
   await evalJS("document.activeElement?.blur();true");
   const screenshot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
   const screenHash=createHash("sha256").update(Buffer.from(screenshot.data,"base64")).digest("hex");
   if(id==="00-normal"||id==="02-fifteen")await writeFile(path.join(out,id+"-"+theme+".png"),Buffer.from(screenshot.data,"base64"));
   const printCount=await evalJS("window.__d116Print");
   const exportButton="Array.from(document.querySelectorAll('button')).find(b=>['Export','Saved'].includes(b.textContent.trim()))";
   await wait(()=>evalJS("Boolean("+exportButton+")"),"export trigger");
   await evalJS("(()=>{const e="+exportButton+";e.focus();return !e.disabled})()");
   await call("Input.dispatchKeyEvent",{type:"rawKeyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});
   await call("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});
   await click(menu());
   await wait(()=>evalJS("window.__d116Print==="+(printCount+1)),"Print action");
   await wait(()=>evalJS("!document.querySelector('[role=menuitem]')"),"menu closed");
   await call("Emulation.setEmulatedMedia",{media:"print",features:[{name:"prefers-reduced-motion",value:"reduce"}]});
   const paper=await evalJS(`(()=>{const marks=Array.from(document.querySelectorAll('#pf-experience ul li')).map(li=>{const style=getComputedStyle(li,'::before');return {background:style.backgroundColor,content:style.content,drawn:li.className.includes('before:bg')}});const timeline=document.querySelector('#pf-experience ol[class*="before:bg"]');return {marks,timeline:timeline?getComputedStyle(timeline,'::before').backgroundColor:null,body:getComputedStyle(document.body).backgroundColor,html:getComputedStyle(document.documentElement).backgroundColor}})()`);
   await call("Emulation.setEmulatedMedia",{media:"",features:[{name:"prefers-reduced-motion",value:"reduce"}]});
   const pdf=await call("Page.printToPDF",{printBackground:true,displayHeaderFooter:false,paperWidth:8.5,paperHeight:11,preferCSSPageSize:true,marginTop:0,marginBottom:0,marginLeft:0,marginRight:0});
   const file=path.join(out,id+"-"+theme+".pdf");await writeFile(file,Buffer.from(pdf.data,"base64"));
   const documentTask=getDocument({data:new Uint8Array(Buffer.from(pdf.data,"base64")),verbosity:VerbosityLevel.ERRORS});
   const document=await documentTask.promise;
   const pages=[],texts=[];
   for(let pageNumber=1;pageNumber<=document.numPages;pageNumber++){
     const page=await document.getPage(pageNumber),view=page.getViewport({scale:1});
     const items=(await page.getTextContent()).items.filter(i=>"str" in i && i.str.trim());
     texts.push(items.map(i=>i.str).join(" "));
     pages.push({words:items.reduce((n,i)=>n+i.str.trim().split(/\s+/).length,0),above:items.filter(i=>i.transform[4]<-0.5||i.transform[5]<-0.5).length,outside:items.filter(i=>i.transform[4]+i.width>view.width+0.5||i.transform[5]+i.height>view.height+1).length});
   }
   await documentTask.destroy();
   const text=texts.join("\n");
   const expected=[fixture.basics.name,fixture.basics.email,...fixture.work.flatMap(j=>[j.name,j.position,...j.highlights]),...fixture.skills.flatMap(s=>s.keywords),...(fixture.education||[]).flatMap(e=>[e.institution,e.area])];
   const missing=expected.filter(v=>!norm(text).includes(norm(v)));
   const chromeText=["Edit this job","Edit your details","Add a job","Preview, not published","Print / save as PDF","Paste your résumé","Compare a job ad","Compare with a job ad","Parsed as JSON","Parsed as text"].filter(v=>norm(text).includes(norm(v)));
   const labelPage=texts.findIndex(t=>norm(t).includes("03education"))+1,schoolPage=texts.findIndex(t=>norm(t).includes("samplecollege"))+1;
   const row={id,theme,paper,labelPage,schoolPage,pages:pages.length,wordCounts:pages.map(p=>p.words),nearlyEmptyLast:pages.length>1&&pages.at(-1).words<=10,clipping:pages.reduce((sum,p)=>sum+p.outside+p.above,0),missing,chromeText,screenHash};
   console.log("D116_ROW "+JSON.stringify(row));results.push(row);
  }
 }
 assert.equal(results.length,process.env.D116_EXTRA_ONLY?6:60);
 await writeFile(path.join(out,"results.json"),JSON.stringify({results,external},null,2));
 console.log("D116_SUMMARY "+JSON.stringify({cases:results.length,pages:results.reduce((n,r)=>n+r.pages,0),nearEmpty:results.filter(r=>r.nearlyEmptyLast).length,clipping:results.filter(r=>r.clipping>0).length,missing:results.filter(r=>r.missing.length).length,editorChrome:results.filter(r=>r.chromeText.length).length,blockedExternal:external.length}));
}finally{ws?.close();chrome?.kill();server?.kill()}
