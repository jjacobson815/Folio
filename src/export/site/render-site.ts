import type { Resume, ResumeStats } from "../../parser/types";
import { formatDate, formatRange } from "../../parser/dates";
import { hasTechnicalSkillMajority, skillCountLabel } from "../../parser/taxonomy";
import { THEMES, isThemeId, type ThemeDefinition, type ThemeId } from "../../lib/themes";
import { accentColor, sitePrivacyFilter, type SiteAccent, type SitePrivacy } from "./site-options";
import { siteStyles } from "./site-theme";
import { safePortfolioHref } from "../../lib/portfolio-link";

export interface SiteRenderOptions {
  /** Optional browser-tab title. All supplied text is escaped. */
  documentTitle?: string;
  privacy?: Partial<SitePrivacy>;
  accent?: SiteAccent;
  theme?: ThemeId;
  stats?: ResumeStats;
}

/** Use this for all resume-derived text and attribute values, never raw HTML. */
function escapeHtml(value: string): string {
  const replacements: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => replacements[character] ?? character);
}

/** Only initials from the already privacy-filtered displayed name enter the
 * self-contained favicon. No URL, hidden contact field or placeholder name. */
function faviconMarkup(name: string, accent: string): string {
  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  const graphemes = (value: string) => segmenter
    ? Array.from(segmenter.segment(value), part => part.segment)
    : Array.from(value.matchAll(/\p{L}\p{M}*/gu), part => part[0]);
  const firstLetter = (word: string) => {
    const first = graphemes(word).find(part => /\p{L}/u.test(part));
    if (!first) return "";
    // Bound unusual combining strings and allow letters/marks only, including
    // script joiners. Keep a single grapheme when uppercase expands (ß → SS).
    const safe = /^[\p{L}\p{M}\u200c\u200d]{1,16}$/u.test(first)
      ? first : first.match(/\p{L}/u)?.[0] ?? "";
    const upper = safe.toUpperCase();
    return graphemes(upper).length === 1 ? upper : safe;
  };
  const words = name.normalize("NFC").trim().split(/\s+/u).filter(word => /\p{L}/u.test(word));
  const initials = words.length ? [firstLetter(words[0]!), ...(words.length > 1 ? [firstLetter(words.at(-1)!)] : [])].filter(Boolean) : [];
  const background = initials.length ? accent : "#64748b";
  const channels = background.slice(1).match(/../g)!.map(value => {
    const channel = parseInt(value, 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  const luminance = .2126 * channels[0]! + .7152 * channels[1]! + .0722 * channels[2]!;
  const foreground = (luminance + .05) / .05 >= 1.05 / (luminance + .05) ? "#000000" : "#ffffff";
  const symbol = initials.length
    ? '<text x="16" y="16" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-weight="700" font-size="' +
      (initials.length === 1 ? 20 : 14) + '" fill="' + foreground + '">' + escapeHtml(initials.join("")) + '</text>'
    : '<circle cx="16" cy="16" r="6" fill="' + foreground + '"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="' +
    background + '"/>' + symbol + '</svg>';
  return '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,' + encodeURIComponent(svg) + '">';
}

function present(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function joinText(values: Array<string | null | undefined>): string {
  return values.filter(present).join(" · ");
}

/** Unsafe destinations stay visible as text. Navigating a safe link requires a click. */
function link(label: string, destination: string | null): string {
  if (!present(destination)) return escapeHtml(label);
  const text = present(label) ? label : destination;
  const href = safePortfolioHref(destination);
  if (href === null) return escapeHtml(text === destination ? text : `${text} (${destination})`);
  return `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${escapeHtml(text)}</a>`;
}

function paragraph(value: string | null | undefined, muted = false): string {
  return present(value) ? `<p dir="auto"${muted ? ' class="meta"' : ""}>${escapeHtml(value)}</p>` : "";
}

function list(values: string[]): string {
  const items = values.filter(present);
  return items.length ? `<ul class="bullets">${items.map((value) => `<li dir="auto">${escapeHtml(value)}</li>`).join("")}</ul>` : "";
}

function section(title: string, contents: string, id: string): string {
  if (!present(title)) return `<section id="${escapeHtml(id)}"><div class="section-body">${contents}</div></section>`;
  return contents ? `<section id="${escapeHtml(id)}" aria-labelledby="${escapeHtml(id)}-heading"><h2 id="${escapeHtml(id)}-heading" dir="auto">${escapeHtml(title)}</h2><div class="section-body">${contents}</div></section>` : "";
}

function entryHeading(markup: string): string {
  return present(markup) ? `<h3 dir="auto">${markup}</h3>` : "";
}

function item(titleMarkup: string, metadata: string, details: string): string {
  return `<article class="entry">${entryHeading(titleMarkup)}${paragraph(metadata, true)}${details}</article>`;
}

function experienceMarkup(entry: Resume["experience"][number], layout: ThemeDefinition["layout"]["experience"]): string {
  const hasRole = present(entry.role);
  const hasCompany = present(entry.company);
  const role = entryHeading(escapeHtml(hasRole ? entry.role : entry.company));
  const company = hasCompany && hasRole ? '<p dir="auto">' + link(entry.company, entry.url) + "</p>" :
    entry.url ? '<p dir="auto">' + link(hasCompany ? entry.company : "Company website", entry.url) + "</p>" : "";
  const dates = formatRange(entry.period);
  const details = paragraph(entry.summary) + list(entry.highlights) + paragraph(entry.technologies.join(" · "), true);
  const metadata = joinText([entry.location, entry.employmentType]);
  // Side-by-side layouts keep their date column for a job with no dates, without an empty paragraph to read out.
  const dateColumn = dates ? '<p class="entry-date" dir="auto">' + escapeHtml(dates) + "</p>" : '<span aria-hidden="true"></span>';
  if (layout === "cards") {
    const heading = hasCompany ? entryHeading(link(entry.company, entry.url)) : role;
    const roleLine = hasCompany && hasRole ? '<p class="role-line" dir="auto">' + escapeHtml(entry.role) + "</p>" : "";
    const header = heading || dates ? '<div class="entry-heading">' + heading +
      (dates ? '<p class="entry-date" dir="auto">' + escapeHtml(dates) + "</p>" : "") + "</div>" : "";
    return '<article class="entry exp-card">' + header + '<div class="entry-content">' + roleLine +
      (hasCompany ? "" : company) + paragraph(metadata, true) + details + "</div></article>";
  }
  if (layout === "timeline") {
    return '<article class="entry exp-timeline"><div class="entry-content">' + role +
      company + paragraph(joinText([metadata, dates]), true) + details + "</div></article>";
  }
  if (layout === "ledger") {
    const header = role || company || dates ? '<div class="entry-heading"><div>' + role + company + "</div>" +
      (dates ? '<p class="entry-date" dir="auto">' + escapeHtml(dates) + "</p>" : "") + "</div>" : "";
    return '<article class="entry exp-ledger">' + header + '<div class="entry-content">' +
      paragraph(metadata, true) + details + "</div></article>";
  }
  const rowClass = layout === "field" ? "exp-field" : layout === "cv" ? "exp-cv" : "exp-row";
  return '<article class="entry ' + rowClass + '">' + dateColumn + '<div class="entry-content">' +
    role + company + paragraph(metadata, true) + details + "</div></article>";
}

function skillsMarkup(skills: Resume["skills"], layout: ThemeDefinition["layout"]["skills"]): string {
  const note = skills.some(group => group.inferred) ? paragraph("Inferred from experience and projects.", true) : "";
  if (layout === "definition") {
    const terms = skills.map(group => present(group.category)
      ? '<dt dir="auto">' + escapeHtml(group.category) + '</dt><dd dir="auto">' + escapeHtml(group.items.join(", ")) + "</dd>"
      : "");
    if (terms.every(Boolean)) return note + "<dl>" + terms.join("") + "</dl>";
    return note + skills.map((group, i) => terms[i] ? "<dl>" + terms[i] + "</dl>" : paragraph(group.items.join(", "))).join("");
  }
  const className =
    layout === "blocks" ? "skill-block" :
    layout === "columns" ? "skill-column" :
    layout === "chips" ? "skill-chip-card" : "skill-pill";
  return note + '<div class="skill-grid">' + skills.map(group => '<div class="' + className + '">' +
    entryHeading(escapeHtml(group.category)) + '<ul class="skill-tags">' + group.items.filter(present).map(value => '<li dir="auto">' +
    escapeHtml(value) + "</li>").join("") + "</ul></div>").join("") + "</div>";
}

function heroStats(stats: ResumeStats | undefined, technical: boolean): string {
  if (!stats) return "";
  const data: Array<[number | null, string, string]> = [
    [stats.yearsOfExperience, "Years experience", "+"],
    [stats.roles, stats.roles === 1 ? "Role" : "Roles", ""],
    [stats.projects, stats.projects === 1 ? "Project" : "Projects", ""],
    [stats.technologies, skillCountLabel(technical, stats.technologies), ""],
  ];
  const items = data.filter(([n]) => typeof n === "number" && Number.isFinite(n) && n > 0);
  return items.length ? '<dl class="hero-stats">' + items.map(([value, label, suffix]) =>
    "<div><dt>" + label + "</dt><dd>" + String(value) + suffix + "</dd></div>").join("") + "</dl>" : "";
}

/** A conservative em-width budget for the widest unbroken name segment.
 * Count uppercase glyphs for Brutal and leave room for non-Latin fallback fonts.
 * Only the numeric estimate enters CSS, never user-provided text. */
function nameFit(name: string): number {
  let widest = 1;
  for (const word of name.toUpperCase().match(/[^\s-]+-?/gu) ?? []) {
    let width = 0;
    for (const character of word) {
      width += /[MW]/.test(character) ? 1.2 : /[I1'-]/.test(character) ? .65 : /[A-Z0-9]/.test(character) ? .92 : 1.2;
    }
    widest = Math.max(widest, width);
  }
  return Math.ceil(widest);
}

function heroMarkup(name: string, basics: Resume["basics"], contactLinks: string[], theme: ThemeDefinition, technical: boolean, stats?: ResumeStats): string {
  const contact = basics.contact;
  const eyebrow = joinText([basics.availability, contact.location]);
  const identity = '<div class="hero-identity">' + (eyebrow && theme.layout.hero !== "banner" ? '<p class="eyebrow" dir="auto">' + escapeHtml(eyebrow) + "</p>" : "") +
    '<h1 dir="auto" style="--name-fit:' + nameFit(name) + '">' + escapeHtml(name) + "</h1>" +
    (present(basics.headline) ? '<p class="headline" dir="auto">' + escapeHtml(basics.headline) + "</p>" : "") + "</div>";
  const lead = present(basics.summary[0]) ? '<p class="lead" dir="auto">' + escapeHtml(basics.summary[0]) + "</p>" : "";
  const links = contactLinks.length ? '<ul class="contact-list hero-links">' + contactLinks.slice(0, 3).map(markup => '<li dir="auto">' + markup + "</li>").join("") + "</ul>" : "";
  const counts = heroStats(stats, technical);
  if (theme.layout.hero === "blocks") {
    return '<header class="hero hero-blocks"><div class="hero-block">' + identity + counts + "</div>" + lead + links + "</header>";
  }
  if (theme.layout.hero === "banner") {
    const bar = eyebrow ? '<div class="hero-banner-bar" dir="auto">' + escapeHtml(eyebrow) + "</div>" : "";
    return '<header class="hero hero-banner">' + bar + '<div class="hero-banner-grid">' + identity + counts + "</div>" + lead + links + "</header>";
  }
  return '<header class="hero hero-' + theme.layout.hero + '">' + identity + lead + links + counts + "</header>";
}

/** Escape text for a metadata attribute. "=" is encoded too, so résumé text can never look like an attribute. */
const escapeMeta = (value: string): string => escapeHtml(value).replace(/=/g, "&#61;");

/** Compact, privacy-safe summary for meta description and Open Graph tags (<= 160 chars). */
function metaDescription(name: string, basics: Resume["basics"]): string {
  const parts = [basics.headline, basics.summary[0]].filter(present).map((s) => s.replace(/\s+/g, " ").trim());
  const raw = parts.length ? parts.join(" — ") : `${name} — Portfolio`;
  if (raw.length <= 160) return raw;
  const cut = raw.slice(0, 157);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—\-]+$/, "").trim() + "...";
}

/** Render one self-contained, offline portfolio document in the selected design. */
export function renderSite(resume: Resume, options: SiteRenderOptions = {}): string {
  const filter = sitePrivacyFilter(resume, options.privacy);
  const theme = THEMES[isThemeId(options.theme) ? options.theme : "minimal"];
  const { basics, experience, projects, skills, education, certifications, awards, languages, extras } = filter.sanitizedResume();
  const technical = hasTechnicalSkillMajority(resume.skills);
  const name = present(basics.name) ? basics.name : "Your Name";
  const sectionBlocks: Array<{ id: string; title: string; html: string }> = [];
  function addSection(id: string, title: string, contents: string) {
    if (contents) sectionBlocks.push({ id, title, html: section(title, contents, id) });
  }

  if (basics.summary.length > 1) addSection("about", "About", basics.summary.slice(1).map((value) => paragraph(value)).join(""));
  addSection("experience", "Experience", experience.map(entry => experienceMarkup(entry, theme.layout.experience)).join(""));
  const projectItems = projects.map((project) => item(
    escapeHtml(project.name),
    joinText([project.role, formatRange(project.period)]),
    paragraph(project.description) + list(project.highlights) + paragraph(project.technologies.join(" · "), true)
      + (project.links.length ? '<ul class="contact-list">' + project.links.map(entry => '<li dir="auto">' + link(entry.label, entry.url) + "</li>").join("") + "</ul>" : ""),
  )).join("");
  addSection("projects", theme.id === "brutalist" ? "Projects" : "Selected work",
    projectItems && theme.layout.projects === "grid" ? '<div class="project-grid">' + projectItems + "</div>" : projectItems);
  if (skills.length) addSection("skills", technical ? (theme.id === "minimal" ? "Toolkit" : "Tech stack") : "Skills", skillsMarkup(skills, theme.layout.skills));

  const credentialGroups: string[] = [];
  function addGroup(title: string, contents: string) {
    if (contents) credentialGroups.push(`<h3>${escapeHtml(title)}</h3>${contents}`);
  }
  addGroup("Education", education.map((entry) => item(
    escapeHtml([entry.degree, entry.field].filter(present).join(" in ") || entry.institution),
    joinText([entry.degree || entry.field ? entry.institution : null, entry.location, formatRange(entry.period)]),
    (entry.score ? paragraph(`GPA ${entry.score}`) : "") + list(entry.details),
  )).join(""));
  addGroup("Certifications", certifications.map((entry) => item(
    escapeHtml(entry.name), joinText([entry.issuer, formatDate(entry.date)]),
    entry.url ? `<p dir="auto">${link("Verify", entry.url)}</p>` : "",
  )).join(""));
  addGroup("Awards", awards.map((entry) => item(
    escapeHtml(entry.title), joinText([entry.issuer, formatDate(entry.date)]), paragraph(entry.summary),
  )).join(""));
  addGroup("Languages", languages.map((entry) => item(escapeHtml(entry.language), entry.fluency || "", "")).join(""));
  if (credentialGroups.length) {
    const title = education.length ? (certifications.length || awards.length ? "Education & credentials" : "Education") : "Credentials";
    addSection("credentials", title, `<div class="credentials">${credentialGroups.join("")}</div>`);
  }
  extras.forEach((entry, index) => addSection(`extra-${index + 1}`, entry.title, list(entry.items)));

  const contact = basics.contact;
  const contactLinks: string[] = [];
  if (present(contact.email)) contactLinks.push(link(contact.email, `mailto:${contact.email}`));
  if (present(contact.phone)) {
    const normalized = contact.phone.replace(/[^\d+]/g, "");
    contactLinks.push(link(contact.phone, normalized ? `tel:${normalized}` : null));
  }
  if (present(contact.website)) contactLinks.push(link(contact.website, contact.website));
  for (const profile of contact.profiles) {
    contactLinks.push(link(joinText([profile.label, profile.handle]), profile.url));
  }

  const titledSections = sectionBlocks.filter(({ title }) => present(title));
  const nav = titledSections.length || contactLinks.length
    ? `<nav aria-label="Portfolio sections">${titledSections.map(({ id, title }) => `<a href="#${escapeHtml(id)}">${escapeHtml(title)}</a>`).join("")}${contactLinks.length ? '<a href="#contact">Contact</a>' : ""}</nav>`
    : "";
  const pageTitle = present(options.documentTitle) ? (filter.heading(options.documentTitle).trim() || name) : name;
  const description = metaDescription(name, basics);
  return `<!doctype html>
<html lang="en" data-theme="${theme.id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>${escapeHtml(pageTitle)}</title>
${faviconMarkup(basics.name, accentColor(options.accent, theme.id))}
<meta name="description" content="${escapeMeta(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeMeta(pageTitle)}">
<meta property="og:description" content="${escapeMeta(description)}">
<style>${siteStyles(theme.id, options.accent)}</style>
</head>
<body>
<a class="skip-link" href="#main-content">Skip to content</a>
<main id="main-content" tabindex="-1">
${nav}
${heroMarkup(name, basics, contactLinks, theme, technical, options.stats)}
${sectionBlocks.map(({ html }) => html).join("\n")}
${contactLinks.length ? `<footer id="contact"><p class="contact-kicker">Contact</p><h2>Get in touch</h2><ul class="contact-list">${contactLinks.map((markup) => `<li dir="auto">${markup}</li>`).join("")}</ul></footer>` : ""}
</main>
</body>
</html>
`;
}
