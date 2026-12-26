import type { ComponentProps } from "react";
import { EditorPanel } from "@/components/editor/editor-panel";
import { useImportReview } from "@/components/editor/use-import-review";
import { TooltipProvider } from "@/components/ui/tooltip";
import { parseResume, type ParseResult } from "@/parser";

/** Test-only: the editor wired to its review state as the workspace wires it. */
export function EditorHarness({ source, result = parseResume(source), ...props }: { source: string; result?: ParseResult } & Partial<ComponentProps<typeof EditorPanel>>) {
  const review = useImportReview({ result, parsedSource: source, isStale: Boolean(props.pending) });
  return (
    <TooltipProvider>
      <EditorPanel result={result} review={review} jobEdits={[]} editJobControl={() => null} {...props} />
    </TooltipProvider>
  );
}
