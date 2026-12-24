import { describe, expect, it } from "vitest";
import { THEME_IDS } from "@/lib/themes";
import { FALLBACK_SHOWCASE_DATA } from "./fallback-seed";
import {
  DEFAULT_HEADER_VISIBILITY,
  getIframeSandbox,
  isFontStyleId,
  isSafeHttpUrl,
  isSafeIframeDemoUrl,
  isSafeInternalPath,
  isSameOriginUrl,
  isValidSlug,
  validateProjectInput,
  validatePublishSettingsInput,
  validateVaultLinkInput,
} from "./validation";

describe("portal validation", () => {
  it("rejects javascript:, data:, vbscript:, and control-char URLs", () => {
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeHttpUrl("http://example.com")).toBe(false);
    expect(isSafeHttpUrl("https://example.com/a\nb")).toBe(false);
    expect(isSafeHttpUrl("https://example.com/a\rb")).toBe(false);
    expect(isSafeHttpUrl("https://example.com/a\tb")).toBe(false);
    expect(isSafeHttpUrl("https://example.com/a\0b")).toBe(false);
    expect(isSafeHttpUrl("http://100.64.0.1:8080", { allowHttp: true })).toBe(true);
    expect(isSafeHttpUrl("https://example.com/demo")).toBe(true);
  });

  it("exports isSafeInternalPath and rejects protocol-relative, backslash, and control-char paths", () => {
    expect(isSafeInternalPath("/demos/folio")).toBe(true);
    expect(isSafeInternalPath("//evil.example.com")).toBe(false);
    expect(isSafeInternalPath("/\\evil.example.com")).toBe(false);
    expect(isSafeInternalPath("/demos/folio\nheader")).toBe(false);
    expect(isSafeInternalPath("/demos/folio\0null")).toBe(false);
    expect(isSafeInternalPath("demos/folio")).toBe(false);
    expect(isSafeInternalPath("")).toBe(false);
    expect(isSafeInternalPath(`/${"a".repeat(500)}`)).toBe(false);
  });

  it("validates slug format and iframe https-only demo URLs", () => {
    expect(isValidSlug("folio-builder")).toBe(true);
    expect(isValidSlug("Bad_Slug!")).toBe(false);

    const badIframe = validateProjectInput({
      slug: "demo-1",
      title: "Demo",
      tagline: "Tagline",
      description: "Desc",
      demoMode: "iframe",
      demoUrl: "http://insecure.example.com",
      repoUrl: "",
      tags: ["Next.js"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 0,
    });
    expect(badIframe.ok).toBe(false);

    const goodInternal = validateProjectInput({
      slug: "folio",
      title: "Folio",
      tagline: "Live résumé builder",
      description: "Desc",
      demoMode: "internal",
      demoUrl: "/demos/folio",
      repoUrl: "https://github.com/jjacobson815/Folio",
      tags: ["Next.js", "TypeScript"],
      status: "live",
      featured: true,
      published: true,
      sortOrder: 0,
    });
    expect(goodInternal.ok).toBe(true);

    const protocolRelativeInternal = validateProjectInput({
      slug: "bad-internal",
      title: "Bad Internal",
      tagline: "Tagline",
      description: "Desc",
      demoMode: "internal",
      demoUrl: "//evil.example.com",
      repoUrl: "",
      tags: [],
      status: "wip",
      featured: false,
      published: false,
      sortOrder: 1,
    });
    expect(protocolRelativeInternal.ok).toBe(false);

    const badExternal = validateProjectInput({
      slug: "bad-ext",
      title: "Bad External",
      tagline: "Tagline",
      description: "Desc",
      demoMode: "external",
      demoUrl: "http://insecure.example.com",
      repoUrl: "javascript:alert(1)",
      tags: [],
      status: "live",
      featured: false,
      published: true,
      sortOrder: 2,
    });
    expect(badExternal.ok).toBe(false);
  });

  it("prevents iframe sandbox escape on same-origin and loopback URLs while allowing external HTTPS demos", () => {
    const appOrigins = ["https://portal.example.com"];

    expect(isSameOriginUrl("https://portal.example.com/hub", appOrigins)).toBe(true);
    expect(isSameOriginUrl("https://PORTAL.EXAMPLE.COM:443/demos/folio", appOrigins)).toBe(true);
    expect(isSameOriginUrl("https://localhost:3000/hub", appOrigins)).toBe(true);
    expect(isSameOriginUrl("https://127.0.0.1:3000/hub", appOrigins)).toBe(true);
    expect(isSameOriginUrl("https://demo.external.example/app", appOrigins)).toBe(false);

    expect(isSafeIframeDemoUrl("https://portal.example.com/hub", { appOrigins })).toBe(false);
    expect(isSafeIframeDemoUrl("https://localhost:3000/demos/accretion", { appOrigins })).toBe(false);
    expect(isSafeIframeDemoUrl("http://demo.external.example/app", { appOrigins })).toBe(false);
    expect(isSafeIframeDemoUrl("https://demo.external.example/app", { appOrigins })).toBe(true);

    expect(getIframeSandbox("https://portal.example.com/hub", { appOrigins })).toBe(
      "allow-scripts allow-forms allow-popups",
    );
    expect(getIframeSandbox("https://localhost:3000/demos/folio", { appOrigins })).toBe(
      "allow-scripts allow-forms allow-popups",
    );
    expect(getIframeSandbox("https://demo.external.example/app", { appOrigins })).toBe(
      "allow-scripts allow-same-origin allow-forms allow-popups",
    );

    const sameOriginIframe = validateProjectInput(
      {
        slug: "same-origin-iframe",
        title: "Same Origin Iframe",
        tagline: "Tagline",
        description: "Desc",
        demoMode: "iframe",
        demoUrl: "https://portal.example.com/hub",
        repoUrl: "",
        tags: ["Security"],
        status: "live",
        featured: false,
        published: true,
        sortOrder: 0,
      },
      { appOrigins },
    );
    expect(sameOriginIframe.ok).toBe(false);

    const loopbackIframe = validateProjectInput(
      {
        slug: "loopback-iframe",
        title: "Loopback Iframe",
        tagline: "Tagline",
        description: "Desc",
        demoMode: "iframe",
        demoUrl: "https://localhost:3000/demos/folio",
        repoUrl: "",
        tags: [],
        status: "live",
        featured: false,
        published: true,
        sortOrder: 0,
      },
      { appOrigins },
    );
    expect(loopbackIframe.ok).toBe(false);

    const externalIframe = validateProjectInput(
      {
        slug: "external-iframe",
        title: "External Iframe",
        tagline: "Tagline",
        description: "Desc",
        demoMode: "iframe",
        demoUrl: "https://demo.external.example/app",
        repoUrl: "",
        tags: ["Demo"],
        status: "live",
        featured: true,
        published: true,
        sortOrder: 0,
      },
      { appOrigins },
    );
    expect(externalIframe.ok).toBe(true);

    // Verify env-configured app origin detection (e.g. VERCEL_URL bare hostname & AUTH_URL)
    const prevAuthUrl = process.env.AUTH_URL;
    const prevVercelUrl = process.env.VERCEL_URL;
    try {
      process.env.AUTH_URL = "https://folio.example.dev";
      process.env.VERCEL_URL = "folio-preview-123.vercel.app";

      expect(isSameOriginUrl("https://folio.example.dev/hub")).toBe(true);
      expect(isSameOriginUrl("https://folio-preview-123.vercel.app/demos/folio")).toBe(true);
      expect(getIframeSandbox("https://folio-preview-123.vercel.app/hub")).toBe(
        "allow-scripts allow-forms allow-popups",
      );
      expect(isSameOriginUrl("https://other-host.example.dev/demo")).toBe(false);
    } finally {
      if (prevAuthUrl === undefined) {
        delete process.env.AUTH_URL;
      } else {
        process.env.AUTH_URL = prevAuthUrl;
      }
      if (prevVercelUrl === undefined) {
        delete process.env.VERCEL_URL;
      } else {
        process.env.VERCEL_URL = prevVercelUrl;
      }
    }
  });

  it("allows http:// Tailscale/LAN URLs in vault links while rejecting javascript:", () => {
    const lan = validateVaultLinkInput({
      title: "Home Lab",
      url: "http://100.80.12.5:3000",
      category: "homelab",
      notes: "Tailscale box",
      sortOrder: 1,
    });
    expect(lan.ok).toBe(true);

    const xss = validateVaultLinkInput({
      title: "Bad",
      url: "javascript:void(0)",
      category: "tool",
      notes: "",
      sortOrder: 0,
    });
    expect(xss.ok).toBe(false);

    const badCategory = validateVaultLinkInput({
      title: "Cloud",
      url: "https://console.neon.tech",
      category: "unknown",
      notes: "",
      sortOrder: 0,
    });
    expect(badCategory.ok).toBe(false);
  });

  it("validates publish settings theme across all six themes, fontStyle, headerVisibility, and provides valid fallback seed", () => {
    expect(isFontStyleId("theme-default")).toBe(true);
    expect(isFontStyleId("editorial-serif")).toBe(true);
    expect(isFontStyleId("modern-sans")).toBe(true);
    expect(isFontStyleId("grotesk")).toBe(true);
    expect(isFontStyleId("mono")).toBe(true);
    expect(isFontStyleId("comic-sans")).toBe(false);

    for (const defaultTheme of THEME_IDS) {
      expect(
        validatePublishSettingsInput({
          publishedDocumentId: null,
          defaultTheme,
          fontStyle: "theme-default",
          headerVisibility: DEFAULT_HEADER_VISIBILITY,
          heroHeadline: "",
          heroSubheadline: "",
        }).ok,
      ).toBe(true);
    }

    const valid = validatePublishSettingsInput({
      publishedDocumentId: null,
      defaultTheme: "glass",
      fontStyle: "editorial-serif",
      headerVisibility: {
        sectionNav: true,
        themeSwitcher: false,
        printButton: true,
        tryFolio: false,
        hubLink: false,
        extraIgnoredKey: true,
      },
      heroHeadline: "",
      heroSubheadline: "",
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.fontStyle).toBe("editorial-serif");
      expect(valid.data.headerVisibility).toEqual({
        sectionNav: true,
        themeSwitcher: false,
        printButton: true,
        tryFolio: false,
        hubLink: false,
      });
    }

    const badTheme = validatePublishSettingsInput({
      publishedDocumentId: null,
      defaultTheme: "neon",
      fontStyle: "theme-default",
      headerVisibility: DEFAULT_HEADER_VISIBILITY,
      heroHeadline: "",
      heroSubheadline: "",
    });
    expect(badTheme.ok).toBe(false);
    if (!badTheme.ok) {
      expect(badTheme.error).toContain("classic");
      expect(badTheme.error).toContain("craft");
      expect(badTheme.error).toContain("dossier");
    }

    expect(
      validatePublishSettingsInput({
        publishedDocumentId: null,
        defaultTheme: "minimal",
        fontStyle: "invalid-font",
        headerVisibility: DEFAULT_HEADER_VISIBILITY,
        heroHeadline: "",
        heroSubheadline: "",
      }).ok,
    ).toBe(false);

    expect(
      validatePublishSettingsInput({
        publishedDocumentId: null,
        defaultTheme: "minimal",
        fontStyle: "mono",
        headerVisibility: {
          ...DEFAULT_HEADER_VISIBILITY,
          hubLink: "false",
        },
        heroHeadline: "",
        heroSubheadline: "",
      }).ok,
    ).toBe(false);

    expect(
      validatePublishSettingsInput({
        publishedDocumentId: null,
        defaultTheme: "minimal",
        fontStyle: "mono",
        headerVisibility: null,
        heroHeadline: "",
        heroSubheadline: "",
      }).ok,
    ).toBe(false);

    expect(FALLBACK_SHOWCASE_DATA.source).toBe("fallback");
    expect(validatePublishSettingsInput(FALLBACK_SHOWCASE_DATA.settings).ok).toBe(true);
    expect(FALLBACK_SHOWCASE_DATA.projects.some((p) => p.slug === "folio" && p.demoUrl === "/demos/folio")).toBe(true);
    expect(FALLBACK_SHOWCASE_DATA.projects.every((p) => validateProjectInput(p).ok)).toBe(true);
    expect(FALLBACK_SHOWCASE_DATA.resumeSource.length).toBeGreaterThan(0);
  });
});
