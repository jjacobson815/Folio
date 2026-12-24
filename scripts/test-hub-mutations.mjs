// Run after an isolated local build (development mode is optional with --dev).
// Isolated, local-only integration fixture: real Next route and Auth.js session,
// no OAuth, database, workflow dispatch, real credentials or external URLs.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { encode } from "next-auth/jwt";

for (const file of [".env", ".env.local", ".env.development", ".env.development.local", ".env.production", ".env.production.local"]) {
  assert.ok(!existsSync(file), `Run in an isolated checkout without ${file}`);
}
const probe = createServer();
await new Promise((done, reject) => probe.once("error", reject).listen(0, "127.0.0.1", done));
const port = probe.address().port;
await new Promise((done, reject) => probe.close(error => error ? reject(error) : done()));
const root = `http://127.0.0.1:${port}`;
const production = !process.argv.includes("--dev");
const secret = randomBytes(32).toString("hex");
const owner = "987654321";
const cookieName = "authjs.session-token";
const token = await encode({ secret, salt: cookieName, token: { sub: owner, githubId: owner, name: "Local test owner" } });
const cookie = `${cookieName}=${token}`;

// Pass only process-location basics, never the caller's auth, database or
// deployment variables. The entire session is generated for this child.
const inherited = Object.fromEntries(
  ["PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "SystemRoot", "COMSPEC", "ComSpec", "PATHEXT", "TEMP", "TMP", "TMPDIR", "LD_LIBRARY_PATH"]
    .filter(key => process.env[key] !== undefined)
    .map(key => [key, process.env[key]]),
);
const env = {
  ...inherited,
  NODE_ENV: production ? "production" : "development",
  NEXT_TELEMETRY_DISABLED: "1",
  AUTH_TRUST_HOST: "true",
  AUTH_SECRET: secret,
  AUTH_GITHUB_ID: "synthetic-owner-fixture",
  AUTH_GITHUB_SECRET: "synthetic-not-a-real-secret",
  ALLOWED_GITHUB_ID: owner,
  DATABASE_URL: "",
  DATABASE_URL_UNPOOLED: "",
  GITHUB_WORKFLOW_TOKEN: "",
  GITHUB_ALLOWED_REPOS: "",
  NEXT_PUBLIC_FOLIO_HOST: "",
  NEXT_PUBLIC_FOLIO_SITE_EXPORT: "false",
  FOLIO_PAYHIP_PRODUCT_SECRET: "",
};
const child = spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), production ? "start" : "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
  env, stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
child.stdout.on("data", bytes => { output = (output + bytes).slice(-10000); });
child.stderr.on("data", bytes => { output = (output + bytes).slice(-10000); });

async function request(path, { method = "DELETE", headers = {}, body, authenticated = true } = {}) {
  const response = await fetch(root + path, {
    method,
    headers: { ...(authenticated ? { cookie } : {}), ...headers },
    ...(body === undefined ? {} : { body }),
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  return { status: response.status, body: await response.json() };
}
async function assertStatus(label, path, options, expected) {
  const result = await request(path, options);
  assert.equal(result.status, expected, `${label}: ${JSON.stringify(result.body)}`);
  if (expected === 503) assert.match(result.body.error, /^Database is not configured/);
  console.log(`PASS ${label}: ${expected}`);
}

try {
  const deadline = Date.now() + 90_000;
  for (;;) {
    if (child.exitCode !== null || Date.now() > deadline) throw new Error("Local Next server did not become ready");
    try {
      const result = await request("/api/auth/session", { method: "GET" });
      if (result.status === 200 && result.body.user?.githubId === owner) break;
    } catch { /* Startup connection may not yet be ready. */ }
    await new Promise(done => setTimeout(done, 400));
  }
  const paths = ["/api/hub/projects/synthetic", "/api/hub/vault/synthetic", "/api/hub/documents/synthetic"];
  for (const path of paths) {
    await assertStatus(`${path} auth required`, path, { authenticated: false }, 401);
    await assertStatus(`${path} bodyless DELETE`, path, {}, 503);
    await assertStatus(`${path} same-origin DELETE`, path, { headers: { origin: root, "sec-fetch-site": "same-origin" } }, 503);
    await assertStatus(`${path} unexpected body rejected`, path, { body: "{}" }, 400);
    await assertStatus(`${path} chunked body rejected`, path, {
      body: new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode("{}"));
        controller.close();
      } }),
    }, 400);
    await assertStatus(`${path} foreign host rejected`, path, { headers: { origin: "http://other.test" } }, 403);
    await assertStatus(`${path} foreign scheme rejected`, path, { headers: { origin: root.replace("http:", "https:") } }, 403);
    await assertStatus(`${path} cross-site metadata rejected`, path, { headers: { "sec-fetch-site": "cross-site" } }, 403);
  }
  await assertStatus("same-origin POST reaches disabled database", "/api/hub/projects", {
    method: "POST", headers: { origin: root, "content-type": "application/json", "sec-fetch-site": "same-origin" }, body: "{}",
  }, 503);
  console.log("HUB MUTATION HTTP INTEGRATION PASS (synthetic session, no database)");
} catch (error) {
  console.error(error.message);
  console.error(output);
  process.exitCode = 1;
} finally {
  child.kill("SIGTERM");
  await new Promise(done => {
    if (child.exitCode !== null) return done();
    const timer = setTimeout(() => { child.kill("SIGKILL"); done(); }, 3000);
    child.once("exit", () => { clearTimeout(timer); done(); });
  });
}
