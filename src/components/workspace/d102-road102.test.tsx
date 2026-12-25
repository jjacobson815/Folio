import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseResume } from "@/parser";
import { Workspace } from "./workspace";
import type { ReactNode } from "react";

const state = vi.hoisted(() => ({ source: "" }));
vi.mock("@/store/use-resume-document", async () => {
  const { parseResume } = await import("@/parser");
  return {
    useWorkspaceReady: () => true,
    useResumeDocument: () => ({ result: parseResume(state.source), parsedSource: state.source, isStale: false }),
  };
});
vi.mock("./split-view", () => ({ SplitView: ({ preview }: { preview: ReactNode }) => preview }));
vi.mock("./top-bar", () => ({ TopBar: () => null }));
vi.mock("./job-ad-match-panel", () => ({ JobAdMatchPanel: () => null }));
vi.mock("@/components/editor/editor-panel", () => ({ EditorPanel: () => null }));
vi.mock("@/components/ui/tooltip", () => ({ TooltipProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/preview/preview-panel", () => ({
  PreviewPanel: ({ result, editJobControl }: { result: ReturnType<typeof parseResume>; editJobControl: (index: number) => ReactNode }) => (
    <section>{result.resume.experience.map((entry, index) => <div key={entry.id}>{entry.role}{editJobControl(index)}</div>)}</section>
  ),
}));

describe("D102 job edit controls", () => {
  it("shows no correction notice or edit button on JSON jobs", () => {
    state.source = JSON.stringify({ basics: { name: "Mara Example" }, work: [
      { name: "Sample Shop", position: "Cashier", startDate: "2020-01", endDate: "2022-01" },
      { name: "Example Cafe", position: "Cook", startDate: "2017-01", endDate: "2019-01" },
    ]});
    const html = renderToStaticMarkup(<Workspace />);
    expect(html).toContain("Cashier");
    expect(html).toContain("Cook");
    expect(html).not.toContain("exact lines could not be located safely");
    expect(html).not.toContain("Edit this job");
  });
  it("keeps editable plain text jobs actionable", () => {
    state.source = "Mara Example\n\nEXPERIENCE\nCashier, Sample Shop, 2020 - 2022\n- Balanced cash drawers.";
    const html = renderToStaticMarkup(<Workspace />);
    expect(html).toContain("Edit this job");
  });
});
