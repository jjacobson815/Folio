import { ArrowRight, Database, FolderKanban, KeyRound, Layers, Workflow } from "lucide-react";
import Link from "next/link";
import { requireOwnerPageSession } from "@/lib/server/auth-guard";
import { parseAllowedRepos } from "@/lib/server/github";
import { getPublishedShowcaseData } from "@/lib/server/showcase-data";

export const dynamic = "force-dynamic";

export default async function HubOverviewPage() {
  const owner = await requireOwnerPageSession();
  const showcase = await getPublishedShowcaseData();
  const allowedRepos = parseAllowedRepos(process.env.GITHUB_ALLOWED_REPOS);
  const workflowsConfigured = Boolean(process.env.GITHUB_WORKFLOW_TOKEN?.trim()) && allowedRepos.length > 0;

  const sourceLabel = showcase.source === "database" ? "Database" : "Fallback";

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Private Control Plane</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back{owner.name ? `, ${owner.name}` : ""}
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor your published portfolio state and jump directly into CMS, workflow dispatch, and private vault tools.
        </p>
      </div>

      <section aria-label="Showcase status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border/80 bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Public Showcase Source</span>
            <Database className="size-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{sourceLabel}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {showcase.source === "database"
              ? "Serving live published showcase records from Postgres."
              : "Serving built-in fallback showcase seed until database sync is connected."}
          </p>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Published Projects</span>
            <Layers className="size-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{showcase.projects.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Active showcase entries rendered on the public landing page.
          </p>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Active Showcase Theme</span>
            <FolderKanban className="size-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight capitalize">{showcase.settings.defaultTheme}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Default theme applied to visitors on the public showcase route.
          </p>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Allowlisted Repos</span>
            <Workflow className="size-4" />
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{allowedRepos.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {workflowsConfigured
              ? "GitHub Actions dispatch and run telemetry active."
              : "Configure GITHUB_WORKFLOW_TOKEN & GITHUB_ALLOWED_REPOS to enable dispatch."}
          </p>
        </div>
      </section>

      <section aria-label="Hub modules" className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight">Hub Modules</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link
            href="/hub/projects"
            className="group rounded-xl border border-border/80 bg-card p-5 transition-colors hover:border-foreground/30 hover:bg-muted/30"
          >
            <div className="flex items-center justify-between">
              <FolderKanban className="size-5 text-muted-foreground group-hover:text-foreground" />
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold">Projects CMS</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Manage published projects, demo modes, ordering, and public showcase settings.
            </p>
          </Link>

          <Link
            href="/hub/workflows"
            className="group rounded-xl border border-border/80 bg-card p-5 transition-colors hover:border-foreground/30 hover:bg-muted/30"
          >
            <div className="flex items-center justify-between">
              <Workflow className="size-5 text-muted-foreground group-hover:text-foreground" />
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Workflows</h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {allowedRepos.length} {allowedRepos.length === 1 ? "repo" : "repos"}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Trigger allowlisted GitHub Actions workflows and inspect recent run statuses.
            </p>
          </Link>

          <Link
            href="/hub/vault"
            className="group rounded-xl border border-border/80 bg-card p-5 transition-colors hover:border-foreground/30 hover:bg-muted/30"
          >
            <div className="flex items-center justify-between">
              <KeyRound className="size-5 text-muted-foreground group-hover:text-foreground" />
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold">Private Vault</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Quick-launch bookmarked cloud consoles, homelab dashboards, and internal tools.
            </p>
          </Link>
        </div>
      </section>
    </div>
  );
}
