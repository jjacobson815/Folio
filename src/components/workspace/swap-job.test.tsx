import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StatusBar, SwappedJob, UnsureJob } from "@/components/editor/status-bar";
import { parseResume } from "@/parser";
import { reviewImportedResume } from "@/parser/import-review";
import { findJobEdits, swapJob } from "@/parser/job-edit";
import { INITIAL_IMPORT_STATE } from "@/store/import-action";
import { INITIAL_STATE, usePortfolioStore } from "@/store/portfolio-store";
import { JobEditor, SwapFieldsButton, type SwapControl } from "./job-editor";
import { Workspace } from "./workspace";

const source = "Robin Example\n\nWORK HISTORY\nMoonbeam\nDoula\n2021 – 2024\n- Helped families\n\nQuillfeather\nBirth Companion\n2018 – 2021\n- Visited new parents\n\nSKILLS\nPlanning\n";
const afterSwap = swapJob(source, "auto", 0) as { ok: true; source: string };
const seen = vi.hoisted(() => ({ source: "", swapControl: null as unknown }));

vi.mock("@/store/use-resume-document", () => ({
  useWorkspaceReady: () => true,
  useResumeDocument: () => ({ result: parseResume(seen.source), parsedSource: seen.source, isStale: false, pending: null, nameIsStale: false }),
}));
vi.mock("./split-view", () => ({ SplitView: ({ editor }: { editor: ReactNode }) => editor }));
vi.mock("./top-bar", () => ({ TopBar: () => null }));
vi.mock("./job-ad-match-panel", () => ({ JobAdMatchPanel: () => null }));
vi.mock("@/components/preview/preview-panel", () => ({ PreviewPanel: () => null }));
vi.mock("@/components/editor/editor-panel", () => ({
  EditorPanel: ({ swapControl }: { swapControl: unknown }) => { seen.swapControl = swapControl; return null; },
}));
vi.mock("@/components/ui/dialog", () => {
  const Plain = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return { Dialog: Plain, DialogContent: Plain, DialogTitle: Plain, DialogDescription: Plain };
});

beforeEach(() => usePortfolioStore.setState({ ...INITIAL_STATE, status: "ready", activeDocumentId: "fictional" }));

const report = (text: string, done: SwapControl["done"], reviewed = true) => {
  const result = parseResume(text);
  return renderToStaticMarkup(<StatusBar result={result} importState={INITIAL_IMPORT_STATE} importReview={reviewed ? reviewImportedResume(result, text) : []}
    open onOpenChange={() => {}} jobEdits={findJobEdits(text, result)} editJobControl={() => <button>Edit this job</button>}
    swapControl={{ swap: () => true, done, undo: () => {} }} />);
};
/** The first element of this type in a rendered (hook-free) component's own output. */
function find(node: ReactNode, type: string): ReactElement<{ onClick: () => void }> | undefined {
  if (Array.isArray(node)) return node.map(child => find(child, type)).find(Boolean);
  if (!node || typeof node !== "object" || !("props" in node)) return undefined;
  const element = node as ReactElement<{ onClick: () => void; children?: ReactNode }>;
  return element.type === type ? element : find(element.props.children, type);
}

describe("swap in the report of things Folio wasn't sure about", () => {
  it.each([["after a paste or import", true], ["later, from the reader's own note", false]])("shows the job as read with a named button, %s", (_, reviewed) => {
    const html = report(source, null, reviewed);
    expect(html).toContain("Title: Moonbeam · Employer: Doula");
    expect(html).toContain('aria-label="Swap title and employer for Moonbeam at Doula"');
    expect(html.match(/Swap title and employer<\/button>/g)).toHaveLength(2);
    expect(html).toContain("min-h-11");
    if (reviewed) expect(html).toContain("2 issues");
  });
  it("replaces the item with a confirmation and Undo, and stops counting it", () => {
    const html = report(afterSwap.source, { index: 0, position: 0 });
    expect(html).toContain("1 issue<");
    expect(html).toContain("Swapped.");
    expect(html).toContain("Title: Doula · Employer: Moonbeam");
    expect(html).toContain('aria-label="Undo swap for Doula at Moonbeam"');
    expect(html.indexOf("Swapped.")).toBeLessThan(html.indexOf("Swap title and employer for Quillfeather"));
    expect(html).not.toContain("Swap title and employer for Doula");
  });
  it("keeps the buttons out of the live region", () => {
    for (const region of report(afterSwap.source, { index: 0, position: 0 }).match(/<p role="status".*?<\/p>/g)!) expect(region).not.toContain("<button");
  });
  it("wires the buttons, and says what to do when a swap isn't possible", () => {
    const job = findJobEdits(source, parseResume(source))[0]!;
    const onSwap = vi.fn(), onUndo = vi.fn();
    find(UnsureJob({ job, failed: false, onSwap }), "button")!.props.onClick();
    find(SwappedJob({ job, onUndo }), "button")!.props.onClick();
    expect([onSwap, onUndo].map(handler => handler.mock.calls.length)).toEqual([1, 1]);
    expect(renderToStaticMarkup(<UnsureJob job={job} failed onSwap={onSwap} />)).toContain("Use “Edit this job” instead.");
  });
  it("changes the résumé text itself, so the swap is saved and exported like any job edit", () => {
    seen.source = source;
    // A server render reads the initial store, which has no open document.
    usePortfolioStore.setState({ source, activeDocumentId: null });
    renderToStaticMarkup(<Workspace />);
    const control = seen.swapControl as SwapControl;
    expect(control.done).toBeNull();
    expect(control.swap(0, 0)).toBe(true);
    expect(usePortfolioStore.getState().source).toBe(afterSwap.source);
    // The control still describes the old text, so it must not write over what is there now.
    expect(control.swap(1, 1)).toBe(false);
    expect(usePortfolioStore.getState().source).toBe(afterSwap.source);
  });
});

describe("swap in the job form", () => {
  const sure = "Robin Example\n\nEXPERIENCE\nBaker | Corner Bakery | 2020 – 2022\n- Baked bread\n";
  const form = (index: number | null) => renderToStaticMarkup(<JobEditor onClose={() => {}} onSaved={() => {}} session={{
    source: sure, preference: "auto", documentId: "fictional", trigger: null as never,
    edit: index === null ? null : findJobEdits(sure, parseResume(sure))[index]! }} />);
  it("offers Swap between the two fields for any existing job", () => {
    const html = form(0);
    const at = html.indexOf('aria-label="Swap title and employer for Baker at Corner Bakery"');
    expect(at).toBeGreaterThan(html.indexOf('value="Baker"'));
    expect(at).toBeLessThan(html.indexOf('value="Corner Bakery"'));
    expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Swap title/);
  });
  it("has nothing to swap while a job is being added", () => expect(form(null)).not.toContain("Swap title"));
  it("calls back when pressed", () => {
    const onSwap = vi.fn();
    (SwapFieldsButton({ job: "Baker", onSwap }) as ReactElement<{ onClick: () => void }>).props.onClick();
    expect(onSwap).toHaveBeenCalledOnce();
  });
});
