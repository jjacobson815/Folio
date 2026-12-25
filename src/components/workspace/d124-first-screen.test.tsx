import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorPanel } from "@/components/editor/editor-panel";
import { openStartExample, StartChoices, type StartChoicesProps } from "@/components/editor/start-choices";
import { EmptyPortfolio } from "@/components/portfolio/empty-portfolio";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getSample } from "@/lib/samples";
import { parseResume } from "@/parser";
import { importIntoEditor, INITIAL_IMPORT_STATE } from "@/store/import-action";
import { INITIAL_STATE, usePortfolioStore } from "@/store/portfolio-store";

const state = () => usePortfolioStore.getState();
const initial = usePortfolioStore.getInitialState();
const resume = "# Jordan Alvarez\nElectrician\n\n## Skills\n- Conduit\n";
const textFile = (content: string, name = "resume.txt") => new File([content], name, { type: "text/plain" });

function renderEditor(source: string) {
  // Server rendering reads the store's initial state.
  Object.assign(initial, { source });
  return renderToStaticMarkup(
    <TooltipProvider>
      <EditorPanel result={parseResume(source)} parsedSource={source} isStale={false} jobEdits={[]} editJobControl={() => null} />
    </TooltipProvider>,
  );
}

function buttons(node: ReactNode): ReactElement<{ onClick: () => void; disabled?: boolean }>[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    if (child.type === "button") return [child as ReactElement<{ onClick: () => void; disabled?: boolean }>];
    return buttons(child.props.children);
  });
}

beforeEach(() => usePortfolioStore.setState({ ...INITIAL_STATE, status: "ready", activeDocumentId: "doc" }));
afterEach(() => Object.assign(initial, { source: "" }));

describe("D124 first screen", () => {
  it("asks one question with three choices over an empty text box", () => {
    const html = renderEditor("");
    for (const text of ["Where is your résumé?", "Paste my résumé", "Choose a PDF or Word file", "See an example", "Your résumé stays in this browser."]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('id="resume-source"');
    expect(html).toContain('id="resume-file"');
    expect(html).not.toContain("Waiting for input");
    expect(html).not.toContain(">0%<");
    expect(html).not.toContain("Example résumé — replace it with your own.");
  });

  it("keeps the covered text box out of the Tab order and the accessibility tree", () => {
    const textarea = (source: string) => renderEditor(source).match(/<textarea[^>]*>/)![0];
    expect(textarea("")).toContain('tabindex="-1"');
    expect(textarea("")).toContain('aria-hidden="true"');
    expect(textarea(resume)).not.toMatch(/tabindex|aria-hidden/);
  });

  it("gives way to any text, and to the example's own banner", () => {
    const own = renderEditor(resume);
    expect(own).not.toContain("Where is your résumé?");
    expect(own).toContain("Parsed as Markdown");
    const example = renderEditor(getSample("nurse").source);
    expect(example).not.toContain("Where is your résumé?");
    expect(example).toContain("Example résumé — replace it with your own.");
    expect(example).toContain("Use my résumé");
  });

  it("wires each button to its own action and pauses only the file choice while reading", () => {
    const props: StartChoicesProps = { onPaste: vi.fn(), onChooseFile: vi.fn(), onExample: vi.fn(), isImporting: false };
    const [paste, file, example, ...rest] = buttons(StartChoices(props));
    expect(rest).toHaveLength(0);
    paste!.props.onClick();
    expect([props.onPaste, props.onChooseFile, props.onExample].map((fn) => vi.mocked(fn).mock.calls.length)).toEqual([1, 0, 0]);
    file!.props.onClick();
    example!.props.onClick();
    expect([props.onPaste, props.onChooseFile, props.onExample].map((fn) => vi.mocked(fn).mock.calls.length)).toEqual([1, 1, 1]);
    expect(buttons(StartChoices({ ...props, isImporting: true })).map((button) => Boolean(button.props.disabled))).toEqual([false, true, false]);
  });

  it("opens the nurse example on the website pane, and clearing it empties the résumé", () => {
    openStartExample();
    expect(state()).toMatchObject({ source: getSample("nurse").source, mobilePane: "preview" });
    state().clearSource();
    expect(state().source).toBe("");
  });

  it("shows the website after a file fills an empty résumé, but never moves someone replacing their text", async () => {
    expect((await importIntoEditor(INITIAL_IMPORT_STATE, textFile(resume))).status).toBe("success");
    expect(state()).toMatchObject({ source: resume, mobilePane: "preview" });

    state().setMobilePane("editor");
    await importIntoEditor(INITIAL_IMPORT_STATE, textFile("# Someone Else\n"));
    expect(state()).toMatchObject({ source: "# Someone Else\n", mobilePane: "editor" });
  });

  it("stays on the choices when the file can't be read", async () => {
    expect((await importIntoEditor(INITIAL_IMPORT_STATE, textFile("synthetic", "photo.jpg"))).status).toBe("error");
    expect(state()).toMatchObject({ source: "", mobilePane: "editor" });
  });

  it("offers people, not file formats, in the empty preview", () => {
    const html = renderToStaticMarkup(<EmptyPortfolio />);
    expect([...html.matchAll(/<span class="font-medium">([^<]+)</g)].map((match) => match[1])).toEqual(["Nurse", "Welder", "Software developer", "Researcher"]);
    expect(html).not.toMatch(/JSON|Markdown|schema|Plain-text/);
  });
});
