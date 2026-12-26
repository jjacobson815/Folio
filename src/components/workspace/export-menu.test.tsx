import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseResume } from "@/parser";

vi.mock("@/components/ui/dialog", () => {
  const Plain = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return { Dialog: Plain, DialogContent: Plain, DialogTitle: Plain, DialogDescription: Plain };
});

const label = "Download ready-to-upload folder (.zip)";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
});
afterEach(() => vi.unstubAllEnvs());

describe("ready-to-upload folder", () => {
  it("is a secondary button with one plain line that names no host", async () => {
    const { WebsiteFolderChoice } = await import("./export-menu");
    const html = renderToStaticMarkup(<WebsiteFolderChoice onSave={() => {}} />);
    const [, noteId] = html.match(/<button[^>]*type="button"[^>]*aria-describedby="([^"]+)"/)!;
    expect(html).toContain(`>${label}</button>`);
    expect(html).toContain(`<p id="${noteId}" class="text-xs text-muted-foreground">The page inside is already named index.html, which is what website hosts expect.</p>`);
    expect(html).not.toContain("bg-primary");
    expect(html).not.toMatch(/netlify|cloudflare|github/i);
  });

  it("is not offered before a key is accepted", async () => {
    const { ExportMenu } = await import("./export-menu");
    const html = renderToStaticMarkup(<ExportMenu result={parseResume("Tilda Example\n\nSKILLS\nFloor plans")} />);
    expect(html).toContain("Verify and download");
    expect(html).not.toContain(label);
  });

  it("needs the verified site, and leaves Save website the focused main button", () => {
    const source = readFileSync(new URL("./export-menu.tsx", import.meta.url), "utf8");
    const ready = source.slice(source.indexOf("{verifiedSite ? ("), source.indexOf("<form onSubmit={verifyAndDownload}"));
    expect(source.match(/<WebsiteFolderChoice /g)).toHaveLength(1);
    expect(ready).toContain("<WebsiteFolderChoice onSave={() => saveSiteFolder(verifiedSite)} />");
    expect(ready).toContain('<Button type="button" autoFocus onClick={() => saveSite(verifiedSite, true)}>Save website</Button>');
  });
});
