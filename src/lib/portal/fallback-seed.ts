import { SAMPLES } from "@/lib/samples";
import type { PublishedShowcaseData } from "./types";

const SEED_TIMESTAMP = 1733529600000;

export const FALLBACK_SHOWCASE_DATA: PublishedShowcaseData = {
  source: "fallback",
  settings: {
    publishedDocumentId: null,
    defaultTheme: "minimal",
    fontStyle: "theme-default",
    headerVisibility: {
      sectionNav: true,
      themeSwitcher: true,
      printButton: true,
      tryFolio: true,
      hubLink: true,
    },
    heroHeadline: "",
    heroSubheadline: "",
    updatedAt: SEED_TIMESTAMP,
  },
  // Kept generic in Git so no personal résumé data is ever committed to the public repository.
  // In production, Neon Postgres serves the published résumé document dynamically.
  resumeSource: SAMPLES.find((s) => s.id === "markdown")!.source,
  projects: [
    {
      id: "seed-folio",
      slug: "folio",
      title: "Folio",
      tagline: "Hosted portfolio portal & interactive résumé-to-portfolio builder",
      description:
        "Deterministic résumé parser, live three-theme showcase (Minimal, Brutalist, Glass), interactive sandbox editor, Auth.js v5 single-owner hub, Neon Postgres CMS, and GitHub Actions remote workflow console.",
      demoMode: "internal",
      demoUrl: "/demos/folio",
      repoUrl: "https://github.com/jjacobson815/Folio",
      tags: ["Next.js 16", "React 19", "TypeScript", "Neon Postgres", "Drizzle ORM"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 0,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "seed-pob-qt",
      slug: "path-of-building-qt",
      title: "Path of Building (Qt6 / QML Port)",
      tagline: "Native C++/Qt6 GPU desktop port embedding the LuaJIT (GC64) calc engine",
      description:
        "Replaces the legacy SimpleGraphic runtime with a modern C++/Qt6/QML host and GPU scene-graph passive tree renderer while running the unchanged LuaJIT calculation engine. Verified with 297/297 passing Qt6::QuickTest UI suites and Windows installer/portable releases.",
      demoMode: "external",
      demoUrl: "https://github.com/jjacobson815/PathOfBuilding/releases/tag/v2.68.1-qt.2",
      repoUrl: "https://github.com/jjacobson815/PathOfBuilding",
      tags: ["C++", "Qt6 / QML", "LuaJIT", "GPU Scene Graph", "QuickTest"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 1,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "seed-accretion",
      slug: "accretion",
      title: "Accretion (Devour the Game)",
      tagline: "Godot 4 (.NET / C#) action-roguelite with a decoupled deterministic simulation core",
      description:
        "Separates an engine-agnostic C#/.NET 8 simulation core (Accretion.Core) from a welded 4x2 chunked SDF isometric stadium renderer and pooled entity rigs, verified via automated headless 600-tick smoke tests and visual capture pipelines.",
      demoMode: "internal",
      demoUrl: "/demos/accretion",
      repoUrl: "https://github.com/jjacobson815/Devour_The_Game",
      tags: ["C#", ".NET 8", "Godot 4", "SDF Rendering", "Deterministic Sim"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 2,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "seed-android-device-mapper",
      slug: "android-device-mapper",
      title: "Android Device Mapper",
      tagline: "Indoor/outdoor RF emitter localization via inertial dead-reckoning (no GPS required)",
      description:
        "Kotlin & Jetpack Compose Android app fusing step/gyro dead-reckoning with BLE and Wi-Fi RSSI grid-search positioning (<8m uncertainty gating), Back-at-Start loop closure, Room DB v7 saved runs, RF vetting controls, and MapLibre overlays. (Private repository — architecture walkthrough available upon request.)",
      demoMode: "internal",
      demoUrl: "/demos/android-device-mapper",
      repoUrl: "",
      tags: ["Kotlin", "Jetpack Compose", "Room DB", "MapLibre", "RF Localization"],
      status: "beta",
      featured: false,
      published: true,
      sortOrder: 3,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
  ],
};
