import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { extractTextFromDocx } from "@/lib/document-import";
import { parseResume } from "./index";
import JSZip from "jszip";
const repeated = new URL("./d93-fixtures/17-repeated-header-footer.docx", import.meta.url);
const bytes = (b: Buffer) => new Uint8Array(b).buffer;
it("gets the referenced header once and leaves page numbering and unused parts out", async () => {
  const text=await extractTextFromDocx(bytes(readFileSync(repeated)));
  expect(text.match(/Orchid Example/g)).toHaveLength(1);
  expect(text).toContain("orchid@example.test");
  expect(text).not.toMatch(/Page 1 of 2|UNREFERENCED-HEADER-SENTINEL/);
  const r=parseResume(text).resume;
  expect(r.basics.name).toBe("Orchid Example");
  expect(r.basics.contact.email).toBe("orchid@example.test");
  expect(r.basics.contact.phone?.replace(/\D/g,"")).toBe("2025550138");
  expect(r.basics.contact.location).toBe("Example City, OH");
  expect(r.experience.map(j=>[j.role,j.company])).toEqual([["Developer","Fictional Studio"]]);
  expect(r.skills.flatMap(s=>s.items).sort()).toEqual(["Python","SQL"]);
});

it("bounds the added header extraction and retains the ordinary body", async()=>{
  const zip=await JSZip.loadAsync(bytes(readFileSync(repeated)));
  zip.file("word/header1.xml",'<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>'+("OVERSIZED-HEADER-SENTINEL ".repeat(40000))+'</w:t></w:r></w:p></w:hdr>');
  const text=await extractTextFromDocx(await zip.generateAsync({type:"arraybuffer",compression:"DEFLATE"}));
  expect(text).toContain("Developer");
  expect(text).not.toContain("OVERSIZED-HEADER-SENTINEL");
});
