import { revalidatePath } from "next/cache";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { deleteDocument, getDocument, putDocument } from "@/lib/server/db/portal-store";
import { sanitizeRecord } from "@/storage/documents";
import { ensureDatabaseConfigured, hubJson, parseJsonBody, rejectHubMutation } from "../../_shared";

const MAX_DOCUMENT_ID_LENGTH = 128;
const MAX_DOCUMENT_LABEL_LENGTH = 200;
const MAX_DOCUMENT_SOURCE_LENGTH = 500_000;

function parseDocumentId(rawId: string): string | null {
  const trimmed = rawId.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_DOCUMENT_ID_LENGTH) {
    return null;
  }
  return trimmed;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const validId = parseDocumentId(id);
  if (!validId) {
    return hubJson(
      { error: `Document id must be a non-empty string up to ${MAX_DOCUMENT_ID_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const doc = await getDocument(validId);
  if (!doc) {
    return hubJson({ error: "Document not found." }, { status: 404 });
  }

  return hubJson(doc);
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const validId = parseDocumentId(id);
  if (!validId) {
    return hubJson(
      { error: `Document id must be a non-empty string up to ${MAX_DOCUMENT_ID_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
    return hubJson({ error: "Document payload must be an object." }, { status: 400 });
  }

  const record = sanitizeRecord({ ...(body.data as Record<string, unknown>), id: validId });
  if (!record) {
    return hubJson({ error: "Document must include valid id and source fields." }, { status: 400 });
  }

  if (record.title.length > MAX_DOCUMENT_LABEL_LENGTH) {
    return hubJson(
      { error: `Document title must be at most ${MAX_DOCUMENT_LABEL_LENGTH} characters.` },
      { status: 400 },
    );
  }

  if (record.name.length > MAX_DOCUMENT_LABEL_LENGTH) {
    return hubJson(
      { error: `Document name must be at most ${MAX_DOCUMENT_LABEL_LENGTH} characters.` },
      { status: 400 },
    );
  }

  if (record.source.length > MAX_DOCUMENT_SOURCE_LENGTH) {
    return hubJson(
      { error: `Document source must be at most ${MAX_DOCUMENT_SOURCE_LENGTH} characters.` },
      { status: 400 },
    );
  }

  await putDocument(record);
  revalidatePath("/");
  return hubJson(record);
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const validId = parseDocumentId(id);
  if (!validId) {
    return hubJson(
      { error: `Document id must be a non-empty string up to ${MAX_DOCUMENT_ID_LENGTH} characters.` },
      { status: 400 },
    );
  }

  await deleteDocument(validId);
  revalidatePath("/");
  return hubJson({ ok: true });
}
