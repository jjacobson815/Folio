import type { DateRange, DateValue, Resume } from "../../parser/types";
import { accentColor, sitePrivacyFilter, type SiteAccent, type SitePrivacy } from "./site-options";

export interface SiteRenderOptions {
  /** Optional browser-tab title. All supplied text is escaped. */
  documentTitle?: string;
  privacy?: Partial<SitePrivacy>;
  accent?: SiteAccent;
}

/** Use this for all resume-derived text and attribute values, never raw HTML. */
function escapeHtml(value: string): string {
  const replacements: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => replacements[character] ?? character);
}

function present(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function dateText(value: DateValue | null): string {
  if (!value) return "";
  if (value.isPresent) return "Present";
  return value.raw || (value.year === null ? "" : String(value.year));
}

function rangeText(period: DateRange | null): string {
  if (!period) return "";
  return [dateText(period.start), dateText(period.end)].filter(present).join(" – ");
}

function joinText(values: Array<string | null | undefined>): string {
  return values.filter(present).join(" · ");
}

/** Only explicit, non-obfuscated absolute URLs with an allowed scheme are clickable. */
function safeHref(value: string): string | null {
  const candidate = value.trim();
  const containsControl = Array.from(candidate).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 32 || code === 127 || /\s/.test(character);
  });
  if (!/^(?:https?:\/\/|mailto:|tel:)/i.test(candidate) || containsControl) return null;
  try {
    const parsed = new URL(candidate);
    if (!["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) return null;
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") && (!parsed.hostname || parsed.username || parsed.password)) return null;
    if ((parsed.protocol === "mailto:" || parsed.protocol === "tel:") && (!parsed.pathname || /%0[ad]/i.test(candidate))) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/** Unsafe destinations stay visible as text. Navigating a safe link requires a click. */
function link(label: string, destination: string | null): string {
  if (!present(destination)) return escapeHtml(label);
  const text = present(label) ? label : destination;
  const href = safeHref(destination);
  if (href === null) return escapeHtml(text === destination ? text : `${text} (${destination})`);
  return `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${escapeHtml(text)}</a>`;
}

function paragraph(value: string | null | undefined, muted = false): string {
  return present(value) ? `<p dir="auto"${muted ? ' class="meta"' : ""}>${escapeHtml(value)}</p>` : "";
}

function list(values: string[]): string {
  const items = values.filter(present);
  return items.length ? `<ul>${items.map((value) => `<li dir="auto">${escapeHtml(value)}</li>`).join("")}</ul>` : "";
}

function section(title: string, contents: string, id: string): string {
  return contents ? `<section id="${escapeHtml(id)}" aria-labelledby="${escapeHtml(id)}-heading"><h2 id="${escapeHtml(id)}-heading" dir="auto">${escapeHtml(title)}</h2><div class="section-body">${contents}</div></section>` : "";
}

function item(titleMarkup: string, metadata: string, details: string): string {
  return `<article class="entry">${titleMarkup ? `<h3 dir="auto">${titleMarkup}</h3>` : ""}${paragraph(metadata, true)}${details}</article>`;
}

const STYLES = (accent: string) => `
:root { color-scheme: light; --ink: #111111; --muted: #505050; --rule: #dedede; --accent: ${accent}; }
* { box-sizing: border-box; }
body { margin: 0; color: var(--ink); background: #fcfcfc; font: 1rem/1.65 system-ui, -apple-system, "Segoe UI", Arial, sans-serif; overflow-wrap: anywhere; }
main { width: min(100%, 64rem); margin-inline: auto; padding: 2rem clamp(1rem, 4vw, 2.75rem) 3rem; }
header { padding-block: 2rem 3rem; }
.eyebrow, .meta, nav { color: var(--muted); font-size: .875rem; }
.eyebrow { letter-spacing: .08em; text-transform: uppercase; }
h1, h2, h3 { font-family: Georgia, "Times New Roman", serif; font-weight: 400; line-height: 1.15; margin: 0; }
h1 { font-size: clamp(2.6rem, 7vw, 5rem); letter-spacing: -.045em; margin-block: .7rem; }
h2 { color: var(--accent); font-size: clamp(1.8rem, 3.6vw, 2.5rem); letter-spacing: -.03em; }
h3 { font-size: 1.5rem; }
.headline { font-size: clamp(1.1rem, 3vw, 1.55rem); color: var(--muted); margin: .5rem 0; }
.lead { font-size: 1.15rem; max-width: 60ch; }
p { margin: .5rem 0; }
a { color: var(--accent); text-decoration: underline; text-underline-offset: .2em; }
a:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
nav { display: flex; flex-wrap: wrap; gap: .65rem 1.2rem; padding-block: 1rem; border-bottom: 1px solid var(--rule); }
section { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2.4fr); gap: 1.5rem 2rem; padding-block: 2.5rem; border-top: 1px solid var(--rule); }
.section-body, .entry, dd { min-width: 0; }
.entry { border-bottom: 1px solid var(--rule); padding-block: 1.15rem; }
.entry:first-child { padding-top: 0; }
.entry:last-child { border-bottom: 0; padding-bottom: 0; }
ul { margin: .7rem 0; padding-inline-start: 1.3rem; }
li + li { margin-top: .3rem; }
dl { margin: 0; }
dt { color: var(--muted); font-size: .875rem; font-weight: 600; padding-top: .7rem; }
dd { margin: 0 0 .75rem; }
.credentials > h3 { margin-block: 1.2rem .65rem; }
.credentials > h3:first-child { margin-top: 0; }
.contact-list { display: flex; flex-wrap: wrap; gap: .6rem 1.25rem; list-style: none; padding: 0; }
.contact-list li { margin: 0; min-width: 0; }
footer { border-top: 1px solid var(--rule); padding-block: 2rem 0; }
@media (max-width: 640px) {
  main { padding-top: 1rem; }
  header { padding-block: 1.2rem 2rem; }
  section { grid-template-columns: minmax(0, 1fr); gap: 1rem; padding-block: 1.8rem; }
}
@page { margin: 14mm; }
@media print {
  body { background: white; font-size: 10.5pt; }
  main { width: 100%; padding: 0; }
  nav { display: none; }
  header { padding-block: 0 1rem; }
  h1 { font-size: 32pt; }
  h2 { font-size: 19pt; }
  h3 { font-size: 13pt; }
  section { display: block; padding-block: 1rem; }
  section > h2 { margin-bottom: .75rem; }
  h1, h2, h3, dt { break-after: avoid; }
  p, li { orphans: 3; widows: 3; }
  a { color: #111111; }
}
`;

/** Render one self-contained, offline Minimal-style portfolio document. */
export function renderSite(resume: Resume, options: SiteRenderOptions = {}): string {
  const filter = sitePrivacyFilter(resume, options.privacy);
  const { basics, experience, projects, skills, education, certifications, awards, languages, extras } = filter.sanitizedResume();
  const name = present(basics.name) ? basics.name : "Your Name";
  const sectionBlocks: Array<{ id: string; title: string; html: string }> = [];
  function addSection(id: string, title: string, contents: string) {
    if (contents) sectionBlocks.push({ id, title, html: section(title, contents, id) });
  }

  if (basics.summary.length > 1) addSection("about", "About", basics.summary.slice(1).map((value) => paragraph(value)).join(""));
  addSection("experience", "Experience", experience.map((entry) => item(
    escapeHtml(entry.role || entry.company),
    joinText([entry.location, entry.employmentType, rangeText(entry.period)]),
    (entry.company && entry.role ? `<p dir="auto">${link(entry.company, entry.url)}</p>` : entry.url ? `<p dir="auto">${link(entry.company || "Company website", entry.url)}</p>` : "")
      + paragraph(entry.summary) + list(entry.highlights) + paragraph(entry.technologies.join(" · "), true),
  )).join(""));
  addSection("projects", "Selected work", projects.map((project) => item(
    escapeHtml(project.name),
    joinText([project.role, rangeText(project.period)]),
    paragraph(project.description) + list(project.highlights) + paragraph(project.technologies.join(" · "), true)
      + (project.links.length ? `<ul class="contact-list">${project.links.map((entry) => `<li dir="auto">${link(entry.label, entry.url)}</li>`).join("")}</ul>` : ""),
  )).join(""));
  if (skills.length) addSection("skills", "Toolkit",
    (skills.some((group) => group.inferred) ? paragraph("Inferred from experience and projects.", true) : "")
    + `<dl>${skills.map((group) => `<dt dir="auto">${escapeHtml(group.category)}</dt><dd dir="auto">${escapeHtml(group.items.join(", "))}</dd>`).join("")}</dl>`);

  const credentialGroups: string[] = [];
  function addGroup(title: string, contents: string) {
    if (contents) credentialGroups.push(`<h3>${escapeHtml(title)}</h3>${contents}`);
  }
  addGroup("Education", education.map((entry) => item(
    escapeHtml([entry.degree, entry.field].filter(present).join(" in ") || entry.institution),
    joinText([entry.degree || entry.field ? entry.institution : null, entry.location, rangeText(entry.period)]),
    (entry.score ? paragraph(`GPA ${entry.score}`) : "") + list(entry.details),
  )).join(""));
  addGroup("Certifications", certifications.map((entry) => item(
    escapeHtml(entry.name), joinText([entry.issuer, dateText(entry.date)]),
    entry.url ? `<p dir="auto">${link("Verify", entry.url)}</p>` : "",
  )).join(""));
  addGroup("Awards", awards.map((entry) => item(
    escapeHtml(entry.title), joinText([entry.issuer, dateText(entry.date)]), paragraph(entry.summary),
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

  const nav = sectionBlocks.length || contactLinks.length
    ? `<nav aria-label="Portfolio sections">${sectionBlocks.map(({ id, title }) => `<a href="#${escapeHtml(id)}">${escapeHtml(title)}</a>`).join("")}${contactLinks.length ? '<a href="#contact">Contact</a>' : ""}</nav>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>${escapeHtml(present(options.documentTitle) ? (filter.text(options.documentTitle).trim() || name) : name)}</title>
<style>${STYLES(accentColor(options.accent))}</style>
</head>
<body>
<main>
${nav}
<header>
${joinText([basics.availability, contact.location]) ? `<p class="eyebrow" dir="auto">${escapeHtml(joinText([basics.availability, contact.location]))}</p>` : ""}
<h1 dir="auto">${escapeHtml(name)}</h1>
${present(basics.headline) ? `<p class="headline" dir="auto">${escapeHtml(basics.headline)}</p>` : ""}
${present(basics.summary[0]) ? `<p class="lead" dir="auto">${escapeHtml(basics.summary[0])}</p>` : ""}
</header>
${sectionBlocks.map(({ html }) => html).join("\n")}
${contactLinks.length ? `<footer id="contact"><h2>Contact</h2><ul class="contact-list">${contactLinks.map((markup) => `<li dir="auto">${markup}</li>`).join("")}</ul></footer>` : ""}
</main>
</body>
</html>
`;
}
