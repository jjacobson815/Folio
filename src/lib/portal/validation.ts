import { THEME_IDS, isThemeId } from "@/lib/themes";
import type {
  DemoMode,
  FontStyleId,
  ProjectInput,
  ProjectStatus,
  PublishSettingsInput,
  ShowcaseHeaderVisibility,
  VaultCategory,
  VaultLinkInput,
} from "./types";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const DEMO_MODES: readonly DemoMode[] = ["internal", "iframe", "external"];
export const PROJECT_STATUSES: readonly ProjectStatus[] = ["live", "beta", "wip", "archived"];
export const VAULT_CATEGORIES: readonly VaultCategory[] = ["cloud", "workflow", "homelab", "tool"];
export const FONT_STYLE_IDS: readonly FontStyleId[] = [
  "theme-default",
  "editorial-serif",
  "modern-sans",
  "grotesk",
  "mono",
];
export const DEFAULT_HEADER_VISIBILITY: ShowcaseHeaderVisibility = {
  sectionNav: true,
  themeSwitcher: true,
  printButton: true,
  tryFolio: true,
  hubLink: true,
};

type ValidationResult<T> = { ok: true; data: T } | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTrimmedString(
  obj: Record<string, unknown>,
  key: string,
  options: { required?: boolean; maxLength: number; label: string },
): ValidationResult<string> {
  const raw = obj[key];
  if (typeof raw !== "string") {
    return { ok: false, error: `${options.label} must be a string.` };
  }
  const trimmed = raw.trim();
  if (options.required && trimmed.length === 0) {
    return { ok: false, error: `${options.label} is required.` };
  }
  if (trimmed.length > options.maxLength) {
    return { ok: false, error: `${options.label} must be at most ${options.maxLength} characters.` };
  }
  return { ok: true, data: trimmed };
}

function readSortOrder(obj: Record<string, unknown>): ValidationResult<number> {
  const raw = obj.sortOrder;
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < -1000 || raw > 10000) {
    return { ok: false, error: "sortOrder must be an integer between -1000 and 10000." };
  }
  return { ok: true, data: raw };
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export function isSafeInternalPath(value: string): boolean {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 500 &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\") &&
    !/[\r\n\t\0]/.test(value)
  );
}

export function isSafeHttpUrl(value: string, options?: { allowHttp?: boolean }): boolean {
  if (typeof value !== "string") return false;
  if (/[\r\n\t\0]/.test(value)) return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) return false;
    if (parsed.protocol === "https:") return true;
    if (options?.allowHttp === true && parsed.protocol === "http:") return true;
    return false;
  } catch {
    return false;
  }
}

const IFRAME_SANDBOX_EXTERNAL = "allow-scripts allow-same-origin allow-forms allow-popups";
const IFRAME_SANDBOX_RESTRICTED = "allow-scripts allow-forms allow-popups";

export function normalizeOrigin(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  if (/[\r\n\t\0]/.test(value)) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const candidate = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname || parsed.origin === "null") return null;
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower === "127.0.0.1" ||
    lower === "[::1]" ||
    lower === "::1" ||
    lower === "0.0.0.0"
  );
}

export function getConfiguredAppOrigins(): string[] {
  if (typeof process === "undefined" || !process.env) return [];
  const rawValues = [
    process.env.AUTH_URL,
    process.env.NEXTAUTH_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  const origins: string[] = [];
  for (const raw of rawValues) {
    const normalized = normalizeOrigin(raw);
    if (normalized && !origins.includes(normalized)) {
      origins.push(normalized);
    }
  }
  return origins;
}

export function isSameOriginUrl(url: string, appOrigins?: readonly string[]): boolean {
  if (typeof url !== "string" || /[\r\n\t\0]/.test(url)) return false;
  const trimmed = url.trim();
  if (trimmed.length === 0) return false;
  try {
    const parsed = new URL(trimmed);
    if (isLoopbackHostname(parsed.hostname)) return true;
    const candidateOrigin = parsed.origin.toLowerCase();
    const configured = appOrigins ?? getConfiguredAppOrigins();
    for (const origin of configured) {
      const normalized = normalizeOrigin(origin);
      if (normalized && normalized === candidateOrigin) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function isSafeIframeDemoUrl(value: string, options?: { appOrigins?: readonly string[] }): boolean {
  if (!isSafeHttpUrl(value)) return false;
  return !isSameOriginUrl(value, options?.appOrigins);
}

export function getIframeSandbox(url: string, options?: { appOrigins?: readonly string[] }): string {
  if (!isSafeHttpUrl(url) || isSameOriginUrl(url, options?.appOrigins)) {
    return IFRAME_SANDBOX_RESTRICTED;
  }
  return IFRAME_SANDBOX_EXTERNAL;
}

export function isValidSlug(value: string): boolean {
  return typeof value === "string" && value.length >= 1 && value.length <= 80 && SLUG_RE.test(value);
}

export function isFontStyleId(value: unknown): value is FontStyleId {
  return isOneOf(value, FONT_STYLE_IDS);
}

export function validateProjectInput(
  raw: unknown,
  options?: { appOrigins?: readonly string[] },
): ValidationResult<ProjectInput> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Project payload must be an object." };
  }

  const slugResult = readTrimmedString(raw, "slug", { required: true, maxLength: 80, label: "Slug" });
  if (!slugResult.ok) return slugResult;
  if (!isValidSlug(slugResult.data)) {
    return { ok: false, error: "Slug must contain lowercase letters, numbers, and hyphens only." };
  }

  const titleResult = readTrimmedString(raw, "title", { required: true, maxLength: 120, label: "Title" });
  if (!titleResult.ok) return titleResult;

  const taglineResult = readTrimmedString(raw, "tagline", { maxLength: 240, label: "Tagline" });
  if (!taglineResult.ok) return taglineResult;

  const descriptionResult = readTrimmedString(raw, "description", { maxLength: 4000, label: "Description" });
  if (!descriptionResult.ok) return descriptionResult;

  if (!isOneOf(raw.demoMode, DEMO_MODES)) {
    return { ok: false, error: "demoMode must be one of internal, iframe, or external." };
  }

  const demoUrlResult = readTrimmedString(raw, "demoUrl", { required: true, maxLength: 2000, label: "Demo URL" });
  if (!demoUrlResult.ok) return demoUrlResult;

  if (raw.demoMode === "internal") {
    if (!isSafeInternalPath(demoUrlResult.data)) {
      return { ok: false, error: "Internal demo URL must be a relative path starting with '/'." };
    }
  } else if (!isSafeHttpUrl(demoUrlResult.data)) {
    return { ok: false, error: "Iframe and external demo URLs must use https://." };
  } else if (raw.demoMode === "iframe" && isSameOriginUrl(demoUrlResult.data, options?.appOrigins)) {
    return {
      ok: false,
      error: "Iframe demo URL must point to an external origin (use 'internal' mode for same-origin demos).",
    };
  }

  const repoUrlResult = readTrimmedString(raw, "repoUrl", { maxLength: 2000, label: "Repository URL" });
  if (!repoUrlResult.ok) return repoUrlResult;
  if (repoUrlResult.data.length > 0 && !isSafeHttpUrl(repoUrlResult.data)) {
    return { ok: false, error: "Repository URL must use https://." };
  }

  if (!Array.isArray(raw.tags)) {
    return { ok: false, error: "Tags must be an array of strings." };
  }
  const tags: string[] = [];
  for (const entry of raw.tags) {
    if (typeof entry !== "string") {
      return { ok: false, error: "Each tag must be a string." };
    }
    const trimmedTag = entry.trim();
    if (trimmedTag.length === 0) continue;
    if (trimmedTag.length > 40) {
      return { ok: false, error: "Each tag must be at most 40 characters." };
    }
    if (!tags.includes(trimmedTag)) {
      tags.push(trimmedTag);
    }
  }
  if (tags.length > 16) {
    return { ok: false, error: "At most 16 tags are allowed." };
  }

  if (!isOneOf(raw.status, PROJECT_STATUSES)) {
    return { ok: false, error: "Status must be one of live, beta, wip, or archived." };
  }

  if (typeof raw.featured !== "boolean") {
    return { ok: false, error: "featured must be a boolean." };
  }
  if (typeof raw.published !== "boolean") {
    return { ok: false, error: "published must be a boolean." };
  }

  const sortOrderResult = readSortOrder(raw);
  if (!sortOrderResult.ok) return sortOrderResult;

  return {
    ok: true,
    data: {
      slug: slugResult.data,
      title: titleResult.data,
      tagline: taglineResult.data,
      description: descriptionResult.data,
      demoMode: raw.demoMode,
      demoUrl: demoUrlResult.data,
      repoUrl: repoUrlResult.data,
      tags,
      status: raw.status,
      featured: raw.featured,
      published: raw.published,
      sortOrder: sortOrderResult.data,
    },
  };
}

export function validateVaultLinkInput(raw: unknown): ValidationResult<VaultLinkInput> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Vault link payload must be an object." };
  }

  const titleResult = readTrimmedString(raw, "title", { required: true, maxLength: 120, label: "Title" });
  if (!titleResult.ok) return titleResult;

  const urlResult = readTrimmedString(raw, "url", { required: true, maxLength: 2000, label: "URL" });
  if (!urlResult.ok) return urlResult;
  if (!isSafeHttpUrl(urlResult.data, { allowHttp: true })) {
    return { ok: false, error: "Vault link URL must use https:// or http://." };
  }

  if (!isOneOf(raw.category, VAULT_CATEGORIES)) {
    return { ok: false, error: "Category must be one of cloud, workflow, homelab, or tool." };
  }

  const notesResult = readTrimmedString(raw, "notes", { maxLength: 1000, label: "Notes" });
  if (!notesResult.ok) return notesResult;

  const sortOrderResult = readSortOrder(raw);
  if (!sortOrderResult.ok) return sortOrderResult;

  return {
    ok: true,
    data: {
      title: titleResult.data,
      url: urlResult.data,
      category: raw.category,
      notes: notesResult.data,
      sortOrder: sortOrderResult.data,
    },
  };
}

export function validatePublishSettingsInput(raw: unknown): ValidationResult<PublishSettingsInput> {
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Publish settings payload must be an object." };
  }

  let publishedDocumentId: string | null = null;
  if (raw.publishedDocumentId !== null && raw.publishedDocumentId !== undefined) {
    if (typeof raw.publishedDocumentId !== "string") {
      return { ok: false, error: "publishedDocumentId must be a string or null." };
    }
    const trimmedId = raw.publishedDocumentId.trim();
    if (trimmedId.length > 128) {
      return { ok: false, error: "publishedDocumentId must be at most 128 characters." };
    }
    publishedDocumentId = trimmedId.length > 0 ? trimmedId : null;
  }

  if (!isThemeId(raw.defaultTheme)) {
    return { ok: false, error: `defaultTheme must be one of ${THEME_IDS.join(", ")}.` };
  }

  if (!isFontStyleId(raw.fontStyle)) {
    return {
      ok: false,
      error: "fontStyle must be theme-default, editorial-serif, modern-sans, grotesk, or mono.",
    };
  }

  if (!isPlainObject(raw.headerVisibility)) {
    return { ok: false, error: "headerVisibility must be an object." };
  }

  const vis = raw.headerVisibility;
  if (
    typeof vis.sectionNav !== "boolean" ||
    typeof vis.themeSwitcher !== "boolean" ||
    typeof vis.printButton !== "boolean" ||
    typeof vis.tryFolio !== "boolean" ||
    typeof vis.hubLink !== "boolean"
  ) {
    return {
      ok: false,
      error: "headerVisibility fields (sectionNav, themeSwitcher, printButton, tryFolio, hubLink) must be booleans.",
    };
  }

  const headlineResult = readTrimmedString(raw, "heroHeadline", { maxLength: 160, label: "Hero headline" });
  if (!headlineResult.ok) return headlineResult;

  const subheadlineResult = readTrimmedString(raw, "heroSubheadline", {
    maxLength: 320,
    label: "Hero subheadline",
  });
  if (!subheadlineResult.ok) return subheadlineResult;

  return {
    ok: true,
    data: {
      publishedDocumentId,
      defaultTheme: raw.defaultTheme,
      fontStyle: raw.fontStyle,
      headerVisibility: {
        sectionNav: vis.sectionNav,
        themeSwitcher: vis.themeSwitcher,
        printButton: vis.printButton,
        tryFolio: vis.tryFolio,
        hubLink: vis.hubLink,
      },
      heroHeadline: headlineResult.data,
      heroSubheadline: subheadlineResult.data,
    },
  };
}
