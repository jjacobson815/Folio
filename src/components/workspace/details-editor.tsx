"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { rewriteDetails, type DetailsFields } from "@/parser/details-edit";
import { usePortfolioStore } from "@/store/portfolio-store";
import { matchesDocument, type JobUndo, type Snapshot } from "./job-editor";

export interface OpenDetails extends Snapshot { fields: DetailsFields; trigger: HTMLElement }
const fields = [["name","Name"], ["headline","Headline"], ["location","Location"], ["email","Email"], ["phone","Phone"], ["website","Website"]] as const;
const inputClass = "min-w-0 w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function DetailsEditor({ session, onClose, onSaved }: { session: OpenDetails; onClose: () => void; onSaved: (undo: JobUndo) => void }) {
  const [draft, setDraft] = useState(session.fields);
  const [error, setError] = useState("");
  function save() {
    if (!matchesDocument(session)) { setError("The résumé changed while this form was open. Close it and try again."); return; }
    const result = rewriteDetails(session.source, session.preference, draft);
    if (!result.ok) { setError(result.reason); return; }
    if (result.source !== session.source) {
      const { source, documentId, preference } = session;
      usePortfolioStore.getState().setSource(result.source);
      onSaved({ source, documentId, preference, after: result.source });
    }
    onClose();
  }
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="flex max-w-lg max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 print:hidden"
        onCloseAutoFocus={e => { e.preventDefault(); session.trigger.focus(); }}>
        <div className="shrink-0 space-y-2 p-5">
          <DialogTitle>Edit your details</DialogTitle>
          <DialogDescription>Update details in the résumé text. Other sections stay the same.</DialogDescription>
        </div>
        <form className="flex min-h-0 min-w-0 flex-col" onSubmit={e => { e.preventDefault(); save(); }}>
          <div className="grid min-h-0 min-w-0 gap-3 overflow-y-auto overscroll-contain px-5 pb-4">
            {fields.map(([key,label]) => <label key={key} className="grid gap-1 text-sm font-medium">{label}
              <input className={inputClass} value={draft[key]} onChange={e => setDraft(old => ({ ...old, [key]: e.target.value }))} />
            </label>)}
            {draft.links.map((link,i) => <label key={i} className="grid gap-1 text-sm font-medium">Profile link {i + 1}
              <input className={inputClass} value={link} onChange={e => setDraft(old => ({ ...old, links: old.links.map((v,j) => i === j ? e.target.value : v) }))} />
            </label>)}
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          </div>
          <div className="shrink-0 flex flex-wrap justify-end gap-2 border-t bg-popover p-4">
            <Button variant="outline" type="button" onClick={onClose}>Cancel</Button>
            <Button variant="brand" type="submit">Save details</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
