"use client";

import { BookOpen, ChevronDown, Eraser, FileJson, FileText, GraduationCap, Hash, LoaderCircle, Stethoscope, Upload, Wrench } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SAMPLES, type SampleId } from "@/lib/samples";
import type { FormatPreference, ParseResult, SourceFormat } from "@/parser";
import { ACCEPTED_FILE_TYPES } from "@/store/import-action";
import { usePortfolioStore } from "@/store/portfolio-store";
import { DocumentMenu } from "./document-menu";

export const FORMAT_LABELS: Record<SourceFormat, string> = { json: "JSON", markdown: "Markdown", text: "Plain text" };

const FORMAT_OPTIONS: ReadonlyArray<{ value: FormatPreference; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "markdown", label: "MD" },
  { value: "json", label: "JSON" },
  { value: "text", label: "Text" },
];

const SAMPLE_ICONS: Record<SampleId, typeof Hash> = { markdown: Hash, json: FileJson, text: FileText, nurse: Stethoscope, trades: Wrench, academic: GraduationCap };

export function EditorToolbar({ result, onImport, isImporting }: { result: ParseResult; onImport: (file: File) => void; isImporting: boolean }) {
  const formatPreference = usePortfolioStore((state) => state.formatPreference);
  const setFormatPreference = usePortfolioStore((state) => state.setFormatPreference);
  const loadSample = usePortfolioStore((state) => state.loadSample);
  const clearSource = usePortfolioStore((state) => state.clearSource);
  const characters = usePortfolioStore((state) => state.source.length);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const detected = result.isEmpty ? null : result.detected;

  return (
    <div className="shrink-0 border-b bg-background/60 print:hidden">
      <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 sm:px-4">
        <h2 className="sr-only">Résumé source</h2>
        <div className="flex min-w-0 items-center gap-2">
          <DocumentMenu />
          {detected ? (
            <Tooltip content={`Auto-detected with ${Math.round(detected.confidence * 100)}% confidence`}>
              <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-brand/10 px-2 text-[0.6875rem] font-medium text-foreground">
                {FORMAT_LABELS[detected.format]}
              </span>
            </Tooltip>
          ) : null}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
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
                <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin" />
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
        </div>
      </div>

      <div className="flex h-10 items-center gap-3 px-3 sm:px-4">
        <ToggleGroup
          type="single"
          value={formatPreference}
          onValueChange={(value) => value && setFormatPreference(value as FormatPreference)}
          aria-label="Input format"
        >
          {FORMAT_OPTIONS.map((option) => (
            <ToggleGroupItem key={option.value} value={option.value} className="h-6 px-2 text-[0.6875rem]">
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="ml-auto font-mono text-[0.6875rem] tabular-nums text-muted-foreground">{characters.toLocaleString()} chars</span>
      </div>
    </div>
  );
}
