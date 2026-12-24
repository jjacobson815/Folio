import {spawn} from "node:child_process";
import {mkdtemp, readFile, writeFile, mkdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {build} from "esbuild";
if (!process.argv[2]) throw Error("Usage: node scripts/folio-name-layout.mjs <evidence-directory>");
const output=path.resolve(process.argv[2]);
await mkdir(output,{recursive:true});
const profile=await mkdtemp(path.join(tmpdir(),"folio-name-browser-"));
const {outputFiles}=await build({entryPoints:["src/export/site/render-site.ts"],bundle:true,write:false,platform:"node",format:"esm"});
const {renderSite}=await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].text).toString("base64"));
const chrome=process.env.CHROME_PATH ?? (process.platform==="win32"?"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe":"chromium");
const child=spawn(chrome,["--headless","--disable-background-networking","--disable-extensions","--no-first-run","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{windowsHide:true,stdio:"ignore"});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
try {
  let port;
  for(let i=0;i<100;i++){try{port=(await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0];break;}catch{await sleep(100);}}
  if(!port)throw Error("Chromium did not start");
  const targets=await(await fetch("http://127.0.0.1:"+port+"/json/list")).json();
  ws=new WebSocket(targets.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let id=0;
  const pending=new Map();
  function call(method,params={}){return new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
  ws.onmessage=event=>{const msg=JSON.parse(event.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);if (msg.error) p.reject(Error(JSON.stringify(msg.error))); else p.resolve(msg.result);}};
  async function evaluate(expression){const r=await call("Runtime.evaluate",{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
  await call("Page.enable");
  await call("Network.enable");
  await call("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const names=["Christopher Montgomery","Maria Gonzalez-Rodriguez","Alexandria Featherstonehaugh","Sky Sample"];
  const themes=["minimal","brutalist","glass","classic","craft","dossier"], results=[];
  for(const name of names){
    const resume={basics:{name,headline:"Fictional engineer",availability:null,summary:["Fictional sample."],contact:{email:"demo@example.test",phone:null,location:null,website:null,profiles:[]}},experience:[],projects:[],skills:[],education:[],certifications:[],awards:[],languages:[],extras:[]};
    if (name === "Sky Sample") {
      resume.education.push({ id: "e", institution: "Example College", degree: "BS", field: "Computing", location: null, period: null, score: null, details: [] });
      resume.certifications.push({ id: "c", name: "Example Certification", issuer: "Example Institute", date: null, url: null });
      resume.awards.push({ id: "a", title: "Example Award", issuer: "Example Institute", date: null, summary: null });
      resume.languages.push({ id: "l", language: "French", fluency: "Fluent" });
    }
    for(const theme of themes){
      const html=renderSite(resume,{theme,stats:{yearsOfExperience:8,roles:3,projects:5,technologies:12,sections:4}});
      if(/<script\b|@font-face|@import/i.test(html))throw Error("Not a script-free, local-font export");
      for(const width of [360,768,1024,1280]){
        await call("Emulation.setDeviceMetricsOverride",{width,height:800,deviceScaleFactor:1,mobile:false});
        await call("Page.navigate",{url:"data:text/html;base64,"+Buffer.from(html).toString("base64")});
        let ready=false;
        for(let i=0;i<40;i++){try{ready=await evaluate("document.readyState === 'complete' && document.querySelector('h1')?.textContent === "+JSON.stringify(name)+" && document.documentElement.dataset.theme === "+JSON.stringify(theme));}catch{}if(ready)break;await sleep(50);}
        if(!ready)throw Error("Missing heading");
        const measure="(()=>{const heading=document.querySelector('h1'),node=heading.firstChild,broken=[];for(const match of node.textContent.matchAll(/[^\\s-]+-?/gu)){const range=document.createRange();range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);const rows=new Set([...range.getClientRects()].map(r=>Math.round(r.top)));if(rows.size>1)broken.push(match[0]);}const style=getComputedStyle(heading);return {broken,windowWidth:innerWidth,viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,fontSize:style.fontSize,fontFamily:style.fontFamily};})()";
        const result=await evaluate(measure);
        const record={name,theme,width,...result};

        const shot=await call("Page.captureScreenshot",{format:"png",fromSurface:true});
        await writeFile(path.join(output,names.indexOf(name)+"-"+theme+"-"+width+".png"),Buffer.from(shot.data,"base64"));
        // Exercise the wide fallbacks too; this only changes the test browser DOM.
        record.fallbacks = [];
        for (const font of ["Arial", "system-ui"]) {
          await evaluate("document.querySelector('h1').style.fontFamily = " + JSON.stringify(font));
          record.fallbacks.push(await evaluate(measure));
        }
        await evaluate("document.querySelector('h1').style.removeProperty('font-family')");
        if (name === "Sky Sample") {
          record.polish = await evaluate("(()=>{const groups=[...document.querySelectorAll('.credentials > h3')], cards=[...document.querySelectorAll('.credentials .entry h3')], footer=document.querySelector('footer');return {groups:groups.map(e=>Number(getComputedStyle(e).fontWeight)),cards:cards.map(e=>Number(getComputedStyle(e).fontWeight)),footerAligned:Math.abs(footer.querySelector('h2').getBoundingClientRect().left-footer.querySelector('a').getBoundingClientRect().left-parseFloat(getComputedStyle(footer.querySelector('a')).paddingLeft))<1 && getComputedStyle(footer.querySelector('a')).paddingLeft==='0px'};})()");
          if (theme === "brutalist" && (record.polish.groups.length !== 4 || record.polish.cards.length !== 4 || [...record.polish.groups,...record.polish.cards].some(w=>w<700))) throw Error("Credential headings not bold");
          if (theme === "minimal" && !record.polish.footerAligned) throw Error("Contact link not aligned");
        }
        results.push(record); console.log(JSON.stringify(record));
      }
    }
  }
  await writeFile(path.join(output,"results.json"),JSON.stringify(results,null,2));
  const failures=results.filter(r=>[r,...r.fallbacks].some(v=>v.broken.length||v.scroll>v.viewport||v.windowWidth!==r.width));
  console.log("Name layout: "+(results.length-failures.length)+"/"+results.length+" pass; "+failures.length+" fail.");
  if(failures.length)process.exitCode=1;
  await call("Browser.close").catch(()=>{});
}finally{ws?.close();child.kill();}