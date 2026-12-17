import type { ThemeId } from "@/lib/themes";

export type DemoMode = "internal" | "iframe" | "external";

export type ProjectStatus = "live" | "beta" | "wip" | "archived";

export type VaultCategory = "cloud" | "workflow" | "homelab" | "tool";

export type FontStyleId =
  | "theme-default"
  | "editorial-serif"
  | "modern-sans"
  | "grotesk"
  | "mono";

export interface ShowcaseHeaderVisibility {
  sectionNav: boolean;
  themeSwitcher: boolean;
  printButton: boolean;
  tryFolio: boolean;
  hubLink: boolean;
}

export interface PortalProject {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  demoMode: DemoMode;
  demoUrl: string;
  repoUrl: string;
  tags: string[];
  status: ProjectStatus;
  featured: boolean;
  published: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface VaultLink {
  id: string;
  title: string;
  url: string;
  category: VaultCategory;
  notes: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface ShowcaseSettings {
  publishedDocumentId: string | null;
  defaultTheme: ThemeId;
  fontStyle: FontStyleId;
  headerVisibility: ShowcaseHeaderVisibility;
  heroHeadline: string;
  heroSubheadline: string;
  updatedAt: number;
}

export interface PublishedShowcaseData {
  source: "database" | "fallback";
  settings: ShowcaseSettings;
  resumeSource: string;
  projects: PortalProject[];
}

export type ProjectInput = Omit<PortalProject, "id" | "createdAt" | "updatedAt">;

export type VaultLinkInput = Omit<VaultLink, "id" | "createdAt" | "updatedAt">;

export type PublishSettingsInput = Omit<ShowcaseSettings, "updatedAt">;
