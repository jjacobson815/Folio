/* Local-only actual production browser audit. Build the isolated app with the synthetic
 * environment below first; optional axe-core path is external to the repository.
 * Usage: node scripts/folio-buyer-keyboard.mjs ROOT CHROME [AXE_JS]
 * CDP relays only folio.example to the local Next server, preserving Host and bytes;
 * checkout and license are synthetic, all other external requests are blocked. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { mkdtemp, readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [root = process.cwd(), chrome = process.env.FOLIO_REHEARSAL_BROWSER, axePath] = process.argv.slice(2);
if (!chrome || !existsSync(chrome)) throw Error('Specify an installed Chrome executable.');
for (const name of ['.env','.env.local','.env.production','.env.production.local']) {
  if (existsSync(path.join(root,name))) throw Error('Run in an isolated checkout without environment files.');
}
const probe=createServer();
await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',resolve)});
const port=probe.address().port;
await new Promise((resolve,reject)=>probe.close(e=>e?reject(e):resolve()));
const host='folio.example',base='http://'+host+':'+port;
const scratch=await mkdtemp(path.join(tmpdir(),'d45-audit-'));
const artifacts=path.join(scratch,'downloads');await mkdir(artifacts);
const sleep=t=>new Promise(r=>setTimeout(r,t));
const env={...Object.fromEntries(['PATH','HOME','USERPROFILE','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','NODE_EXTRA_CA_CERTS'].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),CI:'true',NEXT_TELEMETRY_DISABLED:'1',VERCEL:'0',DATABASE_URL:'',DATABASE_URL_UNPOOLED:'',FOLIO_PAYHIP_PRODUCT_SECRET:'',NEXT_PUBLIC_FOLIO_SITE_EXPORT:'true',NEXT_PUBLIC_FOLIO_HOST:host,NEXT_PUBLIC_FOLIO_CHECKOUT_URL:'https://checkout.example.invalid/buy'};
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{cwd:root,env,stdio:'inherit'});
const browser=spawn(chrome,[...(process.env.FOLIO_TEST_NO_SANDBOX==='1'?['--no-sandbox']:[]),'--headless','--disable-background-networking','--disable-extensions','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP '+host+' 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+scratch+'/profile','about:blank'],{stdio:'ignore'});
let ws, id=0;const pending=new Map(), failures=[], responses=[], trace=[];
let phase='sales'; const checks=[];
function check(ok,label){checks.push({ok:Boolean(ok),label});console.log('CHECK',ok?'PASS':'FAIL',label)}
function req(url,method='GET',headers={},data){return new Promise((resolve,reject)=>{
 const u=new URL(url);const h={...headers,Host:u.host};
 for(const k of Object.keys(h))if(['accept-encoding','host','connection','content-length'].includes(k.toLowerCase())&&k!=='Host')delete h[k];
 if(data!=null)h['Content-Length']=Buffer.byteLength(data);
 const q=request({hostname:'127.0.0.1',port,path:u.pathname+u.search,method,headers:h,timeout:10000},r=>{let b=[];r.on('data',x=>b.push(x));r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body:Buffer.concat(b)}));r.on('error',reject)});
 q.on('timeout',()=>q.destroy(Error('local relay timeout')));q.on('error',reject);q.end(data);
})}
function c(method,params={}){return new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}))})}
async function ev(x){const r=await c('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
async function wait(f,label){for(let i=0;i<100;i++){if(await f().catch(()=>false))return;await sleep(120)}throw Error('Timeout '+label)}
const keys={Tab:9,Enter:13,Escape:27,ArrowDown:40,ArrowUp:38,Space:32,a:65};
async function key(k,modifiers=0){for(const type of ['keyDown','keyUp'])await c('Input.dispatchKeyEvent',{type,key:k==='Space'?' ':k,code:k==='a'?'KeyA':k,windowsVirtualKeyCode:keys[k],nativeVirtualKeyCode:keys[k],...(type==="keyDown"&&k==="Enter"?{text:"\r",unmodifiedText:"\r"}:type==="keyDown"&&k==="Space"?{text:" ",unmodifiedText:" "}:{}),modifiers});await sleep(100)}
const focused=()=>ev('(()=>{const e=document.activeElement;return {tag:e?.tagName,id:e?.id,role:e?.getAttribute("role"),name:e?.getAttribute("aria-label")||e?.innerText?.trim().slice(0,80)||"",type:e?.type,visible:e?.getBoundingClientRect().width>0}})()');
async function tabUntil(fn,label,limit=80){for(let i=0;i<limit;i++){const x=await focused();trace.push({phase,label,x});if(fn(x))return x;await key('Tab')}throw Error('No keyboard focus for '+label)}
async function inspect(label){
 const metrics=await ev('({dialog:(()=>{let d=document.querySelector("[role=dialog]");return d?{scroll:d.scrollWidth,client:d.clientWidth,left:d.getBoundingClientRect().left,right:d.getBoundingClientRect().right}:null})(),width:innerWidth,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,broken:[...document.querySelectorAll("button,input,select,textarea,a[href]")].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().right>innerWidth+1).map(e=>({name:e.getAttribute("aria-label")||e.innerText||e.id,right:e.getBoundingClientRect().right})).slice(0,30),js:performance.getEntriesByType("resource").filter(r=>r.name.includes(".js")).map(r=>({name:r.name,encoded:r.encodedBodySize,transfer:r.transferSize}))})');
 const ax=(await c('Accessibility.getFullAXTree')).nodes.filter(n=>!n.ignored).map(n=>({role:n.role?.value,name:n.name?.value,props:n.properties?.filter(p=>['focusable','focused','live','atomic','modal'].includes(p.name))}));
 let axe=null;if(axePath){await ev(await readFile(axePath,'utf8'));axe=await ev('axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}}).then(r=>r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})))')}
 if(label==='editor-320-before'||label==='editor-320-filled'){
   check(ax.some(n=>n.role==='button'&&n.name==='Example'),label+' mobile Example button has accessible name');
   check(!ax.some(n=>n.role==='button'&&!n.name),label+' all visible editor buttons named');
 }
 if(label==='editor-320-before')check(!ax.some(n=>n.role==='textbox'&&n.name==='Résumé source'),'covered text box hidden from assistive technology');
 if(label==='editor-320-filled'){
   check(ax.some(n=>n.role==='textbox'&&n.name==='Résumé source'),'open text box exposed to assistive technology');
   const contrast=await ev(`(()=>{const e=[...document.querySelectorAll('span')].find(x=>x.classList.contains('h-5')&&x.classList.contains('rounded-full'));if(!e)return 0;const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});function rgb(color){ctx.clearRect(0,0,1,1);ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].map(v=>v/255)}function blend(a,b){return a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3])).concat(1)}let bg=[1,1,1,1], chain=[];for(let n=e;n;n=n.parentElement)chain.push(n);for(const n of chain.reverse())bg=blend(rgb(getComputedStyle(n).backgroundColor),bg);let fg=blend(rgb(getComputedStyle(e).color),bg);function lum(c){const f=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])}let a=lum(fg),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})()`);
   console.log('BADGE CONTRAST',contrast);check(contrast>=4.5,'editor format badge contrast >= 4.5:1');
 }
 check(metrics.scrollWidth<=metrics.clientWidth+1,label+' document fits effective viewport');
 if(label==='dialog-320-before'){
   check(!ax.some(n=>['button','textbox','combobox','checkbox'].includes(n.role)&&!n.name),'dialog controls all named');
   check(metrics.dialog?.scroll<=metrics.dialog?.client+1,'320px dialog has no horizontal scrolling');
   check(ax.some(n=>n.role==='dialog'&&n.props?.some(p=>p.name==='modal'&&p.value.value===true)),'license dialog exposed as modal');
 }
 const screenshot=await c('Page.captureScreenshot',{format:'png'});await writeFile(path.join(scratch,label+'.png'),Buffer.from(screenshot.data,'base64'));
 console.log('INSPECT',label,JSON.stringify({metrics,axe,ax:ax.filter(n=>['button','textbox','link','dialog','status','alert','combobox','checkbox','heading'].includes(n.role)),jsRelay:responses.filter(r=>r.phase===phase&&r.url.includes('.js')).reduce((s,r)=>s+r.bytes,0)}));
}
try{
 await wait(async()=>{try{return (await req(base+'/')).status===200}catch{return false}},'local product server');
 let p;await wait(async()=>{p=Number((await readFile(scratch+'/profile/DevToolsActivePort','utf8')).split('\n')[0]);return p>0},'Chrome');
 const tabs=await (await fetch('http://127.0.0.1:'+p+'/json/list')).json();ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 ws.addEventListener('message',async ({data})=>{const m=JSON.parse(data);if(m.id){let q=pending.get(m.id);if(q){pending.delete(m.id);if(m.error)q.reject(Error(JSON.stringify(m.error)));else q.resolve(m.result)}}
 if(m.method==='Fetch.requestPaused'){const {requestId,request:r}=m.params;try{
  let a;const u=new URL(r.url);
  if(u.hostname===host&&u.port===String(port)){
   if(u.pathname==='/api/folio/license'&&r.method==='POST'){const k=JSON.parse(r.postData).licenseKey;a={status:200,headers:{'content-type':'application/json'},body:Buffer.from(JSON.stringify(k==='D45-VALID'?{valid:true}:{valid:false,reason:'invalid'}))}}
   else a=await req(r.url,r.method,r.headers,r.postData);
  }else if(u.hostname==='checkout.example.invalid'){a={status:200,headers:{'content-type':'text/html'},body:Buffer.from('<html><title>Synthetic checkout only</title><a href="'+base+'/create">Return to Folio</a></html>')}}
  else {await c('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});return}
  responses.push({phase,url:r.url,status:a.status,bytes:a.body.length});
  const hs=Object.entries(a.headers).filter(([k])=>!['content-length','transfer-encoding','connection','content-encoding'].includes(k.toLowerCase())).flatMap(([name,value])=>[].concat(value).map(v=>({name,value:String(v)})));
  await c('Fetch.fulfillRequest',{requestId,responseCode:a.status,responseHeaders:hs,body:a.body.toString('base64')});
 }catch(e){failures.push(String(e));try{await c('Fetch.failRequest',{requestId,errorReason:'Failed'})}catch{}}}
 });
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable');await c('Accessibility.enable');
 await c('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:artifacts});
 await c('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
 await c('Emulation.setDeviceMetricsOverride',{width:320,height:740,deviceScaleFactor:1,mobile:false});
 await c('Page.navigate',{url:base+'/'});
 await wait(()=>ev('document.querySelector("h1")?.innerText?.includes("portfolio")'),'sales rendered');
 await inspect('sales-320');
 await tabUntil(x=>x.name==='Free preview','sales free preview');
 await tabUntil(x=>x.name==='Buy the website download','sales checkout');await key('Enter');
 await wait(()=>ev('document.title==="Synthetic checkout only"'),'synthetic checkout reached');
 check(true,'keyboard reaches synthetic checkout');
 await tabUntil(x=>x.tag==='A'&&x.name==='Return to Folio','checkout return');await key('Enter');
 phase='editor';await wait(()=>ev('!!document.querySelector("textarea")'),'/create ready');await inspect('editor-320-before');
 // A first visit is empty: the keyboard route to typing is the "Paste my résumé" choice.
 check(await ev('document.querySelector("textarea").value===""'),'first visit starts empty');
 const beforePaste=trace.length;await tabUntil(x=>x.name.startsWith('Paste my résumé'),'paste choice');
 check(!trace.slice(beforePaste).some(t=>t.x.tag==='TEXTAREA'),'covered text box is not a Tab stop');await key('Enter');
 check((await focused()).id==='resume-source','Paste my résumé focuses the text box');
 check(await ev('document.activeElement.value===""&&!document.querySelector("#start-heading")'),'choices close without typing into the text box');
 await key('Tab');check((await focused()).id!=='resume-source'&&await ev('!!document.querySelector("#start-heading")'),'Tab leaves the empty text box and the choices return');
 await tabUntil(x=>x.name.startsWith('Paste my résumé'),'paste choice again');await key('Space');
 check((await focused()).id==='resume-source','Space also opens the text box');
 await key('a',2);await c('Input.insertText',{text:'Jane Example\njane@example.test\n\nEXPERIENCE\nDeveloper | Example Studio | 2020 - 2024\n- Built tools\n\nSKILLS\nC#, SQL'});
 await sleep(400);await inspect('editor-320-filled');
 await tabUntil(x=>x.name==='Export','export');await key('Enter');
 await wait(()=>ev('!!document.querySelector("[role=menuitem]")'),'dropdown');
 await key('ArrowDown');
 if(!(await focused()).name.includes('Download website'))await key('ArrowDown');
 console.log('MENU FOCUS',await focused());await key('Enter');
 await wait(()=>ev('!!document.querySelector("[role=dialog]")'),'license dialog');
 phase='dialog';await sleep(250);await inspect('dialog-320-before');console.log('INITIAL DIALOG FOCUS',await focused());
 await key('Escape');await wait(()=>ev('!document.querySelector("[role=dialog]")'),'closed by Escape');console.log('ESCAPE RETURN',await focused());check((await focused()).name==='Export','Escape restores Export focus');
 await tabUntil(x=>x.name==='Export','export reopened');await key('Enter');await key('ArrowDown');if(!(await focused()).name.includes('Download website'))await key('ArrowDown');await key('Enter');
 await wait(()=>ev('!!document.querySelector("#folio-license-key")'),'reopened');await tabUntil(x=>x.id==='folio-license-key','key input');
 await ev('void(window.__folioD45Live=document.querySelector("[role=dialog] [role=alert]"))');check(await ev('!!window.__folioD45Live'),'live status exists before verification');await c('Input.insertText',{text:'D45-INVALID'});console.log('KEY INPUT MATCH',await ev('document.querySelector("#folio-license-key").value==="D45-INVALID"'));await tabUntil(x=>x.name.includes('Verify and download'),'verify invalid');await key('Space');
 await wait(()=>ev('!!document.querySelector("[role=dialog] [role=alert]")?.textContent'),'invalid announced');
 check(await ev('window.__folioD45Live===document.querySelector("[role=dialog] [role=alert]")'),'same live region receives error');check((await focused()).id==='folio-license-key','failed verification returns focus to license key');console.log('INVALID',await ev('document.querySelector("[role=dialog] [role=alert]")?.outerHTML'),await focused());
 check(await ev('document.querySelector("#folio-license-key").getAttribute("aria-invalid")==="true"'),'rejected key marked invalid');
 for(const shown of ['Show','Hide']){const name=(await c('Accessibility.getFullAXTree')).nodes.find(n=>!n.ignored&&n.role?.value==='button'&&n.name?.value===shown+' license key');check(name,'key toggle named '+shown+' license key');await tabUntil(x=>x.name.startsWith(shown),'key toggle '+shown);await key('Space')}
 await tabUntil(x=>x.id==='folio-license-key','key correction');await key('a',2);await c('Input.insertText',{text:'D45-VALID'});console.log('VALID INPUT MATCH',await ev('document.querySelector("#folio-license-key").value==="D45-VALID"'));await tabUntil(x=>x.name.includes('Verify and download'),'verify valid');await key('Space');await wait(()=>ev('document.querySelector("[role=dialog]")?.innerText.includes("Your website is ready")'),'verified');console.log('VERIFIED INITIAL FOCUS',await focused());
 check((await focused()).name==='Save website','verified view moves focus to Save website');
 await inspect('verified-320');await tabUntil(x=>x.name==='Save website','save');await key('Enter');await sleep(500);console.log('DOWNLOADS',await readdir(artifacts));check((await readdir(artifacts)).some(n=>n==='jane-example-portfolio.html'),'keyboard saves fictional standalone file');await tabUntil(x=>x.name==='Done','done');await key('Enter');await wait(()=>ev('!document.querySelector("[role=dialog]")'),'done closed');console.log('DONE RETURN',await focused());check((await focused()).name==='Export','Done restores Export focus');
 await c('Emulation.setDeviceMetricsOverride',{width:640,height:360,deviceScaleFactor:2,mobile:false});await inspect('editor-effective-200pct');await c('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await inspect('editor-desktop');
 // Side by side, the preview has its own download button. The key saved above takes the price off it.
 await tabUntil(x=>x.name==='Download website','preview download');await key('Enter');await wait(()=>ev('!!document.querySelector("#folio-license-key")'),'dialog from preview');await sleep(250);
 check((await focused()).id==='folio-license-key','a saved key puts focus on the key');await inspect('dialog-desktop-from-preview');
 await key('Escape');await wait(()=>ev('!document.querySelector("[role=dialog]")'),'closed again');check((await focused()).name==='Download website','Escape restores preview button focus');
 console.log('TRACE',JSON.stringify(trace));console.log('RELAY',JSON.stringify({failures,responses:responses.filter(r=>r.status>=400),scratch}));console.log('D45 KEYBOARD WALK COMPLETE');console.log('D45 CHECKS',JSON.stringify(checks));if(checks.some(x=>!x.ok)||failures.length)process.exitCode=1;
}catch(e){console.log('AUDIT FAILED',String(e),'FOCUS',ws&&await focused().catch(()=>null),'TRACE',JSON.stringify(trace),'RELAY',JSON.stringify({failures,responses:responses.slice(-20),scratch}));process.exitCode=1}
finally{ws?.close();browser.kill();server.kill()}
