import { afterEach, describe, expect, it, vi } from "vitest";
import { licenseFailureMessage, type ClientLicenseFailure } from "./folio-license-contract";
import { KEY_PASTE_HELP, PURCHASE_RECOVERY, WEBSITE_DOWNLOAD_DESCRIPTION, WEBSITE_FOLDER_FAILED, WEBSITE_FOLDER_LABEL, WEBSITE_SAVE_FAILED, WEBSITE_SAVE_REQUESTED, pastedLicenseKey, requestWebsiteFolderSave, requestWebsiteSave } from "./folio-purchase-recovery";

/** The files of a stored ZIP, in the order of their local headers. */
function storedEntries(archive: Uint8Array) {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const entries: { name: string; content: Uint8Array }[] = [];
  for (let at = 0; view.getUint32(at, true) === 0x04034b50;) {
    const contentAt = at + 30 + view.getUint16(at + 26, true);
    const end = contentAt + view.getUint32(at + 18, true);
    entries.push({ name: new TextDecoder().decode(archive.subarray(at + 30, contentAt)), content: archive.subarray(contentAt, end) });
    at = end;
  }
  return entries;
}

describe("purchase recovery", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it.each([
    ["invalid", /letter case.*try again/i],
    ["disabled", /disabled or refunded.*contact support/i],
    ["rate_limited", /at least a minute.*no need to buy again/i],
    ["connection", /internet connection.*same key again/i],
    ["unavailable", /temporarily unavailable.*same key/i],
  ] as [ClientLicenseFailure, RegExp][])("gives %s its own actionable message", (reason, action) => {
    expect(licenseFailureMessage(reason)).toMatch(action);
  });
  it("keeps exact letter case and internal spaces while removing surrounding copy artifacts", () => {
    expect(pastedLicenseKey(" \r\nSyN-Key With Space\u200B\r\n ", "old", 0, 3)).toBe("SyN-Key With Space");
    expect(pastedLicenseKey("yz", "Ab12", 2, 4)).toBe("Abyz");
    expect(pastedLicenseKey("a".repeat(100), "", 0, 0)).toBe("a".repeat(100));
  });
  it.each(["SYN-\nVALID", "SYN-\tVALID", "a".repeat(101), " \n "])("rejects malformed clipboard key before native input normalization", raw => {
    expect(pastedLicenseKey(raw, "old", 0, 3)).toBeNull();
    expect(KEY_PASTE_HELP).toMatch(/line break or tab.*copy the key again/);
  });
  it("keeps the same verified prepared file retryable after a browser save exception", () => {
    const site = Object.freeze({ filename: "fictional-portfolio.html", html: "<html>Sample</html>" });
    const save = vi.fn().mockImplementationOnce(() => { throw Error("private browser error"); });
    expect(requestWebsiteSave(site, save)).toBe(false);
    expect(requestWebsiteSave(site, save)).toBe(true);
    expect(save.mock.calls).toEqual([[site.filename, site.html, "text/html;charset=utf-8"], [site.filename, site.html, "text/html;charset=utf-8"]]);
    expect(WEBSITE_SAVE_FAILED).toMatch(/could not start.*press Save website again/);
    expect(WEBSITE_SAVE_FAILED).not.toContain("private browser error");
    expect(WEBSITE_SAVE_REQUESTED).toMatch(/requested again.*Downloads/);
    expect(WEBSITE_DOWNLOAD_DESCRIPTION).toMatch(/browser may not have saved it.*Save website/);
  });
  it("saves a ZIP of the same name holding index.html then read-me.txt, and stays retryable", () => {
    const site = Object.freeze({ filename: "fictional-acme.html", html: "<html>Zoë 履歴書</html>" });
    const save = vi.fn().mockImplementationOnce(() => { throw Error("private browser error"); });
    expect(requestWebsiteFolderSave(site, save)).toBe(false);
    expect(requestWebsiteFolderSave(site, save)).toBe(true);
    const [filename, archive, type] = save.mock.calls[1] as [string, Uint8Array, string];
    expect([filename, type]).toEqual(["fictional-acme.zip", "application/zip"]);
    expect(storedEntries(archive).map(entry => entry.name)).toEqual(["index.html", "read-me.txt"]);
    expect(WEBSITE_FOLDER_FAILED).toContain(`press ${WEBSITE_FOLDER_LABEL} again`);
  });
  it("puts the single-file download's exact bytes in index.html, and the same note about no one in read-me.txt", async () => {
    const blobs: Blob[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation(blob => { blobs.push(blob as Blob); return "blob:synthetic"; });
    vi.stubGlobal("document", { body: { append: vi.fn() }, createElement: () => ({ click: vi.fn(), remove: vi.fn() }) });
    vi.stubGlobal("window", { setTimeout: vi.fn() });
    const site = { filename: "tilda-example.html", html: "<!doctype html><title>Tilda Example 履歴書 🎻</title>\r\n<p>Floor plans</p>\n" };
    expect(requestWebsiteSave(site)).toBe(true);
    expect(requestWebsiteFolderSave(site)).toBe(true);
    const [single, archive] = await Promise.all(blobs.map(async blob => new Uint8Array(await blob.arrayBuffer())));
    const [page, readMe] = storedEntries(archive!);
    expect(page!.content).toEqual(single);
    expect(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readMe!.content)).toBe(
      "Your website is the file index.html in this folder.\n\n" +
      "To put it online, upload this whole folder, or the .zip file it came from, to a website host. Hosts look for a file named index.html, and yours already has that name.\n\n" +
      "To look at it first, double-click index.html. It works without an internet connection.\n\n" +
      "You can delete this note. If you leave it in the folder, it goes online with your page. It holds nothing about you.\n",
    );
  });
  it("explains receipt recovery and another device without claiming cloud sync or key in email", () => {
    expect(PURCHASE_RECOVERY[0]).toMatch(/closed the checkout tab.*receipt.*link to your purchase.*do not need to buy again/i);
    expect(PURCHASE_RECOVERY[1]).toMatch(/another device.*same active key.*not synced.*source backup/i);
    expect(PURCHASE_RECOVERY.join(" ")).not.toMatch(/key is in (?:the|your) email/i);
  });
});
