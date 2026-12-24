import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { getActiveDocumentId, setActiveDocumentId } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, hubJson, parseJsonBody, rejectHubMutation } from "../../_shared";

const MAX_DOCUMENT_ID_LENGTH = 128;

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const activeId = await getActiveDocumentId();
  return hubJson({ activeId });
}

export async function PUT(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  if (typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
    return hubJson({ error: "Payload must be an object." }, { status: 400 });
  }

  const rawActiveId = (body.data as { activeId?: unknown }).activeId;
  let activeId: string | null;

  if (rawActiveId === null) {
    activeId = null;
  } else if (typeof rawActiveId === "string") {
    const trimmed = rawActiveId.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_DOCUMENT_ID_LENGTH) {
      return hubJson(
        { error: `activeId must be null or a non-empty string up to ${MAX_DOCUMENT_ID_LENGTH} characters.` },
        { status: 400 },
      );
    }
    activeId = trimmed;
  } else {
    return hubJson({ error: "activeId must be a string or null." }, { status: 400 });
  }

  await setActiveDocumentId(activeId);
  return hubJson({ activeId });
}
