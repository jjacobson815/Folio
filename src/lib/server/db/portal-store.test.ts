import { beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_SHOWCASE_DATA } from "@/lib/portal/fallback-seed";

const { mockIsDatabaseConfigured, mockGetDb } = vi.hoisted(() => ({
  mockIsDatabaseConfigured: vi.fn(),
  mockGetDb: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("./client", () => ({
  isDatabaseConfigured: () => mockIsDatabaseConfigured(),
  getDb: () => mockGetDb(),
}));

import { deleteDocument, loadPublishedShowcaseFromDb } from "./portal-store";
import { documents, portalSettings, projects } from "./schema";

interface FakeProjectRow {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  demoMode: string;
  demoUrl: string;
  repoUrl: string;
  tags: string[];
  status: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

interface FakeSettingsRow {
  id: string;
  activeDocumentId: string | null;
  publishedDocumentId: string | null;
  defaultTheme: string;
  fontStyle?: string;
  showSectionNav?: boolean;
  showThemeSwitcher?: boolean;
  showPrintButton?: boolean;
  showTryFolio?: boolean;
  showHubLink?: boolean;
  heroHeadline: string;
  heroSubheadline: string;
  updatedAt: number;
}

function createFakeDb(state: {
  settingsRow?: FakeSettingsRow;
  projectRows?: FakeProjectRow[];
}) {
  const projectRows = state.projectRows ?? [];
  const deleteCalls: unknown[] = [];
  const updateCalls: Array<{ table: unknown; set: Record<string, unknown> }> = [];

  const db = {
    select(fields?: Record<string, unknown>) {
      return {
        from(table: unknown) {
          if (table === portalSettings) {
            return {
              where() {
                return {
                  limit() {
                    return Promise.resolve(state.settingsRow ? [state.settingsRow] : []);
                  },
                };
              },
            };
          }

          if (table === projects) {
            // Existence check: select({ id: projects.id }).from(projects).limit(1)
            if (fields && "id" in fields) {
              return {
                limit() {
                  return Promise.resolve(projectRows.length > 0 ? [{ id: projectRows[0]!.id }] : []);
                },
              };
            }

            // Published query: select().from(projects).where(eq(projects.published, true)).orderBy(...)
            return {
              where() {
                return {
                  orderBy() {
                    return Promise.resolve(projectRows.filter((row) => row.published));
                  },
                };
              },
            };
          }

          return {
            where() {
              return {
                limit() {
                  return Promise.resolve([]);
                },
              };
            },
          };
        },
      };
    },
    delete(table: unknown) {
      return {
        where(condition: unknown) {
          deleteCalls.push({ table, condition });
          return Promise.resolve();
        },
      };
    },
    update(table: unknown) {
      return {
        set(values: Record<string, unknown>) {
          return {
            where() {
              updateCalls.push({ table, set: values });
              return Promise.resolve();
            },
          };
        },
      };
    },
  };

  return { db, deleteCalls, updateCalls };
}

describe("portal-store showcase fallback and document delete hygiene", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsDatabaseConfigured.mockReturnValue(true);
  });

  it("returns null when both portal_settings and projects tables are empty", async () => {
    const { db } = createFakeDb({ settingsRow: undefined, projectRows: [] });
    mockGetDb.mockReturnValue(db);

    const result = await loadPublishedShowcaseFromDb();
    expect(result).toBeNull();
  });

  it("preserves FALLBACK_SHOWCASE_DATA.projects when portal_settings exists but projects table has 0 rows", async () => {
    const { db } = createFakeDb({
      settingsRow: {
        id: "default",
        activeDocumentId: "doc-draft-1",
        publishedDocumentId: null,
        defaultTheme: "glass",
        fontStyle: "grotesk",
        showSectionNav: true,
        showThemeSwitcher: false,
        showPrintButton: true,
        showTryFolio: false,
        showHubLink: false,
        heroHeadline: "Custom Headline",
        heroSubheadline: "Custom Subheadline",
        updatedAt: 1000,
      },
      projectRows: [],
    });
    mockGetDb.mockReturnValue(db);

    const result = await loadPublishedShowcaseFromDb();
    expect(result).not.toBeNull();
    expect(result?.source).toBe("database");
    expect(result?.settings.defaultTheme).toBe("glass");
    expect(result?.settings.fontStyle).toBe("grotesk");
    expect(result?.settings.headerVisibility).toEqual({
      sectionNav: true,
      themeSwitcher: false,
      printButton: true,
      tryFolio: false,
      hubLink: false,
    });
    expect(result?.settings.heroHeadline).toBe("Custom Headline");
    expect(result?.projects).toEqual(FALLBACK_SHOWCASE_DATA.projects);
  });

  it("returns an empty projects array when projects table has rows that are all unpublished", async () => {
    const { db } = createFakeDb({
      settingsRow: {
        id: "default",
        activeDocumentId: null,
        publishedDocumentId: null,
        defaultTheme: "minimal",
        heroHeadline: "",
        heroSubheadline: "",
        updatedAt: 1000,
      },
      projectRows: [
        {
          id: "p-1",
          slug: "hidden-draft",
          title: "Hidden Draft",
          tagline: "Not public",
          description: "",
          demoMode: "external",
          demoUrl: "https://example.com",
          repoUrl: "",
          tags: [],
          status: "wip",
          featured: false,
          published: false,
          sortOrder: 0,
          createdAt: 100,
          updatedAt: 100,
        },
      ],
    });
    mockGetDb.mockReturnValue(db);

    const result = await loadPublishedShowcaseFromDb();
    expect(result).not.toBeNull();
    expect(result?.source).toBe("database");
    expect(result?.projects).toEqual([]);
  });

  it("returns only published DB projects when projects table contains published rows", async () => {
    const { db } = createFakeDb({
      settingsRow: undefined,
      projectRows: [
        {
          id: "p-1",
          slug: "live-app",
          title: "Live App",
          tagline: "Public",
          description: "Desc",
          demoMode: "external",
          demoUrl: "https://example.com/live",
          repoUrl: "https://github.com/owner/live",
          tags: ["Next.js"],
          status: "live",
          featured: true,
          published: true,
          sortOrder: 0,
          createdAt: 100,
          updatedAt: 200,
        },
        {
          id: "p-2",
          slug: "draft-app",
          title: "Draft App",
          tagline: "Private",
          description: "",
          demoMode: "external",
          demoUrl: "https://example.com/draft",
          repoUrl: "",
          tags: [],
          status: "wip",
          featured: false,
          published: false,
          sortOrder: 1,
          createdAt: 100,
          updatedAt: 150,
        },
      ],
    });
    mockGetDb.mockReturnValue(db);

    const result = await loadPublishedShowcaseFromDb();
    expect(result).not.toBeNull();
    expect(result?.source).toBe("database");
    expect(result?.projects.map((p) => p.slug)).toEqual(["live-app"]);
  });

  it("deleteDocument deletes the document and clears matching published/active pointers in portal_settings", async () => {
    const { db, deleteCalls, updateCalls } = createFakeDb({});
    mockGetDb.mockReturnValue(db);

    await deleteDocument("doc-42");

    expect(deleteCalls).toHaveLength(1);
    expect((deleteCalls[0] as { table: unknown }).table).toBe(documents);
    expect(updateCalls).toHaveLength(2);
    expect(updateCalls[0]?.table).toBe(portalSettings);
    expect(updateCalls[0]?.set).toMatchObject({ publishedDocumentId: null });
    expect(updateCalls[1]?.table).toBe(portalSettings);
    expect(updateCalls[1]?.set).toMatchObject({ activeDocumentId: null });
  });
});
