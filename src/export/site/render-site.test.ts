import { describe, expect, it } from "vitest";
import type { Resume } from "../../parser/types";
import { coerceDate, formatDate, formatRange } from "../../parser/dates";
import { renderSite as renderWebsite, type SiteRenderOptions } from "./render-site";
import { THEME_IDS, THEMES, type ThemeId } from "../../lib/themes";
import { SITE_ACCENTS, accentColor, defaultSiteAccent, siteAccentsForTheme, sitePrivacyFilter, type SiteAccent } from "./site-options";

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

describe.each(THEME_IDS)("export regression for %s", (theme) => {
const renderSite = (resume: Resume, options: SiteRenderOptions = {}) => renderWebsite(resume, { ...options, theme });
describe("offline website export", () => {
  it("keeps untitled content without empty headings, definition terms or navigation links", () => {
    const resume = fixture();
    Object.assign(resume.experience[0]!, { role: "", company: " ", url: null });
    resume.projects[0]!.name = "  ";
    resume.skills[0]!.category = "";
    resume.extras[0]!.title = " ";
    const body = renderSite(resume).split("<body>")[1]!;
    expect(body).not.toMatch(/<(h[1-3]|dt|a)\b[^>]*>\s*<\/\1>/);
    expect(body).not.toContain('href="#extra-1"');
    expect(body).not.toContain('aria-labelledby="extra-1-heading"');
    for (const text of ["Resumable imports", "Safe rollbacks", "TypeScript", "Mentoring"]) {
      expect(body).toContain(text);
    }
  });

  it("uses the company when the role is whitespace", () => {
    const resume = fixture();
    resume.experience[0]!.role = "  ";
    const work = renderSite(resume).split('id="experience"')[1]!.split("</section>")[0]!;
    expect(work).toMatch(/<h3[^>]*>(?:<a[^>]*>)?Northline Dispatch/);
    expect(work).not.toMatch(/<p class="role-line"[^>]*>\s*<\/p>/);
  });

  it("reserves marker space on the start side of each auto-directed bullet", () => {
    const html = renderSite(fixture());
    expect(html.match(/\.bullets > li\s*\{[^}]*\}/)?.[0]).toContain("margin-inline-start: 1.3rem");
    expect(html.includes('<ul class="bullets"><li dir="auto">Idempotent writes')).toBe(true);
  });

  it("stacks statistics when zoom leaves too little width for two columns", () => {
    const css = renderSite(fixture()).split("@media print")[0]!;
    expect(css.match(/@media screen and \(max-width: 299px\)\s*\{\s*\.hero-stats\s*\{[^}]*\}/)?.[0])
      .toContain("flex-direction: column");
  });

  it("separates stacked diacritics when zoom forces short names to wrap", () => {
    const css = renderSite(fixture()).split("@media screen and (max-width: 299px)")[1];
    expect(css?.match(/\.hero \.hero-identity h1 \{[^}]*\}/)?.[0]).toContain("line-height: 1.3");
  });

  if (theme === "classic" || theme === "craft") {
    it("draws the primary contact focus ring in ink against the white card", () => {
      const css = renderSite(fixture());
      expect(css.match(/\.hero-links li:first-child a:focus-visible\s*\{[^}]*\}/)?.[0]).toContain("outline-color: var(--ink)");
    });
  }

  if (theme === "classic" || theme === "glass") {
    it("keeps wrapped availability text inside its background at high zoom", () => {
      const css = renderSite(fixture());
      expect(css.match(/\.hero \.eyebrow \{[^}]*\}/)?.[0]).toContain("border-radius: 1.25em");
    });

    it("bounds the corner radius so wrapped text stays inside pills", () => {
      const css = renderSite(fixture()).split("@media print")[0]!;
      expect(css.match(/\.skill-tags li \{ border-radius:([^;]+)/)?.[1]).toBe("1.25em");
      if (theme === "glass") {
        expect(css.match(/footer \.contact-list li a \{ border-radius:([^;]+)/)?.[1]).toBe("1.5em");
      }
    });
  }

  if (theme === "brutalist") {
    it("leaves room for capitals with accents above and below adjacent name lines", () => {
      const css = renderSite(fixture());
      expect(css.match(/^\.hero-identity h1 \{[^}]*\}/m)?.[0]).toContain("line-height:1.1");
    });
  }

  it("renders every section in portfolio order, with safe working contact and project links", () => {
    const html = renderSite(fixture(), { privacy: { phone: true } });
    const markers = ["<h1", 'id="about"', 'id="experience"', 'id="projects"', 'id="skills"', 'id="credentials"', 'id="extra-1"', 'id="contact"'];
    expect(markers.map((marker) => html.indexOf(marker))).toEqual([...markers.map((marker) => html.indexOf(marker))].sort((a, b) => a - b));
    for (const marker of markers) expect(html).toContain(marker);
    for (const value of ["Mara Vale", "Backend Engineer", "Open to new roles", "I build resilient tools.", "Platform engineer", "Northline Dispatch", "2022 – Present", "Full-time", "Idempotent writes", "Replay Ledger", "Creator", "Safe rollbacks", "PostgreSQL", (theme === "minimal" ? "Toolkit" : "Tech stack"), "TypeScript", "Example College", "Computing", "GPA 3.8", "Capstone: queues", "Example Certification", "Reliability award", "Français", "Fluent", "Community", "Mentoring"]) {
      expect(html).toContain(value);
    }
    expect(html).toContain('href="mailto:mara@example.test"');
    expect(html).toContain('href="tel:+15550100"');
    expect(html).toContain('href="https://example.test/repo?a=1&amp;b=2"');
  });

  it("sizes name segments with a numeric-only budget without changing the displayed name", () => {
    const resume = fixture();
    resume.basics.name = "Alexandria Featherstonehaugh";
    const long = renderSite(resume);
    resume.basics.name = "Sky Sample";
    const short = renderSite(resume);
    const budget = (html: string) => Number(html.match(/style="--name-fit:(\d+)"/)?.[1]);
    expect(budget(long)).toBeGreaterThan(budget(short));
    expect(long).toContain("Alexandria Featherstonehaugh</h1>");
    expect(short).toContain("Sky Sample</h1>");
    expect(long).toContain("100cqi / var(--name-fit, 1)");
    resume.basics.name = '";color:red;<script>bad()</script>';
    const escaped = renderSite(resume);
    expect(escaped).toMatch(/<h1 dir="auto" style="--name-fit:\d+">/);
    expect(escaped).not.toContain("<script>");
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
    const html = renderSite(resume, { documentTitle: attack, privacy: { phone: true } });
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
    const html = renderSite(resume, { privacy: { phone: true } });
    // The sole generated data URI is an icon resource, not a navigation
    // target. Preserve the original safe-scheme check for every other href.
    const withoutIcon = html.replace(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,[^"]+">/, "");
    const hrefs = [...withoutIcon.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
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
    const links = openings.filter(tag => /^<link\b/i.test(tag));
    expect(links).toHaveLength(1);
    expect(links[0]).toMatch(/^<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,%3Csvg[^"]+%3C%2Fsvg%3E">$/);
    expect(openings.filter(tag => tag !== links[0]).join(" ")).not.toMatch(/<(?:script|img|link|iframe|object|embed|audio|video|source|base)\b|\s(?:src|srcset|on[a-z]+)\s*=/i);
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

describe("D09 export privacy", () => {
  it("defaults phone off but preserves email and location; explicit opt-in restores telephone link", () => {
    const html = renderSite(fixture());
    expect(html).not.toContain("+1 555 0100");
    expect(html).not.toContain("tel:+15550100");
    expect(html).toContain("mara@example.test");
    expect(html).toContain("Sample city");
    expect(renderSite(fixture(), { privacy: { phone: true } })).toContain('href="tel:+15550100"');
  });
  it("removes hidden email and telephone from all emitted strings, links and title; locations only from structured fields", () => {
    const resume = fixture();
    resume.basics.headline = "Public design | mara@example.test | +1 (555) 0100 | Sample city";
    resume.basics.summary = ["Email MARA@EXAMPLE.TEST and call +1-555-0100", "Sample city"];
    resume.basics.contact.website = "https://example.test/?email=mara%40example.test";
    resume.basics.contact.profiles.push({ network: "website", label: "Phone", handle: "+15550100", url: "tel:+15550100" });
    resume.projects[0]!.links.push({ kind: "link", label: "Map", url: "https://example.test/Sample%20city" });
    resume.certifications[0]!.url = "mailto:mara@example.test";
    resume.extras[0]!.items.push("See Sample city or mara@example.test or +1 555 0100");
    const before = JSON.stringify(resume);
    const html = renderSite(resume, { privacy: { phone: false, email: false, location: false }, documentTitle: "Mara | mara@example.test | +15550100 | Sample city" });
    for (const value of ["mara@example.test", "mara%40example.test", "+1 555 0100", "+15550100", "+1-555-0100", "+1 (555) 0100", "mailto:", "tel:"]) {
      expect(html.toLowerCase()).not.toContain(value.toLowerCase());
    }
    expect(html).not.toContain("Remote");
    expect(html).toContain("Sample city");
    expect(html).toContain("https://example.test/Sample%20city");
    expect(html).toContain("Replay Ledger");
    expect(html).toContain("Northline Dispatch");
    expect(JSON.stringify(resume)).toBe(before);
  });
  it("never lets a disabled category leak through a different link scheme or percent-encoded text", () => {
    const resume = fixture();
    resume.projects[0]!.links.push({kind:"link",label:"Contact",url:"mailto:other@example.test"},{kind:"link",label:"Direct",url:"tel:+15550199"});
    resume.basics.headline = "Reference mara%2540example.test";
    const html = renderSite(resume,{privacy:{email:false,phone:false,location:true}});
    expect(html).not.toMatch(/mailto:|tel:|mara%2540example\.test|other@example\.test/i);
    expect(html).toContain("Sample city");
  });
  it("does not hide unrelated values when only one category is off", () => {
    const html = renderSite(fixture(), {privacy:{email:false,phone:true,location:true}});
    expect(html).not.toContain("mara@example.test");
    expect(html).toContain("tel:+15550100");
    expect(html).toContain("Sample city");
  });
});
describe("D09 fixed accent palette and precise privacy boundaries", () => {
  it("every accent meets WCAG AA normal-text contrast against the page background", () => {
    function luminance(hex: string) {
      const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255)
        .map(c => c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4);
      return rgb[0]!*0.2126 + rgb[1]!*0.7152 + rgb[2]!*0.0722;
    }
    expect(SITE_ACCENTS).toHaveLength(5);
    const choices=siteAccentsForTheme(theme);
    expect(new Set(choices.map(a=>a.color)).size).toBe(choices.length);
    for (const accent of choices) {
      for(const bg of [THEMES[theme].swatches[0],theme==="glass"?"#161620":"#ffffff"]) {
        const values=[luminance(bg),luminance(accent.color)].sort((a,b)=>b-a);
        expect((values[0]!+0.05)/(values[1]!+0.05)).toBeGreaterThanOrEqual(4.5);
      }
      expect(renderSite(fixture(),{accent:accent.id})).toContain("--accent: "+accent.color);
    }
    expect(accentColor("invalid" as SiteAccent,theme)).toBe(choices[0].color);
    expect(renderSite(fixture(),{accent:"red; background:url(https://evil.test)" as SiteAccent})).not.toContain("evil.test");
  });
  it("preserves ordinary short place words and surrounding text", () => {
    const resume = fixture();
    resume.basics.contact.location = "US";
    resume.basics.summary = ["Business status US +1 (555) 0100; preserve this text."];
    const html = renderSite(resume,{privacy:{location:false,phone:false}});
    expect(html).toContain("Business status");
    expect(html).toContain("preserve this text");
    expect(html).not.toContain("+1 (555) 0100");
    expect(html).toContain("Business status US");
  });
});
it("blocks the common national phone form but preserves place-name URLs", () => {
  const resume = fixture();
  resume.basics.contact.phone = "+1 202-555-0142";
  resume.basics.summary = ["Call 202-555-0142 to reach me.", "See https://example.test/sample-city"];
  resume.projects[0]!.links.push({kind:"link",label:"map",url:"https://example.test/sample_city"});
  const html = renderSite(resume,{privacy:{phone:false,location:false}});
  expect(html).not.toMatch(/202[\s().-]*555[\s().-]*0142/i);
  expect(html).toContain("https://example.test/sample-city");
  expect(html).toContain("https://example.test/sample_city");
  expect(html).toContain("Call ");
  expect(html).toContain("to reach me.");
});
describe("D09 Claude review: location is a field, not a global string deletion", () => {
  it("preserves Austin Reed, employer/school titles, email, links and prose while removing structured locations", () => {
    const resume = fixture();
    resume.basics.name = "Austin Reed";
    resume.basics.contact = { ...resume.basics.contact, email:"austin@example.com", location:"Austin",
      website:"https://example.test/austin", profiles:[] };
    resume.experience[0] = { ...resume.experience[0]!, role:"Remote Engineer", company:"Boston Consulting Works", location:"Boston",
      summary:"Built Bostonian access tools and a Remote Desktop client in Austin.", url:"https://example.test/boston" };
    resume.experience.push({...resume.experience[0]!, id:"e2", role:"Remote Developer", company:"Sample Employer", location:"Remote", summary:"Ordinary sentence about Chicago."});
    resume.education[0] = {...resume.education[0]!, institution:"University of Chicago", location:"Chicago", details:["Studied in Chicago."]};
    const before=JSON.stringify(resume);
    const html=renderSite(resume,{privacy:{location:false,email:true,phone:false}});
    for(const phrase of ["Austin Reed","Boston Consulting Works","University of Chicago","Remote Engineer","Remote Developer","austin@example.com","https://example.test/austin","https://example.test/boston","Built Bostonian access tools and a Remote Desktop client in Austin.","Ordinary sentence about Chicago.","Studied in Chicago."]) expect(html).toContain(phrase);
    expect(html).not.toContain('Open to new roles · Austin');
    expect(html).not.toContain('Boston · Full-time');
    expect(html).not.toContain('Remote · Full-time');
    expect(html).not.toContain('University of Chicago · Chicago');
    const projected=sitePrivacyFilter(resume,{location:false,phone:false,email:true}).sanitizedResume();
    expect(projected.basics.contact.location).toBeNull();
    expect(projected.experience.every(e=>e.location===null)).toBe(true);
    expect(projected.education.every(e=>e.location===null)).toBe(true);
    expect(projected.basics).toMatchObject({name:"Austin Reed", contact:{email:"austin@example.com", website:"https://example.test/austin"}});
    expect(JSON.stringify(resume)).toBe(before);
  });
  it.each(["Austin, TX", "123 Example Street, Austin, TX"])("removes a verbatim full contact line %s in prose only", location => {
    const resume=fixture();
    resume.basics.contact.location=location;
    resume.basics.summary=["Public intro: "+location+". Built in Austin."];
    resume.experience[0]!.company="Example Austin Company";
    resume.experience[0]!.summary="Contact "+location+" for details.";
    resume.projects[0]!.description="Ordinary Austin words.";
    const html=renderSite(resume,{privacy:{location:false,email:true}});
    expect(html).not.toContain(location);
    expect(html).toContain("Built in Austin.");
    expect(html).toContain("Example Austin Company");
    expect(html).toContain("Ordinary Austin words.");
  });
  it("leaves a short ambiguous place and location-slug links in prose when the location checkbox is off", () => {
    const resume=fixture();
    resume.basics.contact.location="US";
    resume.basics.summary=["Business status US and US-based work."];
    resume.projects[0]!.links.push({kind:"link",label:"Map",url:"https://example.test/US"});
    const html=renderSite(resume,{privacy:{location:false}});
    expect(html).toContain("Business status US and US-based work.");
    expect(html).toContain("https://example.test/US");
    expect(html).not.toContain("Open to new roles · US");
  });
});

});

describe("D20 chosen design", () => {
  it.each(THEME_IDS)("renders the selected design %s rather than always Minimal", theme => {
    const html=renderWebsite(fixture(),{theme});
    expect(html).toContain('data-theme="'+theme+'"');
    expect(html).toContain("Northline Dispatch");
    expect(html).toContain("Replay Ledger");
    expect(html).toContain("Example College");
    expect(html).toContain("Content-Security-Policy");
  });
});
it.each([["classic","#1d4e89"],["craft","#9a3412"],["dossier","#7f1d1d"]] as const)("gives %s the preview's accent unless the visitor picks another", (theme, color) => {
  expect(renderWebsite(fixture(),{theme,accent:defaultSiteAccent(theme)}).toLowerCase()).toContain("--accent: "+color);
  expect(renderWebsite(fixture(),{theme}).toLowerCase()).toContain("--accent: "+color);
});
it.each(THEME_IDS)("keeps 15 jobs and 40 skills in %s", theme => {
  const resume=fixture();
  resume.experience=Array.from({length:15},(_,i)=>({...resume.experience[0]!,id:"job-"+i,role:"Senior role "+(i+1),company:"Institution "+(i+1)}));
  resume.skills=Array.from({length:4},(_,g)=>({id:"group-"+g,category:"Group "+(g+1),inferred:false,items:Array.from({length:10},(_,k)=>"Skill-"+(g*10+k+1))}));
  const html=renderWebsite(resume,{theme});
  for(let i=1;i<=15;i++) expect(html).toContain("Institution "+i+"<");
  for(let i=1;i<=40;i++) expect(html).toMatch(new RegExp("Skill-"+i+"(?!\\d)"));
});
it("maps actual layout definitions to distinct hero, work and skill structures with no unsafe theme input", () => {
  for (const theme of THEME_IDS) {
    const html=renderWebsite(fixture(),{theme});
    const layout=THEMES[theme].layout;
    expect(html).toContain("hero-"+layout.hero);
    expect(html).toContain("exp-"+({rows:"row",cards:"card",timeline:"timeline",ledger:"ledger",field:"field",cv:"cv"})[layout.experience]);
    expect(html.includes('class="project-grid"')).toBe(layout.projects==="grid");
    if (layout.skills!=="definition") expect(html).toContain('class="'+({blocks:"skill-block",pills:"skill-pill",columns:"skill-column",chips:"skill-chip-card"})[layout.skills]+'"');
    expect(html).toContain("@media print");
    expect(html).toContain("color-scheme:light");
  }
  expect(renderWebsite(fixture(),{theme:'<script>evil</script>' as ThemeId})).toContain('data-theme="minimal"');
  expect(renderWebsite(fixture(),{theme:'<script>evil</script>' as ThemeId})).not.toContain("<script>evil");
});
describe.each(THEME_IDS)("D22 polish for %s", theme => {
  it.each([
    ["2020-01", "2024-01"],
    ["2020", "2024"],
    ["2020-01", "Present"],
    ["2020-01", "TBD"],
  ])("uses shared range wording for %s to %s", (start, end) => {
    const resume = fixture();
    const period = { start: coerceDate(start), end: coerceDate(end) };
    resume.experience[0]!.period = period;
    resume.projects[0]!.period = period;
    resume.education[0]!.period = period;
    resume.certifications[0]!.date = coerceDate(start);
    resume.awards[0]!.date = coerceDate(end);
    const html = renderWebsite(resume, { theme });
    expect(html.split(formatRange(period)).length - 1).toBe(3);
    expect(html).toContain(formatDate(coerceDate(start)));
    expect(html).toContain(formatDate(coerceDate(end)));
  });

  it("preserves unreadable raw dates and provides a neutral closing contact panel", () => {
    const resume = fixture();
    resume.experience[0]!.period = { start: coerceDate("2020-01"), end: date("not recorded") };
    resume.certifications[0]!.date = date("undocumented");
    const html = renderWebsite(resume, { theme });
    expect(html).toContain(formatRange(resume.experience[0]!.period));
    expect(html).toContain("undocumented");
    expect(html).toContain('<p class="contact-kicker">Contact</p>');
    expect(html).toContain("<h2>Get in touch</h2>");
    if (theme === "brutalist") expect(html).toContain('class="role-line"');
    // Unrecognized date text is still escaped and subject to the same privacy filter.
    resume.experience[0]!.period.end = date("not recorded <script> mara@example.test");
    const hidden = renderWebsite(resume, { theme, privacy: { email: false } });
    expect(hidden).toContain("&lt;script&gt;");
    expect(hidden).not.toContain("<script>");
    expect(hidden).not.toContain("mara@example.test");
  });
});

 it("renders simple contact destinations equally in downloaded sites", () => {
  const resume=fixture();
  resume.projects[0]!.links.push({kind:"link",label:"mail",url:"mailto:example@example.test?subject=Hi&bcc=other@example.test"});
  const html=renderWebsite(resume);
  expect(html).toContain('href="mailto:example@example.test"');
  expect(html).not.toContain('bcc=');
});
