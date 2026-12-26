"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { memo, type Ref } from "react";
import type { ParseResult } from "@/parser";
import { ExportMenu, type WebsiteDownloadHandle } from "./export-menu";
import { ThemeSwitcher } from "./theme-switcher";

export const TopBar = memo(function TopBar({ result, websiteDownload }: { result: ParseResult; websiteDownload?: Ref<WebsiteDownloadHandle> }) {
  return (
    <header className="flex h-14 shrink-0 max-lg:h-16 items-center gap-3 border-b bg-background/80 px-3 backdrop-blur sm:px-4 print:hidden">
      <div className="flex shrink-0 items-center gap-2.5 md:min-w-0 md:shrink">
        <Link
          href="/"
          aria-label="Back to portal"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border/70 bg-muted/40 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span className="hidden sm:inline">Portal</span>
        </Link>
        <span
          aria-hidden="true"
          className="hidden size-8 shrink-0 sm:grid place-items-center rounded-lg bg-linear-to-br from-violet-500 to-cyan-400 text-sm font-bold text-white shadow-md shadow-violet-500/25"
        >
          F
        </span>
        <div className="hidden min-w-0 leading-tight lg:block">
          <h1 className="text-sm font-semibold tracking-tight">Folio</h1>
          <p className="truncate text-xs text-muted-foreground">Résumé → portfolio, live</p>
        </div>
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <ThemeSwitcher />
        <ExportMenu result={result} websiteDownload={websiteDownload} />
      </div>
    </header>
  );
});
