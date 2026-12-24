/** Saves text as a file through a temporary object URL. */
export function downloadText(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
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
