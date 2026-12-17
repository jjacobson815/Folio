"use client";

import { Database, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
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
import type { VaultCategory, VaultLink, VaultLinkInput } from "@/lib/portal/types";
import { isSafeHttpUrl, VAULT_CATEGORIES } from "@/lib/portal/validation";

interface VaultManagerProps {
  dbConfigured: boolean;
  dbError?: string | null;
  initialLinks: VaultLink[];
}

interface VaultFormState {
  title: string;
  url: string;
  category: VaultCategory;
  notes: string;
  sortOrder: number;
}

function emptyForm(nextSortOrder: number): VaultFormState {
  return {
    title: "",
    url: "",
    category: "cloud",
    notes: "",
    sortOrder: nextSortOrder,
  };
}

function toFormState(link: VaultLink): VaultFormState {
  return {
    title: link.title,
    url: link.url,
    category: link.category,
    notes: link.notes,
    sortOrder: link.sortOrder,
  };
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

export function VaultManager({ dbConfigured, dbError = null, initialLinks }: VaultManagerProps) {
  const router = useRouter();
  const [links, setLinks] = useState<VaultLink[]>(initialLinks);
  const [deleteTarget, setDeleteTarget] = useState<VaultLink | null>(null);
  const { handleFieldEvent, resetValidity, isFieldInvalid } = useFormValidity();
  const [categoryFilter, setCategoryFilter] = useState<"all" | VaultCategory>("all");
  const [query, setQuery] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VaultFormState>(() => emptyForm(initialLinks.length));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const writesDisabled = !dbConfigured || Boolean(dbError);

  const filteredLinks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return links.filter((link) => {
      if (categoryFilter !== "all" && link.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        link.title.toLowerCase().includes(q) ||
        link.url.toLowerCase().includes(q) ||
        link.notes.toLowerCase().includes(q)
      );
    });
  }, [links, categoryFilter, query]);

  function openCreateModal() {
    const maxSort = links.reduce((max, item) => Math.max(max, item.sortOrder), -1);
    setEditingId(null);
    setForm(emptyForm(maxSort + 1));
    setFormError(null);
    resetValidity();
    setModalOpen(true);
  }

  function openEditModal(link: VaultLink) {
    setEditingId(link.id);
    setForm(toFormState(link));
    setFormError(null);
    resetValidity();
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (writesDisabled) return;
    setSaving(true);
    setFormError(null);

    const payload: VaultLinkInput = {
      title: form.title.trim(),
      url: form.url.trim(),
      category: form.category,
      notes: form.notes.trim(),
      sortOrder: Number.isFinite(form.sortOrder) ? Math.trunc(form.sortOrder) : 0,
    };

    try {
      const url = editingId ? `/api/hub/vault/${encodeURIComponent(editingId)}` : "/api/hub/vault";
      const method = editingId ? "PATCH" : "POST";
      const response = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      const saved = (await response.json()) as VaultLink;
      setLinks((current) => {
        const next = editingId ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved];
        return next.toSorted((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt);
      });
      setModalOpen(false);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to save vault link.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(link: VaultLink) {
    if (writesDisabled) return;
    setBusyId(link.id);
    setListError(null);
    try {
      const response = await fetch(`/api/hub/vault/${encodeURIComponent(link.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      setLinks((current) => current.filter((item) => item.id !== link.id));
      router.refresh();
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Failed to delete vault link.");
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
              Set <code>DATABASE_URL</code> in <code>.env.local</code> and run <code>npx drizzle-kit push</code> to store
              and manage private vault bookmarks.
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", ...VAULT_CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={
                  active
                    ? "rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background capitalize"
                    : "rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground capitalize hover:bg-muted hover:text-foreground"
                }
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter vault links…"
              className="h-9 w-full rounded-md border border-border bg-background pr-3 pl-8 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <Button type="button" size="sm" onClick={openCreateModal} disabled={writesDisabled}>
            <Plus className="size-3.5" />
            Add Link
          </Button>
        </div>
      </div>

      {listError ? <p className="text-xs font-medium text-destructive">{listError}</p> : null}

      {filteredLinks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
          {links.length === 0
            ? "No vault links saved yet. Add cloud consoles, homelab dashboards, or workflow bookmarks."
            : "No vault links match the current filter."}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredLinks.map((link) => {
            const isBusy = busyId === link.id;
            const safeUrl = isSafeHttpUrl(link.url, { allowHttp: true }) ? link.url : null;
            return (
              <div
                key={link.id}
                className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-4 transition-colors hover:border-foreground/30"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                      {link.category}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${link.title}`}
                        disabled={writesDisabled || isBusy}
                        onClick={() => openEditModal(link)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${link.title}`}
                        disabled={writesDisabled || isBusy}
                        onClick={() => setDeleteTarget(link)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block space-y-1"
                    >
                      <div className="flex items-center gap-1.5 text-sm font-semibold group-hover:underline">
                        <span className="truncate">{link.title}</span>
                        <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">{safeUrl}</p>
                    </a>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <span className="truncate">{link.title}</span>
                        <span className="shrink-0 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
                          Unsafe URL
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">
                        Link blocked: unsupported or unsafe URL protocol.
                      </p>
                    </div>
                  )}

                  {link.notes ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">{link.notes}</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogTitle>{editingId ? "Edit Vault Link" : "Add Vault Link"}</DialogTitle>
          <DialogDescription>
            Store private quick-launch bookmarks for cloud consoles, homelab tools, or workflow URLs.
          </DialogDescription>

          <form
            onSubmit={handleSubmit}
            onBlurCapture={handleFieldEvent}
            onChangeCapture={handleFieldEvent}
            onInputCapture={handleFieldEvent}
            onInvalidCapture={handleFieldEvent}
            className="space-y-3"
          >
            {formError ? (
              <p
                id="vault-form-error"
                role="alert"
                className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                {formError}
              </p>
            ) : null}

            <label className="block space-y-1 text-xs font-medium">
              <span>Title *</span>
              <input
                name="title"
                required
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                maxLength={120}
                placeholder="Neon Console"
                aria-invalid={isFieldInvalid("title") || Boolean(formError) ? "true" : "false"}
                aria-describedby={formError ? "vault-form-error" : undefined}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium">
              <span>URL *</span>
              <input
                name="url"
                type="url"
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={form.url}
                onChange={(event) => setForm((prev) => ({ ...prev, url: event.target.value }))}
                maxLength={2000}
                placeholder="https://console.neon.tech"
                aria-invalid={isFieldInvalid("url") || Boolean(formError) ? "true" : "false"}
                aria-describedby={formError ? "vault-form-error" : undefined}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium">
                <span>Category</span>
                <select
                  name="category"
                  value={form.category}
                  onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value as VaultCategory }))}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                >
                  {VAULT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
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

            <label className="block space-y-1 text-xs font-medium">
              <span>Notes</span>
              <textarea
                name="notes"
                rows={3}
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                maxLength={1000}
                placeholder="Optional environment notes or quick context"
                aria-invalid={isFieldInvalid("notes") ? "true" : "false"}
                className="w-full rounded-md border border-border bg-background p-2.5 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving…" : editingId ? "Save Changes" : "Add Link"}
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
            <AlertDialogTitle>Remove vault link?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove &ldquo;{deleteTarget.title}&rdquo; from the private vault?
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
                  Remove
                </Button>
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </div>
  );
}
