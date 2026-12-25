import {readFile,writeFile} from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const [profile,output]=process.argv.slice(2);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let port,pages;
for(let i=0;i<80;i++){
 try{
  port=(await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).trim().split("\n")[0];
  pages=(await(await fetch("http://127.0.0.1:"+port+"/json/list")).json()).filter(x=>x.type==="page"&&x.url.startsWith("file:"));
  if(pages.length===6)break;
 }catch{}
 await sleep(250);
}
assert.equal(pages?.length,6,"six local portfolio tabs");
const collected=[];
for(const p of pages){
 const ws=new WebSocket(p.webSocketDebuggerUrl);
 await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
 let id=0;const pending=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);const q=pending.get(m.id);if(q){pending.delete(m.id);m.error?q.reject(Error(JSON.stringify(m.error))):q.resolve(m.result)}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const value=await call("Runtime.evaluate",{expression:`(async()=>{await document.fonts.ready;const icon=document.querySelector('link[rel="icon"]');if(!icon)throw new Error("missing icon");const image=new Image();image.src=icon.href;await image.decode();const canvas=document.createElement("canvas");canvas.width=32;canvas.height=32;canvas.getContext("2d").drawImage(image,0,0);return {title:document.title,href:icon.getAttribute("href"),width:image.naturalWidth,height:image.naturalHeight,resources:performance.getEntriesByType("resource").map(x=>x.name),image:canvas.toDataURL("image/png")}})()`,awaitPromise:true,returnByValue:true});
 if(value.exceptionDetails)throw Error(JSON.stringify(value.exceptionDetails));
 const r=value.result.value;
 assert.ok(r.href.startsWith("data:image/svg+xml,"));
 assert.equal(r.width,32);assert.equal(r.height,32);
 assert.ok(r.resources.every(x=>/^(file:|data:|blob:|about:)/.test(x)),JSON.stringify(r.resources));
 const safe=r.title.split(" ")[0];
 await writeFile(path.join(output,safe+"-decoded.png"),Buffer.from(r.image.split(",")[1],"base64"));
 delete r.image;collected.push(r);ws.close();
}
await writeFile(path.join(output,"tab-verification.json"),JSON.stringify(collected,null,2));
console.log("D110 six real local tabs decoded 32x32 icons, zero external page resources");
