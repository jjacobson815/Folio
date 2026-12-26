/* Synthetic local-only D48 walkthrough; no real provider calls.
 * Build an isolated environment-free checkout with NEXT_PUBLIC_FOLIO_HOST=folio.example,
 * NEXT_PUBLIC_FOLIO_SITE_EXPORT=true, NEXT_PUBLIC_FOLIO_CHECKOUT_URL=https://checkout.example.invalid/buy
 * and NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL=help@example.invalid.
 * Usage: node scripts/folio-buyer-recovery.mjs ROOT CHROME [candidate|baseline|second].
 * The CDP relay preserves actual Next Host/response bytes, mocks only checkout and license,
 * and blocks every other external destination. The "second" mode uses a fresh profile.
 * Clipboard wrapping and download blocks are deliberately injected test fixtures. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { mkdtemp, readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
const [root = process.cwd(), chrome = process.env.FOLIO_REHEARSAL_BROWSER, mode = "candidate"] = process.argv.slice(2);
if (!chrome || !existsSync(chrome)) throw Error('Specify an installed Chrome executable.');
for (const name of ['.env','.env.local','.env.production','.env.production.local']) {
  if (existsSync(path.join(root,name))) throw Error('Run in an isolated checkout without environment files.');
}
const probe=createServer();
await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',resolve)});
const port=probe.address().port;
await new Promise((resolve,reject)=>probe.close(e=>e?reject(e):resolve()));
const host='folio.example',base='http://'+host+':'+port;
const scratch=await mkdtemp(path.join(tmpdir(),'d48-audit-'));
const artifacts=path.join(scratch,'downloads');await mkdir(artifacts);
const sleep=t=>new Promise(r=>setTimeout(r,t));
const env={...Object.fromEntries(['PATH','HOME','USERPROFILE','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','NODE_EXTRA_CA_CERTS'].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),CI:'true',NEXT_TELEMETRY_DISABLED:'1',VERCEL:'0',DATABASE_URL:'',DATABASE_URL_UNPOOLED:'',FOLIO_PAYHIP_PRODUCT_SECRET:'',NEXT_PUBLIC_FOLIO_SITE_EXPORT:'true',NEXT_PUBLIC_FOLIO_HOST:host,NEXT_PUBLIC_FOLIO_CHECKOUT_URL:'https://checkout.example.invalid/buy',NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL:'help@example.invalid'};
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{cwd:root,env,stdio:'inherit'});
const browser=spawn(chrome,[...(process.env.FOLIO_TEST_NO_SANDBOX==='1'?['--no-sandbox']:[]),'--headless','--disable-background-networking','--disable-extensions','--no-first-run','--no-proxy-server','--host-resolver-rules=MAP '+host+' 127.0.0.1','--remote-debugging-port=0','--user-data-dir='+scratch+'/profile','about:blank'],{stdio:'ignore'});
let ws, id=0;const pending=new Map(), failures=[], responses=[], trace=[], attempts=[], exceptions=[], canceled=new Set();
const phase='sales'; const checks=[];
function check(ok,label){checks.push({ok:Boolean(ok),label});console.log('CHECK',ok?'PASS':'FAIL',label)}
function req(url,method='GET',headers={},data){return new Promise((resolve,reject)=>{
 const u=new URL(url);const h={...headers,Host:u.host};
 for(const k of Object.keys(h))if(['accept-encoding','host','connection','content-length'].includes(k.toLowerCase())&&k!=='Host')delete h[k];
 if(data!=null)h['Content-Length']=Buffer.byteLength(data);
 const q=request({hostname:'127.0.0.1',port,path:u.pathname+u.search,method,headers:h,timeout:10000},r=>{let b=[];r.on('data',x=>b.push(x));r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,body:Buffer.concat(b)}));r.on('error',reject)});
 q.on('timeout',()=>q.destroy(Error('local relay timeout')));q.on('error',reject);q.end(data);
})}
function c(method,params={}){return new Promise((resolve,reject)=>{const i=++id;const timer=setTimeout(()=>{pending.delete(i);reject(Error("CDP timeout: "+method))},15000);pending.set(i,{resolve,reject,timer});ws.send(JSON.stringify({id:i,method,params}))})}
async function ev(x){const r=await c('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
async function wait(f,label){for(let i=0;i<100;i++){if(await f().catch(()=>false))return;await sleep(120)}throw Error('Timeout '+label)}
const keys={Tab:9,Enter:13,Escape:27,ArrowDown:40,ArrowUp:38,Space:32,a:65};
async function key(k,modifiers=0){for(const type of ['keyDown','keyUp'])await c('Input.dispatchKeyEvent',{type,key:k==='Space'?' ':k,code:k==='a'?'KeyA':k,windowsVirtualKeyCode:keys[k],nativeVirtualKeyCode:keys[k],...(type==="keyDown"&&k==="Enter"?{text:"\r",unmodifiedText:"\r"}:type==="keyDown"&&k==="Space"?{text:" ",unmodifiedText:" "}:{}),modifiers});await sleep(100)}
const focused=()=>ev('(()=>{const e=document.activeElement;return {tag:e?.tagName,id:e?.id,role:e?.getAttribute("role"),name:e?.getAttribute("aria-label")||e?.innerText?.trim().slice(0,80)||"",type:e?.type,visible:e?.getBoundingClientRect().width>0}})()');
async function tabUntil(fn,label,limit=80){for(let i=0;i<limit;i++){const x=await focused();trace.push({phase,label,x});if(fn(x))return x;await key('Tab')}throw Error('No keyboard focus for '+label)}
try{
 await wait(async()=>{try{return (await req(base+'/')).status===200}catch{return false}},'local product server');
 let p;await wait(async()=>{p=Number((await readFile(scratch+'/profile/DevToolsActivePort','utf8')).split('\n')[0]);return p>0},'Chrome');
 let pageId;
 async function attachPage(targetId){
  let target;await wait(async()=>{const tabs=await (await fetch('http://127.0.0.1:'+p+'/json/list')).json();target=tabs.find(t=>t.type==='page'&&(!targetId||t.id===targetId));return Boolean(target)},'new browser tab');
  ws?.close();ws=new WebSocket(target.webSocketDebuggerUrl);pageId=target.id;await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
 ws.addEventListener('message',async ({data})=>{const m=JSON.parse(data);if(m.id){let q=pending.get(m.id);if(q){pending.delete(m.id);clearTimeout(q.timer);if(m.error)q.reject(Error(JSON.stringify(m.error)));else q.resolve(m.result)}}
 if(m.method==='Network.loadingFailed'&&m.params.canceled&&m.params.errorText==='net::ERR_ABORTED')canceled.add(m.params.requestId);
 if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.text);
 if(m.method==='Fetch.requestPaused'){const {requestId,request:r}=m.params;try{
  let a;const u=new URL(r.url);
  if(u.hostname===host&&u.port===String(port)){
   if(u.pathname==='/api/folio/license'&&r.method==='POST'){
     const data=JSON.parse(r.postData);if(Object.keys(data).join()!=='licenseKey')throw Error('Non-key payload');
     const k=data.licenseKey;attempts.push(k);if(k==='SYN-OFFLINE'){await c('Fetch.failRequest',{requestId,errorReason:'InternetDisconnected'});return}
     const reason=k==='SYN-DISABLED'?'disabled':k==='SYN-RATE'?'rate_limited':k==='SYN-DOWN'?'unavailable':'invalid';
     a={status:k==='SYN-VALID'?200:k==='SYN-RATE'?429:k==='SYN-DOWN'?503:400,headers:{'content-type':'application/json'},body:Buffer.from(JSON.stringify(k==='SYN-VALID'?{valid:true}:{valid:false,reason}))};
   }
   else a=await req(r.url,r.method,r.headers,r.postData);
  }else if(u.hostname==='checkout.example.invalid'){a={status:200,headers:{'content-type':'text/html'},body:Buffer.from('<html><title>Synthetic checkout only</title><a href="'+base+'/create">Return to Folio</a></html>')}}
  else {await c('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});return}
  responses.push({phase,url:r.url,status:a.status,bytes:a.body.length});
  const hs=Object.entries(a.headers).filter(([k])=>!['content-length','transfer-encoding','connection','content-encoding'].includes(k.toLowerCase())).flatMap(([name,value])=>[].concat(value).map(v=>({name,value:String(v)})));
  await c('Fetch.fulfillRequest',{requestId,responseCode:a.status,responseHeaders:hs,body:a.body.toString('base64')});
 }catch(e){await sleep(100);if(String(e).includes('Invalid InterceptionId')&&r.method==='GET'&&new URL(r.url).pathname.startsWith('/_next/static/')&&canceled.has(m.params.networkId)){console.log('Confirmed cancelled static asset',new URL(r.url).pathname)}else{failures.push({error:String(e),url:r.url,method:r.method,networkId:m.params.networkId,matchedCancel:canceled.has(m.params.networkId)});try{await c('Fetch.failRequest',{requestId,errorReason:'Failed'})}catch{}}}}
 });
 await c('Page.enable');await c('Runtime.enable');await c('Network.enable');await c('Accessibility.enable');
 await c('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:artifacts});
 await c('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
 }
 await attachPage();
 async function replaceTab(){
  const old=pageId;
  await sleep(1200);
  const {targetId}=await c('Target.createTarget',{url:'about:blank'});
  await attachPage(targetId);
  await c('Target.closeTarget',{targetId:old});
  await wait(async()=>!((await(await fetch('http://127.0.0.1:'+p+'/json/list')).json()).some(t=>t.id===old)),'previous tab closes');check(true,'previous tab actually closed');
  await c('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:false});
 }

 const K='folio.website-license.v1', source='Jane Test\n\nEXPERIENCE\nBaker | Example Bakery | 2020 - 2024\n- Baked bread'.replaceAll('\\n','\n');
 const evidence=[];
 const storeKey=()=>ev(`localStorage.getItem(${JSON.stringify(K)})`);
 const sourceText=()=>ev('document.querySelector("textarea")?.value');
 const record=async label=>{
  const result=await ev(`(()=>{const d=document.querySelector('[role=dialog]');return {title:d?.querySelector('h2')?.textContent,status:[...(d?.querySelectorAll('[role=alert],[role=status]')??[])].map(e=>e.textContent).join('').trim(),description:d?.querySelector('[id^=radix][data-slot=dialog-description]')?.textContent??d?.querySelector('p')?.textContent,help:d?.innerText?.includes('Already paid')??false,support:[...document.querySelectorAll('a[href^="mailto:"]')].map(a=>a.getAttribute('href')),width:d?.clientWidth,scroll:d?.scrollWidth,body:document.body.innerText.slice(0,300)}})()`);
  const state={label,...result,stored:await storeKey(),sourceIntact:await sourceText()===source,attempts:attempts.length,downloads:(await readdir(artifacts)).length,exceptions:exceptions.length};evidence.push(state);console.log('CASE',JSON.stringify(state));
  const shot=await c('Page.captureScreenshot',{format:'png'});await writeFile(path.join(scratch,label+'.png'),Buffer.from(shot.data,'base64'));return state;
 };
 async function openDialog(){
  await wait(()=>ev('[...document.querySelectorAll("button")].some(b=>b.innerText.trim()==="Export"&&!b.disabled)'),'Export ready');
  await ev('[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==="Export").focus()');await key('Enter');await wait(()=>ev('!!document.querySelector("[role=menuitem]")'),'export menu');
  await key('ArrowDown');if(!(await focused()).name.includes('Download website'))await key('ArrowDown');await key('Enter');
  await wait(()=>ev('!!document.querySelector("#folio-license-key")'),'license dialog');
 }
 async function enter(value){
  await ev('document.querySelector("#folio-license-key").focus();document.querySelector("#folio-license-key").select()');await c('Input.insertText',{text:value});await sleep(100);
 }
 async function paste(raw){
  return ev(`(()=>{const input=document.querySelector('#folio-license-key');input.focus();input.select();const data=new DataTransfer();data.setData('text/plain',${JSON.stringify(raw)});const event=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true});const allowed=input.dispatchEvent(event);if(allowed)document.execCommand('insertText',false,${JSON.stringify(raw)});return {allowed,value:input.value}})()`);
 }
 async function submit(){
  const count=attempts.length;await tabUntil(x=>x.name.includes('Verify and download'),'verify',100);await key('Space');
  await wait(async()=>attempts.length>count&&await ev('!!document.querySelector("[role=dialog]") && ![...document.querySelectorAll("button")].some(b=>b.innerText==="Verifying…")'),'license response');await sleep(200);
 }
 async function save(){await tabUntil(x=>x.name==='Save website','save website',80);await key('Enter');await sleep(400)}
 async function close(){await key('Escape');await wait(()=>ev('!document.querySelector("[role=dialog]")'),'closed');}
 await c('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:false});
 await c('Page.navigate',{url:base+'/'});
 await wait(()=>ev('document.querySelector("h1")?.innerText?.includes("portfolio")'),'sales ready');
 console.log('SALES HELP',await ev('document.querySelector("#purchase-steps-title").parentElement.innerText'));
 if(mode!=='baseline')check(await ev('document.querySelector("#purchase-steps-title").parentElement.textContent.includes("closed the checkout tab")'),'sales has receipt recovery');
 await sleep(1500);
 await tabUntil(x=>x.name==='Buy the website download','checkout');await key('Enter');
 await wait(()=>ev('document.title==="Synthetic checkout only"'),'synthetic checkout');
 // Close checkout tab and reopen Folio in a new tab in the same browser.
 await replaceTab();
 await c('Page.navigate',{url:base+'/'});
 await wait(()=>ev('document.querySelector("h1")?.innerText?.includes("portfolio")'),'reopened sales');
 await sleep(1400);await c('Page.navigate',{url:base+'/create'});
 await wait(()=>ev('!!document.querySelector("textarea")'),'fresh editor');
 check(await storeKey()===null,'fresh browser/device has no saved key');
 await ev('document.querySelector("textarea").focus();document.querySelector("textarea").select()');await c('Input.insertText',{text:source});
 await sleep(700);check(await sourceText()===source,'fictional source entered');
 if(mode==='second'){
  await openDialog();if(await ev('!![...document.querySelectorAll("[role=dialog] summary")].find(x=>x.textContent.includes("Already paid"))')){await ev('[...document.querySelectorAll("[role=dialog] summary")].find(x=>x.textContent.includes("Already paid")).focus()');await key('Enter');check(await ev('document.querySelector("[role=dialog]").innerText.includes("not synced")'),'second-device recovery visible');}await record('second-device');await enter('SYN-VALID');await submit();await save();check((await readdir(artifacts)).some(x=>x.endsWith('.html')),'same synthetic key works fresh browser');await close();
 }else{
  await ev(`localStorage.setItem(${JSON.stringify(K)},'SYN-REMEMBERED')`);
  await openDialog();await record('initial');
  for(const [label,k] of [['wrong','SYN-WRONG'],['disabled','SYN-DISABLED'],['rate','SYN-RATE'],['offline','SYN-OFFLINE'],['down','SYN-DOWN']]){
   if(label==='disabled'||label==='rate')await ev(`localStorage.setItem(${JSON.stringify(K)},${JSON.stringify(label==='disabled'?'SYN-DISABLED':'SYN-REMEMBERED')})`);
   await enter(k);await submit();const state=await record(label);check(state.sourceIntact&&state.downloads===0,'no source loss or download '+label);
   if(mode==='candidate'){
    check(state.stored===(label==='disabled'?'SYN-DISABLED':'SYN-REMEMBERED'),'stored key preserved '+label);
    check(state.support.includes('mailto:help@example.invalid')&&await ev(`[...document.querySelectorAll('[role=dialog] a[href^="mailto:"]')].some(a=>!a.closest('details') && a.getBoundingClientRect().height>0)`),'support address visible '+label);
    check(await ev(`(()=>{const m=document.querySelector('#folio-license-message'),d=document.querySelector('[role=dialog]');const r=m.getBoundingClientRect(),b=d.getBoundingClientRect();return r.top>=b.top&&r.top<Math.min(b.bottom,innerHeight)&&r.bottom<=b.bottom})()`),'message visible near key '+label);
    check(new RegExp({wrong:'letter case',disabled:'contact support',rate:'at least a minute',offline:'internet connection',down:'temporarily unavailable'}[label],'i').test(state.status),'actionable message '+label);
   }
  }
  const count=attempts.length;const interior=await paste('SYN-\nVALID');await sleep(150);console.log('PASTE INTERIOR',JSON.stringify(interior));const ps=await record('paste-interior');
  if(mode==='candidate')check(!interior.allowed&&attempts.length===count&&ps.status?.includes('line break')&&await ev(`document.querySelector('button[type=submit]').disabled`),'interior line break rejected, no submission');
  const outer=await paste(' \nSYN-VALID\r\n ');await sleep(150);console.log('PASTE OUTER',JSON.stringify(outer));if(mode==='candidate')check(await ev('document.querySelector("#folio-license-key").value')==='SYN-VALID','outer copy whitespace trimmed exactly');
  // Force a synchronous browser download failure; later restore for a real local file.
  await ev(`window.__realClick=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.href.startsWith('blob:'))throw Error('synthetic download block');return window.__realClick.call(this)}`);
  await submit();const blocked=await record('blocked-auto');await save();const manual=await record('blocked-manual');
  if(mode==='candidate'){check(blocked.title==='Your website is ready'&&manual.status?.includes('could not start')&&manual.exceptions===blocked.exceptions,'manual failed retry handled without losing verified file');check(await ev(`document.querySelectorAll('a[href^="blob:"]').length===0`),'failed download leaves no temporary anchor');}
  await ev('HTMLAnchorElement.prototype.click=window.__realClick');await save();const saved=await record('retry-saved');check(saved.downloads>=1,'actual file created after retry');await close();
  // Silent block (browser can ignore anchor click without throwing).
  await openDialog();await enter('SYN-VALID');await ev(`HTMLAnchorElement.prototype.click=function(){if(this.href.startsWith('blob:'))return;return window.__realClick.call(this)}`);await submit();const silent=await record('silent-block');
  if(mode==='candidate')check(silent.description?.includes('requested')&&!silent.description?.includes('has started'),'does not claim silent browser save');
  await ev('HTMLAnchorElement.prototype.click=window.__realClick');await close();
  await replaceTab();await c('Page.navigate',{url:base+'/create'});await wait(()=>ev('!!document.querySelector("textarea")'),'reopened editor');check(await sourceText()===source,'reopened same browser retains fictional source');await openDialog();const reopened=await record('reopened');check(reopened.stored==='SYN-VALID','verified key retained on reopen');await close();
 }
 console.log('D48 RESULTS',JSON.stringify({mode,checks,failures,exceptions,scratch,attempts,evidence}));if(checks.some(x=>!x.ok)||failures.length)process.exitCode=1;
}catch(e){console.log('AUDIT FAILED',String(e),'FOCUS',ws&&await focused().catch(()=>null),'TRACE',JSON.stringify(trace),'RELAY',JSON.stringify({failures,responses:responses.slice(-20),scratch}));process.exitCode=1}
finally{for(const item of pending.values())clearTimeout(item.timer);ws?.close();browser.kill();server.kill()}
