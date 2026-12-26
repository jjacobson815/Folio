import type { FileBytes } from "./zip";

/** Saves text as a file through a temporary object URL. */
export function downloadText(filename: string, content: string, type: string): void {
  downloadBlob(filename, new Blob([content], { type }));
}

/** Saves bytes as they are, for files that aren't text. */
export function downloadBytes(filename: string, content: FileBytes, type: string): void {
  downloadBlob(filename, new Blob([content], { type }));
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  try {
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    // Safari on iPhone asks before it saves, and reads the URL only after the answer. Leave time for that.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
