import { NextResponse } from "next/server";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import {
  getGitHubEnvConfig,
  GitHubClientError,
  listRepoWorkflowsAndRuns,
} from "@/lib/server/github";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const { configured, token, allowedRepos } = getGitHubEnvConfig();
  if (!configured) {
    return NextResponse.json(
      {
        configured: false,
        allowedRepos,
        selectedRepo: null,
        workflows: [],
        runs: [],
      },
      { headers: NO_STORE_HEADERS },
    );
  }

  const { searchParams } = new URL(request.url);
  const requestedRepo = searchParams.get("repo")?.trim() || allowedRepos[0] || "";

  try {
    const { workflows, runs } = await listRepoWorkflowsAndRuns(requestedRepo, {
      token,
      allowedRepos,
    });
    const canonicalRepo =
      allowedRepos.find((entry) => entry.toLowerCase() === requestedRepo.toLowerCase()) ?? requestedRepo;

    return NextResponse.json(
      {
        configured: true,
        allowedRepos,
        selectedRepo: canonicalRepo,
        workflows,
        runs,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    if (error instanceof GitHubClientError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: "Failed to load GitHub Actions workflows." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
