import {describe,expect,it} from "vitest";
import {THEME_IDS} from "@/lib/themes";
import {siteStyles} from "./site-theme";
describe.each(THEME_IDS)("D104 %s print density",theme=>{
 const css=siteStyles(theme,undefined);
 const start=css.indexOf("@media print {");
 const print=css.slice(start);
 it("uses compact paper-only spacing with readable stat labels",()=>{
  expect(css).toContain("@page { margin: 12mm; }");
  expect(css.slice(0,start)).not.toContain("body .hero-stats dt { font-size:9.5pt; }");
  expect(print).toContain("body .hero-stats dt { font-size:9.5pt; }");
  expect(print).toContain("body section { padding-block:.55rem; }");
  expect(print).toContain("body footer { margin-top:.5rem; padding:.45rem .5rem; }");
  expect(print).toMatch(/h1, h2, h3, dt \{ break-after:avoid-page/);
 });
});
