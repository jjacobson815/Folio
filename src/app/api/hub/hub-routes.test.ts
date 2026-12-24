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
          fontStyle: "editorial-serif",
          headerVisibility: {
            sectionNav: true,
            themeSwitcher: false,
            printButton: true,
            tryFolio: false,
            hubLink: false,
          },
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
    expect(vaultDelMissing.headers.get("cache-control")).toBe("no-store");
    expect(createRes.headers.get("cache-control")).toBe("no-store");
    expect(publishPatch.headers.get("cache-control")).toBe("no-store");
    expect(docsRes.headers.get("cache-control")).toBe("no-store");
    expect(delDocRes.headers.get("cache-control")).toBe("no-store");
    expect(activeGet.headers.get("cache-control")).toBe("no-store");
    expect(vaultPost.headers.get("cache-control")).toBe("no-store");
  });

  it("enforces Cache-Control: no-store on errors and validates document id and field bounds", async () => {
    mockIsDatabaseConfigured.mockReturnValue(false);
    const noDbRes = await getDocuments();
    expect(noDbRes.status).toBe(503);
    expect(noDbRes.headers.get("cache-control")).toBe("no-store");

    mockIsDatabaseConfigured.mockReturnValue(true);

    // Reject empty/whitespace and oversized document IDs
    const blankGet = await getDocumentById(new Request("http://localhost/api/hub/documents/%20"), {
      params: Promise.resolve({ id: "   " }),
    });
    expect(blankGet.status).toBe(400);
    expect(blankGet.headers.get("cache-control")).toBe("no-store");

    const longId = "a".repeat(129);
    const longDel = await deleteDocumentById(new Request(`http://localhost/api/hub/documents/${longId}`, { method: "DELETE" }), {
      params: Promise.resolve({ id: longId }),
    });
    expect(longDel.status).toBe(400);
    expect(longDel.headers.get("cache-control")).toBe("no-store");

    const blankActive = await putActiveDocument(
      new Request("http://localhost/api/hub/documents/active", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activeId: "   " }),
      }),
    );
    expect(blankActive.status).toBe(400);
    expect(blankActive.headers.get("cache-control")).toBe("no-store");

    const longActive = await putActiveDocument(
      new Request("http://localhost/api/hub/documents/active", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activeId: longId }),
      }),
    );
    expect(longActive.status).toBe(400);

    const clearActive = await putActiveDocument(
      new Request("http://localhost/api/hub/documents/active", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activeId: null }),
      }),
    );
    expect(clearActive.status).toBe(200);
    expect(clearActive.headers.get("cache-control")).toBe("no-store");
    expect(mockPortalStore.setActiveDocumentId).toHaveBeenCalledWith(null);

    // Reject oversized title, name, and source on PUT /api/hub/documents/[id]
    const longTitleRes = await putDocumentById(
      new Request("http://localhost/api/hub/documents/doc-1", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "t".repeat(201), name: "Jane", source: "# Jane" }),
      }),
      { params: Promise.resolve({ id: "doc-1" }) },
    );
    expect(longTitleRes.status).toBe(400);
    expect(longTitleRes.headers.get("cache-control")).toBe("no-store");

    const longNameRes = await putDocumentById(
      new Request("http://localhost/api/hub/documents/doc-1", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "CV", name: "n".repeat(201), source: "# Jane" }),
      }),
      { params: Promise.resolve({ id: "doc-1" }) },
    );
    expect(longNameRes.status).toBe(400);

    const longSourceRes = await putDocumentById(
      new Request("http://localhost/api/hub/documents/doc-1", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "CV", name: "Jane", source: "x".repeat(500_001) }),
      }),
      { params: Promise.resolve({ id: "doc-1" }) },
    );
    expect(longSourceRes.status).toBe(400);
    expect(mockPortalStore.putDocument).not.toHaveBeenCalled();

    // Verify DELETE /api/hub/documents/[id] revalidates "/"
    mockRevalidatePath.mockClear();
    const validDel = await deleteDocumentById(new Request("http://localhost/api/hub/documents/doc-1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "doc-1" }),
    });
    expect(validDel.status).toBe(200);
    expect(mockPortalStore.deleteDocument).toHaveBeenCalledWith("doc-1");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
  });
});

describe("mutation request handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireOwnerApiSession.mockResolvedValue({ ok: true, githubId: "12345" });
    mockIsDatabaseConfigured.mockReturnValue(true);
  });
  const context = { params: Promise.resolve({id:"invented"}) };
  const mutations = [
    ["POST", "/projects", postProject],
    ["PATCH", "/projects/invented", (req:Request) => patchProject(req,context)],
    ["DELETE", "/projects/invented", (req:Request) => deleteProjectRoute(req,context)],
    ["PUT", "/documents/invented", (req:Request) => putDocumentById(req,context)],
    ["DELETE", "/documents/invented", (req:Request) => deleteDocumentById(req,context)],
    ["PUT", "/documents/active", putActiveDocument],
    ["PATCH", "/publish", patchPublish],
    ["POST", "/vault", postVault],
    ["PATCH", "/vault/invented", (req:Request) => patchVault(req,context)],
    ["DELETE", "/vault/invented", (req:Request) => deleteVaultRoute(req,context)],
  ] as const;
  it.each(mutations)("checks request origin for %s %s",async (method,path,handler) => {
    for(const headers of [new Headers({"sec-fetch-site":"cross-site"}),new Headers({"sec-fetch-site":"same-site"}),new Headers({"origin":"https://other.example.test"}),new Headers({"origin":"null"})]){
      const res=await handler(new Request("https://hub.example.test/api/hub"+path,{method,headers,body:method==="DELETE"?undefined:"{}"}));
      expect(res.status).toBe(403);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    for(const mock of Object.values(mockPortalStore))expect(mock).not.toHaveBeenCalled();
  });
  it("accepts a same-origin legitimate request", async () => {
    mockPortalStore.createProject.mockResolvedValue({ id:"invented", ...validProjectPayload});
    const res=await postProject(new Request("https://hub.example.test/api/hub/projects",{method:"POST",headers:{"origin":"https://hub.example.test","sec-fetch-site":"same-origin","content-type":"application/json"},body:JSON.stringify(validProjectPayload)}));
    expect(res.status).toBe(201);
  });
  it.each([true,false])("enforces the body byte limit for a multibyte payload (length header %s)",async withHeader=>{
    const body=JSON.stringify({activeId:"é".repeat(300000)});
    const headers:Record<string,string>={"content-type":"application/json"};
    if(withHeader)headers["content-length"]=String(new TextEncoder().encode(body).byteLength);
    const res=await putActiveDocument(new Request("https://hub.example.test/api/hub/documents/active",{method:"PUT",headers,body}));
    expect(res.status).toBe(413);expect(mockPortalStore.setActiveDocumentId).not.toHaveBeenCalled();
  });
});

import { POST as dispatchWorkflow } from "./workflows/dispatch/route";
it("rejects an unrelated origin before dispatch setup", async () => {
  vi.clearAllMocks();
  mockRequireOwnerApiSession.mockResolvedValue({ok:true,githubId:"12345"});
  vi.stubEnv("GITHUB_WORKFLOW_TOKEN","");
  try {
    const res=await dispatchWorkflow(new Request("https://hub.example.test/api/hub/workflows/dispatch",{method:"POST",headers:{origin:"https://other.example.test"},body:"{}"}));
    expect(res.status).toBe(403);
  }finally{vi.unstubAllEnvs()}
});

it("bounds actual stream bytes even when Content-Length understates them", async () => {
  vi.clearAllMocks();
  mockRequireOwnerApiSession.mockResolvedValue({ok:true,githubId:"12345"});
  mockIsDatabaseConfigured.mockReturnValue(true);
  const res=await putActiveDocument(new Request("https://hub.example.test/api/hub/documents/active",{method:"PUT",headers:{"content-type":"application/json","content-length":"10"},body:JSON.stringify({activeId:"é".repeat(300000)})}));
  expect(res.status).toBe(413);
  expect(mockPortalStore.setActiveDocumentId).not.toHaveBeenCalled();
});


it("uses the actual Host rather than Next's internal hostname", async () => {
  vi.clearAllMocks();
  mockRequireOwnerApiSession.mockResolvedValue({ok:true,githubId:"12345"});
  mockIsDatabaseConfigured.mockReturnValue(false);
  const url = "http://localhost:3000/api/hub/projects/invented";
  const context = {params:Promise.resolve({id:"invented"})};
  for (const [origin, expected] of [
    ["http://127.0.0.1:3000",503],
    ["http://localhost:3000",403],
    ["https://127.0.0.1:3000",403],
    ["http://127.0.0.1:3001",403],
    ["null",403],
  ] as const) {
    const response = await deleteProjectRoute(new Request(url, {method:"DELETE", headers:{host:"127.0.0.1:3000",origin}}), context);
    expect(response.status).toBe(expected);
  }
  const spoof = await deleteProjectRoute(new Request(url,{method:"DELETE",headers:{host:"127.0.0.1:3000","x-forwarded-host":"attacker.test",origin:"http://attacker.test"}}),context);
  expect(spoof.status).toBe(403);
});

it("allows an empty DELETE stream while rejecting request body framing", async () => {
  vi.clearAllMocks();
  mockRequireOwnerApiSession.mockResolvedValue({ok:true,githubId:"12345"});
  mockIsDatabaseConfigured.mockReturnValue(false);
  const url="http://localhost/api/hub/projects/invented";
  const context={params:Promise.resolve({id:"invented"})};
  const empty=new Request(url,{method:"DELETE",body:"",headers:{"content-length":"0"}});
  expect(empty.body).not.toBeNull();
  expect((await deleteProjectRoute(empty,context)).status).toBe(503);
  expect((await deleteProjectRoute(new Request(url,{method:"DELETE",body:"{}",headers:{"content-length":"2"}}),context)).status).toBe(400);
  expect((await deleteProjectRoute(new Request(url,{method:"DELETE",headers:{"transfer-encoding":"chunked"}}),context)).status).toBe(400);
  expect((await deleteProjectRoute(new Request(url,{method:"DELETE",headers:{"content-length":"600001"}}),context)).status).toBe(413);
});
