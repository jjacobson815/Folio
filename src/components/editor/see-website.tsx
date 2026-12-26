"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isBuiltInSample } from "@/lib/samples";
import type { ParseResult } from "@/parser";
import { usePortfolioStore } from "@/store/portfolio-store";

/** Carries focus to the preview once its pane is showing; the control that was pressed is hidden by then. */
export function focusWebsite() {
  requestAnimationFrame(() => document.getElementById("website-preview")?.focus({ preventScroll: true }));
}

export function seeWebsite() {
  usePortfolioStore.getState().setMobilePane("preview");
  focusWebsite();
}

/**
 * The next step for someone looking at their own text on a phone. It sits under the text box, by the thumb: it
 * takes its own row rather than covering text, and a phone keyboard slides over it while someone is typing.
 */
export function SeeWebsiteBar({ result }: { result: ParseResult }) {
  const source = usePortfolioStore((state) => state.source);
  if (result.isEmpty || !source.trim() || isBuiltInSample(source)) return null;
  return (
    <div className="shrink-0 border-t bg-background/60 px-3 py-2 sm:px-4 lg:hidden print:hidden">
      <Button type="button" onClick={seeWebsite} className="h-11 w-full text-base">
        See my website
        <ArrowRight aria-hidden="true" />
      </Button>
    </div>
  );
}
