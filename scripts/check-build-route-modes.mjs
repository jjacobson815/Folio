// Compare the route classifications emitted by two successful next build runs.
// Usage: node scripts/check-build-route-modes.mjs before.log after.log
import { readFileSync } from "node:fs";

function routeModes(path) {
  const modes = new Map();
  const output = readFileSync(path, "utf8").replace(new RegExp(String.fromCharCode(27) + "\\[[0-9;]*m", "g"), "");
  for (const line of output.split(/\r?\n/)) {
    const route = /^[┌├└] ([○ƒ●]) (\/\S*)\s*$/.exec(line);
    if (route) modes.set(route[2], route[1]);
  }
  if (!modes.has("/") || !modes.has("/_not-found") || !modes.has("/folio")) {
    throw new Error(`Incomplete Next build route table: ${path}`);
  }
  return modes;
}

const [, , beforePath, afterPath] = process.argv;
if (!beforePath || !afterPath) throw new Error("Provide before and after successful build logs.");
const before = routeModes(beforePath);
const after = routeModes(afterPath);
let changed = 0;
for (const [route, mode] of before) {
  const actual = after.get(route);
  if (mode !== actual) {
    console.error(`${route}: ${mode} -> ${actual ?? "missing"}`);
    changed++;
  }
}
if (changed) {
  console.error(`${changed}/${before.size} existing route modes changed.`);
  process.exitCode = 1;
} else {
  console.log(`PASS: all ${before.size} existing route modes unchanged.`);
}
