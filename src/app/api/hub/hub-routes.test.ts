import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireOwnerApiSession,
  mockIsDatabaseConfigured,
  mockRevalidatePath,
  mockPortalStore,
} = vi.hoisted(() => ({
  mockRequireOwnerApiSession: vi.fn(),
  mockIsDatabaseConfigured: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockPortalStore: {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    updateProject: vi.fn(),
    deleteProject: vi.fn(),
    listDocuments: vi.fn(),
    getDocument: vi.fn(),
    putDocument: vi.fn(),
    deleteDocument: vi.fn(),
    getActiveDocumentId: vi.fn(),
    setActiveDocumentId: vi.fn(),
    getShowcaseSettings: vi.fn(),
    updateShowcaseSettings: vi.fn(),
    listVaultLinks: vi.fn(),
    createVaultLink: vi.fn(),
    updateVaultLink: vi.fn(),
    deleteVaultLink: vi.fn(),
  },
}));

vi.mock("@/lib/server/auth-guard", () => ({
  requireOwnerApiSession: () => mockRequireOwnerApiSession(),
}));

vi.mock("@/lib/server/db/client", () => ({
  isDatabaseConfigured: () => mockIsDatabaseConfigured(),
}));

vi.mock("@/lib/server/db/portal-store", () => mockPortalStore);

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

import { GET as getProjects, POST as postProject } from "./projects/route";
import { PATCH as patchProject, DELETE as deleteProjectRoute } from "./projects/[id]/route";
import { GET as getDocuments } from "./documents/route";
import { GET as getDocumentById, PUT as putDocumentById, DELETE as deleteDocumentById } from "./documents/[id]/route";
import { GET as getActiveDocument, PUT as putActiveDocument } from "./documents/active/route";
import { GET as getPublish, PATCH as patchPublish } from "./publish/route";
import { GET as getVault, POST as postVault } from "./vault/route";
import { PATCH as patchVault, DELETE as deleteVaultRoute } from "./vault/[id]/route";

const validProjectPayload = {
  slug: "demo-app",
  title: "Demo App",
  tagline: "Short tagline",
  description: "Detailed description",
  demoMode: "iframe",
  demoUrl: "https://example.com/demo",
  repoUrl: "https://github.com/owner/demo",
  tags: ["TypeScript"],
  status: "live",
  featured: true,
  published: true,
  sortOrder: 1,
};

describe("/api/hub/* route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireOwnerApiSession.mockResolvedValue({ ok: true, githubId: "12345" });
    mockIsDatabaseConfigured.mockReturnValue(true);
  });

  it("returns 401 when unauthenticated across protected routes", async () => {
    mockRequireOwnerApiSession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    });

    const res1 = await getProjects();
    expect(res1.status).toBe(401);

    const res2 = await postProject(
      new Request("http://localhost/api/hub/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validProjectPayload),
      }),
    );
    expect(res2.status).toBe(401);

    const res3 = await getVault();
    expect(res3.status).toBe(401);

    const res4 = await patchPublish(
      new Request("http://localhost/api/hub/publish", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publishedDocumentId: null,
          defaultTheme: "minimal",
          heroHeadline: "Hi",
          heroSubheadline: "Sub",
        }),
      }),
    );
    expect(res4.status).toBe(401);
  });

  it("returns 503 when authenticated as owner but DATABASE_URL is unset", async () => {
    mockIsDatabaseConfigured.mockReturnValue(false);

    const projectRes = await postProject(
      new Request("http://localhost/api/hub/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validProjectPayload),
      }),
    );
    expect(projectRes.status).toBe(503);
    expect(await projectRes.json()).toEqual({ error: expect.stringMatching(/DATABASE_URL/i) });

    const publishRes = await patchPublish(
      new Request("http://localhost/api/hub/publish", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publishedDocumentId: null,
          defaultTheme: "minimal",
          heroHeadline: "Hi",
          heroSubheadline: "Sub",
        }),
      }),
    );
    expect(publishRes.status).toBe(503);
    expect(await publishRes.json()).toEqual({ error: expect.stringMatching(/DATABASE_URL/i) });
  });

  it("validates project and publish payloads when authenticated and DB is configured", async () => {
    const badProjectRes = await postProject(
      new Request("http://localhost/api/hub/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...validProjectPayload, demoMode: "iframe", demoUrl: "http://insecure.example.com" }),
      }),
    );
    expect(badProjectRes.status).toBe(400);

    const badThemeRes = await patchPublish(
      new Request("http://localhost/api/hub/publish", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publishedDocumentId: null,
          defaultTheme: "neon-pink",
          heroHeadline: "",
          heroSubheadline: "",
        }),
      }),
    );
    expect(badThemeRes.status).toBe(400);
  });

  it("handles CRUD + publish + documents + vault happy paths and revalidates", async () => {
    const savedProject = { id: "proj-1", ...validProjectPayload, createdAt: 100, updatedAt: 100 };
    mockPortalStore.createProject.mockResolvedValue(savedProject);
    mockPortalStore.updateProject.mockResolvedValue(savedProject);
    mockPortalStore.deleteProject.mockResolvedValue(true);
    mockPortalStore.updateShowcaseSettings.mockResolvedValue({
      publishedDocumentId: "doc-1",
      defaultTheme: "glass",
      heroHeadline: "Hello",
      heroSubheadline: "World",
      updatedAt: 200,
    });
    mockPortalStore.getShowcaseSettings.mockResolvedValue({
      publishedDocumentId: null,
      defaultTheme: "minimal",
      heroHeadline: "",
      heroSubheadline: "",
      updatedAt: 100,
    });
    mockPortalStore.listDocuments.mockResolvedValue([]);
    mockPortalStore.getDocument.mockResolvedValue(null);
    mockPortalStore.getActiveDocumentId.mockResolvedValue("doc-1");
    mockPortalStore.createVaultLink.mockResolvedValue({
      id: "v-1",
      title: "Neon Console",
      url: "https://console.neon.tech",
      category: "cloud",
      notes: "",
      sortOrder: 0,
      createdAt: 100,
      updatedAt: 100,
    });
    mockPortalStore.updateVaultLink.mockResolvedValue(null);
    mockPortalStore.deleteVaultLink.mockResolvedValue(false);

    const createRes = await postProject(
      new Request("http://localhost/api/hub/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validProjectPayload),
      }),
    );
    expect(createRes.status).toBe(201);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/demos/[slug]", "page");

    const patchRes = await patchProject(
      new Request("http://localhost/api/hub/projects/proj-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validProjectPayload),
      }),
      { params: Promise.resolve({ id: "proj-1" }) },
    );
    expect(patchRes.status).toBe(200);

    const delRes = await deleteProjectRoute(new Request("http://localhost/api/hub/projects/proj-1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "proj-1" }),
    });
    expect(delRes.status).toBe(200);

    const publishGet = await getPublish();
    expect(publishGet.status).toBe(200);

    const publishPatch = await patchPublish(
      new Request("http://localhost/api/hub/publish", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publishedDocumentId: "doc-1",
          defaultTheme: "glass",
          heroHeadline: "Hello",
          heroSubheadline: "World",
        }),
      }),
    );
    expect(publishPatch.status).toBe(200);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");

    const docsRes = await getDocuments();
    expect(docsRes.status).toBe(200);

    const missingDocRes = await getDocumentById(new Request("http://localhost/api/hub/documents/missing"), {
      params: Promise.resolve({ id: "missing" }),
    });
    expect(missingDocRes.status).toBe(404);

    const putDocRes = await putDocumentById(
      new Request("http://localhost/api/hub/documents/doc-1", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "doc-1", source: "# Jane Doe", title: "CV" }),
      }),
      { params: Promise.resolve({ id: "doc-1" }) },
    );
    expect(putDocRes.status).toBe(200);

    const delDocRes = await deleteDocumentById(new Request("http://localhost/api/hub/documents/doc-1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "doc-1" }),
    });
    expect(delDocRes.status).toBe(200);

    const activeGet = await getActiveDocument();
    expect(activeGet.status).toBe(200);
    expect(await activeGet.json()).toEqual({ activeId: "doc-1" });

    const activePut = await putActiveDocument(
      new Request("http://localhost/api/hub/documents/active", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activeId: "doc-2" }),
      }),
    );
    expect(activePut.status).toBe(200);

    const vaultPost = await postVault(
      new Request("http://localhost/api/hub/vault", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Neon Console",
          url: "https://console.neon.tech",
          category: "cloud",
          notes: "",
          sortOrder: 0,
        }),
      }),
    );
    expect(vaultPost.status).toBe(201);

    const vaultPatchMissing = await patchVault(
      new Request("http://localhost/api/hub/vault/missing", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Neon Console",
          url: "https://console.neon.tech",
          category: "cloud",
          notes: "",
          sortOrder: 0,
        }),
      }),
      { params: Promise.resolve({ id: "missing" }) },
    );
    expect(vaultPatchMissing.status).toBe(404);

    const vaultDelMissing = await deleteVaultRoute(new Request("http://localhost/api/hub/vault/missing", { method: "DELETE" }), {
      params: Promise.resolve({ id: "missing" }),
    });
    expect(vaultDelMissing.status).toBe(404);
  });
});
