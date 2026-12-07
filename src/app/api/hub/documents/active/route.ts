import { NextResponse } from "next/server";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { getActiveDocumentId, setActiveDocumentId } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, parseJsonBody } from "../../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const activeId = await getActiveDocumentId();
  return NextResponse.json({ activeId });
}

export async function PUT(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
    return NextResponse.json({ error: "Payload must be an object." }, { status: 400 });
  }

  const rawActiveId = (body.data as { activeId?: unknown }).activeId;
  if (rawActiveId !== null && typeof rawActiveId !== "string") {
    return NextResponse.json({ error: "activeId must be a string or null." }, { status: 400 });
  }

  const activeId = typeof rawActiveId === "string" && rawActiveId.trim().length > 0 ? rawActiveId.trim() : null;
  await setActiveDocumentId(activeId);
  return NextResponse.json({ activeId });
}
