import { revalidatePath } from "next/cache";
import { validatePublishSettingsInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { getShowcaseSettings, updateShowcaseSettings } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, hubJson, parseJsonBody, rejectHubMutation } from "../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const settings = await getShowcaseSettings();
  return hubJson(settings);
}

export async function PATCH(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;
  const rejected = rejectHubMutation(request);
  if (rejected) return rejected;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const validated = validatePublishSettingsInput(body.data);
  if (!validated.ok) {
    return hubJson({ error: validated.error }, { status: 400 });
  }

  const updated = await updateShowcaseSettings(validated.data);
  revalidatePath("/");
  return hubJson(updated);
}
