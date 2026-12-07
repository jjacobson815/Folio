"use client";

import { ArrowUpRight, Play } from "lucide-react";
import Link from "next/link";
import { ProfileIcon } from "@/components/icons/profile-icon";
import { ExternalLink, Reveal, Section, Tag } from "@/components/portfolio/primitives";
import { usePortfolioTheme } from "@/components/portfolio/theme-context";
import type { PortalProject, ProjectStatus } from "@/lib/portal/types";
import { isSafeHttpUrl } from "@/lib/portal/validation";
import { cn } from "@/lib/utils";

const STATUS_LABELS: Record<ProjectStatus, string> = {
  live: "Live",
  beta: "Beta",
  wip: "WIP",
  archived: "Archived",
};

function StatusPill({ status, brutal, glass }: { status: ProjectStatus; brutal: boolean; glass: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
        brutal && "border-2 border-pf-border bg-pf-accent font-pf-label font-bold text-pf-accent-fg",
        glass && "rounded-full border border-white/15 bg-white/[0.06] text-pf-accent",
        !brutal && !glass && "rounded-full border border-pf-border text-pf-muted",
      )}
    >
      {status === "live" ? (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
      ) : null}
      {STATUS_LABELS[status]}
    </span>
  );
}

export function ProjectsGrid({ projects, index = 3 }: { projects: PortalProject[]; index?: number }) {
  const theme = usePortfolioTheme();
  const brutal = theme.id === "brutalist";
  const glass = theme.id === "glass";
  const featureFirst = projects.length >= 3 && projects.length % 2 === 1;

  return (
    <Section id="projects" index={index} title={brutal ? "Projects" : "Selected work"}>
      <div className="grid gap-6 @2xl:grid-cols-2">
        {projects.map((project, position) => {
          const demoHref = project.demoUrl === "/demos/folio" ? "/demos/folio" : `/demos/${project.slug}`;
          const hasRepo = isSafeHttpUrl(project.repoUrl);

          return (
            <Reveal
              as="article"
              key={project.id}
              delay={position * 70}
              className={cn(
                "group relative flex flex-col overflow-hidden pf-surface p-6 @2xl:p-7",
                featureFirst && position === 0 && "@2xl:col-span-2",
                brutal
                  ? "transition-[translate,box-shadow,opacity] hover:-translate-x-1 hover:-translate-y-1 hover:shadow-pf-hover"
                  : glass
                    ? "transition-[translate,box-shadow,border-color,opacity] duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-pf-hover"
                    : "transition-[border-color,opacity] duration-300 hover:border-pf-fg/40",
              )}
            >
              {glass ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-[radial-gradient(circle,rgb(167_139_250/0.35),transparent_65%)] opacity-40 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                />
              ) : null}

              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <StatusPill status={project.status} brutal={brutal} glass={glass} />
                  {project.featured ? (
                    <span className="pf-label text-[11px] text-pf-muted">Featured</span>
                  ) : null}
                </div>
                <span className="pf-label text-pf-muted">{String(position + 1).padStart(2, "0")}</span>
              </div>

              <h3
                className={cn(
                  "relative mt-5",
                  brutal
                    ? "font-pf-display text-2xl font-bold uppercase tracking-tight @3xl:text-3xl"
                    : glass
                      ? "text-xl font-semibold tracking-tight"
                      : "font-pf-display text-2xl leading-tight @3xl:text-3xl",
                )}
              >
                {project.title}
              </h3>

              {project.tagline ? (
                <p className="relative mt-2 text-sm font-medium text-pf-fg/90 text-pretty">{project.tagline}</p>
              ) : null}

              {project.description ? (
                <p className="relative mt-3 leading-relaxed text-pf-muted text-pretty">{project.description}</p>
              ) : null}

              <div className="relative mt-auto flex flex-col gap-5 pt-6">
                {project.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={demoHref}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 px-3.5 text-xs font-semibold transition-colors",
                      brutal && "border-2 border-pf-border bg-pf-fg font-pf-label uppercase text-pf-accent hover:bg-pf-accent hover:text-pf-accent-fg",
                      glass && "rounded-full bg-linear-to-r from-violet-400 to-cyan-400 text-[#0b0718] hover:opacity-90",
                      !brutal && !glass && "rounded-full bg-pf-fg text-pf-bg hover:opacity-85",
                    )}
                  >
                    <Play aria-hidden="true" className="size-3.5" />
                    <span>Launch Demo</span>
                  </Link>

                  {hasRepo ? (
                    <ExternalLink
                      href={project.repoUrl}
                      ariaLabel={`${project.title} source repository`}
                      className={cn(
                        "inline-flex h-9 items-center gap-2 px-3 text-xs font-semibold transition-colors",
                        brutal && "border-2 border-pf-border bg-pf-card font-pf-label uppercase hover:bg-pf-fg hover:text-pf-accent",
                        glass && "rounded-full border border-white/10 bg-white/[0.04] text-pf-fg/80 hover:bg-white/[0.1] hover:text-white",
                        !brutal && !glass && "rounded-full border border-pf-border text-pf-fg hover:bg-pf-fg/5",
                      )}
                    >
                      <ProfileIcon network="github" className="size-3.5" />
                      <span>Source</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </ExternalLink>
                  ) : null}
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
