"use client";

import { Monitor, Smartphone, Tablet } from "lucide-react";
import { memo, type ReactNode } from "react";
import { EmptyPortfolio } from "@/components/portfolio/empty-portfolio";
import { PortfolioView } from "@/components/portfolio/portfolio-view";
import { Tooltip } from "@/components/ui/tooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { EditJobControl } from "@/components/workspace/job-editor";
import type { ParseResult } from "@/parser";
import { usePortfolioStore, type PreviewDevice } from "@/store/portfolio-store";
import type { PendingText } from "@/store/use-resume-document";

const DEVICES: ReadonlyArray<{ id: PreviewDevice; label: string; icon: typeof Monitor }> = [
  { id: "desktop", label: "Desktop", icon: Monitor },
  { id: "tablet", label: "Tablet · 820px", icon: Tablet },
  { id: "mobile", label: "Mobile · 390px", icon: Smartphone },
];

const FRAME_WIDTH: Record<PreviewDevice, string> = {
  desktop: "max-w-full",
  tablet: "sm:max-w-[820px]",
  mobile: "sm:max-w-[390px]",
};

function SyncIndicator({ isStale }: { isStale: boolean }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex h-6 items-center text-xs font-medium">
      {/* Only show a visible indicator while a render is pending for >150ms; never claim "Live". */}
      <span
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground transition-opacity",
          isStale ? "opacity-100 delay-150 duration-200" : "opacity-0 duration-100",
        )}
      >
        <span className="size-1.5 animate-pulse rounded-full bg-warning motion-reduce:animate-none" />
        Updating
      </span>
      <span className="sr-only">{isStale ? "Preview updating" : "Preview up to date"}</span>
    </span>
  );
}

function DeviceSwitcher() {
  const device = usePortfolioStore((state) => state.device);
  const setDevice = usePortfolioStore((state) => state.setDevice);
  return (
    <ToggleGroup
      type="single"
      value={device}
      onValueChange={(value) => value && setDevice(value as PreviewDevice)}
      aria-label="Preview width"
      className="hidden sm:inline-flex"
    >
      {DEVICES.map(({ id, label, icon: Icon }) => (
        <Tooltip key={id} content={label}>
          <ToggleGroupItem value={id} aria-label={label} className="px-2">
            <Icon aria-hidden="true" />
          </ToggleGroupItem>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
}

/**
 * Memoised so the urgent (keystroke) render skips it: `result` is the previous deferred parse by reference and
 * `isStale` only flips at the start/end of a burst. The heavy <PortfolioView> below is memoised separately.
 */
export const PreviewPanel = memo(function PreviewPanel({ result, isStale, pending = null, reviewLine, downloadBar, editJobControl, detailsControl, addControl }: { result: ParseResult; isStale: boolean; pending?: PendingText; reviewLine?: ReactNode; downloadBar?: ReactNode; editJobControl?: EditJobControl; detailsControl?: ReactNode; addControl?: ReactNode }) {
  const theme = usePortfolioStore((state) => state.theme);
  const device = usePortfolioStore((state) => state.device);

  return (
    <section
      id="website-preview"
      tabIndex={-1}
      aria-label="Portfolio preview"
      className="flex h-full min-h-0 w-full flex-col bg-canvas bg-[radial-gradient(var(--canvas-dot)_1px,transparent_1px)] bg-size-[20px_20px] outline-none print:block print:h-auto print:bg-none"
    >
      <div className="flex h-12 shrink-0 items-center gap-3 border-b bg-background/70 px-3 backdrop-blur sm:px-4 print:hidden">
        <div className="flex h-7 min-w-0 items-center rounded-md bg-muted px-2.5 text-xs font-medium text-muted-foreground">
          <span className="truncate">Preview, not published</span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <SyncIndicator isStale={isStale} />
          <DeviceSwitcher />
        </div>
      </div>
      {reviewLine}

      <div className="relative min-h-0 flex-1 overflow-hidden sm:p-4 print:overflow-visible print:p-0">
        <div
          className={cn(
            "mx-auto h-full overflow-hidden bg-card transition-[max-width] duration-500 ease-out-expo motion-reduce:transition-none sm:rounded-xl sm:border sm:shadow-2xl sm:shadow-black/10",
            FRAME_WIDTH[device],
            "print:h-auto print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:shadow-none",
          )}
        >
          <div
            className="h-full overflow-y-auto scrollbar-thin [@media(min-height:40rem)]:overscroll-contain print:h-auto print:overflow-visible"
            style={{ viewTransitionName: "portfolio-frame" }}
          >
            {pending === "reading" ? (
              // The previous résumé's website must not stand in for the new one. The words wait, so a quick read stays calm.
              <p className="grid h-full place-items-center p-8 text-sm text-muted-foreground transition-opacity delay-150 duration-200 starting:opacity-0">Reading your résumé…</p>
            ) : result.isEmpty || pending === "cleared" ? (
              <EmptyPortfolio />
            ) : (
              // Keyed by theme: switching design systems remounts the tree so its entry animations replay.
              <PortfolioView key={theme} resume={result.resume} stats={result.stats} themeId={theme} editJobControl={editJobControl} detailsControl={detailsControl} addControl={addControl} />
            )}
          </div>
        </div>
      </div>
      {/* Nothing to download until a website is showing. */}
      {result.isEmpty || pending ? null : downloadBar}
    </section>
  );
});
