import { NextResponse } from "next/server";
import { validateVaultLinkInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { createVaultLink, listVaultLinks } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, parseJsonBody } from "../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const items = await listVaultLinks();
  return NextResponse.json(items);
}

export async function POST(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const validated = validateVaultLinkInput(body.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const created = await createVaultLink(validated.data);
  return NextResponse.json(created, { status: 201 });
}
