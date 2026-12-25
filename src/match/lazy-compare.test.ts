import { describe, expect, it, vi } from "vitest";
import { createComparisonLoader, loadComparisonEngine } from "./lazy-compare";
import { compareResumeToJobAd } from "./compare";
import { parseResume } from "@/parser";

describe("on-demand comparison engine", () => {
  it("does not request the matcher before intent and shares concurrent loads", async () => {
    const load = vi.fn(async () => ({ compareResumeToJobAd }));
    const get = createComparisonLoader(load);
    expect(load).not.toHaveBeenCalled();
    const first = get(), second = get();
    expect(first).toBe(second);
    expect(await first).toBe(compareResumeToJobAd);
    expect(await get()).toBe(compareResumeToJobAd);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("retries a failed chunk load without retaining a rejected promise", async () => {
    const load = vi.fn<() => Promise<{compareResumeToJobAd: typeof compareResumeToJobAd}>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ compareResumeToJobAd });
    const get = createComparisonLoader(load);
    await expect(get()).rejects.toThrow("offline");
    await expect(get()).resolves.toBe(compareResumeToJobAd);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("uses the same matcher and result as the eager import", async () => {
    const source = "# Rowan Example\n\n## Skills\n- C#\n- SQL";
    const resume = parseResume(source).resume;
    const options = { sourceText: source };
    const compare = await loadComparisonEngine();
    expect(compare(resume, "C# required. Python preferred.", options))
      .toEqual(compareResumeToJobAd(resume, "C# required. Python preferred.", options));
  });
});
