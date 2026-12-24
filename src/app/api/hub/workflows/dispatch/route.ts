import { NextResponse } from "next/server";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import {
  getGitHubEnvConfig,
  GitHubClientError,
  triggerWorkflowDispatch,
} from "@/lib/server/github";
import { NO_STORE_HEADERS, parseJsonBody, rejectHubMutation } from "../../_shared";

export async function POST(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const { configured, token, allowedRepos } = getGitHubEnvConfig();
  if (!configured) {
    return NextResponse.json(
      { error: "GitHub Actions integration is not configured." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const payload = body.data;
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const raw = payload as Record<string, unknown>;
  if (
    typeof raw.repo !== "string" ||
    typeof raw.workflowId !== "string" ||
    typeof raw.ref !== "string"
  ) {
    return NextResponse.json(
      { error: "Fields repo, workflowId, and ref must be strings." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let inputs: Record<string, string> | undefined;
  if (raw.inputs !== undefined) {
    if (typeof raw.inputs !== "object" || raw.inputs === null || Array.isArray(raw.inputs)) {
      return NextResponse.json(
        { error: "Field inputs must be an object of string key/value pairs." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const entries = Object.entries(raw.inputs as Record<string, unknown>);
    const parsedInputs: Record<string, string> = {};
    for (const [k, v] of entries) {
      if (typeof v !== "string") {
        return NextResponse.json(
          { error: "All workflow dispatch input values must be strings." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      parsedInputs[k] = v;
    }
    inputs = parsedInputs;
  }

  const repo = raw.repo.trim();
  const workflowId = raw.workflowId.trim();
  const ref = raw.ref.trim();

  try {
    await triggerWorkflowDispatch(
      { repo, workflowId, ref, inputs },
      { token, allowedRepos },
    );
    return NextResponse.json(
      { ok: true, repo, workflowId, ref },
      { status: 202, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    if (error instanceof GitHubClientError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: NO_STORE_HEADERS },
      );
    }
    return NextResponse.json(
      { error: "Failed to dispatch GitHub Actions workflow." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
