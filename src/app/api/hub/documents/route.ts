import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { listDocuments } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, hubJson } from "../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const items = await listDocuments();
  return hubJson(items);
}
