import { SAMPLES } from "@/lib/samples";
import type { PublishedShowcaseData } from "./types";

const SEED_TIMESTAMP = 1733529600000;

export const FALLBACK_SHOWCASE_DATA: PublishedShowcaseData = {
  source: "fallback",
  settings: {
    publishedDocumentId: null,
    defaultTheme: "minimal",
    heroHeadline: "",
    heroSubheadline: "",
    updatedAt: SEED_TIMESTAMP,
  },
  resumeSource: SAMPLES.find((s) => s.id === "markdown")!.source,
  projects: [
    {
      id: "seed-folio",
      slug: "folio",
      title: "Folio",
      tagline: "Live résumé-to-portfolio builder with instant theme switching",
      description:
        "Deterministic résumé parser and interactive portfolio workspace turning Markdown, JSON Resume, and plain text into themed, print-ready sites.",
      demoMode: "internal",
      demoUrl: "/demos/folio",
      repoUrl: "https://github.com/jjacobson815/Folio",
      tags: ["Next.js", "TypeScript", "Tailwind CSS", "Zustand"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 0,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "seed-nebula",
      slug: "nebula-whiteboard",
      title: "Nebula",
      tagline: "Real-time collaborative whiteboard built on CRDTs",
      description:
        "Synchronizes 50+ concurrent cursors and vector strokes with Yjs and WebRTC, falling back seamlessly to a WebSocket relay.",
      demoMode: "external",
      demoUrl: "https://nebula.okafor.example",
      repoUrl: "https://github.com/mayaokafor/nebula",
      tags: ["TypeScript", "Yjs", "WebRTC", "Canvas"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 1,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "seed-perf-budget-action",
      slug: "perf-budget-action",
      title: "perf-budget-action",
      tagline: "GitHub Action gating pull requests on Core Web Vitals budgets",
      description:
        "Automated CI performance guard that profiles pull request previews and blocks regressions before they ship to production.",
      demoMode: "external",
      demoUrl: "https://github.com/mayaokafor/perf-budget-action",
      repoUrl: "https://github.com/mayaokafor/perf-budget-action",
      tags: ["GitHub Actions", "Vitest", "Core Web Vitals"],
      status: "beta",
      featured: false,
      published: true,
      sortOrder: 2,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
  ],
};
