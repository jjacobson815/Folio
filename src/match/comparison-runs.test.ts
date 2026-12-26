import { expect, it, vi } from "vitest";
import { createComparisonRuns } from "./comparison-runs";

const shown = { open: true, hasResults: true };

it("counts one run however often the results change while the ad is typed", () => {
  const onRun = vi.fn();
  const runs = createComparisonRuns(onRun);
  runs.observe({ open: true, hasResults: false }); // Open, nothing pasted yet or still loading.
  expect(onRun).not.toHaveBeenCalled();
  for (let key = 0; key < 20; key += 1) runs.observe(shown);
  expect(onRun).toHaveBeenCalledExactlyOnceWith();
});

it("does not count a saved ad compared behind the closed window", () => {
  const onRun = vi.fn();
  createComparisonRuns(onRun).observe({ open: false, hasResults: true });
  expect(onRun).not.toHaveBeenCalled();
});

it("counts again after the box is emptied, the window is reopened or another ad is pasted over", () => {
  const onRun = vi.fn();
  const runs = createComparisonRuns(onRun);
  runs.observe(shown);
  runs.observe({ open: true, hasResults: false });
  runs.observe(shown);
  runs.observe({ open: false, hasResults: true });
  runs.observe(shown);
  runs.adReplaced();
  runs.observe(shown);
  runs.observe(shown);
  expect(onRun).toHaveBeenCalledTimes(4);
});
