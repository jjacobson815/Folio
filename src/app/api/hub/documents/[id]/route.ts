import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { deleteDocument, getDocument, putDocument } from "@/lib/server/db/portal-store";
import { sanitizeRecord } from "@/storage/documents";
import { ensureDatabaseConfigured, parseJsonBody } from "../../_shared";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const doc = await getDocument(id);
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  return NextResponse.json(doc);
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
    return NextResponse.json({ error: "Document payload must be an object." }, { status: 400 });
  }

  const record = sanitizeRecord({ ...(body.data as Record<string, unknown>), id });
  if (!record) {
    return NextResponse.json({ error: "Document must include valid id and source fields." }, { status: 400 });
  }

  await putDocument(record);
  revalidatePath("/");
  return NextResponse.json(record);
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  await deleteDocument(id);
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
