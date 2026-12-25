import { beforeEach, describe, expect, it } from "vitest";
import { importResumeFile, INITIAL_IMPORT_STATE } from "./import-action";
import { usePortfolioStore } from "./portfolio-store";

const original = "Mara Example\nExisting resume text stays.";
beforeEach(()=>usePortfolioStore.getState().setSource(original));
describe("D103 actionable import failures preserve the existing document",()=>{
 const cases = [
  ["photo disguised as PDF",new File([new Uint8Array([0xff,0xd8,0xff,0xe0,0,16])],"photo.pdf",{type:"application/pdf"}),/photo or image/i,/paste/i],
  ["RTF MIME and suffix",new File(["{\\rtf1\\ansi Synthetic}"],"resume.rtf",{type:"text/rtf"}),/rich text/i,/save it as .docx/i],
  ["RTF mislabeled text",new File(["{\\rtf1\\ansi Synthetic}"],"resume.txt",{type:"text/plain"}),/rich text/i,/save it as .docx/i],
  ["ODT",new File(["PK"],"resume.odt",{type:"application/vnd.oasis.opendocument.text"}),/OpenDocument/i,/save it as .docx/i],
  ["old Word",new File(["binary"],"resume.doc",{type:"text/plain"}),/older .doc/i,/save it as .docx/i],
  ["Pages",new File(["binary"],"resume.pages",{type:"text/plain"}),/Apple Pages/i,/export.*Word/i],
  ["empty",new File([],"empty.txt",{type:"text/plain"}),/empty/i,/paste/i],
  ["over limit",new File([new Uint8Array(512*1024+1)],"large.txt",{type:"text/plain"}),/exceeds the 512 KB/i,/paste/i],
  ["damaged Word",new File(["corrupt"],"broken.docx",{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}),/couldn't read/i,/save it as.*.docx/i],
  ["binary text",new File([new Uint8Array([0,255,0,254,65,0])],"broken.txt",{type:"text/plain"}),/not readable text/i,/paste/i],
 ] as const;
 it.each(cases)("%s",async(_label,file,problem,next)=>{
   const r=await importResumeFile(INITIAL_IMPORT_STATE,file);
   expect(r.status).toBe("error");
   expect(r.message).toMatch(problem);expect(r.message).toMatch(next);
   expect(usePortfolioStore.getState().source).toBe(original);
 });
 it("does not misclassify ordinary text beginning with BM as a bitmap",async()=>{
   const file=new File(["BMS Engineer\nSample Studio"],"resume.txt",{type:"text/plain"});
   expect((await importResumeFile(INITIAL_IMPORT_STATE,file)).status).toBe("success");
   expect(usePortfolioStore.getState().source).toBe("BMS Engineer\nSample Studio");
 });
});
