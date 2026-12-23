/* Temporary synthetic D31 review harness. Run only in isolated checkout; no production provider. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
const { firefox, webkit } = require(process.env.D31_PLAYWRIGHT_MODULE);
const artifactDir = path.resolve(process.env.D31_ARTIFACTS || "d31-evidence");
await mkdir(artifactDir, { recursive: true });
const root = "http://folio.localhost:3100";
const checkout = "https://checkout.example.invalid/buy";
const key = "D31-SYNTHETIC-VALID";
const json = JSON.stringify({ basics: {name:"Rowan Example", email:"rowan@example.test"}, work:[{name:"Example Studio",position:"Developer",startDate:"2020",endDate:"2024",highlights:["Built fictional tools."]}], skills:[{name:"Skills",keywords:["SQL","C#"]}] });
const themes = {minimal:"Minimalist Monochrome",brutalist:"Tech Neo-Brutalism",glass:"Glassmorphic Dark"};
const env = {...process.env, NEXT_TELEMETRY_DISABLED:"1",VERCEL:"0",VERCEL_ENV:"",DATABASE_URL:"",DATABASE_URL_UNPOOLED:"",FOLIO_PAYHIP_PRODUCT_SECRET:"",NEXT_PUBLIC_FOLIO_SITE_EXPORT:"true",NEXT_PUBLIC_FOLIO_HOST:"folio.localhost",NEXT_PUBLIC_FOLIO_CHECKOUT_URL:checkout,NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL:""};
const next = path.resolve("node_modules/next/dist/bin/next");
const server = spawn(process.execPath,[next,"start","--hostname","127.0.0.1","--port","3100"],{env,stdio:"inherit"});
const pause = ms=>new Promise(r=>setTimeout(r,ms));
const rows = [];
async function waitServer() {
  for (let i=0;i<100;i++) {
    try { const res=await fetch("http://127.0.0.1:3100/demos/folio"); if(res.ok) return; } catch {}
    await pause(200);
  }
  throw Error("Local server never became ready");
}
async function expectText(locator,text) {
  await locator.waitFor({state:"visible"});
  for(let i=0;i<40;i++){ if((await locator.innerText()).toLowerCase().includes(text.toLowerCase())) return; await pause(150); }
  throw Error("Expected "+text+" in "+await locator.innerText());
}
async function run(engineName,engine,width) {
  const label=engineName+"-"+width;
  let browser, page, ctx;
  const attempted=[],violations=[];
  async function step(name,action) {
    try {await action(); rows.push({browser:engineName,width,step:name,result:"PASS"}); }
    catch(e){ const error=String(e?.message||e); rows.push({browser:engineName,width,step:name,result:"FAIL",error});
      console.error(label,name,error); if(page) await page.screenshot({path:path.join(artifactDir,label+"-"+name.replace(/[^a-z0-9]+/gi,"-")+".png"),fullPage:true,timeout:5000}).catch(()=>{});
    }
  }
  try {
    browser=await engine.launch({headless:true}); console.log(label,browser.version());
    ctx=await browser.newContext({viewport:{width,height:width===390?844:950},acceptDownloads:true,serviceWorkers:"block"});
    await ctx.route("**/*",async route=>{
      const req=route.request(),url=req.url();
      if(url===checkout&&req.method()==="GET") return route.fulfill({status:200,contentType:"text/html",body:'<h1>Mock checkout only</h1><a href="'+root+'/create">Open Folio editor</a>'});
      if(url===root+"/api/folio/license"){
        const payload=req.postDataJSON(); if(req.method()!=="POST"||Object.keys(payload).join()!=="licenseKey"||![key,"D31-INVALID","D31-REFUNDED"].includes(payload.licenseKey)){violations.push("Unexpected license payload");return route.abort();}
        attempted.push(payload.licenseKey);
        return route.fulfill({status:payload.licenseKey===key?200:400,contentType:"application/json",body:JSON.stringify(payload.licenseKey===key?{valid:true}:{valid:false,reason:payload.licenseKey==="D31-INVALID"?"invalid":"disabled"})});
      }
      if(url.startsWith(root+"/")||url.startsWith("file://")||url.startsWith("blob:")||url.startsWith("data:")) return route.continue();
      console.log(label,"blocked external request");return route.abort();
    });
    page=await ctx.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);
    const textarea=page.locator("textarea");
    const article=page.locator("article[data-theme]");
    const pane=async name=>{const toggle=page.locator("button").filter({hasText:new RegExp("^"+name+"$")});if(await toggle.first().isVisible())await toggle.first().click();};
    const editor=async()=>{await pane("Editor");await textarea.waitFor({state:"visible"});};
    const preview=async text=>{await pane("Preview");await expectText(article,text);};
    const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Horizontal document overflow");
    await step("sales",async()=>{ await page.goto(root+"/");await expectText(page.locator("body"),"$19");assert.equal(new URL(await page.locator('link[rel="canonical"]').getAttribute("href")).href,"https://folio.localhost/");await noOverflow();});
    await step("mock checkout",async()=>{await page.getByRole("link",{name:"Buy the website download",exact:true}).first().click();await expectText(page.locator("body"),"Mock checkout only");await page.getByRole("link",{name:"Open Folio editor"}).click();await editor();});
    if(!page.url().startsWith(root+"/create")){await page.goto(root+"/create");}
    for(const [sample,name] of [["Markdown résumé","Maya Okafor"],["JSON Resume","Daniel Reyes"],["Plain-text export","Priya Ramanathan"]]){
      await step("sample "+sample,async()=>{await editor();await page.locator("button").filter({hasText:"Samples"}).click();await page.getByRole("menuitem",{name:new RegExp(sample)}).click();await preview(name);await noOverflow();});
    }
    await step("bulk text insertion",async()=>{await editor();await textarea.fill(json);await preview("Rowan Example");});
    for(const [file,name] of [["01-single.pdf","Avery Sample"],["07-single.docx","Cameron Sample"]]){
      await step("upload "+file,async()=>{await editor();await page.locator('input[type=file]').setInputFiles(path.resolve("src/lib/fixtures/real-resumes",file));await preview(name);await noOverflow();});
    }
    await step("restore fictional source",async()=>{await editor();await textarea.fill(json);await preview("Rowan Example");});
    async function openExport(theme){
      await page.locator('[aria-label="'+themes[theme]+'"]').click();
      await preview("Rowan Example");
      // The first design change may use an asynchronous browser View Transition.
      await page.locator('article[data-theme="'+theme+'"]').waitFor({state:"visible"});
      assert.equal(await article.getAttribute("data-theme"),theme,"preview design after transition");
      await page.getByRole("button",{name:/^(Export|Saved)$/}).click();
      await page.getByRole("menuitem",{name:/Download website/}).click();
      await page.locator("#folio-license-key").waitFor({state:"visible"});
      assert.equal(await page.locator("#folio-design").inputValue(),theme,"download dialog design");
    }
    async function reject(keyValue){
      await page.locator("#folio-license-key").fill(keyValue);
      const downloads=[];const listen=d=>downloads.push(d);
      page.on("download",listen);
      try { await page.getByRole("button",{name:"Verify and download"}).click();
        await page.getByRole("status").filter({hasText:/invalid|not valid|not recognized|disabled|refunded|letter case/i}).waitFor({state:"visible"});
        await pause(400);assert.equal(downloads.length,0);
      }finally{page.off("download",listen);}
    }
    await step("invalid and refunded keys",async()=>{await openExport("minimal");await reject("D31-INVALID");await reject("D31-REFUNDED");await page.keyboard.press("Escape");});
    for(const theme of Object.keys(themes)){
      let filename;
      await step("theme and download "+theme,async()=>{
        if(await page.locator("#folio-license-key").isVisible()) await page.keyboard.press("Escape");
        await openExport(theme);await page.locator("#folio-license-key").fill(key);const downloadPromise=page.waitForEvent("download");
        await page.getByRole("button",{name:"Verify and download"}).click();const download=await downloadPromise;
        filename=path.join(artifactDir,label+"-"+theme+".html");await download.saveAs(filename);
        const html=await readFile(filename,"utf8");assert.ok(html.includes("Rowan Example"));assert.ok(!html.includes(key));
        await page.locator("#folio-license-key").waitFor({state:"hidden"});
      });
      await step("offline open "+theme,async()=>{
        assert.ok(filename,"No verified download available");
        const offline=await browser.newContext({viewport:{width,height:844},offline:true});const tab=await offline.newPage();
        try {await tab.goto(pathToFileURL(filename).href);await expectText(tab.locator("body"),"Rowan Example");
          assert.equal(await tab.evaluate(()=>navigator.onLine),false);assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        }catch(e){await tab.screenshot({path:path.join(artifactDir,label+"-offline-"+theme+".png"),timeout:5000}).catch(()=>{});throw e;}finally{await offline.close();}
      });
    }
    await step("provider boundary",async()=>{assert.deepEqual(violations,[]);assert.deepEqual(attempted,["D31-INVALID","D31-REFUNDED",key,key,key]);});
  }catch(e){rows.push({browser:engineName,width,step:"browser setup",result:"BLOCKED",error:String(e?.message||e)});}
  finally{await ctx?.close().catch(()=>{});await browser?.close().catch(()=>{});}
}
try{await waitServer();for(const [name,engine] of Object.entries({firefox,webkit}))for(const width of [390,1280])await run(name,engine,width);}
finally{server.kill(); await writeFile(path.join(artifactDir,"matrix.json"),JSON.stringify(rows,null,2));console.table(rows.map(({browser,width,step,result})=>({browser,width,step,result})));if(rows.some(r=>r.result!=="PASS")||!rows.length)process.exitCode=1;}
