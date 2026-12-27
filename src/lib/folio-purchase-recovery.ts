import { normalizedLicenseKey } from "./folio-license-contract";
import { downloadBytes, downloadText } from "./download";
import { zipFiles } from "./zip";

export const KEY_PASTE_HELP = "Copy just the complete license key, including letter case. Remove extra space around the key; if it contains a line break or tab, copy the key again from your purchase.";
export const WEBSITE_DOWNLOAD_DESCRIPTION = "Your key was accepted and the file is ready. A download was requested, but the browser may not have saved it. Check Downloads. If it is missing or blocked, allow downloads for this site and press Save website.";
export const WEBSITE_SAVE_FAILED = "The download could not start. Allow downloads for this site, then press Save website again. Your prepared file is still ready.";
export const WEBSITE_SAVE_REQUESTED = "Download requested again. Check your browser's Downloads for the file.";
export const WEBSITE_FOLDER_LABEL = "Download ready-to-upload folder (.zip)";
export const WEBSITE_FOLDER_NOTE = "The page inside is already named index.html, which is what website hosts expect.";
export const WEBSITE_FOLDER_REQUESTED = "Folder requested. Check your browser's Downloads for the .zip file.";
export const WEBSITE_FOLDER_FAILED = "The folder download could not start. Allow downloads for this site, then press Download ready-to-upload folder (.zip) again. Your prepared file is still ready.";

export const PURCHASE_RECOVERY = [
  "Already paid or closed the checkout tab? Open your Payhip purchase receipt and follow its link to your purchase to find your license key. You do not need to buy again.",
  "Using another device or browser? Enter the same active key. Your résumé and remembered key are not synced between browsers; bring your original résumé or the source backup from Export.",
] as const;

/** Reject copied interior newlines/tabs before the browser's single-line input can silently drop them. */
export function pastedLicenseKey(raw: string, current: string, start: number, end: number): string | null {
  const pasted = normalizedLicenseKey(raw);
  if (!pasted) return null;
  return normalizedLicenseKey(current.slice(0, start) + pasted + current.slice(end));
}

export type PreparedWebsite = { filename: string; html: string };

/** A request to save does not prove the browser actually wrote a file. */
export function requestWebsiteSave(site: PreparedWebsite, save = downloadText): boolean {
  try {
    save(site.filename, site.html, "text/html;charset=utf-8");
    return true;
  } catch {
    return false;
  }
}

/**
 * The second entry in the folder ZIP. A Mac unpacks a ZIP with a single item to that bare item; two items make a folder.
 * The same note for every buyer: nothing from the résumé or the purchase goes in it.
 */
const WEBSITE_FOLDER_READ_ME = `Your website is the file index.html in this folder.

To put it online, upload this whole folder, or the .zip file it came from, to a website host. Hosts look for a file named index.html, and yours already has that name.

To look at it first, double-click index.html. It works without an internet connection.

You can delete this note. If you leave it in the folder, it goes online with your page. It holds nothing about you.
`;

/** The same prepared page as index.html, beside a short read-me.txt, inside `<same name>.zip`. */
export function requestWebsiteFolderSave(site: PreparedWebsite, save = downloadBytes): boolean {
  try {
    const encoder = new TextEncoder();
    // index.html stays at the top level: that is where a host that takes the .zip looks for it.
    const entries = [
      { name: "index.html", content: encoder.encode(site.html) },
      { name: "read-me.txt", content: encoder.encode(WEBSITE_FOLDER_READ_ME) },
    ];
    save(site.filename.replace(/\.html$/, "") + ".zip", zipFiles(entries, new Date()), "application/zip");
    return true;
  } catch {
    return false;
  }
}
