"use client";

import { ArrowDown, ArrowUp, Check, Database, Pencil, Plus, Save, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useFormValidity } from "./hub-shared";
import type {
  DemoMode,
  FontStyleId,
  PortalProject,
  ProjectInput,
  ProjectStatus,
  ShowcaseHeaderVisibility,
  ShowcaseSettings,
} from "@/lib/portal/types";
import { DEMO_MODES, FONT_STYLE_IDS, PROJECT_STATUSES } from "@/lib/portal/validation";
import { THEME_IDS, THEMES, type ThemeId } from "@/lib/themes";
import { documentLabel, type DocumentSummary } from "@/storage/documents";

const FONT_STYLE_LABELS: Record<FontStyleId, string> = {
  "theme-default": "Theme Default",
  "editorial-serif": "Editorial Serif",
  "modern-sans": "Modern Sans",
  grotesk: "Grotesk",
  mono: "Monospace",
};

const HEADER_VISIBILITY_FIELDS: Array<{ key: keyof ShowcaseHeaderVisibility; label: string }> = [
  { key: "sectionNav", label: "Section Nav Links" },
  { key: "themeSwitcher", label: "Theme Switcher" },
  { key: "printButton", label: "Print / PDF Button" },
  { key: "tryFolio", label: "Try Folio CTA" },
  { key: "hubLink", label: "Private Hub Lock Link" },
];

interface ProjectsCmsProps {
  dbConfigured: boolean;
  dbError?: string | null;
  initialProjects: PortalProject[];
  settings: ShowcaseSettings;
  onSettingsChange: (next: ShowcaseSettings) => void;
  documentOptions: DocumentSummary[];
}

interface ProjectFormState {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  demoMode: DemoMode;
  demoUrl: string;
  repoUrl: string;
  tagsText: string;
  status: ProjectStatus;
  featured: boolean;
  published: boolean;
  sortOrder: number;
}

function emptyForm(nextSortOrder: number): ProjectFormState {
  return {
    slug: "",
    title: "",
    tagline: "",
    description: "",
    demoMode: "external",
    demoUrl: "",
    repoUrl: "",
    tagsText: "",
    status: "live",
    featured: false,
    published: true,
    sortOrder: nextSortOrder,
  };
}

function toFormState(project: PortalProject): ProjectFormState {
  return {
    slug: project.slug,
    title: project.title,
    tagline: project.tagline,
    description: project.description,
    demoMode: project.demoMode,
    demoUrl: project.demoUrl,
    repoUrl: project.repoUrl,
    tagsText: project.tags.join(", "),
    status: project.status,
    featured: project.featured,
    published: project.published,
    sortOrder: project.sortOrder,
  };
}

function toProjectPayload(form: ProjectFormState): ProjectInput {
  return {
    slug: form.slug.trim(),
    title: form.title.trim(),
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    demoMode: form.demoMode,
    demoUrl: form.demoUrl.trim(),
    repoUrl: form.repoUrl.trim(),
    tags: form.tagsText
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0),
    status: form.status,
    featured: form.featured,
    published: form.published,
    sortOrder: Number.isFinite(form.sortOrder) ? Math.trunc(form.sortOrder) : 0,
  };
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

async function readApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body?.error === "string" && body.error.trim().length > 0) {
      return body.error;
    }
  } catch {
    // Ignore non-JSON error responses.
  }
  return `Request failed (${response.status})`;
}

export function ProjectsCms({
  dbConfigured,
  dbError = null,
  initialProjects,
  settings,
  onSettingsChange,
  documentOptions,
}: ProjectsCmsProps) {
  const router = useRouter();
  const [prevInitialProjects, setPrevInitialProjects] = useState(initialProjects);
  const [projects, setProjects] = useState<PortalProject[]>(initialProjects);
  if (initialProjects !== prevInitialProjects) {
    setPrevInitialProjects(initialProjects);
    setProjects(initialProjects);
  }

  const [prevSettings, setPrevSettings] = useState(settings);
  const [defaultTheme, setDefaultTheme] = useState<ThemeId>(settings.defaultTheme);
  const [fontStyle, setFontStyle] = useState<FontStyleId>(settings.fontStyle);
  const [headerVisibility, setHeaderVisibility] = useState<ShowcaseHeaderVisibility>(settings.headerVisibility);
  const [publishedDocumentId, setPublishedDocumentId] = useState<string>(settings.publishedDocumentId ?? "");
  const [heroHeadline, setHeroHeadline] = useState<string>(settings.heroHeadline);
  const [heroSubheadline, setHeroSubheadline] = useState<string>(settings.heroSubheadline);
  if (settings !== prevSettings) {
    setPrevSettings(settings);
    setDefaultTheme(settings.defaultTheme);
    setFontStyle(settings.fontStyle);
    setHeaderVisibility(settings.headerVisibility);
    setPublishedDocumentId(settings.publishedDocumentId ?? "");
    setHeroHeadline(settings.heroHeadline);
    setHeroSubheadline(settings.heroSubheadline);
  }

  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<ProjectFormState>(() => emptyForm(initialProjects.length));
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortalProject | null>(null);
  const { handleFieldEvent, resetValidity, isFieldInvalid } = useFormValidity();
  const [listError, setListError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const writesDisabled = !dbConfigured || Boolean(dbError);
  const allHeaderControlsHidden = Object.values(headerVisibility).every((visible) => !visible);

  function toggleAllHeaderControls() {
    const nextVisible = allHeaderControlsHidden;
    setHeaderVisibility({
      sectionNav: nextVisible,
      themeSwitcher: nextVisible,
      printButton: nextVisible,
      tryFolio: nextVisible,
      hubLink: nextVisible,
    });
  }

  async function handleSaveSettings(event: FormEvent) {
    event.preventDefault();
    if (writesDisabled) return;

    setSettingsSaving(true);
    setSettingsMessage(null);
    try {
      const response = await fetch("/api/hub/publish", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publishedDocumentId: publishedDocumentId.trim() || null,
          defaultTheme,
          fontStyle,
          headerVisibility,
          heroHeadline,
          heroSubheadline,
        }),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      const saved = (await response.json()) as ShowcaseSettings;
      onSettingsChange(saved);
      setDefaultTheme(saved.defaultTheme);
      setFontStyle(saved.fontStyle);
      setHeaderVisibility(saved.headerVisibility);
      setPublishedDocumentId(saved.publishedDocumentId ?? "");
      setHeroHeadline(saved.heroHeadline);
      setHeroSubheadline(saved.heroSubheadline);
      setSettingsMessage({ kind: "ok", text: "Showcase settings published to /." });
      router.refresh();
    } catch (error) {
      setSettingsMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to update showcase settings.",
      });
    } finally {
      setSettingsSaving(false);
    }
  }

  function openCreateModal() {
    const maxSort = projects.reduce((max, item) => Math.max(max, item.sortOrder), -1);
    setEditingId(null);
    setSlugTouched(false);
    setForm(emptyForm(maxSort + 1));
    setFormError(null);
    resetValidity();
    setModalOpen(true);
  }

  function openEditModal(project: PortalProject) {
    setEditingId(project.id);
    setSlugTouched(true);
    setForm(toFormState(project));
    setFormError(null);
    resetValidity();
    setModalOpen(true);
  }

  async function handleSubmitProject(event: FormEvent) {
    event.preventDefault();
    if (writesDisabled) return;

    setFormSaving(true);
    setFormError(null);
    const payload = toProjectPayload(form);

    try {
      const url = editingId ? `/api/hub/projects/${encodeURIComponent(editingId)}` : "/api/hub/projects";
      const method = editingId ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      const saved = (await response.json()) as PortalProject;
      setProjects((current) => {
        const next = editingId
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved];
        return next.toSorted((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt);
      });
      setModalOpen(false);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to save project.");
    } finally {
      setFormSaving(false);
    }
  }

  async function patchProject(project: PortalProject, overrides: Partial<ProjectInput>) {
    if (writesDisabled) return;
    setBusyId(project.id);
    setListError(null);

    const payload: ProjectInput = {
      slug: project.slug,
      title: project.title,
      tagline: project.tagline,
      description: project.description,
      demoMode: project.demoMode,
      demoUrl: project.demoUrl,
      repoUrl: project.repoUrl,
      tags: project.tags,
      status: project.status,
      featured: project.featured,
      published: project.published,
      sortOrder: project.sortOrder,
      ...overrides,
    };

    try {
      const response = await fetch(`/api/hub/projects/${encodeURIComponent(project.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      const updated = (await response.json()) as PortalProject;
      setProjects((current) =>
        current
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt),
      );
      router.refresh();
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to update project.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMove(project: PortalProject, direction: -1 | 1) {
    const index = projects.findIndex((item) => item.id === project.id);
    const neighbor = projects[index + direction];
    if (!neighbor) return;

    const currentOrder = project.sortOrder;
    const neighborOrder = neighbor.sortOrder === currentOrder ? currentOrder + direction : neighbor.sortOrder;

    setBusyId(project.id);
    setListError(null);
    try {
      const [resA, resB] = await Promise.all([
        fetch(`/api/hub/projects/${encodeURIComponent(project.id)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            slug: project.slug,
            title: project.title,
            tagline: project.tagline,
            description: project.description,
            demoMode: project.demoMode,
            demoUrl: project.demoUrl,
            repoUrl: project.repoUrl,
            tags: project.tags,
            status: project.status,
            featured: project.featured,
            published: project.published,
            sortOrder: neighborOrder,
          }),
        }),
        fetch(`/api/hub/projects/${encodeURIComponent(neighbor.id)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            slug: neighbor.slug,
            title: neighbor.title,
            tagline: neighbor.tagline,
            description: neighbor.description,
            demoMode: neighbor.demoMode,
            demoUrl: neighbor.demoUrl,
            repoUrl: neighbor.repoUrl,
            tags: neighbor.tags,
            status: neighbor.status,
            featured: neighbor.featured,
            published: neighbor.published,
            sortOrder: currentOrder,
          }),
        }),
      ]);
      if (!resA.ok) throw new Error(await readApiError(resA));
      if (!resB.ok) throw new Error(await readApiError(resB));

      const updatedA = (await resA.json()) as PortalProject;
      const updatedB = (await resB.json()) as PortalProject;
      setProjects((current) =>
        current
          .map((item) => (item.id === updatedA.id ? updatedA : item.id === updatedB.id ? updatedB : item))
          .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt),
      );
      router.refresh();
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to reorder projects.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(project: PortalProject) {
    if (writesDisabled) return;

    setBusyId(project.id);
    setListError(null);
    try {
      const response = await fetch(`/api/hub/projects/${encodeURIComponent(project.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      setProjects((current) => current.filter((item) => item.id !== project.id));
      router.refresh();
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to delete project.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {!dbConfigured ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
        >
          <Database className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="font-medium">Neon Postgres is not configured (`DATABASE_URL` unset)</p>
            <p className="text-xs text-muted-foreground">
              The public showcase is safely serving the built-in fallback seed. Set <code>DATABASE_URL</code> in{" "}
              <code>.env.local</code> and run <code>npx drizzle-kit push</code> to unlock live CMS writes.
            </p>
          </div>
        </div>
      ) : dbError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm"
        >
          <Database className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="space-y-1">
            <p className="font-medium">Database connection or schema error</p>
            <p className="text-xs text-muted-foreground">{dbError}</p>
          </div>
        </div>
      ) : null}

      <section className="rounded-xl border border-border/80 bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Public Showcase Settings</h2>
            <p className="text-xs text-muted-foreground">
              Controls the default visitor theme, published cloud résumé, and optional hero overrides on <code>/</code>.
            </p>
          </div>
          {settingsMessage ? (
            <span
              className={
                settingsMessage.kind === "ok"
                  ? "inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                  : "text-xs font-medium text-destructive"
              }
            >
              {settingsMessage.kind === "ok" ? <Check className="size-3.5" /> : null}
              {settingsMessage.text}
            </span>
          ) : null}
        </div>

        <form onSubmit={handleSaveSettings} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium">
            <span>Default Showcase Theme</span>
            <select
              value={defaultTheme}
              onChange={(event) => setDefaultTheme(event.target.value as ThemeId)}
              disabled={writesDisabled || settingsSaving}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {THEME_IDS.map((id) => (
                <option key={id} value={id}>
                  {THEMES[id].name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-medium">
            <span>Font Style Preset</span>
            <select
              value={fontStyle}
              onChange={(event) => setFontStyle(event.target.value as FontStyleId)}
              disabled={writesDisabled || settingsSaving}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {FONT_STYLE_IDS.map((id) => (
                <option key={id} value={id}>
                  {FONT_STYLE_LABELS[id]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-medium sm:col-span-2">
            <span>Published Résumé Document</span>
            <select
              value={publishedDocumentId}
              onChange={(event) => setPublishedDocumentId(event.target.value)}
              disabled={writesDisabled || settingsSaving}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Built-in fallback résumé</option>
              {documentOptions.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {documentLabel(doc)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-medium">
            <span>Hero Headline Override</span>
            <input
              type="text"
              value={heroHeadline}
              onChange={(event) => setHeroHeadline(event.target.value)}
              placeholder="Optional override (defaults to résumé headline)"
              maxLength={160}
              disabled={writesDisabled || settingsSaving}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <label className="space-y-1.5 text-xs font-medium">
            <span>Hero Subheadline Override</span>
            <input
              type="text"
              value={heroSubheadline}
              onChange={(event) => setHeroSubheadline(event.target.value)}
              placeholder="Optional short intro below the headline"
              maxLength={320}
              disabled={writesDisabled || settingsSaving}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <fieldset className="sm:col-span-2 space-y-3 rounded-lg border border-border/70 bg-background/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <legend className="text-xs font-medium">Public Header Visibility</legend>
                <p className="text-[11px] text-muted-foreground">
                  Choose which header links and controls visitors see on <code>/</code>. Hiding the Hub lock icon only
                  declutters the header; <code>/hub</code> remains directly accessible.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleAllHeaderControls}
                disabled={writesDisabled || settingsSaving}
              >
                {allHeaderControlsHidden ? "Show all header controls" : "Hide all header controls"}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
              {HEADER_VISIBILITY_FIELDS.map(({ key, label }) => (
                <label key={key} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={headerVisibility[key]}
                    onChange={(event) =>
                      setHeaderVisibility((current) => ({
                        ...current,
                        [key]: event.target.checked,
                      }))
                    }
                    disabled={writesDisabled || settingsSaving}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" size="sm" disabled={writesDisabled || settingsSaving}>
              <Save className="size-3.5" />
              {settingsSaving ? "Publishing…" : "Save Showcase Settings"}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-border/80 bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Showcase Projects ({projects.length})</h2>
            <p className="text-xs text-muted-foreground">
              Manage project cards, demo modes (<code>internal</code>, <code>iframe</code>, <code>external</code>),
              visibility, and display order.
            </p>
          </div>
          <Button type="button" size="sm" onClick={openCreateModal} disabled={writesDisabled}>
            <Plus className="size-3.5" />
            New Project
          </Button>
        </div>

        {listError ? <p className="mb-3 text-xs font-medium text-destructive">{listError}</p> : null}

        {projects.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            No projects stored in Postgres yet. Add a project above to override the built-in showcase list.
          </div>
        ) : (
          <div className="space-y-2.5">
            {projects.map((project, index) => {
              const isBusy = busyId === project.id;
              return (
                <div
                  key={project.id}
                  className="flex flex-col gap-3 rounded-lg border border-border/70 bg-background/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{project.title}</span>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        /{project.slug}
                      </code>
                      <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium uppercase">
                        {project.demoMode}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                        {project.status}
                      </span>
                      {project.featured ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                          <Star className="size-2.5 fill-current" />
                          Featured
                        </span>
                      ) : null}
                      <span
                        className={
                          project.published
                            ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
                            : "rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                        }
                      >
                        {project.published ? "Published" : "Draft"}
                      </span>
                    </div>
                    {project.tagline ? (
                      <p className="truncate text-xs text-muted-foreground">{project.tagline}</p>
                    ) : null}
                    <p className="truncate text-[11px] text-muted-foreground">
                      Demo: {project.demoUrl} • Order: {project.sortOrder}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Move ${project.title} up`}
                      disabled={writesDisabled || isBusy || index === 0}
                      onClick={() => handleMove(project, -1)}
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Move ${project.title} down`}
                      disabled={writesDisabled || isBusy || index === projects.length - 1}
                      onClick={() => handleMove(project, 1)}
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={writesDisabled || isBusy}
                      onClick={() => patchProject(project, { featured: !project.featured })}
                    >
                      {project.featured ? "Unfeature" : "Feature"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={writesDisabled || isBusy}
                      onClick={() => patchProject(project, { published: !project.published })}
                    >
                      {project.published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Edit ${project.title}`}
                      disabled={writesDisabled || isBusy}
                      onClick={() => openEditModal(project)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${project.title}`}
                      disabled={writesDisabled || isBusy}
                      onClick={() => setDeleteTarget(project)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
          <DialogTitle>{editingId ? "Edit Project" : "New Showcase Project"}</DialogTitle>
          <DialogDescription>
            Configure how this project appears on the public showcase and at <code>/demos/[slug]</code>.
          </DialogDescription>

          <form
            onSubmit={handleSubmitProject}
            onBlurCapture={handleFieldEvent}
            onChangeCapture={handleFieldEvent}
            onInputCapture={handleFieldEvent}
            onInvalidCapture={handleFieldEvent}
            className="space-y-3"
          >
            {formError ? (
              <p
                id="project-form-error"
                role="alert"
                className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                {formError}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium">
                <span>Title *</span>
                <input
                  name="title"
                  required
                  value={form.title}
                  onChange={(event) => {
                    const nextTitle = event.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: !slugTouched && !editingId ? slugifyTitle(nextTitle) : prev.slug,
                    }));
                  }}
                  maxLength={120}
                  aria-invalid={isFieldInvalid("title") || Boolean(formError) ? "true" : "false"}
                  aria-describedby={formError ? "project-form-error" : undefined}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
              </label>

              <label className="space-y-1 text-xs font-medium">
                <span>Slug *</span>
                <input
                  name="slug"
                  required
                  value={form.slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setForm((prev) => ({ ...prev, slug: event.target.value }));
                  }}
                  maxLength={80}
                  placeholder="my-project"
                  aria-invalid={isFieldInvalid("slug") || Boolean(formError) ? "true" : "false"}
                  aria-describedby={formError ? "project-form-error" : undefined}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs font-medium">
              <span>Tagline</span>
              <input
                name="tagline"
                value={form.tagline}
                onChange={(event) => setForm((prev) => ({ ...prev, tagline: event.target.value }))}
                maxLength={240}
                aria-invalid={isFieldInvalid("tagline") ? "true" : "false"}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium">
              <span>Description</span>
              <textarea
                name="description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                maxLength={4000}
                aria-invalid={isFieldInvalid("description") ? "true" : "false"}
                className="w-full rounded-md border border-border bg-background p-2.5 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs font-medium">
                <span>Demo Mode</span>
                <select
                  name="demoMode"
                  value={form.demoMode}
                  onChange={(event) => setForm((prev) => ({ ...prev, demoMode: event.target.value as DemoMode }))}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                >
                  {DEMO_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium">
                <span>Status</span>
                <select
                  name="status"
                  value={form.status}
                  onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value as ProjectStatus }))}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                >
                  {PROJECT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium">
                <span>Sort Order</span>
                <input
                  name="sortOrder"
                  type="number"
                  value={form.sortOrder}
                  onChange={(event) => setForm((prev) => ({ ...prev, sortOrder: Number(event.target.value) }))}
                  aria-invalid={isFieldInvalid("sortOrder") ? "true" : "false"}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium">
                <span>Demo URL *</span>
                <input
                  name="demoUrl"
                  type={form.demoMode === "internal" ? "text" : "url"}
                  required
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.demoUrl}
                  onChange={(event) => setForm((prev) => ({ ...prev, demoUrl: event.target.value }))}
                  placeholder={form.demoMode === "internal" ? "/demos/folio" : "https://demo.example.com"}
                  aria-invalid={isFieldInvalid("demoUrl") || Boolean(formError) ? "true" : "false"}
                  aria-describedby={formError ? "project-form-error" : undefined}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
              </label>

              <label className="space-y-1 text-xs font-medium">
                <span>Repository URL</span>
                <input
                  name="repoUrl"
                  type="url"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.repoUrl}
                  onChange={(event) => setForm((prev) => ({ ...prev, repoUrl: event.target.value }))}
                  placeholder="https://github.com/owner/repo"
                  aria-invalid={isFieldInvalid("repoUrl") || Boolean(formError) ? "true" : "false"}
                  aria-describedby={formError ? "project-form-error" : undefined}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs font-medium">
              <span>Tags (comma-separated)</span>
              <input
                name="tagsText"
                value={form.tagsText}
                onChange={(event) => setForm((prev) => ({ ...prev, tagsText: event.target.value }))}
                placeholder="Next.js, TypeScript, Postgres"
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs font-medium">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) => setForm((prev) => ({ ...prev, featured: event.target.checked }))}
                />
                <span>Featured</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(event) => setForm((prev) => ({ ...prev, published: event.target.checked }))}
                />
                <span>Published publicly</span>
              </label>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={formSaving}>
                {formSaving ? "Saving…" : editingId ? "Save Changes" : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        {deleteTarget ? (
          <AlertDialogContent>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete project &ldquo;{deleteTarget.title}&rdquo;? This cannot be undone.
            </AlertDialogDescription>
            <div className="flex justify-end gap-2">
              <AlertDialogCancel asChild>
                <Button type="button" variant="outline" size="sm">
                  Cancel
                </Button>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const target = deleteTarget;
                    setDeleteTarget(null);
                    void handleDelete(target);
                  }}
                >
                  Delete
                </Button>
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </div>
  );
}
