// Run after an isolated flag-on production build with a synthetic secret value.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
const expected = process.env.FOLIO_PAYHIP_PRODUCT_SECRET;
if (!expected || !expected.startsWith("SYNTHETIC_") || expected.length < 24) {
  throw new Error("Use an isolated build with a synthetic FOLIO_PAYHIP_PRODUCT_SECRET marker, never a real key.");
}
async function files(dir) {
  const children = await readdir(dir,{withFileTypes:true});
  return (await Promise.all(children.map(c => c.isDirectory() ? files(path.join(dir,c.name)) : path.join(dir,c.name)))).flat();
}
const chunks = (await files(".next/static")).filter(p => /\.(?:js|mjs|map)$/.test(p));
if (!chunks.length) throw Error("No browser chunks available");
let sawLicenseUI=false;
for (const p of chunks) {
  const text=await readFile(p,"utf8");
  if (text.includes(expected) || text.includes("FOLIO_PAYHIP_PRODUCT_SECRET")) throw Error("Server secret or variable name found in browser bundle");
  if (text.includes("Unlock website download")) sawLicenseUI=true;
}
if (!sawLicenseUI) throw Error("License UI not found; build with public site-export flag enabled for this test");
console.log(`Secret absence PASS: ${chunks.length} browser chunks scanned, enabled client UI found, no secret or variable name`);
