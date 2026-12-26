"use client";

import { BookOpen, ChevronDown, Eraser, FileJson, FileText, GraduationCap, Hash, LoaderCircle, Stethoscope, Upload, Wrench } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SAMPLES, type SampleId } from "@/lib/samples";
import type { FormatPreference, ParseResult, SourceFormat } from "@/parser";
import { ACCEPTED_FILE_TYPES } from "@/store/import-action";
import { cn } from "@/lib/utils";
import { usePortfolioStore } from "@/store/portfolio-store";
import type { PendingText } from "@/store/use-resume-document";
import { DocumentMenu } from "./document-menu";

export const FORMAT_LABELS: Record<SourceFormat, string> = { json: "JSON", markdown: "Markdown", text: "Plain text" };

const FORMAT_OPTIONS: ReadonlyArray<{ value: FormatPreference; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "markdown", label: "MD" },
  { value: "json", label: "JSON" },
  { value: "text", label: "Text" },
];

const SAMPLE_ICONS: Record<SampleId, typeof Hash> = { markdown: Hash, json: FileJson, text: FileText, nurse: Stethoscope, trades: Wrench, academic: GraduationCap };

export function EditorToolbar({ result, pending = null, nameIsStale = false, onImport, isImporting }: { result: ParseResult; pending?: PendingText; nameIsStale?: boolean; onImport: (file: File) => void; isImporting: boolean }) {
  const formatPreference = usePortfolioStore((state) => state.formatPreference);
  const setFormatPreference = usePortfolioStore((state) => state.setFormatPreference);
  const loadSample = usePortfolioStore((state) => state.loadSample);
  const clearSource = usePortfolioStore((state) => state.clearSource);
  const characters = usePortfolioStore((state) => state.source.length);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Only below the side-by-side layout; wide screens always show the row.
  const [moreOpen, setMoreOpen] = useState(false);

  const detected = result.isEmpty || pending ? null : result.detected;

  return (
    <div className="shrink-0 border-b bg-background/60 print:hidden">
      <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 sm:px-4">
        <h2 className="sr-only">Résumé source</h2>
        <div className="flex min-w-0 items-center gap-2">
          <DocumentMenu nameIsStale={nameIsStale} />
          {detected ? (
            <Tooltip content={`Auto-detected with ${Math.round(detected.confidence * 100)}% confidence`}>
              <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-brand/10 px-2 text-[0.6875rem] font-medium text-foreground">
                {FORMAT_LABELS[detected.format]}
                {/* The tooltip alone is out of reach of keyboard and screen reader users. */}
                <span className="sr-only">{`, auto-detected with ${Math.round(detected.confidence * 100)}% confidence`}</span>
              </span>
            </Tooltip>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 max-lg:max-w-full max-lg:flex-wrap max-lg:justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" aria-label="Example" className="h-8 gap-1 px-2 text-xs">
                <BookOpen aria-hidden="true" className="size-3.5 shrink-0" />
                <span>Example</span>
                <ChevronDown aria-hidden="true" className="size-3 shrink-0 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Load an example résumé (undoable)</DropdownMenuLabel>
              {SAMPLES.map((sample) => {
                const Icon = SAMPLE_ICONS[sample.id];
                return (
                  <DropdownMenuItem key={sample.id} onSelect={() => loadSample(sample.id)}>
                    <Icon aria-hidden="true" />
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium">{sample.label}</span>
                      <span className="truncate text-xs text-muted-foreground">{sample.description}</span>
                    </div>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          <input
            ref={fileInputRef}
            id="resume-file"
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImport(file);
              event.target.value = "";
            }}
          />
          <Tooltip content="Import .md, .txt, .json, .pdf or .docx (or drag & drop)">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              aria-label="Import file"
              className="h-8 gap-1 px-2 text-xs"
            >
              {isImporting ? (
                <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
              ) : (
                <Upload aria-hidden="true" className="size-3.5 shrink-0" />
              )}
              <span>Import</span>
            </Button>
          </Tooltip>
          <Tooltip content="Clear editor (undoable)">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSource}
              disabled={!characters}
              aria-label="Clear editor"
              className="h-8 gap-1 px-2 text-xs"
            >
              <Eraser aria-hidden="true" className="size-3.5 shrink-0" />
              <span>Clear</span>
            </Button>
          </Tooltip>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            aria-controls="editor-more-options"
            className="h-8 gap-1 px-2 text-xs lg:hidden"
          >
            <span>More options</span>
            <ChevronDown aria-hidden="true" className={cn("size-3 shrink-0 opacity-60 transition-transform motion-reduce:transition-none", moreOpen && "rotate-180")} />
          </Button>
        </div>
      </div>

      <div id="editor-more-options" className={cn("min-h-10 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1 sm:px-4 lg:flex", moreOpen ? "flex" : "hidden")}>
        <ToggleGroup
          type="single"
          value={formatPreference}
          onValueChange={(value) => value && setFormatPreference(value as FormatPreference)}
          aria-label="Input format"
          className="max-w-full flex-wrap"
        >
          {FORMAT_OPTIONS.map((option) => (
            <ToggleGroupItem key={option.value} value={option.value} className="h-6 px-2 text-[0.6875rem]">
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="ml-auto font-mono text-[0.6875rem] tabular-nums whitespace-nowrap text-muted-foreground">{characters.toLocaleString()} chars</span>
      </div>
    </div>
  );
}
