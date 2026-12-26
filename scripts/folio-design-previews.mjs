// Regenerate screenshots of the real standalone website designs.
// Run from repo root: CHROME_PATH=/path/to/chrome node scripts/folio-design-previews.mjs
// Add picture names to remake only those, for example: two-pages-events two-pages-service
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "esbuild";

const output = path.resolve("src/app/folio/design-previews");
const profile = await mkdtemp(path.join(tmpdir(), "folio-designs-"));
const chrome = process.env.CHROME_PATH ?? (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : "chromium");
const browser = spawn(chrome, [
  ...(process.env.FOLIO_TEST_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
  "--headless", "--disable-background-networking", "--disable-extensions", "--hide-scrollbars", "--no-first-run",
  "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
], { stdio: "ignore", windowsHide: true });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let ws;
try {
  const load = async entry => {
    const bundle = await build({ entryPoints: [entry], bundle: true, write: false, platform: "node", format: "esm" });
    return import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));
  };
  const { DESIGN_EXAMPLES, designExampleHtml } = await load("src/app/folio/design-examples.ts");
  const { PAGE_COPIES, pageCopyHtml } = await load("src/app/folio/two-pages-examples.ts");
  const pictures = [
    ...Object.entries(DESIGN_EXAMPLES).map(([theme, { name }]) => ({ file: theme, theme, name, html: designExampleHtml(theme), width: 1000, height: 700, deviceScaleFactor: 1 })),
    ...Object.entries(PAGE_COPIES).map(([copy, { theme }]) => ({ file: "two-pages-" + copy, theme, name: "Tilda Fernlow", html: pageCopyHtml(copy), width: 640, height: 876, deviceScaleFactor: 2 })),
  ];
  const only = process.argv.slice(2);
  const unknown = only.filter(file => !pictures.some(picture => picture.file === file));
  if (unknown.length) throw Error("Unknown picture: " + unknown.join(", "));
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split(/\r?\n/)[0]; break; } catch { await sleep(100); }
  }
  if (!port) throw Error("Chromium did not start");
  const targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const requestId = ++id;
      const timer = setTimeout(() => { pending.delete(requestId); reject(Error("CDP timeout: " + method)); }, 10000);
      pending.set(requestId, { resolve, reject, timer });
      ws.send(JSON.stringify({ id: requestId, method, params }));
    });
  }
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    const p = pending.get(message.id);
    if (p) {
      pending.delete(message.id);
      clearTimeout(p.timer);
      if (message.error) p.reject(Error(JSON.stringify(message.error)));
      else p.resolve(message.result);
    }
  };
  await call("Page.enable");
  await call("Network.enable");
  await call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await mkdir(output, { recursive: true });
  for (const { file, theme, name, html, width, height, deviceScaleFactor } of pictures) {
    if (only.length && !only.includes(file)) continue;
    if (/<script\b|@font-face|@import/i.test(html)) throw Error("Unexpected script or remote stylesheet in export");
    await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: false });
    await call("Page.navigate", { url: "data:text/html;base64," + Buffer.from(html).toString("base64") });
    let ready = false;
    for (let i = 0; i < 100; i++) {
      const result = await call("Runtime.evaluate", { expression: "document.readyState === 'complete' && document.querySelector('h1')?.textContent === " + JSON.stringify(name) + " && document.documentElement.dataset.theme === " + JSON.stringify(theme), returnByValue: true });
      if (result.result.value) { ready = true; break; }
      await sleep(50);
    }
    if (!ready) throw Error("Unexpected preview: " + file);
    await call("Runtime.evaluate", { expression: "document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))", awaitPromise: true });
    const shot = await call("Page.captureScreenshot", { format: "webp", quality: 82, fromSurface: true });
    const bytes = Buffer.from(shot.data, "base64");
    await writeFile(path.join(output, file + ".webp"), bytes);
    console.log(file, name, bytes.length + " bytes");
  }
} finally {
  ws?.close();
  browser.kill();
  await Promise.race([new Promise(resolve => browser.once("exit", resolve)), sleep(1500)]);
  await rm(profile, { recursive: true, force: true });
}
