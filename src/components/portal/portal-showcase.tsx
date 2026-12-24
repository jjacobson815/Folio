"use client";

import { Lock, Printer, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PortfolioView } from "@/components/portfolio/portfolio-view";
import { scrollToSection } from "@/components/portfolio/primitives";
import type { PublishedShowcaseData } from "@/lib/portal/types";
import { THEME_IDS, THEMES, type ThemeId } from "@/lib/themes";
import { cn, initialsOf } from "@/lib/utils";
import { parseResume } from "@/parser";
import { ProjectsGrid } from "./projects-grid";

export function PortalShowcase({ data }: { data: PublishedShowcaseData }) {
  const [themeId, setThemeId] = useState<ThemeId>(data.settings.defaultTheme);
  const parsed = useMemo(() => parseResume(data.resumeSource), [data.resumeSource]);
  const { resume, stats } = parsed;

  const hasAbout = resume.basics.summary.length > 1;
  const hasProjects = data.projects.length > 0 || resume.projects.length > 0;
  const hasCredentials =
    resume.education.length + resume.certifications.length + resume.awards.length + resume.languages.length > 0;
  const projectsIndex = (resume.basics.summary.length > 1 ? 1 : 0) + (resume.experience.length > 0 ? 1 : 0) + 1;

  const navItems = [
    hasAbout ? { id: "about", label: "About" } : null,
    resume.experience.length ? { id: "experience", label: "Experience" } : null,
    hasProjects ? { id: "projects", label: "Projects" } : null,
    resume.skills.length ? { id: "skills", label: "Stack" } : null,
    hasCredentials ? { id: "credentials", label: resume.education.length ? "Education" : "Credentials" } : null,
  ].filter((item): item is { id: string; label: string } => item !== null);

  const displayName = data.settings.heroHeadline.trim() || resume.basics.name || "Portfolio";
  const { sectionNav, themeSwitcher, printButton, tryFolio, hubLink } = data.settings.headerVisibility;
  const hasHeaderActions = themeSwitcher || printButton || tryFolio || hubLink;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md print:hidden">
        <nav aria-label="Portal navigation" className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <a
            href="#pf-top"
            onClick={(event) => scrollToSection(event, "pf-top")}
            className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight"
          >
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-violet-500 to-cyan-400 text-xs font-bold text-white shadow-sm shadow-violet-500/20"
            >
              {initialsOf(displayName)}
            </span>
            <span className="hidden truncate text-sm sm:block">{displayName}</span>
          </a>

          {sectionNav && navItems.length > 0 ? (
            <ul className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#pf-${item.id}`}
                    onClick={(event) => scrollToSection(event, `pf-${item.id}`)}
                    className="rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}

          {hasHeaderActions ? (
            <div className="ml-auto flex min-w-0 items-center gap-2">
              {themeSwitcher ? (
                <div
                  role="group"
                  aria-label="Portfolio theme"
                  className="flex max-w-[52vw] items-center overflow-x-auto rounded-lg border border-border/70 bg-muted/40 p-0.5 scrollbar-thin sm:max-w-none"
                >
                  {THEME_IDS.map((id) => {
                    const active = themeId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setThemeId(id)}
                        className={cn(
                          "shrink-0 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                          active
                            ? "bg-background text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {THEMES[id].shortName}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {printButton ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print or save résumé as PDF"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border/70 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Printer aria-hidden="true" className="size-3.5" />
                  <span className="hidden sm:inline">Print / PDF</span>
                </button>
              ) : null}

              {tryFolio ? (
                <Link
                  href="/demos/folio"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Sparkles aria-hidden="true" className="size-3.5" />
                  <span className="whitespace-nowrap">Try Folio</span>
                </Link>
              ) : null}

              {hubLink ? (
                <Link
                  href="/hub"
                  aria-label="Private hub"
                  title="Private hub"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Lock aria-hidden="true" className="size-3.5" />
                </Link>
              ) : null}
            </div>
          ) : null}
        </nav>
      </header>

      <PortfolioView
        resume={resume}
        stats={stats}
        themeId={themeId}
        fontStyle={data.settings.fontStyle}
        hideNav
        heroOverride={{
          headline: data.settings.heroHeadline,
          subheadline: data.settings.heroSubheadline,
        }}
        projectsSlot={data.projects.length > 0 ? <ProjectsGrid projects={data.projects} index={projectsIndex} /> : undefined}
      />
    </div>
  );
}
