/* Local-only synthetic browser acceptance matrix. Never use real keys, provider or checkout. */
const {firefox,webkit}=require(process.env.PLAYWRIGHT_JS || 'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=process.env.D80_ORIGIN || 'http://127.0.0.1:3480', output=path.resolve(process.env.D80_OUTPUT || 'd80-output');
const fixture='# Rowan Example\nFictional engineer\nrowan@example.test\n\n## Experience\n### Developer | Example Studio | Jan 2020 – Jan 2024\n- Built fictional tools.\n\n## Skills\n- C#\n- SQL\n\n## Projects\n### Replay Ledger\nFictional replay tool.\n';
const themes={minimal:'Minimalist Monochrome',brutalist:'Tech Neo-Brutalism',glass:'Glassmorphic Dark',classic:'Warm Classic',craft:'Workshop Slate',dossier:'Academic Dossier'};
const engine=process.argv[2]||'webkit';const browserType=engine==='firefox'?firefox:webkit;
const key='D80-SYNTHETIC-VALID', invalid='D80-SYNTHETIC-INVALID';
const matrix=[];let width, browser;
const source=p=>p.locator('#resume-source');
const exportButton=p=>p.getByRole('button',{name:/^(Export|Saved)$/});
const wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:12000});
function record(step,status,detail=''){let row={engine,width,step,status,detail};matrix.push(row);console.log('D80ROW '+JSON.stringify(row));}
async function check(step,fn){try{const detail=await fn();record(step,'PASS',detail||'');return true;}catch(e){record(step,'FAIL',String(e).slice(0,1200));return false;}}
async function skip(steps){for(const step of steps)record(step,'BLOCKED','Earlier prerequisite failed');}
async function context(){
 const c=await browser.newContext({viewport:{width,height:width===390?844:900},acceptDownloads:true,reducedMotion:'reduce'});
 let errors=[],blocked=[],calls=[];
 await c.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.protocol==='file:'||u.protocol==='blob:'||u.protocol==='data:')return route.continue();
   if(u.origin!==root){blocked.push(u.origin);return route.abort();}
   if(u.pathname==='/api/folio/license'){
     let data;try{data=req.postDataJSON()}catch{}
     if(req.method()!=='POST'||Object.keys(data||{}).join()!=='licenseKey'||![key,invalid].includes(data.licenseKey)){
       errors.push('Unexpected synthetic license request');return route.fulfill({status:400,contentType:'application/json',body:'{"valid":false,"reason":"invalid"}'});
     }
     calls.push(data.licenseKey);
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data.licenseKey===key?{valid:true}:{valid:false,reason:'invalid'})});
   }
   if(u.pathname.startsWith('/_vercel/'))return route.fulfill({status:204,body:''});
   return route.continue();
 });
 c.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 return {c,errors,blocked,calls};
}
async function bounds(p,locator){const b=await locator.boundingBox();assert.ok(b&&b.x>=-1&&b.x+b.width<=width+1&&b.y>=-1&&b.y+b.height<=(width===390?845:901),JSON.stringify(b));}
async function noOverflow(p){assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'document overflows width');}
async function open(p){
 p.setDefaultTimeout(12000);
 const r=await p.goto(root+'/create',{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);
 await source(p).waitFor({state:'attached'});
 if(!(await source(p).isVisible()))await p.getByText('Editor',{exact:true}).first().click();
 await source(p).fill(fixture); await wait(p,()=>document.querySelector('article[data-theme]')?.textContent.includes('Rowan Example'));
 await noOverflow(p);
}
async function preview(p){
 if(width===390)await p.getByText('Preview',{exact:true}).first().click();
 await p.locator('article[data-theme]').waitFor({state:'visible'});
}
async function editor(p){if(!(await source(p).isVisible()))await p.getByText('Editor',{exact:true}).first().click();}
async function clickExport(p){
 await exportButton(p).click();
 await p.getByRole('menuitem',{name:/Download website/}).click();
 await p.locator('#folio-license-key').waitFor();
 await bounds(p,p.getByRole('dialog'));
}
async function getDownload(p,theme,step){
 const automatic=p.waitForEvent('download',{timeout:4500}).catch(()=>null);
 await p.locator('#folio-license-key').fill(key);
 await p.getByRole('button',{name:'Verify and download',exact:true}).click();
 await p.getByRole('button',{name:'Save website',exact:true}).waitFor();
 let download=await automatic;let method='automatic';
 if(!download){method='direct Save website fallback';const pending=p.waitForEvent('download',{timeout:12000});await p.getByRole('button',{name:'Save website',exact:true}).click();download=await pending;}
 const file=path.join(output,engine+'-'+width+'-'+theme+'-'+step+'.html');
 await download.saveAs(file); const html=await fs.readFile(file,'utf8');
 assert.match(html,/Content-Security-Policy/i);assert.ok(!/<script\b/i.test(html));assert.ok(html.includes('Rowan Example'));assert.ok(html.includes('Replay Ledger'));assert.ok(html.includes('data-theme="'+theme+'"'));
 return {file,method,html};
}
async function checkFile(c,file,theme){
 const p=await c.newPage();
 // Block every HTTP(S) request from the downloaded document. WebKit's
 // emulator offline switch can reject file: navigation itself; instead
 // enforce the actual no-network boundary without emulating a broken browser.
 const attempted=[];
 await p.route(/^https?:\/\//,req=>{attempted.push(req.request().url());return req.abort()});
 try{await p.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded'});await wait(p,t=>document.documentElement.dataset.theme===t&&document.body.textContent.includes('Replay Ledger')&&document.body.textContent.includes('Rowan Example'),theme);
 assert.equal(await p.locator('script').count(),0);await noOverflow(p);assert.deepEqual(attempted,[]);return 'local file; HTTP(S) denied; no scripts or network requests';}
 finally{await p.close();}
}
async function themeScenario(theme,name){
 const {c,errors,calls}=await context();const p=await c.newPage();let file;
 const labels=['editor fixture','choose '+theme,'preview '+theme,'invalid reject '+theme,'unlock and download '+theme,'open '+theme];
 try{
 if(!await check(theme+' '+labels[0],()=>open(p))){await skip(labels.slice(1));return;}
 if(!await check(labels[1],async()=>{await p.locator('[aria-label="'+name+'"]').click();await wait(p,t=>document.querySelector('article[data-theme]')?.dataset.theme===t,theme);})){await skip(labels.slice(2));return;}
 if(!await check(labels[2],async()=>{await preview(p);assert.equal(await p.locator('article[data-theme]').getAttribute('data-theme'),theme);assert.ok((await p.locator('article[data-theme]').textContent()).includes('Rowan Example'));await noOverflow(p);})){await skip(labels.slice(3));return;}
 if(!await check(labels[3],async()=>{await clickExport(p);assert.equal(await p.locator('#folio-design').inputValue(),theme);await p.locator('#folio-license-key').fill(invalid);await p.getByRole('button',{name:'Verify and download',exact:true}).click();await p.getByText(/not recognized/).waitFor();assert.deepEqual(calls,[invalid]);})){await skip(labels.slice(4));return;}
 if(!await check(labels[4],async()=>{file=await getDownload(p,theme,'mouse');assert.deepEqual(calls,[invalid,key]);assert.equal(await source(p).inputValue(),fixture);assert.equal(errors.length,0,JSON.stringify(errors));return file.method;})){await skip(labels.slice(5));return;}
 await check(labels[5],()=>checkFile(c,file.file,theme));
 }finally{await c.close();}
}
async function ordinary(label,fn){
 const {c,errors}=await context();const p=await c.newPage();
 try{const passed=await check(label,async()=>{const result=await fn(p,c);assert.equal(errors.length,0,JSON.stringify(errors));return result;});if(!passed)await p.screenshot({path:path.join(output,engine+'-'+width+'-'+label.replace(/[^a-z0-9]+/gi,'-')+'-failure.png')}).catch(()=>{});}
 finally{await c.close();}
}
async function tabUntil(p,locator){await locator.waitFor({state:'visible'});let trace=[];for(let i=0;i<80;i++){if(await locator.evaluate(el=>document.activeElement===el))return trace;await p.keyboard.press('Tab');trace.push(await p.evaluate(()=>{let a=document.activeElement;return a?.tagName+' '+(a?.getAttribute('aria-label')||a?.textContent||'').slice(0,55)}));}throw Error('Tab target not reached: '+JSON.stringify(trace.slice(-20)));}
async function keyboard(p,c){
 await open(p);await p.waitForTimeout(750);await p.reload({waitUntil:'domcontentloaded'});await source(p).waitFor({state:'attached'});await wait(p,s=>document.querySelector('#resume-source')?.value===s,fixture);
 const trace=await tabUntil(p,exportButton(p));await p.keyboard.press('Enter');
 const menu=p.getByRole('menuitem',{name:/Download website/});await menu.waitFor();
 for(let i=0;i<10&&!(await menu.evaluate(el=>document.activeElement===el));i++)await p.keyboard.press('ArrowDown');
 assert.ok(await menu.evaluate(el=>document.activeElement===el),'menu item not focused');await p.keyboard.press('Enter');
 const input=p.locator('#folio-license-key');await input.waitFor();const initialTheme=await p.locator('#folio-design').inputValue();await tabUntil(p,input);await p.keyboard.type(key);
 assert.equal(await input.inputValue(),key);
 const verify=p.getByRole('button',{name:'Verify and download',exact:true});await tabUntil(p,verify);
 const automatic=p.waitForEvent('download',{timeout:4500}).catch(()=>null);await p.keyboard.press('Enter');
 const save=p.getByRole('button',{name:'Save website',exact:true});await save.waitFor();
 let d=await automatic,method='automatic';if(!d){method='direct save keyboard';await tabUntil(p,save);const event=p.waitForEvent('download');await p.keyboard.press('Enter');d=await event;}
 const file=path.join(output,engine+'-'+width+'-keyboard.html');await d.saveAs(file);assert.ok((await fs.readFile(file,'utf8')).includes('Rowan Example'));
 const done=p.getByRole('button',{name:'Done',exact:true});await tabUntil(p,done);await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor({state:'hidden'});assert.ok(await exportButton(p).evaluate(el=>document.activeElement===el),'export focus not restored');
 await checkFile(c,file,initialTheme);return 'native Tab/Enter, '+method+'; '+trace.length+' tabs to Export; focus restored';
}
async function edit(p){
 await open(p);await preview(p);
 await p.getByRole('button',{name:'Edit your details'}).first().click();const dialog=p.getByRole('dialog');await dialog.getByRole('textbox',{name:'Name',exact:true}).fill('Rowan Revised');await dialog.getByRole('button',{name:'Save details'}).click();
 await wait(p,()=>document.querySelector('article[data-theme]')?.textContent.includes('Rowan Revised'));
 await p.getByRole('button',{name:'Undo this change'}).click();await wait(p,()=>document.querySelector('article[data-theme]')?.textContent.includes('Rowan Example'));
 await p.getByRole('button',{name:/Edit this job: Developer/}).first().click();await dialog.getByRole('textbox',{name:'Job title'}).fill('Senior Developer');await dialog.getByRole('button',{name:'Save job'}).click();
 await wait(p,()=>document.querySelector('article[data-theme]')?.textContent.includes('Senior Developer'));
 await p.getByRole('button',{name:'Undo this change'}).click();await wait(p,()=>!document.querySelector('article[data-theme]')?.textContent.includes('Senior Developer'));
 await editor(p);assert.equal(await source(p).inputValue(),fixture);await noOverflow(p);return 'details & job edit rendered; exact source restored';
}
async function comparison(p){
 await open(p);await p.getByRole('button',{name:'Compare with a job ad'}).click();const dialog=p.getByRole('dialog');await dialog.getByRole('textbox',{name:'Job ad text'}).fill('Requirements\n- C# required\n- Python required');
 const region=dialog.getByRole('region',{name:'Comparison results'});await region.waitFor();
 const csharp=region.locator('li').filter({hasText:/C#/}).first(),python=region.locator('li').filter({hasText:/Python/}).first();
 await csharp.getByText('Listed',{exact:true}).waitFor();await python.getByText('Not mentioned',{exact:true}).waitFor();
 await python.getByRole('button',{name:'Go to résumé'}).click();await dialog.waitFor({state:'hidden'});await source(p).waitFor({state:'visible'});await wait(p,()=>document.activeElement?.id==='resume-source');assert.equal(await source(p).inputValue(),fixture);return 'positive/negative rows; Go to résumé focus and source unchanged';
}
async function how(p){
 const response=await p.goto(root+'/how-it-works',{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);await p.locator('h1').waitFor();assert.ok((await p.locator('body').innerText()).includes('$19'));const faq=p.locator('details summary');assert.equal(await faq.count(),6);
 for(let i=0;i<6;i++){const f=faq.nth(i);await f.press('Enter');assert.ok(await f.evaluate(el=>el.parentElement.open));await f.press('Enter');assert.equal(await f.evaluate(el=>el.parentElement.open),false);}
 await noOverflow(p);return 'six FAQ keyboard toggles';
}
async function guides(p,c){
 let r=await p.goto(root+'/guides',{waitUntil:'networkidle'});assert.equal(r.status(),200);const paths=await p.locator('a[href^="/guides/"]').evaluateAll(a=>[...new Set(a.map(el=>el.getAttribute('href')))]);assert.equal(paths.length,6);await noOverflow(p);
 // A real link navigation, with a settled page before moving to the next
 // guide, avoids manufacturing cancellation errors by abandoning prefetches.
 for(const url of paths){
   const g=await c.newPage();
   try{await g.goto(root+'/guides',{waitUntil:'networkidle'});await g.locator('a[href="'+url+'"]').first().click();await g.waitForURL(root+url);await g.locator('h1').waitFor();await g.waitForLoadState('networkidle');assert.ok((await g.locator('h1').innerText()).length>8);await noOverflow(g);assert.ok(await g.locator('a[href="/create"]').count()>0);}
   finally{await g.close();}
 }
 return 'all six guide links clicked locally; pages settled; internal editor link';
}
(async()=>{
 await fs.mkdir(output,{recursive:true});
 try{
 browser=await browserType.launch({headless:true,timeout:30000});
 console.log('D80_ENGINE',engine,browser.version());
 for(width of [390,1280]){
 for(const [theme,name] of Object.entries(themes))await themeScenario(theme,name);
 await ordinary('preview edits+undo',edit);
 await ordinary('job ad comparison',comparison);
 await ordinary('how-it-works',how);
 await ordinary('guides',guides);
 await ordinary('keyboard export',keyboard);
 }
 }catch(error){console.log('D80_ENGINE_FAIL',String(error));process.exitCode=1;}
 finally{await browser?.close();await fs.writeFile(path.join(output,engine+'-matrix.json'),JSON.stringify(matrix,null,2));console.log('D80_SUMMARY',JSON.stringify({engine,total:matrix.length,pass:matrix.filter(r=>r.status==='PASS').length,fail:matrix.filter(r=>r.status==='FAIL').length,blocked:matrix.filter(r=>r.status==='BLOCKED').length}));if(matrix.some(r=>r.status!=='PASS')||matrix.length!==82)process.exitCode=1;}
})();
