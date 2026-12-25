"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { addJob, emptyJob } from "@/parser/add-job";
import { moveJobToExtra, rewriteJob, type JobEdit, type JobEditResult, type JobFields } from "@/parser/job-edit";
import { usePortfolioStore } from "@/store/portfolio-store";
import type { FormatPreference } from "@/parser";

export interface Snapshot {
  source: string;
  preference: FormatPreference;
  documentId: string | null;
}
export interface OpenJob extends Snapshot { edit: JobEdit | null; trigger: HTMLElement }
export interface JobUndo extends Snapshot { after: string; focusUndo?: boolean }

export type EditJobControl = (index: number) => ReactNode;

/** A structured edit remains undoable after later typing, but only in its own document and format. */
export function structuredUndoMode(undo: JobUndo | null, documentId: string | null, preference: FormatPreference,
  parsedSource: string, isStale: boolean, confirmedSource: string | null): "hidden" | "undo" | "confirm" {
  if (!undo || isStale || undo.documentId !== documentId || undo.preference !== preference || parsedSource === undo.source) return "hidden";
  return parsedSource !== undo.after && confirmedSource === parsedSource ? "confirm" : "undo";
}

export function matchesDocument(snapshot: Snapshot, source = snapshot.source) {
  const state = usePortfolioStore.getState();
  return state.source === source && state.activeDocumentId === snapshot.documentId && state.formatPreference === snapshot.preference;
}

/** Newlines represent separate bullets; literal +, C++ and punctuation inside text stay untouched. */
export function splitPastedBullets(raw: string): string[] {
  return raw.split(/\r\n|\r|\n/)
    .map(line => line.replace(/^\s*(?:[-*•▪◦‣–—]|\d+[.)])(?:\s+|$)/, "").trim())
    .filter(Boolean);
}
export function mergePastedBullets(before: string, after: string, parts: string[]): string[] {
  if (!parts.length) return [before + after];
  const result = [...parts];
  result[0] = before + result[0];
  result[result.length - 1] = result[result.length - 1] + after;
  return result;
}

const inputClass = "min-w-0 w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const fields = [["role", "Job title"], ["company", "Employer"], ["location", "Location"], ["start", "Start date"], ["end", "End date"]] as const;

interface JobPaintScheduler {
  frame: (callback: FrameRequestCallback) => number;
  cancelFrame: (id: number) => void;
  defer: (callback: () => void) => number;
  cancelDeferred: (id: number) => void;
}

/** Let the dialog paint before starting the independent reclassification check. */
export function afterJobDialogPaint(callback: () => void, scheduler: JobPaintScheduler = {
  frame: callback => window.requestAnimationFrame(callback),
  cancelFrame: id => window.cancelAnimationFrame(id),
  defer: callback => window.setTimeout(callback, 0),
  cancelDeferred: id => window.clearTimeout(id),
}): () => void {
  let active = true;
  let first: number | undefined;
  let second: number | undefined;
  let deferred: number | undefined;
  first = scheduler.frame(() => {
    if (!active) return;
    second = scheduler.frame(() => {
      if (!active) return;
      deferred = scheduler.defer(() => {
        if (active) callback();
      });
    });
  });
  return () => {
    active = false;
    if (first !== undefined) scheduler.cancelFrame(first);
    if (second !== undefined) scheduler.cancelFrame(second);
    if (deferred !== undefined) scheduler.cancelDeferred(deferred);
  };
}

export function JobEditor({ session, onClose, onSaved }: { session: OpenJob; onClose: () => void; onSaved: (undo: JobUndo) => void }) {
  const [draft, setDraft] = useState<JobFields>(session.edit?.fields ?? emptyJob());
  const [error, setError] = useState("");
  const [bullets, setBullets] = useState(() => draft.highlights.map((text, id) => ({ id, text })));
  const nextId = useRef(bullets.length);
  const movedToExtra = useRef(false);
  const [moveCheck, setMoveCheck] = useState<{ session: OpenJob; result: JobEditResult } | null>(null);
  useEffect(() => {
    if (!session.edit) return;
    const index = session.edit.index;
    return afterJobDialogPaint(() => {
      const start = performance.now();
      const result = matchesDocument(session)
        ? moveJobToExtra(session.source, session.preference, index)
        : { ok: false as const, reason: "The résumé changed while this form was open. Close it and open the job again." };
      performance.measure("d117-reclassification", { start, end: performance.now() });
      setMoveCheck({ session, result });
    });
  }, [session]);
  const reclassification = moveCheck?.session === session ? moveCheck.result : null;
  const dirty = Boolean(session.edit && JSON.stringify({...draft, highlights:bullets.map(b=>b.text)}) !== JSON.stringify(session.edit.fields));
  function move(index: number, offset: number) {
    setBullets(previous => {
      const next = [...previous];
      [next[index], next[index + offset]] = [next[index + offset]!, next[index]!];
      return next;
    });
  }
  function handleBulletPaste(event: ClipboardEvent<HTMLTextAreaElement>, bulletId: number) {
    const raw = event.clipboardData.getData("text/plain");
    if (!/[\r\n]/.test(raw)) return;
    const parts = splitPastedBullets(raw);
    if (parts.length < 2) return;
    const field = event.currentTarget;
    const merged = mergePastedBullets(field.value.slice(0, field.selectionStart), field.value.slice(field.selectionEnd), parts);
    event.preventDefault();
    const inserted = merged.slice(1).map(text => ({ id: nextId.current++, text }));
    setBullets(old => {
      const index = old.findIndex(b => b.id === bulletId);
      return index < 0 ? old : [...old.slice(0, index), { id: bulletId, text: merged[0]! }, ...inserted, ...old.slice(index + 1)];
    });
  }
  function save() {
    if (!matchesDocument(session)) {
      setError("The résumé changed while this form was open. Close it and open the job again.");
      return;
    }
    const fields = { ...draft, highlights: bullets.map(b => b.text) };
    const result = session.edit ? rewriteJob(session.source, session.preference, session.edit.index, fields) : addJob(session.source, session.preference, fields);
    if (!result.ok) { setError(result.reason); return; }
    if (result.source !== session.source) {
      const { source, documentId, preference } = session;
      usePortfolioStore.getState().setSource(result.source);
      onSaved({ source, documentId, preference, after: result.source });
    }
    onClose();
  }
  function notAJob() {
    if (!reclassification?.ok || dirty || !matchesDocument(session)) {
      setError("The résumé or form changed. Save or close it and open the job again.");
      return;
    }
    const {source, documentId, preference} = session;
    movedToExtra.current = true;
    usePortfolioStore.getState().setSource(reclassification.source);
    onSaved({source, documentId, preference, after:reclassification.source, focusUndo:true});
    onClose();
  }
  const present = /^(present|current(?:ly)?|now|today|ongoing|to date|till date|date)$/i.test(draft.end);
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="flex max-w-lg max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 print:hidden"
        onCloseAutoFocus={e => { e.preventDefault(); if (!movedToExtra.current) session.trigger.focus(); }}>
        <div className="shrink-0 space-y-2 p-5">
          <DialogTitle>{session.edit ? "Edit this job" : "Add a job"}</DialogTitle>
          <DialogDescription>Correct the information in your résumé. Other jobs and sections stay the same.</DialogDescription>
        </div>
        <form className="flex min-h-0 min-w-0 flex-col" onSubmit={e => { e.preventDefault(); save(); }}>
          <div className="grid min-h-0 min-w-0 gap-3 overflow-y-auto overscroll-contain px-5 pb-4">
          {fields.map(([key, label]) => (
            <label key={key} className="grid gap-1 text-sm font-medium">
              {label}
              <input className={inputClass} value={draft[key]} disabled={key === "end" && present}
                placeholder={key === "start" || key === "end" ? "e.g. Jan 2020" : undefined}
                onChange={e => setDraft(old => ({ ...old, [key]: e.target.value }))} />
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={present} onChange={e => setDraft(old => ({ ...old, end: e.target.checked ? "Present" : "" }))} />
            I still work here (Present)
          </label>
          <fieldset className="min-w-0 space-y-3">
            <legend className="text-sm font-semibold">Bullet points</legend>
            {bullets.map((bullet, index) => (
              <div key={bullet.id} className="min-w-0 rounded-md border p-2">
                <label className="grid gap-1 text-xs font-medium">
                  Bullet {index + 1}
                  <textarea rows={2} className={inputClass} value={bullet.text} onPaste={event => handleBulletPaste(event, bullet.id)}
                    onChange={e => setBullets(old => old.map(b => b.id === bullet.id ? { ...b, text: e.target.value.replace(/[\r\n]+/g, " ") } : b))} />
                </label>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" type="button" aria-label={"Move bullet " + (index + 1) + " up"} disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
                  <Button size="sm" variant="outline" type="button" aria-label={"Move bullet " + (index + 1) + " down"} disabled={index === bullets.length - 1} onClick={() => move(index, 1)}>Move down</Button>
                  <Button size="sm" variant="ghost" type="button" aria-label={"Remove bullet " + (index + 1)} onClick={() => setBullets(old => old.filter(b => b.id !== bullet.id))}>Remove</Button>
                </div>
              </div>
            ))}
            <Button variant="outline" type="button" onClick={() => { const id = nextId.current++; setBullets(old => [...old, { id, text: "" }]); }}>Add bullet</Button>
          </fieldset>
          {session.edit && reclassification && !reclassification.ok ? <p className="text-sm text-muted-foreground">{reclassification.reason}</p> : null}
          {dirty && reclassification?.ok ? <p className="text-sm text-muted-foreground">Save your field edits before moving the original lines to Additional information.</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          </div>
          <div className="shrink-0 flex flex-wrap justify-end gap-2 border-t bg-popover p-4">
            {session.edit && !reclassification ? <Button variant="outline" type="button" disabled aria-busy="true">Checking job…</Button> : null}
            {reclassification?.ok ? <Button variant="outline" type="button" disabled={dirty} onClick={notAJob}>This isn&apos;t a job</Button> : null}
            <Button variant="outline" type="button" onClick={onClose}>Cancel</Button>
            <Button variant="brand" type="submit">Save job</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
