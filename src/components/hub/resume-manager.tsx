"use client";

import { Check, FileText, Globe, HardDriveUpload, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
import { formatSemanticDate } from "./hub-shared";
import type { ShowcaseSettings } from "@/lib/portal/types";
import { parseResume, type FormatPreference } from "@/parser";
import {
  createDocumentRecord,
  documentLabel,
  type DocumentRecord,
  type DocumentSummary,
} from "@/storage/documents";
import { openIndexedDbRepository } from "@/storage/indexed-db";
import { createRemoteRepository } from "@/storage/remote";

interface ResumeManagerProps {
  dbConfigured: boolean;
  dbError?: string | null;
  documents: DocumentSummary[];
  onDocumentsChange: (next: DocumentSummary[]) => void;
  initialActiveId: string | null;
  settings: ShowcaseSettings;
  onSettingsChange: (next: ShowcaseSettings) => void;
}

const DEFAULT_RESUME_TEMPLATE = `# Your Name
Staff Software Engineer

## Summary
- Building resilient web applications and developer tools.

## Experience
### Senior Engineer — Example Corp (2022 – Present)
- Shipped TypeScript & Next.js platform services.
`;

export function ResumeManager({
  dbConfigured,
  dbError = null,
  documents,
  onDocumentsChange,
  initialActiveId,
  settings,
  onSettingsChange,
}: ResumeManagerProps) {
  const router = useRouter();
  const remoteRepo = useMemo(() => createRemoteRepository({ baseUrl: "/api/hub/documents" }), []);

  const [prevInitialActiveId, setPrevInitialActiveId] = useState<string | null>(initialActiveId);
  const [activeId, setActiveId] = useState<string | null>(initialActiveId);
  if (initialActiveId !== prevInitialActiveId) {
    setPrevInitialActiveId(initialActiveId);
    setActiveId(initialActiveId);
  }
  const publishedId = settings.publishedDocumentId;

  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [formatPreference, setFormatPreference] = useState<FormatPreference>("auto");
  const [source, setSource] = useState("");

  const [loadingDoc, setLoadingDoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [localDrafts, setLocalDrafts] = useState<DocumentSummary[]>([]);
  const [selectedLocalIds, setSelectedLocalIds] = useState<Set<string>>(new Set());
  const [loadingLocal, setLoadingLocal] = useState(false);
  const [importingLocal, setImportingLocal] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const writesDisabled = !dbConfigured || Boolean(dbError);

  const parsedPreview = useMemo(() => {
    if (!selectedDoc && source.trim().length === 0) return null;
    return parseResume(source, formatPreference);
  }, [selectedDoc, source, formatPreference]);

  async function refreshCloudList() {
    const nextList = await remoteRepo.list();
    onDocumentsChange(nextList);
  }

  async function handleSelectDocument(id: string) {
    if (writesDisabled) return;
    setLoadingDoc(true);
    setStatusMessage(null);
    try {
      const record = await remoteRepo.get(id);
      if (!record) {
        setStatusMessage({ kind: "error", text: "Document no longer exists in Postgres." });
        await refreshCloudList();
        return;
      }
      setSelectedDoc(record);
      setTitle(record.title);
      setFormatPreference(record.formatPreference);
      setSource(record.source);
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to load document.",
      });
    } finally {
      setLoadingDoc(false);
    }
  }

  function handleCreateNew() {
    const fresh = createDocumentRecord({
      title: "Untitled Cloud Résumé",
      source: DEFAULT_RESUME_TEMPLATE,
      formatPreference: "markdown",
    });
    setSelectedDoc(fresh);
    setTitle(fresh.title);
    setFormatPreference(fresh.formatPreference);
    setSource(fresh.source);
    setStatusMessage(null);
  }

  async function handleSaveDocument() {
    if (writesDisabled || !selectedDoc) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const parsed = parseResume(source, formatPreference);
      const updated: DocumentRecord = {
        ...selectedDoc,
        title: title.trim(),
        name: parsed.resume.basics.name.trim(),
        formatPreference,
        source,
        updatedAt: Date.now(),
      };
      await remoteRepo.put(updated);
      setSelectedDoc(updated);
      await refreshCloudList();
      setStatusMessage({ kind: "ok", text: "Saved résumé to Neon Postgres." });
      router.refresh();
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to save résumé.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSetActive(id: string) {
    if (writesDisabled) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      await remoteRepo.setActiveId(id);
      setActiveId(id);
      setStatusMessage({ kind: "ok", text: "Updated active cloud résumé." });
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to set active document.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishDocument(id: string) {
    if (writesDisabled) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      const currentResponse = await fetch("/api/hub/publish", { method: "GET", cache: "no-store" });
      const currentSettings = currentResponse.ok
        ? ((await currentResponse.json()) as ShowcaseSettings)
        : settings;

      const patchResponse = await fetch("/api/hub/publish", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          publishedDocumentId: id,
          defaultTheme: currentSettings.defaultTheme,
          fontStyle: currentSettings.fontStyle,
          headerVisibility: currentSettings.headerVisibility,
          heroHeadline: currentSettings.heroHeadline,
          heroSubheadline: currentSettings.heroSubheadline,
        }),
      });
      if (!patchResponse.ok) {
        const body = (await patchResponse.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Publish failed (${patchResponse.status})`);
      }
      const saved = (await patchResponse.json()) as ShowcaseSettings;
      onSettingsChange(saved);
      setStatusMessage({ kind: "ok", text: "Published this résumé to the public showcase at /." });
      router.refresh();
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to publish résumé.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDocument(id: string) {
    if (writesDisabled) return;
    setSaving(true);
    setStatusMessage(null);
    try {
      await remoteRepo.delete(id);
      if (selectedDoc?.id === id) {
        setSelectedDoc(null);
        setTitle("");
        setSource("");
      }
      if (activeId === id) setActiveId(null);
      if (publishedId === id) {
        onSettingsChange({ ...settings, publishedDocumentId: null });
      }
      await refreshCloudList();
      setStatusMessage({ kind: "ok", text: "Deleted cloud résumé." });
      router.refresh();
    } catch (error) {
      setStatusMessage({
        kind: "error",
        text: error instanceof Error ? error.message : "Failed to delete document.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenImportModal() {
    setImportOpen(true);
    setLocalError(null);
    setLoadingLocal(true);
    try {
      if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
        throw new Error("IndexedDB is unavailable in this browser context.");
      }
      const localRepo = await openIndexedDbRepository(window.indexedDB);
      const list = await localRepo.list();
      setLocalDrafts(list);
      setSelectedLocalIds(new Set(list.map((item) => item.id)));
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Could not read local Folio drafts.");
      setLocalDrafts([]);
      setSelectedLocalIds(new Set());
    } finally {
      setLoadingLocal(false);
    }
  }

  function toggleLocalDraft(id: string) {
    setSelectedLocalIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleImportSelectedDrafts() {
    if (writesDisabled || selectedLocalIds.size === 0) return;
    setImportingLocal(true);
    setLocalError(null);
    try {
      if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
        throw new Error("IndexedDB is unavailable in this browser context.");
      }
      const localRepo = await openIndexedDbRepository(window.indexedDB);
      let importedCount = 0;
      let lastImported: DocumentRecord | null = null;

      for (const id of selectedLocalIds) {
        const record = await localRepo.get(id);
        if (!record) continue;
        await remoteRepo.put(record);
        importedCount += 1;
        lastImported = record;
      }

      await refreshCloudList();
      if (lastImported) {
        setSelectedDoc(lastImported);
        setTitle(lastImported.title);
        setFormatPreference(lastImported.formatPreference);
        setSource(lastImported.source);
      }
      setImportOpen(false);
      setStatusMessage({
        kind: "ok",
        text: `Imported ${importedCount} local Folio draft${importedCount === 1 ? "" : "s"} into Neon.`,
      });
      router.refresh();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Failed to import local drafts.");
    } finally {
      setImportingLocal(false);
    }
  }

  return (
    <section className="rounded-xl border border-border/80 bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Cloud Résumé Manager</h2>
          <p className="text-xs text-muted-foreground">
            Edit cloud-synced résumé sources via <code>RemoteDocumentRepository</code>, inspect live parser completeness,
            or import drafts from this browser&apos;s IndexedDB Folio workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleOpenImportModal} disabled={writesDisabled}>
            <HardDriveUpload className="size-3.5" />
            Import from local Folio drafts
          </Button>
          <Button type="button" size="sm" onClick={handleCreateNew} disabled={writesDisabled}>
            <Plus className="size-3.5" />
            New Résumé
          </Button>
        </div>
      </div>

      {statusMessage ? (
        <div
          className={
            statusMessage.kind === "ok"
              ? "mb-4 flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400"
              : "mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
          }
        >
          {statusMessage.kind === "ok" ? <Check className="size-3.5" /> : null}
          {statusMessage.text}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Cloud Documents ({documents.length})</p>
          {documents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
              No cloud résumés saved yet. Create one or import local Folio drafts.
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => {
                const isSelected = selectedDoc?.id === doc.id;
                const isActive = activeId === doc.id;
                const isPublished = publishedId === doc.id;
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      disabled={writesDisabled || loadingDoc}
                      onClick={() => handleSelectDocument(doc.id)}
                      className={
                        isSelected
                          ? "w-full rounded-lg border border-foreground/40 bg-muted/60 p-3 text-left transition-colors"
                          : "w-full rounded-lg border border-border/70 bg-background/60 p-3 text-left transition-colors hover:bg-muted/40"
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                          {documentLabel(doc)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {isPublished ? (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            Published
                          </span>
                        ) : null}
                        {isActive ? (
                          <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-600 dark:text-violet-400">
                            Active
                          </span>
                        ) : null}
                        {(() => {
                          const formatted = formatSemanticDate(doc.updatedAt);
                          return formatted ? (
                            <time dateTime={formatted.iso} className="text-[10px] text-muted-foreground">
                              {formatted.text}
                            </time>
                          ) : null;
                        })()}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-border/70 bg-background/50 p-4">
          {!selectedDoc ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
              <FileText className="size-6 opacity-50" />
              <p>Select a cloud résumé on the left, create a new one, or import local Folio drafts.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {parsedPreview ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium">
                      <Sparkles className="size-3.5 text-violet-500" />
                      {parsedPreview.completeness.score}% complete • {parsedPreview.stats.sections} sections •{" "}
                      {parsedPreview.format.toUpperCase()}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={writesDisabled || saving}
                    onClick={() => handleSetActive(selectedDoc.id)}
                  >
                    {activeId === selectedDoc.id ? "Active" : "Set Active"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={writesDisabled || saving}
                    onClick={() => handlePublishDocument(selectedDoc.id)}
                  >
                    <Globe className="size-3.5" />
                    {publishedId === selectedDoc.id ? "Published" : "Publish to /"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete cloud résumé"
                    disabled={writesDisabled || saving}
                    onClick={() => setDeleteTargetId(selectedDoc.id)}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
                <label className="space-y-1 text-xs font-medium">
                  <span>Document Title</span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Staff Engineer Résumé"
                    disabled={writesDisabled || saving}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>

                <label className="space-y-1 text-xs font-medium">
                  <span>Format Preference</span>
                  <select
                    value={formatPreference}
                    onChange={(event) => setFormatPreference(event.target.value as FormatPreference)}
                    disabled={writesDisabled || saving}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="auto">Auto-detect</option>
                    <option value="markdown">Markdown</option>
                    <option value="json">JSON Resume</option>
                    <option value="text">Plain Text</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium">
                <span>Canonical Résumé Source (Markdown, JSON Resume, or Text)</span>
                <textarea
                  rows={14}
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                  disabled={writesDisabled || saving}
                  className="w-full rounded-md border border-border bg-background p-3 font-mono text-xs leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Parsed name: <strong>{parsedPreview?.resume.basics.name || "—"}</strong>
                </span>
                <Button type="button" size="sm" disabled={writesDisabled || saving} onClick={handleSaveDocument}>
                  <Save className="size-3.5" />
                  {saving ? "Saving…" : "Save to Cloud"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Import from Local Folio Drafts</DialogTitle>
          <DialogDescription>
            Reads résumé drafts saved in this browser&apos;s IndexedDB workspace and copies them into Neon Postgres.
          </DialogDescription>

          {localError ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">{localError}</p>
          ) : null}

          {loadingLocal ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Reading local IndexedDB drafts…</p>
          ) : localDrafts.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No local Folio drafts found in this browser.
            </p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto">
              {localDrafts.map((draft) => {
                const checked = selectedLocalIds.has(draft.id);
                return (
                  <li key={draft.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2 text-xs hover:bg-muted/40">
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLocalDraft(draft.id)}
                        />
                        <span className="font-medium">{documentLabel(draft)}</span>
                      </span>
                      {(() => {
                        const formatted = formatSemanticDate(draft.updatedAt);
                        return formatted ? (
                          <time dateTime={formatted.iso} className="text-muted-foreground">
                            {formatted.text}
                          </time>
                        ) : null;
                      })()}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={writesDisabled || importingLocal || selectedLocalIds.size === 0}
              onClick={handleImportSelectedDrafts}
            >
              {importingLocal ? "Importing…" : `Import Selected (${selectedLocalIds.size})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(open) => {
          if (!open) setDeleteTargetId(null);
        }}
      >
        {deleteTargetId ? (
          <AlertDialogContent>
            <AlertDialogTitle>Delete cloud résumé?</AlertDialogTitle>
            <AlertDialogDescription>Delete this cloud résumé document? This cannot be undone.</AlertDialogDescription>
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
                    const targetId = deleteTargetId;
                    setDeleteTargetId(null);
                    void handleDeleteDocument(targetId);
                  }}
                >
                  Delete
                </Button>
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </section>
  );
}
