import { revalidatePath } from "next/cache";
import { validateProjectInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { createProject, listProjects } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, hubJson, isUniqueConstraintError, parseJsonBody, rejectHubMutation } from "../_shared";

export async function GET() {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const items = await listProjects();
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

  const validated = validateProjectInput(body.data);
  if (!validated.ok) {
    return hubJson({ error: validated.error }, { status: 400 });
  }

  try {
    const created = await createProject(validated.data);
    revalidatePath("/");
    revalidatePath("/demos/[slug]", "page");
    return hubJson(created, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return hubJson({ error: "A project with this slug already exists." }, { status: 409 });
    }
    throw error;
  }
}
