import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { validatePublishSettingsInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { getShowcaseSettings, updateShowcaseSettings } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, parseJsonBody } from "../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const settings = await getShowcaseSettings();
  return NextResponse.json(settings);
}

export async function PATCH(request: Request) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const validated = validatePublishSettingsInput(body.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const updated = await updateShowcaseSettings(validated.data);
  revalidatePath("/");
  return NextResponse.json(updated);
}
