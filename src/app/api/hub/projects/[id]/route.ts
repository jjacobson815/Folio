import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { validateProjectInput } from "@/lib/portal/validation";
import { requireOwnerApiSession } from "@/lib/server/auth-guard";
import { deleteProject, updateProject } from "@/lib/server/db/portal-store";
import { ensureDatabaseConfigured, isUniqueConstraintError, parseJsonBody } from "../../_shared";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const validated = validateProjectInput(body.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  try {
    const updated = await updateProject(id, validated.data);
    if (!updated) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    revalidatePath("/");
    revalidatePath("/demos/[slug]", "page");
    return NextResponse.json(updated);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "A project with this slug already exists." }, { status: 409 });
    }
    throw error;
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const guard = await requireOwnerApiSession();
  if (!guard.ok) return guard.response;

  const dbUnavailable = ensureDatabaseConfigured();
  if (dbUnavailable) return dbUnavailable;

  const { id } = await context.params;
  const deleted = await deleteProject(id);
  if (!deleted) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  revalidatePath("/");
  revalidatePath("/demos/[slug]", "page");
  return NextResponse.json({ ok: true });
}
