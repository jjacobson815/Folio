/**
 * Decides when a comparison counts as run. The results follow the ad text live, with no button to press, so a run
 * starts when results first show for an ad in the open window and lasts while that text is edited. Closing the
 * window, emptying the box or pasting another ad over the whole text ends it.
 */
export function createComparisonRuns(onRun: () => void) {
  let running = false;
  return {
    observe({ open, hasResults }: { open: boolean; hasResults: boolean }) {
      if (!open || !hasResults) running = false;
      else if (!running) {
        running = true;
        onRun();
      }
    },
    adReplaced() {
      running = false;
    },
  };
}
