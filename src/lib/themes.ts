export const THEME_IDS = ["minimal", "brutalist", "glass", "classic", "craft", "dossier"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/**
 * Colors, type and surfaces live in CSS (globals.css, keyed by [data-theme]); this object holds the
 * structural decisions each design system makes, which components read through PortfolioThemeContext.
 */
export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  shortName: string;
  description: string;
  /** Three swatches for the theme picker: background, accent, secondary accent. */
  swatches: readonly [string, string, string];
  colorScheme: "light" | "dark";
  layout: {
    hero: "editorial" | "blocks" | "spotlight" | "letterhead" | "banner" | "dossier";
    experience: "rows" | "cards" | "timeline" | "ledger" | "field" | "cv";
    projects: "list" | "grid";
    skills: "definition" | "blocks" | "pills" | "columns" | "chips";
  };
}

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  minimal: {
    id: "minimal",
    name: "Minimalist Monochrome",
    shortName: "Minimal",
    description: "Editorial serif type, generous whitespace, pure black on white.",
    swatches: ["#fcfcfc", "#111111", "#8a8a8a"],
    colorScheme: "light",
    layout: { hero: "editorial", experience: "rows", projects: "list", skills: "definition" },
  },
  brutalist: {
    id: "brutalist",
    name: "Tech Neo-Brutalism",
    shortName: "Brutal",
    description: "Thick borders, hard shadows, rigid grids and acid accents.",
    swatches: ["#f2efe6", "#c6f432", "#ff5a36"],
    colorScheme: "light",
    layout: { hero: "blocks", experience: "cards", projects: "grid", skills: "blocks" },
  },
  glass: {
    id: "glass",
    name: "Glassmorphic Dark",
    shortName: "Glass",
    description: "Frosted surfaces, soft glows and gradient type on deep ink.",
    swatches: ["#07070d", "#a78bfa", "#22d3ee"],
    colorScheme: "dark",
    layout: { hero: "spotlight", experience: "timeline", projects: "grid", skills: "pills" },
  },
  classic: {
    id: "classic",
    name: "Warm Classic",
    shortName: "Classic",
    description: "Centered letterhead on warm ivory paper with navy rules for health, teaching and office roles.",
    swatches: ["#f8f5ef", "#1d4e89", "#1f5c4e"],
    colorScheme: "light",
    layout: { hero: "letterhead", experience: "ledger", projects: "grid", skills: "columns" },
  },
  craft: {
    id: "craft",
    name: "Workshop Slate",
    shortName: "Craft",
    description: "High-contrast stone canvas with terracotta and steel accents built for trades and hospitality.",
    swatches: ["#f1efe9", "#9a3412", "#1e3a5f"],
    colorScheme: "light",
    layout: { hero: "banner", experience: "field", projects: "grid", skills: "chips" },
  },
  dossier: {
    id: "dossier",
    name: "Academic Dossier",
    shortName: "Dossier",
    description: "Dense archival CV layout with oxblood accents tailored to senior and academic careers.",
    swatches: ["#fafaf8", "#7f1d1d", "#1e3a5f"],
    colorScheme: "light",
    layout: { hero: "dossier", experience: "cv", projects: "list", skills: "definition" },
  },
};

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}
