import { beforeEach, describe, expect, it } from "vitest";
import { importResumeFile, INITIAL_IMPORT_STATE } from "./import-action";
import { usePortfolioStore } from "./portfolio-store";

const source = "Renée Example\r\nEXPERIENCE\r\nEditor, Sample Studio\r\n• Wrote ‘clear’ copy — résumé";
const original = "Old résumé remains if unreadable.";
const special: Record<string, number> = { "é": 0xe9, "•": 0x95, "‘": 0x91, "’": 0x92, "—": 0x97 };

function utf16(text: string, littleEndian: boolean): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(2 + text.length * 2);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0xfeff, littleEndian);
  for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i), littleEndian);
  return bytes;
}
const utf8 = new TextEncoder().encode(source);
const ansi = Uint8Array.from(Array.from(source, (character) => special[character] ?? character.charCodeAt(0)));
beforeEach(() => usePortfolioStore.getState().setSource(original));

describe("D103 Windows plain-text encodings", () => {
  it.each([
    ["UTF-8", utf8],
    ["UTF-8 BOM", Uint8Array.from([0xef, 0xbb, 0xbf, ...utf8])],
    ["UTF-16 LE BOM", utf16(source, true)],
    ["UTF-16 BE BOM", utf16(source, false)],
    ["Windows-1252", ansi],
  ] as const)("imports the exact same source from %s", async (_label, bytes) => {
    const result = await importResumeFile(INITIAL_IMPORT_STATE, new File([bytes], "resume.txt", { type: "text/plain" }));
    expect(result.status).toBe("success");
    expect(usePortfolioStore.getState().source).toBe(source);
  });
  it("preserves an actual replacement character in valid UTF-8", async () => {
    const text = source + "\r\nVisible replacement: \ufffd";
    expect((await importResumeFile(INITIAL_IMPORT_STATE, new File([text], "resume.txt"))).status).toBe("success");
    expect(usePortfolioStore.getState().source).toBe(text);
  });
  it("refuses genuine decoded NULs, including after a UTF-16 BOM", async () => {
    const result = await importResumeFile(INITIAL_IMPORT_STATE, new File([utf16("Not\0text", true)], "resume.txt"));
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/not readable text/i);
    expect(usePortfolioStore.getState().source).toBe(original);
  });
  it("still refuses RTF masquerading as UTF-16 plain text", async () => {
    const result = await importResumeFile(INITIAL_IMPORT_STATE, new File([utf16("{\\rtf1\\ansi Sample}", false)], "resume.txt"));
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/rich text/i);
    expect(usePortfolioStore.getState().source).toBe(original);
  });
});
