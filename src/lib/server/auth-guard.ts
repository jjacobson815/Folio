import "server-only";

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { evaluateOwnerAccess } from "./auth-policy";

export interface OwnerPageSession {
  githubId: string;
  name: string | null;
}

export type OwnerApiSessionResult =
  | { ok: true; githubId: string }
  | { ok: false; response: NextResponse };

export async function requireOwnerPageSession(): Promise<OwnerPageSession> {
  const session = await auth();
  const decision = evaluateOwnerAccess(session, process.env.ALLOWED_GITHUB_ID);

  if (!decision.ok) {
    redirect(decision.status === 403 ? "/login?error=AccessDenied" : "/login");
  }

  return {
    githubId: decision.githubId,
    name: session?.user?.name ?? null,
  };
}

export async function requireOwnerApiSession(): Promise<OwnerApiSessionResult> {
  const session = await auth();
  const decision = evaluateOwnerAccess(session, process.env.ALLOWED_GITHUB_ID);

  if (!decision.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: decision.error },
        { status: decision.status, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  return {
    ok: true,
    githubId: decision.githubId,
  };
}
