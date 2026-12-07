import { describe, expect, it } from "vitest";
import { FALLBACK_SHOWCASE_DATA } from "./fallback-seed";
import {
  isSafeHttpUrl,
  isSafeInternalPath,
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

  it("validates publish settings theme and provides valid fallback seed", () => {
    expect(
      validatePublishSettingsInput({
        publishedDocumentId: null,
        defaultTheme: "glass",
        heroHeadline: "",
        heroSubheadline: "",
      }).ok,
    ).toBe(true);
    expect(
      validatePublishSettingsInput({
        publishedDocumentId: null,
        defaultTheme: "neon",
        heroHeadline: "",
        heroSubheadline: "",
      }).ok,
    ).toBe(false);
    expect(FALLBACK_SHOWCASE_DATA.source).toBe("fallback");
    expect(FALLBACK_SHOWCASE_DATA.projects.some((p) => p.slug === "folio" && p.demoUrl === "/demos/folio")).toBe(true);
    expect(FALLBACK_SHOWCASE_DATA.projects.every((p) => validateProjectInput(p).ok)).toBe(true);
    expect(FALLBACK_SHOWCASE_DATA.resumeSource.length).toBeGreaterThan(0);
  });
});
