const {firefox}=require(process.env.PLAYWRIGHT_JS);
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:3467', path='/demos/folio';
const source='# Alex Sample\nSoftware Engineer\n\n## Experience\n### Engineer | Fictional Systems | 2015–2025\n- Built Java services.\n';
async function active(p){return await p.evaluate(()=>({tag:document.activeElement?.tagName,id:document.activeElement?.id,role:document.activeElement?.getAttribute('role'),label:document.activeElement?.getAttribute('aria-label'),text:document.activeElement?.textContent?.trim().slice(0,75),focus:document.hasFocus()}))}
async function tabs(p,until,limit=40){let trace=[];for(let i=0;i<limit;i++){await p.keyboard.press('Tab');const a=await active(p);trace.push(a);if(until(a))return{found:true,trace}}return{found:false,trace}}
async function records(p){return await p.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('folio');q.onerror=()=>reject(q.error);q.onsuccess=()=>{const d=q.result,a=d.transaction('documents','readonly').objectStore('documents').getAll();a.onsuccess=()=>{resolve(a.result);d.close()};a.onerror=()=>reject(a.error)}}))}
async function untilRecords(p,pred){for(let i=0;i<40;i++){const r=await records(p);if(pred(r))return r;await p.waitForTimeout(150)}throw Error('timed out waiting for records')}
async function probe(label,prefs){
 const browser=await firefox.launch({headless:true,firefoxUserPrefs:prefs});
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 const ext=[];await context.route('**/*',r=>{if(new URL(r.request().url()).origin===origin||!/^https?:/.test(r.request().url()))return r.continue();ext.push(new URL(r.request().url()).origin);return r.abort()});
 try{
   const native=await context.newPage();await native.setContent('<input id="first"><button id="native">Native button</button><a id="last" href="#">Link</a>');await native.bringToFront();const base=await tabs(native,a=>a.id==='native',8);console.log('NATIVE',label,JSON.stringify(base));await native.close();
   const p=await context.newPage();p.setDefaultTimeout(10000);await p.goto(origin+path);await p.locator('#resume-source').waitFor();await p.locator('#resume-source').fill(source);const original=(await untilRecords(p,r=>r.some(x=>x.source===source))).find(x=>x.source===source);
   await p.reload({waitUntil:'domcontentloaded'});const menu=p.getByRole('button',{name:/^Résumé:/});await menu.waitFor();await p.bringToFront();await p.waitForFunction(s=>document.querySelector('#resume-source')?.value===s,source);console.log('INITIAL',label,JSON.stringify(await active(p)));
   const travel=await tabs(p,a=>a.label?.startsWith('Résumé:'),60);console.log('TRACE',label,JSON.stringify(travel));if(!travel.found)return {label,native:base.found,app:false,stage:'tab traversal',external:ext};
   await p.keyboard.press('Enter');await p.getByRole('menuitem',{name:/Make a copy/}).waitFor();for(let i=0;i<10;i++){if((await active(p)).text.includes('Make a copy'))break;await p.keyboard.press('ArrowDown')}
   assert.ok((await active(p)).text.includes('Make a copy'));await p.keyboard.press('Enter');const input=p.getByRole('textbox',{name:'Copy name'});await input.waitFor();console.log('DIALOG_FOCUS',label,JSON.stringify(await active(p)));assert.equal(await input.evaluate(el=>document.activeElement===el),true);
   await p.keyboard.press('Control+a');await p.keyboard.type('Keyboard copy');await p.keyboard.press('Enter');const r=await untilRecords(p,r=>r.some(x=>x.title==='Keyboard copy'));assert.equal(r.find(x=>x.title==='Keyboard copy').source,source);assert.equal(r.find(x=>x.id===original.id).source,source);assert.equal(ext.length,0);return {label,native:base.found,app:true,external:ext};
 }catch(e){return{label,app:false,error:String(e),external:ext}}finally{await context.close();await browser.close()}
}
(async()=>{const first=await probe('default',{});console.log('D67_KEYBOARD',JSON.stringify(first));if(first.app)return;const second=await probe('full-keyboard-navigation',{'accessibility.tabfocus':7});console.log('D67_KEYBOARD',JSON.stringify(second));if(!second.app||first.native!==false)process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1});
