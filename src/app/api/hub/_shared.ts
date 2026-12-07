import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/server/db/client";

export function databaseNotConfiguredResponse(): NextResponse {
  return NextResponse.json(
    { error: "Database is not configured. Set DATABASE_URL to enable Hub persistence." },
    { status: 503 },
  );
}

export function ensureDatabaseConfigured(): NextResponse | null {
  return isDatabaseConfigured() ? null : databaseNotConfiguredResponse();
}

export async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 }),
    };
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : undefined;
  if (code === "23505") return true;
  const cause = "cause" in error ? (error as { cause?: unknown }).cause : undefined;
  return isUniqueConstraintError(cause);
}
