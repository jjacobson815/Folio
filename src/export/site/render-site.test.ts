import { describe, expect, it } from "vitest";
import type { Resume } from "../../parser/types";
import { renderSite } from "./render-site";

const date = (raw: string) => ({ raw, year: null, month: null, isPresent: false });

function fixture(): Resume {
  return {
    basics: {
      name: "Mara Vale", headline: "Backend Engineer", availability: "Open to new roles",
      summary: ["Reliable services and quiet releases.", "I build resilient tools."],
      contact: { email: "mara@example.test", phone: "+1 555 0100", location: "Sample city",
        website: "https://example.test/mara", profiles: [{ network: "github", label: "GitHub", handle: "mara-demo", url: "https://example.test/code" }] },
    },
    experience: [{ id: "e1", role: "Platform engineer", company: "Northline Dispatch", location: "Remote",
      employmentType: "Full-time", period: { start: date("2022"), end: { ...date("Present"), isPresent: true } },
      url: "https://example.test/company", summary: "Resumable imports", highlights: ["Idempotent writes"], technologies: ["C#", ".NET"] }],
    projects: [{ id: "p1", name: "Replay Ledger", role: "Creator", description: "A small replay tool.", highlights: ["Safe rollbacks"],
      technologies: ["PostgreSQL"], links: [{ kind: "repo", label: "Source", url: "https://example.test/repo?a=1&b=2" }], period: { start: date("2024"), end: null } }],
    skills: [{ id: "s1", category: "Languages", items: ["C#", "TypeScript"], inferred: false }],
    education: [{ id: "ed1", institution: "Example College", degree: "BS", field: "Computing", location: "Sample city",
      period: { start: date("2016"), end: date("2020") }, score: "3.8", details: ["Capstone: queues"] }],
    certifications: [{ id: "c1", name: "Example Certification", issuer: "Example Institute", date: date("2025"), url: "https://example.test/cert" }],
    awards: [{ id: "a1", title: "Reliability award", issuer: "Example Institute", date: date("2024"), summary: "For careful releases" }],
    languages: [{ id: "l1", language: "Français", fluency: "Fluent" }],
    extras: [{ id: "arbitrary-id", title: "Community", items: ["Mentoring"] }],
  };
}

function tags(html: string): string[] {
  return html.match(/<[a-z][^>]*>/gi) ?? [];
}

describe("offline website export", () => {
  it("renders every section in portfolio order, with safe working contact and project links", () => {
    const html = renderSite(fixture());
    const markers = ["<h1", 'id="about"', 'id="experience"', 'id="projects"', 'id="skills"', 'id="credentials"', 'id="extra-1"', 'id="contact"'];
    expect(markers.map((marker) => html.indexOf(marker))).toEqual([...markers.map((marker) => html.indexOf(marker))].sort((a, b) => a - b));
    for (const marker of markers) expect(html).toContain(marker);
    for (const value of ["Mara Vale", "Backend Engineer", "Open to new roles", "I build resilient tools.", "Platform engineer", "Northline Dispatch", "2022 – Present", "Full-time", "Idempotent writes", "Replay Ledger", "Creator", "Safe rollbacks", "PostgreSQL", "Toolkit", "TypeScript", "Example College", "Computing", "GPA 3.8", "Capstone: queues", "Example Certification", "Reliability award", "Français", "Fluent", "Community", "Mentoring"]) {
      expect(html).toContain(value);
    }
    expect(html).toContain('href="mailto:mara@example.test"');
    expect(html).toContain('href="tel:+15550100"');
    expect(html).toContain('href="https://example.test/repo?a=1&amp;b=2"');
  });

  it("renders an empty resume without empty content sections or contact navigation", () => {
    const resume = fixture();
    resume.basics = { name: "", headline: "", availability: null, summary: [], contact: { email: null, phone: null, location: null, website: null, profiles: [] } };
    resume.experience = []; resume.projects = []; resume.skills = []; resume.education = [];
    resume.certifications = []; resume.awards = []; resume.languages = []; resume.extras = [];
    const html = renderSite(resume);
    expect(html).toContain("Your Name");
    expect(html).not.toMatch(/<section|<nav|<footer|class="eyebrow"/);
  });

  it("escapes hostile strings in all sections, including metadata, labels, dates, and options", () => {
    const attack = '<script>alert("x")</script><img src=x onerror="bad()">&\'';
    const resume = fixture();
    resume.basics.name = attack; resume.basics.headline = attack; resume.basics.availability = attack;
    resume.basics.summary = [attack, attack];
    resume.basics.contact = { email: attack, phone: attack, location: attack, website: attack,
      profiles: [{ network: "website", label: attack, handle: attack, url: attack }] };
    resume.experience[0] = { ...resume.experience[0]!, role: attack, company: attack, location: attack,
      period: { start: date(attack), end: date(attack) }, url: attack, summary: attack, highlights: [attack], technologies: [attack] };
    resume.projects[0] = { ...resume.projects[0]!, name: attack, role: attack, description: attack, highlights: [attack],
      technologies: [attack], period: { start: date(attack), end: null }, links: [{ kind: "link", label: attack, url: attack }] };
    resume.skills = [{ id: attack, category: attack, items: [attack], inferred: true }];
    resume.education[0] = { ...resume.education[0]!, institution: attack, degree: attack, field: attack, location: attack,
      period: { start: date(attack), end: date(attack) }, score: attack, details: [attack] };
    resume.certifications = [{ id: attack, name: attack, issuer: attack, date: date(attack), url: attack }];
    resume.awards = [{ id: attack, title: attack, issuer: attack, date: date(attack), summary: attack }];
    resume.languages = [{ id: attack, language: attack, fluency: attack }];
    resume.extras = [{ id: attack, title: attack, items: [attack] }];
    const html = renderSite(resume, { documentTitle: attack });
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).toContain("&amp;&#39;");
    expect(html).not.toContain(attack);
    expect(tags(html).join(" ")).not.toMatch(/<(?:script|img|iframe)\b|\son[a-z]+\s*=/i);
    expect(html).not.toContain('id="' + attack);
  });

  it("permits explicit safe schemes and displays unsafe URLs as text", () => {
    const resume = fixture();
    const unsafe = ["javascript:alert(1)", "data:text/html,<script>x</script>", "java\tscript:alert(1)", "//example.test", "file:///secret", "https://user:pass@example.test", "mailto:test@example.test%0d%0aBcc:evil@example.test"];
    resume.projects[0]!.links = unsafe.map((url, index) => ({ kind: "link", label: "unsafe-" + index, url }));
    resume.projects[0]!.links.push({ kind: "live", label: "HTTP", url: "http://example.test/a" },
      { kind: "link", label: "HTTPS", url: "HTTPS://example.test/b" },
      { kind: "link", label: "mail", url: "mailto:hello@example.test" },
      { kind: "link", label: "phone", url: "tel:+15550199" });
    const html = renderSite(resume);
    const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
    expect(hrefs.every((href) => /^(?:https?:\/\/|mailto:|tel:|#)/i.test(href ?? ""))).toBe(true);
    unsafe.forEach((_, index) => expect(html).toContain("unsafe-" + index));
    expect(hrefs).toContain("http://example.test/a");
    expect(hrefs).toContain("https://example.test/b");
    expect(hrefs).toContain("mailto:hello@example.test");
    expect(hrefs).toContain("tel:+15550199");
  });

  it("uses one static CSS block and has no script, event-handler or remote resource loads", () => {
    const html = renderSite(fixture());
    const openings = tags(html);
    expect(openings.join(" ")).not.toMatch(/<(?:script|img|link|iframe|object|embed|audio|video|source|base)\b|\s(?:src|srcset|on[a-z]+)\s*=/i);
    expect(html.match(/<style>/g)).toHaveLength(1);
    const stylesheet = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
    expect(stylesheet).not.toMatch(/url\s*\(|@import|https?:\/\//i);
    expect(html).toContain("default-src 'none'; style-src 'unsafe-inline'; img-src data:");
    expect(stylesheet).toContain("@media print");
    expect(stylesheet).toContain("overflow-wrap: anywhere");
  });

  it("preserves long unbroken text, accent marks, and right-to-left content", () => {
    const resume = fixture();
    const long = "abcdefghijklmnopqrstuvwxyz".repeat(100);
    resume.basics.name = "François-René Müller";
    resume.basics.headline = "مهندس برمجيات";
    resume.basics.summary = [long, "العربية"];
    const html = renderSite(resume);
    expect(html).toContain("François-René Müller");
    expect(html).toContain('dir="auto">مهندس برمجيات');
    expect(html).toContain('dir="auto">العربية');
    expect(html).toContain(long);
  });
});
