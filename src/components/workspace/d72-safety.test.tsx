import { describe, expect, it } from "vitest";
import { structuredUndoMode, type JobUndo } from "./job-editor";
import { JSON_RESUME_LIMITATION } from "./export-menu";
import { parseResume, toJsonResume } from "@/parser";

describe("D72 structured edit recovery and export notice",()=>{
  const undo: JobUndo = {source:"before",after:"saved",documentId:"fictional",preference:"auto"};
  it("keeps recovery after typing, but requires confirmation of the exact current text",()=>{
    expect(structuredUndoMode(undo,"fictional","auto","saved",false,null)).toBe("undo");
    expect(structuredUndoMode(undo,"fictional","auto","saved plus typo",false,null)).toBe("undo");
    expect(structuredUndoMode(undo,"fictional","auto","saved plus typo",false,"saved plus typo")).toBe("confirm");
    expect(structuredUndoMode(undo,"fictional","auto","changed again",false,"saved plus typo")).toBe("undo");
  });
  it("never exposes the snapshot in another document, preference, stale parse or already restored source",()=>{
    expect(structuredUndoMode(undo,"other","auto","saved",false,null)).toBe("hidden");
    expect(structuredUndoMode(undo,"fictional","markdown","saved",false,null)).toBe("hidden");
    expect(structuredUndoMode(undo,"fictional","auto","saved",true,null)).toBe("hidden");
    expect(structuredUndoMode(undo,"fictional","auto","before",false,null)).toBe("hidden");
  });
  it("makes the real lossy JSON behavior explicit and points to the source backup",()=>{
    const source="# Mara Example\n\n## Experience\nResearch Librarian | Fiction Library | Jan 2020 - Present\n- Helped visitors.\n\n## Fixture Notes\n- Unique custom section marker 92731.";
    const parsed=parseResume(source);
    expect(parsed.resume.extras.flatMap(x=>x.items)).toContain("Unique custom section marker 92731.");
    expect(JSON.stringify(toJsonResume(parsed.resume))).not.toContain("92731");
    expect(JSON_RESUME_LIMITATION).toMatch(/custom sections.*unparsed text.*Download source/i);
  });
});
