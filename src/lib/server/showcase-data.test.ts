import { describe, expect, it } from "vitest";
import { FALLBACK_SHOWCASE_DATA } from "@/lib/portal/fallback-seed";
import { getPublishedProjectBySlug, getPublishedShowcaseData } from "./showcase-data";

describe("showcase-data loader", () => {
  it("returns fallback showcase data with only published projects sorted by sortOrder", async () => {
    const data = await getPublishedShowcaseData(async () => null);
    expect(data.source).toBe("fallback");
    expect(data.projects.every((p) => p.published)).toBe(true);
    expect(data.projects[0]?.slug).toBe(FALLBACK_SHOWCASE_DATA.projects[0]?.slug);
  });

  it("filters out unpublished projects from both showcase list and slug lookup", async () => {
    const customLoader = async () => ({
      ...FALLBACK_SHOWCASE_DATA,
      source: "database" as const,
      projects: [
        { ...FALLBACK_SHOWCASE_DATA.projects[0]!, slug: "public-one", published: true, sortOrder: 2 },
        { ...FALLBACK_SHOWCASE_DATA.projects[0]!, id: "draft-1", slug: "secret-draft", published: false, sortOrder: 1 },
      ],
    });

    const data = await getPublishedShowcaseData(customLoader);
    expect(data.projects.map((p) => p.slug)).toEqual(["public-one"]);
    expect(await getPublishedProjectBySlug("secret-draft", customLoader)).toBeNull();
    expect((await getPublishedProjectBySlug("public-one", customLoader))?.slug).toBe("public-one");
  });
});
