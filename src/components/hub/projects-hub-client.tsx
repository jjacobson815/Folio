"use client";

import { useState } from "react";
import type { PortalProject, ShowcaseSettings } from "@/lib/portal/types";
import type { DocumentSummary } from "@/storage/documents";
import { ProjectsCms } from "./projects-cms";
import { ResumeManager } from "./resume-manager";

interface ProjectsHubClientProps {
  dbConfigured: boolean;
  dbError?: string | null;
  initialProjects: PortalProject[];
  initialDocuments: DocumentSummary[];
  initialActiveId: string | null;
  initialSettings: ShowcaseSettings;
}

export function ProjectsHubClient({
  dbConfigured,
  dbError = null,
  initialProjects,
  initialDocuments,
  initialActiveId,
  initialSettings,
}: ProjectsHubClientProps) {
  const [prevInitialSettings, setPrevInitialSettings] = useState(initialSettings);
  const [settings, setSettings] = useState<ShowcaseSettings>(initialSettings);
  if (initialSettings !== prevInitialSettings) {
    setPrevInitialSettings(initialSettings);
    setSettings(initialSettings);
  }

  const [prevInitialDocuments, setPrevInitialDocuments] = useState(initialDocuments);
  const [documents, setDocuments] = useState<DocumentSummary[]>(initialDocuments);
  if (initialDocuments !== prevInitialDocuments) {
    setPrevInitialDocuments(initialDocuments);
    setDocuments(initialDocuments);
  }

  return (
    <>
      <ProjectsCms
        dbConfigured={dbConfigured}
        dbError={dbError}
        initialProjects={initialProjects}
        settings={settings}
        onSettingsChange={setSettings}
        documentOptions={documents}
      />

      <ResumeManager
        dbConfigured={dbConfigured}
        dbError={dbError}
        documents={documents}
        onDocumentsChange={setDocuments}
        initialActiveId={initialActiveId}
        settings={settings}
        onSettingsChange={setSettings}
      />
    </>
  );
}
