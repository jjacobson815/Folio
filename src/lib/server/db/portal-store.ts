import "server-only";

import crypto from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { FALLBACK_SHOWCASE_DATA } from "@/lib/portal/fallback-seed";
import type {
  DemoMode,
  PortalProject,
  ProjectInput,
  ProjectStatus,
  PublishSettingsInput,
  PublishedShowcaseData,
  ShowcaseSettings,
  VaultCategory,
  VaultLink,
  VaultLinkInput,
} from "@/lib/portal/types";
import {
  DEFAULT_HEADER_VISIBILITY,
  DEMO_MODES,
  isFontStyleId,
  PROJECT_STATUSES,
  VAULT_CATEGORIES,
} from "@/lib/portal/validation";
import { isThemeId } from "@/lib/themes";
import {
  isFormatPreference,
  sanitizeRecord,
  sortSummaries,
  type DocumentRecord,
  type DocumentSummary,
} from "@/storage/documents";
import { getDb, isDatabaseConfigured } from "./client";
import { documents, portalSettings, projects, vaultLinks } from "./schema";

const SETTINGS_ID = "default";

function mapProjectRow(row: typeof projects.$inferSelect): PortalProject {
  const demoMode: DemoMode = (DEMO_MODES as readonly string[]).includes(row.demoMode)
    ? (row.demoMode as DemoMode)
    : "external";
  const status: ProjectStatus = (PROJECT_STATUSES as readonly string[]).includes(row.status)
    ? (row.status as ProjectStatus)
    : "live";

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    demoMode,
    demoUrl: row.demoUrl,
    repoUrl: row.repoUrl,
    tags: Array.isArray(row.tags) ? row.tags : [],
    status,
    featured: row.featured,
    published: row.published,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapVaultRow(row: typeof vaultLinks.$inferSelect): VaultLink {
  const category: VaultCategory = (VAULT_CATEGORIES as readonly string[]).includes(row.category)
    ? (row.category as VaultCategory)
    : "tool";

  return {
    id: row.id,
    title: row.title,
    url: row.url,
    category,
    notes: row.notes,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapSettingsRow(row: typeof portalSettings.$inferSelect | undefined): ShowcaseSettings {
  if (!row) {
    return {
      ...FALLBACK_SHOWCASE_DATA.settings,
      headerVisibility: { ...FALLBACK_SHOWCASE_DATA.settings.headerVisibility },
    };
  }
  return {
    publishedDocumentId: row.publishedDocumentId ?? null,
    defaultTheme: isThemeId(row.defaultTheme) ? row.defaultTheme : FALLBACK_SHOWCASE_DATA.settings.defaultTheme,
    fontStyle: isFontStyleId(row.fontStyle) ? row.fontStyle : FALLBACK_SHOWCASE_DATA.settings.fontStyle,
    headerVisibility: {
      sectionNav: row.showSectionNav ?? DEFAULT_HEADER_VISIBILITY.sectionNav,
      themeSwitcher: row.showThemeSwitcher ?? DEFAULT_HEADER_VISIBILITY.themeSwitcher,
      printButton: row.showPrintButton ?? DEFAULT_HEADER_VISIBILITY.printButton,
      tryFolio: row.showTryFolio ?? DEFAULT_HEADER_VISIBILITY.tryFolio,
      hubLink: row.showHubLink ?? DEFAULT_HEADER_VISIBILITY.hubLink,
    },
    heroHeadline: row.heroHeadline,
    heroSubheadline: row.heroSubheadline,
    updatedAt: row.updatedAt,
  };
}

export async function listDocuments(): Promise<DocumentSummary[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      name: documents.name,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .orderBy(desc(documents.updatedAt));

  return sortSummaries(rows);
}

export async function getDocument(id: string): Promise<DocumentRecord | null> {
  const db = getDb();
  const [row] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!row) return null;
  return sanitizeRecord(row);
}

export async function putDocument(record: DocumentRecord): Promise<void> {
  const db = getDb();
  const formatPreference = isFormatPreference(record.formatPreference) ? record.formatPreference : "auto";
  await db
    .insert(documents)
    .values({
      id: record.id,
      title: record.title,
      name: record.name,
      source: record.source,
      formatPreference,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    })
    .onConflictDoUpdate({
      target: documents.id,
      set: {
        title: record.title,
        name: record.name,
        source: record.source,
        formatPreference,
        updatedAt: record.updatedAt,
      },
    });
}

export async function deleteDocument(id: string): Promise<void> {
  const db = getDb();
  const now = Date.now();
  await db.delete(documents).where(eq(documents.id, id));
  await db
    .update(portalSettings)
    .set({ publishedDocumentId: null, updatedAt: now })
    .where(and(eq(portalSettings.id, SETTINGS_ID), eq(portalSettings.publishedDocumentId, id)));
  await db
    .update(portalSettings)
    .set({ activeDocumentId: null, updatedAt: now })
    .where(and(eq(portalSettings.id, SETTINGS_ID), eq(portalSettings.activeDocumentId, id)));
}

export async function getActiveDocumentId(): Promise<string | null> {
  const db = getDb();
  const [row] = await db
    .select({ activeDocumentId: portalSettings.activeDocumentId })
    .from(portalSettings)
    .where(eq(portalSettings.id, SETTINGS_ID))
    .limit(1);
  return row?.activeDocumentId ?? null;
}

export async function setActiveDocumentId(id: string | null): Promise<void> {
  const db = getDb();
  const now = Date.now();
  await db
    .insert(portalSettings)
    .values({
      id: SETTINGS_ID,
      activeDocumentId: id,
      publishedDocumentId: FALLBACK_SHOWCASE_DATA.settings.publishedDocumentId,
      defaultTheme: FALLBACK_SHOWCASE_DATA.settings.defaultTheme,
      fontStyle: FALLBACK_SHOWCASE_DATA.settings.fontStyle,
      showSectionNav: FALLBACK_SHOWCASE_DATA.settings.headerVisibility.sectionNav,
      showThemeSwitcher: FALLBACK_SHOWCASE_DATA.settings.headerVisibility.themeSwitcher,
      showPrintButton: FALLBACK_SHOWCASE_DATA.settings.headerVisibility.printButton,
      showTryFolio: FALLBACK_SHOWCASE_DATA.settings.headerVisibility.tryFolio,
      showHubLink: FALLBACK_SHOWCASE_DATA.settings.headerVisibility.hubLink,
      heroHeadline: FALLBACK_SHOWCASE_DATA.settings.heroHeadline,
      heroSubheadline: FALLBACK_SHOWCASE_DATA.settings.heroSubheadline,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: portalSettings.id,
      set: {
        activeDocumentId: id,
        updatedAt: now,
      },
    });
}

export async function listProjects(): Promise<PortalProject[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(projects)
    .orderBy(asc(projects.sortOrder), desc(projects.updatedAt));
  return rows.map(mapProjectRow);
}

export async function createProject(input: ProjectInput): Promise<PortalProject> {
  const db = getDb();
  const now = Date.now();
  const id = crypto.randomUUID();
  const [row] = await db
    .insert(projects)
    .values({
      id,
      slug: input.slug,
      title: input.title,
      tagline: input.tagline,
      description: input.description,
      demoMode: input.demoMode,
      demoUrl: input.demoUrl,
      repoUrl: input.repoUrl,
      tags: input.tags,
      status: input.status,
      featured: input.featured,
      published: input.published,
      sortOrder: input.sortOrder,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (!row) {
    throw new Error("Failed to insert project.");
  }

  return mapProjectRow(row);
}

export async function updateProject(id: string, input: ProjectInput): Promise<PortalProject | null> {
  const db = getDb();
  const now = Date.now();
  const [row] = await db
    .update(projects)
    .set({
      slug: input.slug,
      title: input.title,
      tagline: input.tagline,
      description: input.description,
      demoMode: input.demoMode,
      demoUrl: input.demoUrl,
      repoUrl: input.repoUrl,
      tags: input.tags,
      status: input.status,
      featured: input.featured,
      published: input.published,
      sortOrder: input.sortOrder,
      updatedAt: now,
    })
    .where(eq(projects.id, id))
    .returning();

  return row ? mapProjectRow(row) : null;
}

export async function deleteProject(id: string): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(projects)
    .where(eq(projects.id, id))
    .returning({ id: projects.id });
  return deleted.length > 0;
}

export async function listVaultLinks(): Promise<VaultLink[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(vaultLinks)
    .orderBy(asc(vaultLinks.sortOrder), desc(vaultLinks.updatedAt));
  return rows.map(mapVaultRow);
}

export async function createVaultLink(input: VaultLinkInput): Promise<VaultLink> {
  const db = getDb();
  const now = Date.now();
  const id = crypto.randomUUID();
  const [row] = await db
    .insert(vaultLinks)
    .values({
      id,
      title: input.title,
      url: input.url,
      category: input.category,
      notes: input.notes,
      sortOrder: input.sortOrder,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (!row) {
    throw new Error("Failed to insert vault link.");
  }

  return mapVaultRow(row);
}

export async function updateVaultLink(id: string, input: VaultLinkInput): Promise<VaultLink | null> {
  const db = getDb();
  const now = Date.now();
  const [row] = await db
    .update(vaultLinks)
    .set({
      title: input.title,
      url: input.url,
      category: input.category,
      notes: input.notes,
      sortOrder: input.sortOrder,
      updatedAt: now,
    })
    .where(eq(vaultLinks.id, id))
    .returning();

  return row ? mapVaultRow(row) : null;
}

export async function deleteVaultLink(id: string): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(vaultLinks)
    .where(eq(vaultLinks.id, id))
    .returning({ id: vaultLinks.id });
  return deleted.length > 0;
}

export async function getShowcaseSettings(): Promise<ShowcaseSettings> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(portalSettings)
    .where(eq(portalSettings.id, SETTINGS_ID))
    .limit(1);
  return mapSettingsRow(row);
}

export async function updateShowcaseSettings(input: PublishSettingsInput): Promise<ShowcaseSettings> {
  const db = getDb();
  const now = Date.now();
  const [row] = await db
    .insert(portalSettings)
    .values({
      id: SETTINGS_ID,
      activeDocumentId: null,
      publishedDocumentId: input.publishedDocumentId,
      defaultTheme: input.defaultTheme,
      fontStyle: input.fontStyle,
      showSectionNav: input.headerVisibility.sectionNav,
      showThemeSwitcher: input.headerVisibility.themeSwitcher,
      showPrintButton: input.headerVisibility.printButton,
      showTryFolio: input.headerVisibility.tryFolio,
      showHubLink: input.headerVisibility.hubLink,
      heroHeadline: input.heroHeadline,
      heroSubheadline: input.heroSubheadline,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: portalSettings.id,
      set: {
        publishedDocumentId: input.publishedDocumentId,
        defaultTheme: input.defaultTheme,
        fontStyle: input.fontStyle,
        showSectionNav: input.headerVisibility.sectionNav,
        showThemeSwitcher: input.headerVisibility.themeSwitcher,
        showPrintButton: input.headerVisibility.printButton,
        showTryFolio: input.headerVisibility.tryFolio,
        showHubLink: input.headerVisibility.hubLink,
        heroHeadline: input.heroHeadline,
        heroSubheadline: input.heroSubheadline,
        updatedAt: now,
      },
    })
    .returning();

  return mapSettingsRow(row);
}

export async function loadPublishedShowcaseFromDb(): Promise<PublishedShowcaseData | null> {
  if (!isDatabaseConfigured()) {
    return null;
  }

  try {
    const db = getDb();
    const [[settingsRow], [anyProjectRow]] = await Promise.all([
      db
        .select()
        .from(portalSettings)
        .where(eq(portalSettings.id, SETTINGS_ID))
        .limit(1),
      db
        .select({ id: projects.id })
        .from(projects)
        .limit(1),
    ]);

    const hasAnyProjects = Boolean(anyProjectRow);
    if (!settingsRow && !hasAnyProjects) {
      return null;
    }

    const publishedProjects = hasAnyProjects
      ? (
          await db
            .select()
            .from(projects)
            .where(eq(projects.published, true))
            .orderBy(asc(projects.sortOrder), desc(projects.updatedAt))
        ).map(mapProjectRow)
      : FALLBACK_SHOWCASE_DATA.projects;

    const settings = mapSettingsRow(settingsRow);
    let resumeSource = FALLBACK_SHOWCASE_DATA.resumeSource;

    if (settings.publishedDocumentId) {
      const doc = await getDocument(settings.publishedDocumentId);
      if (doc && doc.source.trim().length > 0) {
        resumeSource = doc.source;
      }
    }

    return {
      source: "database",
      settings,
      resumeSource,
      projects: publishedProjects,
    };
  } catch (error) {
    console.warn("Failed to load published showcase from database; falling back to built-in seed.", error);
    return null;
  }
}
