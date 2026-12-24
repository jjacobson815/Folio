import { validateVaultLinkInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { deleteVaultLink, updateVaultLink } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, hubJson, parseJsonBody, rejectHubMutation } from "../../_shared";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const validated = validateVaultLinkInput(body.data);
  if (!validated.ok) {
    return hubJson({ error: validated.error }, { status: 400 });
  }

  const updated = await updateVaultLink(id, validated.data);
  if (!updated) {
    return hubJson({ error: "Vault link not found." }, { status: 404 });
  }

  return hubJson(updated);
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const deleted = await deleteVaultLink(id);
  if (!deleted) {
    return hubJson({ error: "Vault link not found." }, { status: 404 });
  }

  return hubJson({ ok: true });
}
