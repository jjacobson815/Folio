import { ArrowLeft, ArrowUpRight, ExternalLink as ExternalLinkIcon, Play } from "lucide-react";
import Link from "next/link";
import { ProfileIcon } from "@/components/icons/profile-icon";
import type { PortalProject, ProjectStatus } from "@/lib/portal/types";
import {
  getConfiguredAppOrigins,
  getIframeSandbox,
  isSafeHttpUrl,
  isSafeInternalPath,
} from "@/lib/portal/validation";

const STATUS_LABELS: Record<ProjectStatus, string> = {
  live: "Live",
  beta: "Beta",
  wip: "WIP",
  archived: "Archived",
};

export function DemoViewer({
  project,
  appOrigin,
}: {
  project: PortalProject;
  appOrigin?: string | null;
}) {
  const safeExternalUrl = isSafeHttpUrl(project.demoUrl) ? project.demoUrl : null;
  const safeInternalPath = isSafeInternalPath(project.demoUrl) ? project.demoUrl : null;
  const safeRepoUrl = isSafeHttpUrl(project.repoUrl) ? project.repoUrl : null;
  const appOrigins = [...(appOrigin ? [appOrigin] : []), ...getConfiguredAppOrigins()];

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            <span>Back to Portal</span>
          </Link>

          <div className="flex items-center gap-2">
            {safeRepoUrl ? (
              <a
                href={safeRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border/70 px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ProfileIcon network="github" className="size-3.5" />
                <span>Source</span>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {project.status === "live" ? <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" /> : null}
            {STATUS_LABELS[project.status]}
          </span>
          <span className="text-xs uppercase tracking-wider text-muted-foreground">{project.demoMode}</span>
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{project.title}</h1>
        {project.tagline ? <p className="mt-2 max-w-2xl text-base text-muted-foreground">{project.tagline}</p> : null}
        {project.description ? <p className="mt-4 max-w-3xl text-sm leading-relaxed text-foreground/85">{project.description}</p> : null}

        {project.tags.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {project.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-border/70 bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}

        <section aria-label="Demo viewport" className="mt-8">
          {project.demoMode === "iframe" ? (
            safeExternalUrl ? (
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                <div className="flex items-center justify-between border-b border-border/70 bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                  <span className="truncate">{safeExternalUrl}</span>
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground hover:underline"
                  >
                    <span>Open in new tab</span>
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </a>
                </div>
                <iframe
                  title={`${project.title} interactive demo`}
                  src={safeExternalUrl}
                  sandbox={getIframeSandbox(safeExternalUrl, { appOrigins })}
                  allow=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-[70vh] w-full border-0 bg-background"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                This embedded demo cannot be displayed because its URL is not a valid HTTPS origin.
              </div>
            )
          ) : (
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              <h2 className="text-lg font-semibold tracking-tight">Launch {project.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {project.demoMode === "internal"
                  ? "This interactive demo runs directly inside this portal."
                  : "This demo opens in a new browser tab."}
              </p>
              <div className="mt-5">
                {project.demoMode === "internal" && safeInternalPath ? (
                  <Link
                    href={safeInternalPath}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <Play aria-hidden="true" className="size-4" />
                    <span>Open Interactive Demo</span>
                  </Link>
                ) : safeExternalUrl ? (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <ExternalLinkIcon aria-hidden="true" className="size-4" />
                    <span>Open External Demo</span>
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </a>
                ) : (
                  <p className="text-sm text-muted-foreground">Demo URL is unavailable.</p>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
