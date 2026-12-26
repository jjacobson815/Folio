import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PreviewPanel } from "@/components/preview/preview-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LICENSE_STORAGE_KEY } from "@/lib/folio-license-client";
import { hasSavedLicense } from "@/lib/folio-saved-license";
import { parseResume } from "@/parser";
import { DownloadWebsiteBar } from "./download-website-bar";

const saved = vi.hoisted(() => ({ value: false }));
vi.mock("@/lib/folio-saved-license", async original => ({ ...await original<object>(), useSavedLicense: () => saved.value }));

const bar = () => renderToStaticMarkup(<DownloadWebsiteBar onOpen={() => {}} />);

beforeEach(() => {
  saved.value = false;
  vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
  vi.stubEnv("NEXT_PUBLIC_FOLIO_CHECKOUT_URL", "https://checkout.example.invalid/buy");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("download button beside the preview", () => {
  it("states the price until a key is saved or while checkout is closed", () => {
    expect(bar()).toContain("Download website · $19 once</button>");
    saved.value = true;
    expect(bar()).toContain("Download website</button>");
    saved.value = false;
    vi.stubEnv("NEXT_PUBLIC_FOLIO_CHECKOUT_URL", "");
    expect(bar()).toContain("Download website</button>");
  });

  it.each(["", "false", "TRUE"])("is absent when the paid export is off (%j)", flag => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", flag);
    expect(bar()).toBe("");
  });

  it("shows only with a website in the preview", () => {
    const preview = (source: string, pending: "reading" | "cleared" | null = null) =>
      renderToStaticMarkup(<TooltipProvider><PreviewPanel result={parseResume(source)} isStale={false} pending={pending} downloadBar="DOWNLOAD" /></TooltipProvider>);
    const resume = "Tilda Example\n\nSKILLS\nFloor plans";
    expect(preview(resume)).toContain("DOWNLOAD");
    expect(preview("")).not.toContain("DOWNLOAD");
    expect(preview(resume, "reading")).not.toContain("DOWNLOAD");
    expect(preview(resume, "cleared")).not.toContain("DOWNLOAD");
  });

  it("reads the remembered key, and survives blocked storage", () => {
    vi.stubGlobal("localStorage", { getItem: (name: string) => name === LICENSE_STORAGE_KEY ? "KEY" : null });
    expect(hasSavedLicense()).toBe(true);
    vi.stubGlobal("localStorage", { getItem: () => { throw Error("blocked"); } });
    expect(hasSavedLicense()).toBe(false);
  });
});
