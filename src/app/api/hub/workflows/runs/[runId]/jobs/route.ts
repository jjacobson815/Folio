import { NextResponse } from "next/server";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import {
  getGitHubEnvConfig,
  GitHubClientError,
  listRunJobs,
} from "@/lib/server/github";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;
const POSITIVE_INT_RE = /^[1-9]\d*$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const { configured, token, allowedRepos } = getGitHubEnvConfig();
  if (!configured) {
    return NextResponse.json(
      { error: "GitHub Actions integration is not configured." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const { runId } = await context.params;
  const trimmedRunId = runId.trim();
  if (!POSITIVE_INT_RE.test(trimmedRunId)) {
    return NextResponse.json(
      { error: "Invalid workflow run ID." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const numericRunId = Number(trimmedRunId);
  if (!Number.isSafeInteger(numericRunId) || numericRunId <= 0) {
    return NextResponse.json(
      { error: "Invalid workflow run ID." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const { searchParams } = new URL(request.url);
  const repo = searchParams.get("repo")?.trim() ?? "";
  if (!repo) {
    return NextResponse.json(
      { error: "Missing required repo query parameter." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const jobs = await listRunJobs(repo, numericRunId, { token, allowedRepos });
    return NextResponse.json({ jobs }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    if (error instanceof GitHubClientError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: "Failed to load workflow run jobs." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
