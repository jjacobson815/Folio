import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREVIEW_SETTLE_MS, schedulePreviewSource } from "./use-resume-document";
import { INITIAL_STATE, usePortfolioStore } from "./portfolio-store";

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); usePortfolioStore.setState(INITIAL_STATE); });

describe("D111 trailing preview scheduling", () => {
  it("skips superseded input and publishes the final exact source after a burst", () => {
    const publish = vi.fn();
    const cancelFirst = schedulePreviewSource("Mara", publish);
    vi.advanceTimersByTime(100);
    cancelFirst();
    const cancelSecond = schedulePreviewSource("Mara V", publish);
    vi.advanceTimersByTime(100);
    cancelSecond();
    schedulePreviewSource("Mara Vale\r\n• Sample", publish);
    vi.advanceTimersByTime(PREVIEW_SETTLE_MS - 1);
    expect(publish).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(publish).toHaveBeenCalledExactlyOnceWith("Mara Vale\r\n• Sample");
  });
  it("settles only typing, not explicit preview or other source changes", () => {
    const state = () => usePortfolioStore.getState();
    state().setSource("typed", true);
    expect(state().source).toBe("typed");
    expect(state().previewTyping).toBe(true);
    state().setSource("saved job");
    expect(state().previewTyping).toBe(false);
    state().setSource("edited", true);
    state().setMobilePane("preview");
    expect(state().previewTyping).toBe(false);
    state().setSource("edited again", true);
    state().replaceSource("imported", "Import");
    expect(state().previewTyping).toBe(false);
    state().setSource("another edit", true);
    state().setFormatPreference("text");
    expect(state().previewTyping).toBe(false);
  });
  it("cancels a pending parse on cleanup", () => {
    const publish = vi.fn();
    const cancel = schedulePreviewSource("A", publish);
    cancel();
    vi.advanceTimersByTime(PREVIEW_SETTLE_MS * 2);
    expect(publish).not.toHaveBeenCalled();
  });
});
