/* Local-only synthetic buyer rehearsal. No production provider or checkout override. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir } from "node:fs/promises";
import { createServer } from "node:net";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { clickPointExpression, requireClickPoint } from "./folio-rehearsal-click.mjs";
import { CancellationWitness, isOrdinaryRead, LeftPageWitness } from "./folio-rehearsal-cancellation.mjs";
import { requestDiagnostic } from "./folio-rehearsal-diagnostic.mjs";

const workspace = process.cwd();
const host = "folio.example";
const checkout = "https://checkout.example.invalid/buy";
const keys = { invalid: "REHEARSAL-INVALID", disabled: "REHEARSAL-REFUNDED", valid: "REHEARSAL-VALID" };
const breakInvalid = process.argv.includes("--break-invalid");
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const fixture = JSON.stringify({
  basics: { name: "Rowan Example", label: "Fictional engineer", email: "rowan@example.test", summary: "A fictional portfolio for a local test." },
  work: [{ name: "Example Studio", position: "Developer", startDate: "2020-01", endDate: "2024-01", highlights: ["Built fictional tools"] }],
  projects: [{ name: "Replay Ledger", description: "Fictional replay tool", keywords: ["C#", "SQL"] }],
  skills: [{ name: "Languages", keywords: ["C#", "SQL"] }],
});
const themes = { minimal: "Minimalist Monochrome", brutalist: "Tech Neo-Brutalism", glass: "Glassmorphic Dark", classic: "Warm Classic", craft: "Workshop Slate", dossier: "Academic Dossier" };
const env = {
  ...process.env,
  CI: "true", NEXT_TELEMETRY_DISABLED: "1", VERCEL: "0", VERCEL_ENV: "",
  DATABASE_URL: "", DATABASE_URL_UNPOOLED: "", FOLIO_PAYHIP_PRODUCT_SECRET: "",
  NEXT_PUBLIC_FOLIO_SITE_EXPORT: "true", NEXT_PUBLIC_FOLIO_HOST: host,
  NEXT_PUBLIC_FOLIO_CHECKOUT_URL: checkout, NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL: "",
};
const next = path.join(workspace, "node_modules", "next", "dist", "bin", "next");
const chrome = [
  process.env.FOLIO_REHEARSAL_BROWSER,
  ...["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"].filter(key => process.env[key]).map(key =>
    path.join(process.env[key], "Google", "Chrome", "Application", "chrome.exe")),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find(candidate => candidate && existsSync(candidate));
let server, browser, socket, call;
const pending = new Map();
let nextId = 0, interceptedCheckout = 0, blocked = 0, violations = [];
const attempts = [];
const fileUrls = new Set();
const cancellation = new CancellationWitness();
const requestHandlers = new Set();
let artifacts;

async function waitFor(predicate, description, timeout = 20000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    if (await predicate()) return;
    await pause(150);
  }
  throw Error("Timed out: " + description);
}

async function availablePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => { probe.once("error", reject); probe.listen(0, "127.0.0.1", resolve); });
  const port = probe.address().port;
  await new Promise((resolve, reject) => probe.close(err => err ? reject(err) : resolve()));
  return port;
}

async function localRequest(port, pathname, postBody) {
  return await new Promise((resolve, reject) => {
    const request = httpRequest({ hostname: "127.0.0.1", port, path: pathname, method: postBody ? "POST" : "GET",
      headers: postBody ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(postBody) } : {},
      timeout: 3000 }, response => {
      let body = "";
      response.on("data", chunk => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode, body }));
      response.on("error", reject);
    });
    request.on("timeout", () => request.destroy(Error("Local HTTP timeout")));
    request.on("error", reject);
    request.end(postBody);
  });
}
async function runNext(args) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [next, ...args], { cwd: workspace, env, stdio: "inherit", windowsHide: true });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(Error("next " + args.join(" ") + " exited " + code)));
  });
}

async function evaluate(expression) {
  const response = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw Error("Browser expression failed: " + response.exceptionDetails.text);
  return response.result.value;
}

async function visible(expression, description) {
  try {
    await waitFor(async () => Boolean(await evaluate(expression).catch(() => false)), description);
  } catch (error) {
    console.error("Browser diagnostic:", await evaluate("({path:location.pathname,theme:document.documentElement.dataset.theme,text:document.body?.textContent.slice(0,140),buttons:Array.from(document.querySelectorAll('button')).map(b=>b.textContent.trim()).slice(0,30),menu:Array.from(document.querySelectorAll('[role=menuitem]')).map(b=>b.textContent.trim()),status:document.querySelector('[role=status]')?.textContent})").catch(() => null));
    throw error;
  }
}

async function click(selector) {
  await visible("Boolean(" + selector + ")", selector);
  const point = requireClickPoint(await evaluate(clickPointExpression(selector)), selector);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await call("Input.dispatchMouseEvent", { type, x: point[0], y: point[1], button: "left", clickCount: 1 });
  }
  await pause(350);
}

async function fill(selector, text) {
  await evaluate("(()=>{const el=document.querySelector(" + JSON.stringify(selector) + ");el.focus();el.select();return true})()");
  await call("Input.insertText", { text });
}

async function fulfill(requestId, status, body, type = "application/json") {
  await call("Fetch.fulfillRequest", {
    requestId, responseCode: status, responseHeaders: [{ name: "Content-Type", value: type }, { name: "Cache-Control", value: "no-store" }],
    body: Buffer.from(body).toString("base64"),
  });
}

async function main() {
  assert.equal(JSON.parse(await readFile(path.join(workspace, "package.json"), "utf8")).name, "portfolio", "Run from the Folio root");
  assert.ok(existsSync(next), "Install the repository's existing dependencies first");
  assert.ok(chrome, "Installed Chrome/Chromium required; set FOLIO_REHEARSAL_BROWSER if necessary");
  assert.equal(typeof WebSocket, "function", "A Node version with native WebSocket is required");
  for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    assert.ok(!existsSync(path.join(workspace, name)), "Use an isolated checkout without local environment files");
  }
  artifacts = await mkdtemp(path.join(tmpdir(), "folio-launch-rehearsal-"));
  const profile = path.join(artifacts, "profile");
  await mkdir(profile);
  console.log("Synthetic artifacts:", artifacts);
  // Invoke Next directly rather than any deployment or schema synchronization script.
  await runNext(["build"]);
  const port = await availablePort();
  const root = "http://" + host + ":" + port;

  server = spawn(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: workspace, env, stdio: "inherit", windowsHide: true });
  let serverFailure;
  server.once("error", error => { serverFailure = error; });
  server.once("exit", code => { serverFailure = Error("Local server exited " + code); });
  await waitFor(async () => {
    if (serverFailure) throw serverFailure;
    try { return (await localRequest(port, "/demos/folio")).status === 200; }
    catch { return false; }
  }, "local server", 40000);
  // The unmocked local server has no provider secret and must fail closed on fabricated keys.
  const realRoute = await localRequest(port, "/api/folio/license", JSON.stringify({ licenseKey: keys.valid }));
  assert.equal(realRoute.status, 503, "Real endpoint must refuse to unlock without a provider secret");
  assert.deepEqual(JSON.parse(realRoute.body), { valid: false, reason: "unavailable" });
  console.log("PASS unmocked server fails closed");
  browser = spawn(chrome, [
    "--headless", "--disable-background-networking", "--disable-extensions", "--no-first-run",
    "--no-proxy-server", "--disable-sync", "--disable-default-apps",
    "--host-resolver-rules=MAP " + host + " 127.0.0.1",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });
  let debugPort;
  await waitFor(async () => {
    try { debugPort = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split(/\r?\n/)[0]; return Boolean(debugPort); }
    catch { return false; }
  }, "browser debugging endpoint");
  const targets = await (await fetch("http://127.0.0.1:" + debugPort + "/json/list")).json();
  socket = new WebSocket(targets.find(target => target.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => { pending.delete(id); reject(Error("CDP timeout: " + method)); }, 20000);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const leftPage = new LeftPageWitness();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const callback = pending.get(message.id);
      if (callback) {
        pending.delete(message.id); clearTimeout(callback.timeout);
        if (message.error) callback.reject(Error(JSON.stringify(message.error))); else callback.resolve(message.result);
      }
      return;
    }
    if (message.method === "Network.loadingFailed") {
      cancellation.observe(message.params);
      return;
    }
    if (message.method === "Page.frameNavigated") { leftPage.navigated(message.params.frame); return; }
    if (message.method === "Page.navigatedWithinDocument") { leftPage.movedWithin(message.params); return; }
    if (message.method !== "Fetch.requestPaused") return;
    const { requestId, request, networkId } = message.params;
    const token = cancellation.begin(networkId, isOrdinaryRead(request, root, fileUrls));
    const handler = (async () => {
      if (request.url === checkout && request.method === "GET") {
        interceptedCheckout++;
        await fulfill(requestId, 200, '<!doctype html><title>Fictional checkout</title><h1>Simulated purchase complete</h1><p>No transaction occurred. Synthetic test key: ' + keys.valid + '</p><a href="' + root + '/create">Open Folio editor</a>', "text/html;charset=utf-8");
      } else if (request.url === root + "/api/folio/license") {
        const payload = JSON.parse(request.postData ?? "{}");
        if (request.method !== "POST" || Object.keys(payload).join() !== "licenseKey") throw Error("Unexpected license payload shape");
        const kind = Object.keys(keys).find(k => keys[k] === payload.licenseKey);
        if (!kind) throw Error("Unexpected license value");
        attempts.push(kind);
        const valid = kind === "valid" || (breakInvalid && kind === "invalid");
        await fulfill(requestId, valid ? 200 : 400, JSON.stringify(valid ? { valid: true } : { valid: false, reason: kind }));
      } else if (request.url.startsWith(root + "/") || fileUrls.has(request.url)) {
        await call("Fetch.continueRequest", { requestId });
      } else if (request.method === "GET" && request.url === new URL("/favicon.ico", checkout).href) {
        // Chrome may ask the simulated checkout page for its icon. Nothing leaves the machine.
        await fulfill(requestId, 204, "", "image/x-icon");
      } else {
        blocked++;
        const diagnostic = requestDiagnostic(request, Error("Unexpected intercepted address"));
        console.error("Intercepted request violation:", diagnostic);
        violations.push(diagnostic);
        await call("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
      }
    })().catch(async error => {
      // Ask again after the wait: the event for the new page can arrive after the error.
      if (leftPage.abandoned(error, message.params, root) || await cancellation.confirmed(error, token) ||
        leftPage.abandoned(error, message.params, root)) {
        console.log("Confirmed cancelled request:", requestDiagnostic(request, error));
        return;
      }
      const diagnostic = requestDiagnostic(request, error);
      console.error("Intercepted request violation:", diagnostic);
      violations.push(diagnostic);
      await call("Fetch.failRequest", { requestId, errorReason: "Failed" }).catch(() => {});
    }).finally(() => {
      cancellation.end(token);
      requestHandlers.delete(handler);
    });
    requestHandlers.add(handler);
  };
  await call("Page.enable"); await call("Network.enable");
  await call("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
  await call("Emulation.setDeviceMetricsOverride", { width: 1440, height: 950, deviceScaleFactor: 1, mobile: false });

  await call("Page.navigate", { url: root + "/" });
  await visible("document.querySelector('#hero-title') && document.body.innerText.includes('$19')", "product sales page");
  assert.equal(await evaluate("document.querySelector('link[rel=canonical]').href"), "https://" + host + "/");
  await click("Array.from(document.querySelectorAll('a')).find(a=>a.textContent.trim()==='Buy the website download' && a.href===" + JSON.stringify(checkout) + ")");
  await visible("document.body.innerText.includes('Simulated purchase complete')", "intercepted checkout");
  assert.equal(interceptedCheckout, 1, "Exactly one simulated checkout");
  await click("Array.from(document.querySelectorAll('a')).find(a=>a.textContent==='Open Folio editor')");
  await visible("location.pathname==='/create' && Boolean(document.querySelector('textarea'))", "editor returned from checkout");
  // A first visit starts empty and asks where the résumé is; the buyer chooses to paste it.
  await visible("Array.from(document.querySelectorAll('h3')).some(h=>h.textContent==='Where is your résumé?')", "first-visit question");
  assert.equal(await evaluate("document.querySelector('#resume-source').value"), "", "First visit starts empty");
  await click("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Paste my résumé'))");
  assert.equal(await evaluate("document.activeElement.id"), "resume-source", "Paste my résumé opens the text box");
  await visible("!document.querySelector('#start-heading')", "choices closed for the text box");
  await fill("#resume-source", fixture);
  await visible("document.querySelector('article[data-theme]')?.textContent.includes('Rowan Example')", "fictional preview");
  console.log("PASS product sales page, synthetic checkout and editor");
  const exportButton = "Array.from(document.querySelectorAll('button')).find(b=>['Export','Saved'].includes(b.textContent.trim()))";
  const menuItem = "Array.from(document.querySelectorAll('[role=menuitem]')).find(b=>b.textContent.includes('Download website'))";
  const confirm = "Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.trim()==='Verify and download')";
  async function openExport(theme) {
    await click("document.querySelector('[aria-label=" + JSON.stringify(themes[theme]) + "]')");
    await visible("Boolean(document.querySelector('article[data-theme=" + JSON.stringify(theme) + "]'))", "preview " + theme);
    await visible("Boolean(" + exportButton + ")", "export button");
    const enabled = await evaluate("(()=>{const b=" + exportButton + ";b.focus();return !b.disabled && document.activeElement===b})()");
    assert.ok(enabled, "Export trigger must be enabled and keyboard focusable");
    await call("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await call("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    await pause(350);
    await click(menuItem);
    await visible("Boolean(document.querySelector('#folio-license-key'))", "export dialog");
    assert.equal(await evaluate("document.querySelector('#folio-design').value"), theme);
  }
  async function submit(kind) { await fill("#folio-license-key", keys[kind]); await click(confirm); }
  const rejectedDir = path.join(artifacts, "rejected");
  await mkdir(rejectedDir);
  await call("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: rejectedDir });
  // The button under the preview opens the same dialog without the menu, with both ways forward showing.
  const previewDownload = "Array.from(document.querySelectorAll('#website-preview button')).find(b=>b.textContent.trim()==='Download website · $19 once')";
  await click(previewDownload);
  await visible("Boolean(document.querySelector('#folio-license-key'))", "dialog from the preview button");
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('[role=dialog] h3')).map(h=>h.textContent)"), ["New here? Buy for $19 once", "Already bought? Enter your key"]);
  assert.equal(await evaluate("Array.from(document.querySelectorAll('[role=dialog] a')).find(a=>a.textContent==='Buy the website download').href"), checkout);
  await call("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await visible("!document.querySelector('[role=dialog]') && document.activeElement===" + previewDownload, "focus back on the preview button");
  console.log("PASS preview button opens the download dialog");
  await openExport("minimal");
  for (const [kind, errorText] of [["invalid", "not recognized"], ["disabled", "disabled or refunded"]]) {
    await submit(kind);
    await waitFor(async () => {
      if ((await readdir(rejectedDir)).length) throw Error(kind + " key unexpectedly downloaded a file");
      return Boolean(await evaluate("document.querySelector('[role=dialog] [role=status]')?.textContent.includes(" + JSON.stringify(errorText) + ")"));
    }, "rejection for " + kind);
    assert.deepEqual(await readdir(rejectedDir), [], "Rejected key must not create a file");
    console.log("PASS " + kind + " key rejected without download");
  }
  const files = [];
  for (const theme of Object.keys(themes)) {
    if (theme !== "minimal") await openExport(theme);
    const download = path.join(artifacts, theme); await mkdir(download);
    await call("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: download });
    await submit("valid");
    let file;
    await waitFor(async () => {
      const names = (await readdir(download)).filter(name => name.endsWith(".html"));
      if (names.length === 1) { file = path.join(download, names[0]); return true; }
      return false;
    }, "download " + theme);
    const html = await readFile(file, "utf8");
    assert.ok(html.includes('data-theme="' + theme + '"') && html.includes("Rowan Example") && html.includes("Replay Ledger"));
    assert.ok(html.includes("Content-Security-Policy") && !/<script\b/i.test(html));
    assert.equal(await evaluate("document.querySelector('textarea').value"), fixture, "Author source preserved");
    const dialogButton = label => "Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent.trim()===" + JSON.stringify(label) + ")";
    await visible("Boolean(" + dialogButton("Save website") + ")", "saved state with a direct save button");
    const again = path.join(artifacts, theme + "-again"); await mkdir(again);
    await call("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: again });
    await click(dialogButton("Save website"));
    await waitFor(async () => (await readdir(again)).some(name => name.endsWith(".html")), "second save " + theme);
    assert.equal(await readFile(path.join(again, path.basename(file)), "utf8"), html, "The second save is the same file");
    await click(dialogButton("Done"));
    await visible("!document.querySelector('[role=dialog]')", "download dialog closed");
    files.push({ file, theme });
    console.log("PASS valid key exported " + theme);
  }
  assert.deepEqual(attempts, ["invalid", "disabled", ...Object.keys(themes).map(() => "valid")]);
  // One tap puts a job's title and employer the right way round, in the report and in the job form.
  const unsureResume = "Robin Example\nrobin@example.test\n\nWORK HISTORY\nMoonbeam\nDoula\n2021 – 2024\n- Helped families\n\nSKILLS\nPlanning, Scheduling\n";
  const named = label => "document.querySelector('button[aria-label=" + JSON.stringify(label) + "]')";
  const sourceText = () => evaluate("document.querySelector('#resume-source').value");
  await fill("#resume-source", unsureResume);
  await visible("document.querySelector('#website-preview')?.textContent.includes('Robin Example')", "unsure résumé preview");
  await click("document.querySelector('button[aria-controls=parse-report][aria-expanded=false]')");
  await click(named("Swap title and employer for Moonbeam at Doula"));
  await visible("document.activeElement===" + named("Undo swap for Doula at Moonbeam"), "swap confirmation with Undo focused");
  assert.match(await sourceText(), /\nDoula at Moonbeam \| 2021 – 2024\n/);
  await click(named("Undo swap for Doula at Moonbeam"));
  await visible("document.activeElement===" + named("Swap title and employer for Moonbeam at Doula"), "unsure job back after Undo");
  assert.equal(await sourceText(), unsureResume, "Undo restores the exact text");
  await click("document.querySelector('#website-preview button[aria-label=\"Edit this job: Moonbeam\"]')");
  await click("document.querySelector('[role=dialog] button[aria-label=\"Swap title and employer for Moonbeam at Doula\"]')");
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('[role=dialog] input')).slice(0,2).map(i=>i.value)"), ["Doula", "Moonbeam"]);
  await click("Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.textContent==='Save job')");
  await visible("!document.querySelector('[role=dialog]') && Boolean(document.querySelector('#website-preview button[aria-label=\"Edit this job: Doula\"]'))", "swapped job in the preview");
  console.log("PASS title and employer swap, undo and job form");
  // Disconnect the browser network, then load each downloaded file from disk.
  await call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  for (const { file, theme } of files) {
    const url = pathToFileURL(file).href; fileUrls.add(url);
    await call("Page.navigate", { url });
    await visible("location.protocol==='file:' && document.documentElement.dataset.theme===" + JSON.stringify(theme) + " && document.body.textContent.includes('Replay Ledger')", "offline file " + theme);
    assert.equal(await evaluate("navigator.onLine"), false, "Browser must report offline");
    assert.equal(await evaluate("document.querySelectorAll('script').length"), 0);
    await call("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 1, mobile: false });
    assert.ok(await evaluate("document.documentElement.scrollWidth <= 361"), "Offline mobile overflow " + theme);
    console.log("PASS local file opened offline: " + theme);
  }
  // Do not inspect violations while a cancellation witness is still waiting
  // for its matching event. A stuck request is itself a rehearsal failure.
  const settleDeadline = Date.now() + 22000;
  while (requestHandlers.size) {
    assert.ok(Date.now() < settleDeadline, "Intercepted requests did not settle");
    await Promise.race([Promise.all([...requestHandlers]), pause(100)]);
  }
  assert.deepEqual(violations, [], "No intercepted request violations");
  console.log("FOLIO LAUNCH REHEARSAL PASS; rejected external requests:", blocked);
  console.log("Browser-only synthetic provider; real Payhip/Stripe, payment, DNS, Vercel deployment and real license integration remain untested.");
}

try { await main(); }
catch (error) { console.error("FOLIO LAUNCH REHEARSAL FAIL:", error); process.exitCode = 1; }
finally {
  if (call && socket?.readyState === WebSocket.OPEN) await Promise.race([call("Browser.close").catch(() => {}), pause(1500)]);
  for (const entry of pending.values()) clearTimeout(entry.timeout);
  socket?.close();
  browser?.kill();
  server?.kill();
}