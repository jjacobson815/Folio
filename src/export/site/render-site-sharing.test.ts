import { describe, expect, it } from "vitest";
import { SAMPLES, getSample, type SampleId } from "../../lib/samples";
import { THEME_IDS } from "../../lib/themes";
import { parseResume } from "../../parser";
import { reviewImportedResume } from "../../parser/import-review";
import { hasTechnicalSkillMajority } from "../../parser/taxonomy";
import { renderSite } from "./render-site";

const NON_TECH_IDS: readonly SampleId[] = ["nurse", "trades", "academic"];

describe("NEON-8 multi-profession sample pack", () => {
  it("provides six built-in samples including nurse, trades, and academic", () => {
    expect(SAMPLES.map((s) => s.id)).toEqual(["markdown", "json", "text", "nurse", "trades", "academic"]);
    for (const sample of SAMPLES) {
      expect(getSample(sample.id).id).toBe(sample.id);
      expect(sample.source.trim().length).toBeGreaterThan(200);
    }
  });

  it.each(NON_TECH_IDS)("parses %s cleanly with zero import-review warnings and non-technical skill heading", (id) => {
    const sample = getSample(id);
    const parsed = parseResume(sample.source);
    expect(parsed.isEmpty).toBe(false);
    expect(parsed.resume.basics.name.length).toBeGreaterThan(3);
    expect(parsed.resume.experience.length).toBeGreaterThanOrEqual(2);
    expect(parsed.resume.skills.length).toBeGreaterThanOrEqual(3);
    expect(parsed.resume.education.length).toBeGreaterThanOrEqual(1);
    expect(reviewImportedResume(parsed, sample.source)).toEqual([]);
    expect(hasTechnicalSkillMajority(parsed.resume.skills)).toBe(false);

    const html = renderSite(parsed.resume, { theme: id === "nurse" ? "classic" : id === "trades" ? "craft" : "dossier" });
    expect(html).toContain(">Skills</h2>");
    expect(html).not.toContain(">Tech stack</h2>");
    expect(html).not.toContain(">Toolkit</h2>");
  });

  it("uses invented personas and example domains only across all non-tech samples", () => {
    for (const id of NON_TECH_IDS) {
      const source = getSample(id).source;
      expect(source).toMatch(/@example\.com/i);
      expect(source).not.toMatch(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
    }
  });
});

describe("NEON-8 exported HTML sharing metadata & keyboard accessibility", () => {
  it.each(THEME_IDS)("emits meta description, Open Graph tags, and skip-to-content link in %s", (theme) => {
    const parsed = parseResume(getSample("nurse").source);
    const html = renderSite(parsed.resume, { theme, stats: parsed.stats });

    expect(html).toContain('<meta name="description" content="');
    expect(html).toContain('<meta property="og:type" content="website">');
    expect(html).toContain('<meta property="og:title" content="Elena Vasquez">');
    expect(html).toContain('<meta property="og:description" content="');
    expect(html).toContain('<a class="skip-link" href="#main-content">Skip to content</a>');
    expect(html).toContain('<main id="main-content" tabindex="-1">');
    expect(html).toContain(".skip-link:focus-visible");
    expect(html).toContain("nav, .skip-link { display:none; }");

    const descMatch = html.match(/<meta name="description" content="([^"]*)"/);
    expect(descMatch?.[1]?.length ?? 0).toBeGreaterThan(20);
    expect(descMatch?.[1]?.length ?? 0).toBeLessThanOrEqual(160);
  });

  it("escapes hostile text and respects privacy filters in meta and Open Graph tags", () => {
    const parsed = parseResume(getSample("nurse").source);
    const resume = structuredClone(parsed.resume);
    resume.basics.headline = 'ICU Nurse "Lead" <script>alert(1)</script> elena.vasquez@example.com +1 (555) 0142';
    const html = renderSite(resume, {
      documentTitle: 'Elena <script>x</script> elena.vasquez@example.com',
      privacy: { email: false, phone: false, location: false },
    });

    expect(html).not.toContain("<script>");
    expect(html.toLowerCase()).not.toContain("elena.vasquez@example.com");
    expect(html).not.toContain("555");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&quot;Lead&quot;");
  });

  it("never leaves attribute-like text in the metadata of a hostile résumé", () => {
    const resume = structuredClone(parseResume(getSample("nurse").source).resume);
    resume.basics.headline = '"> <img src=x onerror="bad()">';
    const description = renderSite(resume).match(/<meta name="description" content="([^"]*)">/)?.[1] ?? "";
    expect(description).toContain("onerror&#61;");
    expect(description).not.toContain("=");
  });

  const HIDDEN = { phone: false, email: false, location: false };
  const unescape = (html: string) => html.replace(/&#61;/g, "=").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

  it.each(THEME_IDS)("keeps a hidden address out of the headline, title and sharing preview in %s", (theme) => {
    const location = "123 Example Court, Fiction City, OH 45000";
    const resume = structuredClone(parseResume(getSample("nurse").source).resume);
    const { email } = resume.basics.contact;
    const phone = "(212) 555-0142";
    Object.assign(resume.basics.contact, { location, phone });
    resume.basics.headline = `Registered Nurse | ${location} | ${phone} | ${email}`;
    resume.basics.summary = [`Available in ${location} / ${phone} / ${email}`];
    const html = unescape(renderSite(resume, { theme, privacy: HIDDEN, documentTitle: `Portfolio | ${location.toUpperCase()} | ${phone} | ${email}` }));
    expect(html).not.toMatch(/example court|45000|555-0142/i);
    expect(html).not.toContain(email);
    expect(html).toContain("<title>Portfolio</title>");
    expect(html).toContain('property="og:title" content="Portfolio"');
    expect(html).toMatch(/name="description" content="[^"]*Registered Nurse/);
    expect(unescape(renderSite(resume, { theme, privacy: { ...HIDDEN, location: true } }))).toContain(location);
  });

  const ADDRESS = "123 Example Court, Fiction City, OH 45000";
  const WRITTEN_AS = {
    "without spaces after commas": "123 Example Court,Fiction City,OH 45000",
    "without commas": "123 Example Court Fiction City OH 45000",
    "with bars": "123 example court | Fiction City | OH 45000",
    "URL-encoded": encodeURIComponent(ADDRESS),
    "URL-encoded twice": encodeURIComponent(encodeURIComponent(ADDRESS)),
  };
  it.each(THEME_IDS.flatMap(theme => Object.entries(WRITTEN_AS).map(([how, written]) => [theme, how, written] as const)))(
    "keeps a hidden address out of all prose in %s when it is written %s", (theme, _how, written) => {
      const resume = structuredClone(parseResume(getSample("nurse").source).resume);
      resume.basics.contact.location = ADDRESS;
      resume.basics.headline = "ICU Nurse";
      resume.basics.summary = [`Based at ${written}`, "Calm in a crisis."];
      resume.basics.availability = `Available near ${written}`;
      resume.experience[0]!.summary = `Worked from ${written}`;
      resume.experience[0]!.highlights = [`Visited ${written}`, "Trained 12 new nurses."];
      const html = unescape(renderSite(resume, { theme, privacy: HIDDEN }));
      expect(html).not.toMatch(/example(?:\s|%(?:25)*20)*court|fiction|45000/i);
      expect(html).toContain("Calm in a crisis.");
      expect(html).toContain("Trained 12 new nurses.");
      expect(unescape(renderSite(resume, { theme, privacy: { ...HIDDEN, location: true } }))).toContain(written);
    });

  it("drops an encoded address, and leaves bare cities, employers and roles alone", () => {
    const resume = structuredClone(parseResume(getSample("nurse").source).resume);
    resume.basics.contact.location = "123 Example Court, Fiction City, OH 45000";
    const title = (documentTitle: string) => renderSite(resume, { privacy: HIDDEN, documentTitle }).match(/<title>([^<]*)/)?.[1];
    expect(title("Portfolio " + encodeURIComponent(resume.basics.contact.location))).toBe(resume.basics.name);
    resume.basics.contact.location = "Madison";
    resume.basics.headline = "Nurse at Madison Hospital";
    expect(title("Madison Lee, Nurse")).toBe("Madison Lee, Nurse");
    expect(renderSite(resume, { privacy: HIDDEN })).toContain("Nurse at Madison Hospital");
  });
});
