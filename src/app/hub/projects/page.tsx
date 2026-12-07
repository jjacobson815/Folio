import { ProjectsHubClient } from "@/components/hub/projects-hub-client";
import { FALLBACK_SHOWCASE_DATA } from "@/lib/portal/fallback-seed";
import type { PortalProject, ShowcaseSettings } from "@/lib/portal/types";
import { requireOwnerPageSession } from "@/lib/server/auth-guard";
import { isDatabaseConfigured } from "@/lib/server/db/client";
import { getActiveDocumentId, getShowcaseSettings, listDocuments, listProjects } from "@/lib/server/db/portal-store";
import type { DocumentSummary } from "@/storage/documents";

export const dynamic = "force-dynamic";

export default async function HubProjectsPage() {
  await requireOwnerPageSession();

  const dbConfigured = isDatabaseConfigured();
  let dbError: string | null = null;
  let projects: PortalProject[] = [];
  let documents: DocumentSummary[] = [];
  let activeDocumentId: string | null = null;
  let settings: ShowcaseSettings = { ...FALLBACK_SHOWCASE_DATA.settings };

  if (dbConfigured) {
    try {
      [projects, documents, activeDocumentId, settings] = await Promise.all([
        listProjects(),
        listDocuments(),
        getActiveDocumentId(),
        getShowcaseSettings(),
      ]);
    } catch (error) {
      console.error("Failed to load Hub Projects data from Neon Postgres:", error);
      dbError = "Failed to query Neon Postgres. Verify DATABASE_URL and schema.";
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">CMS & Cloud Sync</p>
        <h1 className="text-2xl font-semibold tracking-tight">Projects & Published Résumé</h1>
        <p className="text-sm text-muted-foreground">
          Manage your public showcase projects, customize hero/theme defaults, and edit or import cloud résumés.
        </p>
      </div>

      <ProjectsHubClient
        dbConfigured={dbConfigured}
        dbError={dbError}
        initialProjects={projects}
        initialDocuments={documents}
        initialActiveId={activeDocumentId}
        initialSettings={settings}
      />
    </div>
  );
}
