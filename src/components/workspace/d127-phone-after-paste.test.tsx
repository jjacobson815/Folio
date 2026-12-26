import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewLine } from "@/components/editor/review-line";
import { PreviewPanel } from "@/components/preview/preview-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getSample } from "@/lib/samples";
import { THEME_IDS, THEMES } from "@/lib/themes";
import { parseResume } from "@/parser";
import { showPastedResume } from "@/store/import-action";
import { INITIAL_STATE, usePortfolioStore } from "@/store/portfolio-store";
import { pendingText } from "@/store/use-resume-document";
import { EditorHarness } from "./editor-test-harness";
import { SplitView } from "./split-view";
import { ThemeSwitcher } from "./theme-switcher";

const state = () => usePortfolioStore.getState();
const initial = usePortfolioStore.getInitialState();
const maya = "Maya Okafor\nmaya@example.test\n\nExperience\nCashier | Sample Market | 2020 - 2024\n- Balanced cash drawers.\n\nSkills\nCash handling";
const quinn = "Quinn Example\nquinn@example.test\n\nEXPERIENCE\nDeveloper, Fictional Labs, 2018 - 2021\n- Built internal test tools.";
const documents = [{ id: "doc", title: "", name: "Maya Okafor", createdAt: 1, updatedAt: 1 }];

/** The tag that carries `marker`, for reading its classes and ARIA state. */
const tag = (html: string, marker: string) => html.match(new RegExp(`<[^>]*${marker}[^>]*>`))?.[0] ?? "";

function buttons(node: ReactNode): ReactElement<{ onClick: () => void }>[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    return child.type === "button" ? [child as ReactElement<{ onClick: () => void }>] : buttons(child.props.children);
  });
}

beforeEach(() => usePortfolioStore.setState({ ...INITIAL_STATE, status: "ready", activeDocumentId: "doc" }));
afterEach(() => { Object.assign(initial, INITIAL_STATE); });

describe("D127 after pasting on a phone", () => {
  const editor = (source: string, props = {}) => {
    // Server rendering reads the store's initial state.
    Object.assign(initial, { source, documents, activeDocumentId: "doc" });
    return renderToStaticMarkup(<EditorHarness source={source} {...props} />);
  };

  it("offers the website only for the visitor's own text", () => {
    expect(editor(maya)).toContain("See my website");
    expect(editor("")).not.toContain("See my website");
    expect(editor("  \n")).not.toContain("See my website");
    expect(editor(getSample("nurse").source)).not.toContain("See my website");
  });

  it("keeps the button inside the editor pane and off wide screens", () => {
    expect(tag(editor(maya).split("See my website")[0]!.split("</textarea>")[1]!, "lg:hidden")).toContain("lg:hidden");
    const pane = (mobilePane: "editor" | "preview") => {
      Object.assign(initial, { mobilePane });
      return tag(renderToStaticMarkup(<SplitView editor="EDITOR" preview="PREVIEW" />).split("EDITOR")[0]!.split("Preview</button>")[1]!, "min-w-0");
    };
    expect(pane("editor")).toMatch(/[" ]flex"/);
    expect(pane("preview")).toMatch(/[" ]hidden"/);
  });

  it("shows the website after a résumé is pasted into an empty one, and never while typing", () => {
    state().setSource(maya, true);
    expect(state().mobilePane).toBe("editor");
    expect(showPastedResume("", maya)).toBe(true);
    expect(state().mobilePane).toBe("preview");
  });

  it("stays in the editor for a paste into existing text or a single pasted detail", () => {
    expect(showPastedResume("Maya Okafor\n", quinn)).toBe(false);
    expect(showPastedResume("", "maya@example.test")).toBe(false);
    expect(showPastedResume("", "Maya Okafor\nCashier")).toBe(false);
    expect(state().mobilePane).toBe("editor");
  });

  it("tells replaced text from an edit to the same résumé", () => {
    expect(pendingText(maya, maya)).toBeNull();
    expect(pendingText(maya, quinn)).toBe("reading");
    expect(pendingText("", maya)).toBe("reading");
    expect(pendingText(maya, "")).toBe("cleared");
    expect(pendingText("", " \n")).toBeNull();
    expect(pendingText(maya, `${maya}, till work`)).toBeNull();
    expect(pendingText(maya, maya.replace("Balanced", "Counted and balanced"))).toBeNull();
    expect(pendingText(maya, maya.slice(0, 12))).toBeNull();
    expect(pendingText("aaaa", "aa")).toBeNull();
  });

  it("shows nothing about the previous résumé while the new text is read", () => {
    const old = parseResume(maya);
    Object.assign(initial, { source: quinn, documents, activeDocumentId: "doc" });
    const html = renderToStaticMarkup(<EditorHarness source={quinn} result={old} pending="reading" nameIsStale />);
    expect(html).toContain("Reading your résumé…");
    expect(html).toContain("Quinn Example");
    for (const stale of ["Maya", "Waiting for input", "No résumé yet", "Parsed as", "1 role", "optional improvement", "Nothing to improve", "Plain text</span>"]) expect(html).not.toContain(stale);

    const preview = (pending: "reading" | "cleared" | null) => renderToStaticMarkup(<TooltipProvider><PreviewPanel result={old} isStale pending={pending} /></TooltipProvider>);
    expect(preview(null)).toContain("Maya Okafor");
    expect(preview("reading")).toContain("Reading your résumé…");
    expect(preview("reading")).not.toContain("Maya");
    expect(preview("cleared")).toContain("Your website appears here");
    expect(preview("cleared")).not.toContain("Maya");
  });

  it("keeps a title the visitor chose, and the right name after switching résumés", () => {
    const old = parseResume(maya);
    Object.assign(initial, { source: quinn, activeDocumentId: "doc", documents: [{ ...documents[0]!, title: "For Acme" }] });
    expect(renderToStaticMarkup(<EditorHarness source={quinn} result={old} pending="reading" nameIsStale />)).toContain("For Acme");
    Object.assign(initial, { documents: [{ ...documents[0]!, name: "Quinn Example" }] });
    expect(renderToStaticMarkup(<EditorHarness source={quinn} result={old} pending="reading" />)).toContain('aria-label="Résumé: Quinn Example.');
  });

  it("puts the editor's review line in the preview, and wires both of its buttons", () => {
    const onOpen = vi.fn();
    const onDismiss = vi.fn();
    const line = { count: 2, onOpen, onDismiss, className: "lg:hidden" };
    const html = renderToStaticMarkup(<TooltipProvider><PreviewPanel result={parseResume(maya)} isStale={false} reviewLine={<ReviewLine {...line} />} /></TooltipProvider>);
    expect(html).toContain("Check 2 things Folio wasn&#x27;t sure about");
    expect(html.indexOf("Check 2 things")).toBeLessThan(html.indexOf("Maya Okafor"));
    const [open, dismiss] = buttons(ReviewLine(line));
    open!.props.onClick();
    expect([onOpen.mock.calls.length, onDismiss.mock.calls.length]).toEqual([1, 0]);
    dismiss!.props.onClick();
    expect([onOpen.mock.calls.length, onDismiss.mock.calls.length]).toEqual([1, 1]);
  });
});

describe("D128 technical controls on a phone", () => {
  it("folds the format switch and character count behind More options, and leaves wide screens alone", () => {
    Object.assign(initial, { source: maya });
    const html = renderToStaticMarkup(<EditorHarness source={maya} />);
    const trigger = tag(html, 'aria-controls="editor-more-options"');
    expect(trigger).toContain('aria-expanded="false"');
    expect(trigger).toContain("lg:hidden");
    const row = tag(html, 'id="editor-more-options"');
    expect(row).toMatch(/[" ]hidden[" ]/);
    expect(row).toContain("lg:flex");
    const inside = html.split('id="editor-more-options"')[1]!.split("<textarea")[0]!;
    expect(inside).toContain('aria-label="Input format"');
    expect(inside.match(/role="radio"/g)).toHaveLength(4);
    expect(inside).toContain(`${maya.length} chars`);
  });

  it("shows the reading time only on wide screens", () => {
    Object.assign(initial, { source: maya });
    const time = renderToStaticMarkup(<EditorHarness source={maya} />).match(/<span class="([^"]*)"> · [\d.]+ ms</)![1];
    expect(time).toContain("hidden");
    expect(time).toContain("lg:inline");
  });

  it("writes each design's own name under its colours, keeping the accessible names", () => {
    const html = renderToStaticMarkup(<TooltipProvider><ThemeSwitcher /></TooltipProvider>);
    for (const id of THEME_IDS) {
      expect(html).toContain(`aria-label="${THEMES[id].name}"`);
      expect(html).toContain(`lg:hidden xl:inline">${THEMES[id].shortName}<`);
    }
  });
});
