import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireOwnerApiSession } = vi.hoisted(() => ({
  mockRequireOwnerApiSession: vi.fn(),
}));

vi.mock("@/lib/server/auth-guard", () => ({
  requireOwnerApiSession: () => mockRequireOwnerApiSession(),
}));

import {
  GitHubClientError,
  isValidGitRef,
  isValidWorkflowId,
  listRepoWorkflowsAndRuns,
  listRunJobs,
  parseAllowedRepos,
  triggerWorkflowDispatch,
} from "./github";
import { GET as getWorkflowsRoute } from "@/app/api/hub/workflows/route";
import { GET as getRunJobsRoute } from "@/app/api/hub/workflows/runs/[runId]/jobs/route";
import { POST as postDispatchRoute } from "@/app/api/hub/workflows/dispatch/route";

describe("github actions client", () => {
  it("parses valid owner/repo allowlist entries and ignores malformed ones", () => {
    expect(parseAllowedRepos("jjacobson815/Folio, bad repo , owner/app-2")).toEqual([
      "jjacobson815/Folio",
      "owner/app-2",
    ]);
    expect(parseAllowedRepos("owner/Repo, OWNER/repo, ../evil, owner/sub/repo, owner/..")).toEqual([
      "owner/Repo",
    ]);
    expect(parseAllowedRepos(undefined)).toEqual([]);
  });

  it("validates git refs and workflow IDs strictly", () => {
    expect(isValidGitRef("main")).toBe(true);
    expect(isValidGitRef("release/v1.2.0")).toBe(true);
    expect(isValidGitRef("feature_branch-1")).toBe(true);
    expect(isValidGitRef("")).toBe(false);
    expect(isValidGitRef("main..evil")).toBe(false);
    expect(isValidGitRef("-upload-pack")).toBe(false);
    expect(isValidGitRef("/main")).toBe(false);
    expect(isValidGitRef("main/")).toBe(false);
    expect(isValidGitRef("refs//heads/main")).toBe(false);
    expect(isValidGitRef(".hidden")).toBe(false);
    expect(isValidGitRef("branch.lock")).toBe(false);

    expect(isValidWorkflowId("123456")).toBe(true);
    expect(isValidWorkflowId("ci.yml")).toBe(true);
    expect(isValidWorkflowId("deploy-prod.yaml")).toBe(true);
    expect(isValidWorkflowId("../evil")).toBe(false);
    expect(isValidWorkflowId(".github/workflows/ci.yml")).toBe(false);
    expect(isValidWorkflowId("..yml")).toBe(false);
    expect(isValidWorkflowId("script.sh")).toBe(false);
  });

  it("rejects repos outside GITHUB_ALLOWED_REPOS with 403 before calling fetch", async () => {
    const fetchMock = vi.fn();
    await expect(
      listRepoWorkflowsAndRuns("other/secret-repo", {
        token: "ghp_super_secret",
        allowedRepos: ["jjacobson815/Folio"],
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid workflowId or branch ref on dispatch with 400", async () => {
    const fetchMock = vi.fn();
    await expect(
      triggerWorkflowDispatch(
        { repo: "jjacobson815/Folio", workflowId: "../evil", ref: "main" },
        { token: "ghp_super_secret", allowedRepos: ["jjacobson815/Folio"], fetchImpl: fetchMock as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      triggerWorkflowDispatch(
        { repo: "jjacobson815/Folio", workflowId: "ci.yml", ref: "main..evil" },
        { token: "ghp_super_secret", allowedRepos: ["jjacobson815/Folio"], fetchImpl: fetchMock as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      triggerWorkflowDispatch(
        { repo: "jjacobson815/Folio", workflowId: "ci.yml", ref: "-flag" },
        { token: "ghp_super_secret", allowedRepos: ["jjacobson815/Folio"], fetchImpl: fetchMock as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ status: 400 });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-positive or non-integer runId with 400 before calling fetch", async () => {
    const fetchMock = vi.fn();
    for (const badRunId of [0, -1, 1.5, Number.NaN]) {
      await expect(
        listRunJobs("jjacobson815/Folio", badRunId, {
          token: "ghp_super_secret",
          allowedRepos: ["jjacobson815/Folio"],
          fetchImpl: fetchMock as unknown as typeof fetch,
        }),
      ).rejects.toMatchObject({ status: 400 });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists workflows and runs with expected GitHub API headers and timeout signal", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/actions/workflows")) {
        return new Response(
          JSON.stringify({
            workflows: [
              {
                id: 101,
                name: "CI",
                path: ".github/workflows/ci.yml",
                state: "active",
                html_url: "https://github.com/jjacobson815/Folio/actions/workflows/ci.yml",
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          workflow_runs: [
            {
              id: 555,
              name: "CI",
              workflow_id: 101,
              status: "completed",
              conclusion: "success",
              head_branch: "main",
              event: "push",
              actor: { login: "jjacobson815" },
              html_url: "https://github.com/jjacobson815/Folio/actions/runs/555",
              created_at: "2026-12-06T20:00:00Z",
              updated_at: "2026-12-06T20:01:30Z",
              run_started_at: "2026-12-06T20:00:05Z",
            },
          ],
        }),
        { status: 200 },
      );
    });

    const result = await listRepoWorkflowsAndRuns("jjacobson815/Folio", {
      token: "ghp_super_secret",
      allowedRepos: ["jjacobson815/Folio"],
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.workflows).toEqual([
      {
        id: 101,
        name: "CI",
        path: ".github/workflows/ci.yml",
        state: "active",
        htmlUrl: "https://github.com/jjacobson815/Folio/actions/workflows/ci.yml",
      },
    ]);
    expect(result.runs).toEqual([
      {
        id: 555,
        name: "CI",
        workflowId: 101,
        status: "completed",
        conclusion: "success",
        branch: "main",
        event: "push",
        actor: "jjacobson815",
        htmlUrl: "https://github.com/jjacobson815/Folio/actions/runs/555",
        createdAt: "2026-12-06T20:00:00Z",
        updatedAt: "2026-12-06T20:01:30Z",
        runStartedAt: "2026-12-06T20:00:05Z",
      },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = firstInit.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer ghp_super_secret");
    expect(headers["X-GitHub-Api-Version"]).toBe("2022-11-28");
    expect(firstInit.signal).toBeInstanceOf(AbortSignal);
  });

  it("parses lazy-loaded run jobs and steps cleanly and never leaks token in errors", async () => {
    const okFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          jobs: [
            {
              id: 10,
              name: "Typecheck, lint, test, build",
              status: "completed",
              conclusion: "success",
              html_url: "https://github.com/jjacobson815/Folio/actions/runs/1/job/10",
              steps: [{ name: "Test", status: "completed", conclusion: "success", number: 4 }],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const jobs = await listRunJobs("jjacobson815/Folio", 1, {
      token: "ghp_super_secret",
      allowedRepos: ["jjacobson815/Folio"],
      fetchImpl: okFetch as unknown as typeof fetch,
    });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.steps[0]?.name).toBe("Test");

    const failFetch = vi.fn().mockRejectedValue(new Error("connect failed with Bearer ghp_super_secret"));
    try {
      await listRunJobs("jjacobson815/Folio", 1, {
        token: "ghp_super_secret",
        allowedRepos: ["jjacobson815/Folio"],
        fetchImpl: failFetch as unknown as typeof fetch,
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(GitHubClientError);
      expect((error as Error).message).not.toContain("ghp_super_secret");
    }
  });

  it("dispatches workflows cleanly and never leaks token on upstream HTTP failures", async () => {
    const okFetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await triggerWorkflowDispatch(
      {
        repo: "jjacobson815/Folio",
        workflowId: "ci.yml",
        ref: "main",
        inputs: { environment: "preview" },
      },
      {
        token: "ghp_super_secret",
        allowedRepos: ["jjacobson815/Folio"],
        fetchImpl: okFetch as unknown as typeof fetch,
      },
    );

    expect(okFetch).toHaveBeenCalledTimes(1);
    const [url, init] = okFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.github.com/repos/jjacobson815/Folio/actions/workflows/ci.yml/dispatches");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      ref: "main",
      inputs: { environment: "preview" },
    });

    const errFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Bad credentials ghp_super_secret" }), { status: 401 }),
    );
    try {
      await triggerWorkflowDispatch(
        { repo: "jjacobson815/Folio", workflowId: "ci.yml", ref: "main" },
        {
          token: "ghp_super_secret",
          allowedRepos: ["jjacobson815/Folio"],
          fetchImpl: errFetch as unknown as typeof fetch,
        },
      );
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(GitHubClientError);
      expect((error as GitHubClientError).status).toBe(401);
      expect((error as Error).message).not.toContain("ghp_super_secret");
    }
  });
});

describe("/api/hub/workflows/* route handlers", () => {
  const originalToken = process.env.GITHUB_WORKFLOW_TOKEN;
  const originalAllowedRepos = process.env.GITHUB_ALLOWED_REPOS;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireOwnerApiSession.mockResolvedValue({ ok: true, githubId: "12345" });
    delete process.env.GITHUB_WORKFLOW_TOKEN;
    delete process.env.GITHUB_ALLOWED_REPOS;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) {
      delete process.env.GITHUB_WORKFLOW_TOKEN;
    } else {
      process.env.GITHUB_WORKFLOW_TOKEN = originalToken;
    }
    if (originalAllowedRepos === undefined) {
      delete process.env.GITHUB_ALLOWED_REPOS;
    } else {
      process.env.GITHUB_ALLOWED_REPOS = originalAllowedRepos;
    }
  });

  it("enforces owner session and returns 401 when unauthenticated", async () => {
    mockRequireOwnerApiSession.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    });

    const res1 = await getWorkflowsRoute(new Request("http://localhost/api/hub/workflows"));
    expect(res1.status).toBe(401);

    const res2 = await getRunJobsRoute(
      new Request("http://localhost/api/hub/workflows/runs/10/jobs?repo=jjacobson815/Folio"),
      { params: Promise.resolve({ runId: "10" }) },
    );
    expect(res2.status).toBe(401);

    const res3 = await postDispatchRoute(
      new Request("http://localhost/api/hub/workflows/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repo: "jjacobson815/Folio", workflowId: "ci.yml", ref: "main" }),
      }),
    );
    expect(res3.status).toBe(401);
  });

  it("returns unconfigured status gracefully when env vars are unset", async () => {
    const res1 = await getWorkflowsRoute(new Request("http://localhost/api/hub/workflows"));
    expect(res1.status).toBe(200);
    expect(await res1.json()).toEqual({
      configured: false,
      allowedRepos: [],
      selectedRepo: null,
      workflows: [],
      runs: [],
    });

    const res2 = await getRunJobsRoute(
      new Request("http://localhost/api/hub/workflows/runs/10/jobs?repo=jjacobson815/Folio"),
      { params: Promise.resolve({ runId: "10" }) },
    );
    expect(res2.status).toBe(503);

    const res3 = await postDispatchRoute(
      new Request("http://localhost/api/hub/workflows/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repo: "jjacobson815/Folio", workflowId: "ci.yml", ref: "main" }),
      }),
    );
    expect(res3.status).toBe(503);
  });

  it("enforces allowlist (403), runId validation (400), and dispatches valid payloads (202)", async () => {
    process.env.GITHUB_WORKFLOW_TOKEN = "ghp_test_token";
    process.env.GITHUB_ALLOWED_REPOS = "jjacobson815/Folio";

    const forbiddenRes = await getWorkflowsRoute(
      new Request("http://localhost/api/hub/workflows?repo=evil/repo"),
    );
    expect(forbiddenRes.status).toBe(403);

    const badRunIdRes = await getRunJobsRoute(
      new Request("http://localhost/api/hub/workflows/runs/abc/jobs?repo=jjacobson815/Folio"),
      { params: Promise.resolve({ runId: "abc" }) },
    );
    expect(badRunIdRes.status).toBe(400);

    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const dispatchRes = await postDispatchRoute(
      new Request("http://localhost/api/hub/workflows/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          repo: "jjacobson815/Folio",
          workflowId: "ci.yml",
          ref: "main",
          inputs: { target: "staging" },
        }),
      }),
    );
    expect(dispatchRes.status).toBe(202);
    expect(await dispatchRes.json()).toEqual({
      ok: true,
      repo: "jjacobson815/Folio",
      workflowId: "ci.yml",
      ref: "main",
    });
  });
});
