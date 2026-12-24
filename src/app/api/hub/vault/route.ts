import { validateVaultLinkInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { createVaultLink, listVaultLinks } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, hubJson, parseJsonBody, rejectHubMutation } from "../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const items = await listVaultLinks();
  return hubJson(items);
}

export async function POST(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const validated = validateVaultLinkInput(body.data);
  if (!validated.ok) {
    return hubJson({ error: validated.error }, { status: 400 });
  }

  const created = await createVaultLink(validated.data);
  return hubJson(created, { status: 201 });
}
