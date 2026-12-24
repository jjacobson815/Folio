import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { EditorPanel } from "@/components/editor/editor-panel";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { PreviewPanel } from "@/components/preview/preview-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_SAMPLE, isBuiltInSample, SAMPLES } from "@/lib/samples";
import type { EditJobControl } from "@/components/workspace/job-editor";
import { parseResume } from "@/parser";
import { INITIAL_STATE, usePortfolioStore } from "@/store/portfolio-store";

const noopEditJob: EditJobControl = () => null;

function resetStore(source: string) {
  usePortfolioStore.setState({
    ...INITIAL_STATE,
    status: "ready",
    source,
    documents: [{ id: "doc-1", name: "Maya Okafor", title: "Maya Okafor", createdAt: 1, updatedAt: 1 }],
    activeDocumentId: "doc-1",
  });
  // Server rendering reads the store's initial state, so the text has to be there too.
  Object.assign(usePortfolioStore.getInitialState(), { source });
}

describe("NEON-15 first minute in the editor", () => {
  beforeEach(() => {
    resetStore(DEFAULT_SAMPLE);
  });

  it("Point 1: identifies built-in examples, shows plain example banner with replacement action, and never flags or erases a returning visitor's résumé", () => {
    for (const sample of SAMPLES) {
      expect(isBuiltInSample(sample.source)).toBe(true);
    }
    expect(isBuiltInSample("")).toBe(false);
    expect(isBuiltInSample("   ")).toBe(false);
    expect(isBuiltInSample("# Jordan Alvarez\nWelder — Akron, OH")).toBe(false);

    // Built-in example shows the plain banner and obvious replacement button
    const exampleResult = parseResume(DEFAULT_SAMPLE, "auto");
    const exampleHtml = renderToStaticMarkup(
      <TooltipProvider><EditorPanel
        result={exampleResult}
        parsedSource={DEFAULT_SAMPLE}
        isStale={false}
        jobEdits={[]}
        editJobControl={noopEditJob}
      /></TooltipProvider>,
    );
    expect(exampleHtml).toContain("Example résumé — replace it with your own.");
    expect(exampleHtml).toContain("Use my résumé");

    // Returning visitor's own résumé must NOT show the example banner and must remain intact
    const visitorResume = "# Jordan Alvarez\nCommercial Electrician\njordan@example.com";
    resetStore(visitorResume);
    const visitorResult = parseResume(visitorResume, "auto");
    const visitorHtml = renderToStaticMarkup(
      <TooltipProvider><EditorPanel
        result={visitorResult}
        parsedSource={visitorResume}
        isStale={false}
        jobEdits={[]}
        editJobControl={noopEditJob}
      /></TooltipProvider>,
    );
    expect(visitorHtml).not.toContain("Example résumé — replace it with your own.");
    expect(usePortfolioStore.getState().source).toBe(visitorResume);
  });

  it("Point 2: preview header shows plain 'Preview, not published' with no invented web address or green Live badge", () => {
    const result = parseResume(DEFAULT_SAMPLE, "auto");
    const html = renderToStaticMarkup(<TooltipProvider><PreviewPanel result={result} isStale={false} /></TooltipProvider>);

    expect(html).toContain("Preview, not published");
    expect(html).not.toContain(".folio.site");
    expect(html).not.toContain(">Live<");
    expect(html).toContain('aria-label="Portfolio preview"');
    expect(html).toContain("Preview up to date");
  });

  it("Point 3: toolbar gives Example, Import, and Clear visible labels without hiding them on phones", () => {
    const result = parseResume(DEFAULT_SAMPLE, "auto");
    const html = renderToStaticMarkup(
      <TooltipProvider><EditorToolbar result={result} onImport={vi.fn()} isImporting={false} /></TooltipProvider>,
    );

    expect(html).toContain('aria-label="Example"');
    expect(html).toContain("<span>Example</span>");
    expect(html).toContain('aria-label="Import file"');
    expect(html).toContain("<span>Import</span>");
    expect(html).toContain('aria-label="Clear editor"');
    expect(html).toContain("<span>Clear</span>");

    // Ensure labels are NOT hidden on mobile viewports (no hidden sm:inline on Example/Import/Clear)
    expect(html).not.toContain('class="hidden sm:inline">Samples<');
    expect(html).not.toContain('class="hidden sm:inline">Import<');
    expect(html).not.toContain('class="hidden sm:inline">Example<');
    expect(html).not.toContain('class="hidden sm:inline">Clear<');
  });

  it("Point 4: license dialog pins the Verify and download footer in view on phones without shrinking text", () => {
    const exportMenuSource = readFileSync(
      resolve(process.cwd(), "src/components/workspace/export-menu.tsx"),
      "utf8",
    );

    // Flex-column dialog with scrollable middle body and shrink-0 pinned footer
    expect(exportMenuSource).toContain("flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0");
    expect(exportMenuSource).toContain("min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto overscroll-contain");
    expect(exportMenuSource).toContain("flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-popover");
    expect(exportMenuSource).toContain("Verify and download");
    // License key label and input stay at text-sm (not shrunk)
    expect(exportMenuSource).toContain('htmlFor="folio-license-key" className="text-sm font-medium"');
  });
});
