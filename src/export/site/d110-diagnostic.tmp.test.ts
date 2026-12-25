import { it } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseResume } from "@/parser";
import { THEME_IDS } from "@/lib/themes";
import { renderSite } from "./render-site";
it("renders actual portable files for tab capture", () => {
 const names=["Mara Vale","Mara","Élodie Brontë","山田 太郎","محمد علي",""];
 const dir=process.env.D110_OUTPUT!;mkdirSync(dir,{recursive:true});
 THEME_IDS.forEach((theme,i)=>{
  const resume=parseResume("Mara Example\n\nEXPERIENCE\nClerk | Fictional Store | 2020 - 2024\n- Filed records.").resume;
  resume.basics.name=names[i]!;
  writeFileSync(join(dir,theme+".html"),renderSite(resume,{theme,documentTitle:theme+" | "+(names[i]||"Portfolio")}));
 });
});
