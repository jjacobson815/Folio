import { EMAIL_RE, emptyContact, scanContactLines, isLocationLike, type ContactScan } from "./contact";
import { isProse } from "./entries";
import {
  contactLines,
  isCredentialEntry,
  interpretAwards,
  interpretCertifications,
  interpretCustom,
  interpretEducation,
  interpretEntrySection,
  interpretExperience,
  interpretLanguages,
  interpretProject,
  interpretSkills,
  interpretSummary,
} from "./interpret";
import { namesCourse } from "./headings";
import { isKnownShortCredentialCode, readLines, type SourceLine } from "./lines";
import { findDateRange, isLoneDate } from "./dates";
import { segment, type RawSection } from "./segment";
import { classifySectionTitle, SECTION_TITLES } from "./sections";
import { omitReferenceLines, REFERENCES_OMITTED_MESSAGE } from "./references";
import { roleScore } from "./roles";
import { titleCase, wordCount } from "./text";
import type { Diagnostic, Resume, SkillGroup } from "./types";

const NAME_RE = /^[\p{Lu}][\p{L}'’.-]*(?:\s+(?:[\p{Lu}][\p{L}'’.-]*|de|da|del|della|di|du|la|le|van|von|der|den|bin|al|y|dos|das))*$/u;
const NOT_A_NAME = /\b(resume|résumé|curriculum|vitae|cv|portfolio|engineer|developer|designer|manager|summary|profile|experience|contact)\b/i;

/** Patricia "Patty" Nowak, Robert (Bob) Hale: one or two capitalised words set apart inside or after a name. */
const NICKNAME_RE = /\s+(?:["“”„]([^"“”„()]+)["“”]|[‘'’]([^‘'’()]+)[’']|\(["“‘']?([^"“”‘'()]+)["”’']?\))(?=\s|,|$)/u;

/** The name without its nickname, so the rest can be judged as a name. */
function withoutNickname(text: string): string {
  const match = NICKNAME_RE.exec(text);
  const nickname = (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
  if (!match || !match.index || !NAME_RE.test(nickname) || wordCount(nickname) > 2 || isLocationLike(nickname) || roleScore(nickname)) return text;
  return text.slice(0, match.index) + text.slice(match.index + match[0].length);
}

/** Title case for a name in capitals, with its nickname and generation as people write them. */
function nameCase(name: string): string {
  return titleCase(name).replace(/(?<=\s["“„‘'(]+)\p{Ll}/gu, letter => letter.toUpperCase())
    .replace(/(?<=[\s,])(?:ii|iii|iv)$/i, numeral => numeral.toUpperCase());
}

function looksLikeName(written: string, isHeading: boolean): boolean {
  const text = withoutNickname(written);
  const words = wordCount(text);
  if (words < (isHeading ? 1 : 2) || words > 5 || text.length > 50) return false;
  return NAME_RE.test(text) && !NOT_A_NAME.test(text);
}


// Recognise common explicit name adornments without treating an arbitrary header
// (a job title, address or URL) as a name. Credentials are not part of the name.
const POST_NOMINAL_RE = /^(?:CPhT|PharmD|M\.Ed\.|[A-Z][A-Z0-9]{1,11}(?:v\d+)?|(?:[A-Z]\.){2,}|(?:Ph|Ed|M|B|D)\.?(?:D|Sc|S|A|Phil)\.?)$/;
const GENERATIONAL_SUFFIX_RE = /^(?:Jr\.?|Sr\.?|I{2,3}|IV|V)$/i;

function explicitName(text: string, isHeading: boolean): string | null {
  // Corporate designators are not personal credentials, even in an H1.
  if (/(?:^|[\s,])(?:Corp\.?|Corporation|Inc\.?|Incorporated|LLC|LLP|L\.L\.C\.?|L\.L\.P\.?|Ltd\.?|Limited|PLC|GmbH|Co\.)$/i.test(text.trim())) return null;
  const headingName = isHeading && wordCount(text) <= 6 && !isProse(text) && !NOT_A_NAME.test(text) && !/\d/.test(text);
  if (headingName || looksLikeName(text, isHeading)) return text;

  const [base = "", ...postNominals] = text.split(/\s*,\s*/);
  if (postNominals.length && looksLikeName(base, isHeading) && GENERATIONAL_SUFFIX_RE.test(postNominals[0] ?? "") &&
      postNominals.slice(1).every(suffix => POST_NOMINAL_RE.test(suffix))) return base + ", " + postNominals[0];
  if (postNominals.length && looksLikeName(base, isHeading) &&
      postNominals.every(suffix => POST_NOMINAL_RE.test(suffix) && !GENERATIONAL_SUFFIX_RE.test(suffix))) {
    return base;
  }

  // A bilingual name can include an alternate script and an optional flag.
  // Keep both written names rather than transliterating from an email address.
  const [primary = "", alternate, ...rest] = text.split(/\s+\/\s+/);
  if (alternate && !rest.length && looksLikeName(primary, isHeading)) {
    const alias = alternate.replace(/\s+\p{Regional_Indicator}{2}$/u, "").trim();
    const hasNonLatinLetter = Array.from(alias).some(c => /\p{L}/u.test(c) && !/\p{Script_Extensions=Latin}/u.test(c));
    if (hasNonLatinLetter && /^[\p{L}\p{M}][\p{L}\p{M}'’.\- ]{0,49}$/u.test(alias)) {
      return primary + " / " + alias;
    }
  }
  return null;
}

const DOCUMENT_BANNER = /^(?:(?:my\s+)?(?:r[ée]sum[ée]|cv|curriculum vitae)|page \d+(?: of \d+)?)$/i;

interface Identity {
  name: string;
  headline: string;
  prose: string[];
}

/** Picks name, headline and loose summary prose from the header chunks the contact scan did not consume. */
function resolveIdentity(scan: ContactScan, headerLines: ReadonlySet<SourceLine>): Identity {
  let name = scan.labeledName ?? "";
  let headline = scan.labeledHeadline ?? "";
  const prose: string[] = [];

  for (const { line, chunks } of scan.leftovers) {
    if (!headerLines.has(line)) continue;
    let index = 0;
    if (!name) {
      const first = chunks[0] ?? "";
      const isHeading = line.kind === "heading";
      // Markdown H1s are trusted as names even when unconventionally cased ("maya okafor").
      const candidate = explicitName(first, isHeading);
      const small = candidate ?? (scan.leftovers[0]!.line === line ? lowercaseName(first, scan.contact.email) : null);
      if (small) {
        name = small;
        index = 1;
      }
    }
    const rest = chunks.slice(index);
    if (!rest.length) continue;
    const joined = rest.join(" — ");
    if (name && !headline && !isProse(joined) && wordCount(joined) <= 16 && !/[.!?]$/.test(joined)) {
      headline = joined;
      continue;
    }
    for (const chunk of rest) if (!DOCUMENT_BANNER.test(chunk)) prose.push(chunk);
  }

  if (name && name === name.toUpperCase()) name = nameCase(name);
  return { name: name.replace(/^#+\s*/, "").trim(), headline, prose };
}

/** "dina.crowe@…" and "dcrowe88@…" both belong to Dina Crowe. */
function isOwnerOf(email: string, name: string): boolean {
  const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L} ]/gu, "");
  const local = plain(email.split("@")[0]!), words = plain(name).split(" ").filter(Boolean);
  const last = words.at(-1) ?? "";
  return last.length >= 3 && local.includes(last) || (words[0] ?? "").length >= 4 && local.includes(words[0]!);
}

/** "ingrid t. solheim" above ingrid.solheim@…: the address says that these words are the name. */
function lowercaseName(text: string, email: string | null): string | null {
  const words = text.split(/\s+/);
  if (!email || words.length < 2 || words.length > 4 || !words.every(word => /^\p{Ll}[\p{L}'’-]*\.?$/u.test(word))) return null;
  const plain = (value: string) => value.normalize("NFD").replace(/[^\p{L}]/gu, "").toLowerCase();
  const local = plain(email.split("@")[0]!), first = plain(words[0]!), last = plain(words.at(-1)!);
  return last.length >= 3 && [first + last, last + first, first[0]! + last, last + first[0]!].includes(local) || local === plain(text) ? nameCase(text) : null;
}

function describeEntry(role: string, company: string): string {
  if (role && company) return `“${role}” at ${company}`;
  return `“${role || company}”`;
}

export interface StructuredParse {
  resume: Resume;
  diagnostics: Diagnostic[];
}

/** Parses Markdown or plain-text resumes into the typed schema. */
export function parseStructuredText(source: string): StructuredParse {
  const diagnostics: Diagnostic[] = [];
  const filtered = omitReferenceLines(readLines(source));
  const lines = filtered.lines;
  if (filtered.first !== null) diagnostics.push({
    level: "info", code: "references-omitted", message: REFERENCES_OMITTED_MESSAGE, line: filtered.first,
  });
  const outline = segment(lines);
  const asides = lines.filter(line => line.aside === "skill");
  if (asides.length) diagnostics.push({
    level: "info", code: "side-column-items", line: asides[0]!.number,
    message: `${asides.length === 1 ? `“${asides[0]!.text}” was` : `“${asides[0]!.text}” and ${asides.length - 1} more were`} between the lines of a job, so Folio moved ${asides.length === 1 ? "it" : "them"} out of the job and into your skills.`,
  });
  const moved = lines.filter(line => line.aside === "heading");
  if (moved.length) diagnostics.push({
    level: "info", code: "side-column-items", line: moved[0]!.number,
    message: `${moved.length === 1 ? `“${moved[0]!.text}” was` : `“${moved[0]!.text}” and ${moved.length - 1} more headings were`} mixed in with other lines, so Folio read ${moved.length === 1 ? "it as a section of its own" : "them as sections of their own"}.`,
  });
  // A combined, explicitly named education/licenses section often finishes
  // with standalone certificates. Split only a recognized trailing run of
  // at least two after a dated academic qualification; never guess from prose.
  for (let i = 0; i < outline.sections.length; i++) {
    const section = outline.sections[i]!;
    if (section.kind !== "education" || !/^education\s+(?:&|and)\s+licen[cs]es$/i.test(section.title)) continue;
    const content = section.lines.filter(l => l.kind !== "blank" && l.kind !== "rule");
    let boundary = content.length;
    while (boundary > 0 && isKnownShortCredentialCode(content[boundary - 1]!.text)) boundary--;
    const first = content[boundary];
    if (!first || content.length - boundary < 2 ||
        !content.slice(0, boundary).some(l => findDateRange(l.text))) continue;
    const credentials = section.lines.filter(l => l.number >= first.number);
    section.lines = section.lines.filter(l => l.number < first.number);
    outline.sections.splice(++i, 0, { kind: "certifications", title: "Certifications", level: section.level, line: first.number, lines: credentials });
  }
  // LinkedIn PDF pastes can put the Contact/Skills/Certifications sidebar
  // before the visible identity. Recover only a trailing name/headline/city
  // triplet that matches the explicitly supplied email, not a credential.
  if (!outline.header.some(l => looksLikeName(l.text, l.kind === "heading"))) {
    const contactEmail = outline.sections.filter(s => s.kind === "contact").flatMap(s => s.lines)
      .map(l => EMAIL_RE.exec(l.text)?.[0]).find(Boolean);
    const canonicalIdentity = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}]/gu, "");
    const local = canonicalIdentity(contactEmail?.split("@")[0] ?? "");
    if (local) for (let i = 0; i + 1 < outline.sections.length; i++) {
      const section = outline.sections[i]!;
      const next = outline.sections[i+1]!;
      if (!["summary", "experience"].includes(next.kind)) continue;
      const content = section.lines.filter(l => l.kind !== "blank" && l.kind !== "rule");
      // Some two-column exports finish a skills sidebar before the visually
      // separate name/headline. The exact email local part and physical gap
      // identify those two written lines, not a guessed identity.
      if (section.kind === "skills" && next.kind === "experience") {
        const [name, headline] = content.slice(-2);
        const previous = content.at(-3);
        if (previous && name && headline && name.number > previous.number + 1 &&
            headline.number === name.number + 1 && next.line > headline.number + 1 &&
            explicitName(name.text, false) && canonicalIdentity(name.text) === local &&
            !isProse(headline.text) && wordCount(headline.text) <= 16) {
          outline.header.push(name, headline);
          section.lines = section.lines.filter(l => l !== name && l !== headline);
          break;
        }
      }
      // The same with any list above, and with a headline or a place or neither below the name.
      const gapAt = content.findLastIndex((line, at) => at > 0 && line.number > (content[at - 1]!.last ?? content[at - 1]!.number) + 1);
      const own = gapAt > 0 ? content.slice(gapAt) : [];
      if (["skills", "certifications", "languages", "contact"].includes(section.kind) && own.length >= 1 && own.length <= 3 && next.line > own.at(-1)!.number + 1 &&
          explicitName(own[0]!.text, false) && isOwnerOf(contactEmail!, own[0]!.text) &&
          own.slice(1).every((line, at) => line.kind === "text" && !isProse(line.text) && (at === 0 || isLocationLike(line.text)))) {
        outline.header.push(...own);
        section.lines = section.lines.filter(l => !own.includes(l));
        break;
      }
      if (section.kind !== "certifications") continue;
      const [name, headline, location] = content.slice(-3);
      if (name && headline && location && explicitName(name.text, false) && canonicalIdentity(name.text) === local &&
          isLocationLike(location.text) && !isProse(headline.text)) {
        outline.header.push(name, headline, location);
        section.lines = section.lines.filter(l => ![name, headline, location].includes(l));
        break;
      }
    }
  }

  if (outline.inferred) {
    diagnostics.push({
      level: "info",
      code: "sections-inferred",
      message: "No section headings found — work history was inferred from date ranges.",
      line: outline.sections[0]?.line ?? null,
    });
  } else if (!outline.sections.length) {
    diagnostics.push({
      level: "warning",
      code: "no-sections",
      message: "No section headings detected. Add headings such as “Experience”, “Projects” or “## Skills” for richer results.",
      line: null,
    });
  }

  const byKind = (kind: RawSection["kind"]) => outline.sections.filter((section) => section.kind === kind);

  const seenKinds = new Map<string, number>();
  for (const section of outline.sections) {
    if (section.kind === "other") continue;
    const count = (seenKinds.get(section.kind) ?? 0) + 1;
    seenKinds.set(section.kind, count);
    if (count === 2) {
      diagnostics.push({
        level: "info",
        code: "section-merged",
        message: `Multiple “${SECTION_TITLES[section.kind]}” sections were merged.`,
        line: section.line,
      });
    }
  }

  // A contact-only footer can follow the final skills list. A separated
  // line with a complete email, phone and recognizable location is not
  // a skill; do not infer contact data from reference/prose lines.
  const footerContact: SourceLine[] = [];
  let rejectedFooter: SourceLine | undefined;
  const lastSection = outline.sections.at(-1);
  if (lastSection?.kind === "skills") {
    const content = lastSection.lines.filter(l => l.kind !== "blank" && l.kind !== "rule");
    const last = content.at(-1);
    const previous = content.at(-2);
    if (last?.kind === "text" && previous && last.number > previous.number + 1 && EMAIL_RE.test(last.text)) {
      const footer = scanContactLines([last]);
      const known = scanContactLines([...outline.header, ...byKind("contact").flatMap(contactLines)]).contact;
      if (!footer.leftovers.length && footer.contact.email && footer.contact.phone && footer.contact.location) {
        const sameEmail = known.email?.toLowerCase() === footer.contact.email.toLowerCase();
        // An email-less header needs positive layout evidence: a genuine
        // skills list before the footer, with no intervening heading/person.
        const clearSkillsList = !known.email && /[,;|]/.test(previous.text) &&
          content.slice(0, -1).every(l => l.kind !== "heading" &&
            !looksLikeName(l.text, false) && !/^(?:professional |personal )?references?\b/i.test(l.text));
        if (sameEmail || clearSkillsList) {
          footerContact.push(last);
          lastSection.lines = lastSection.lines.filter(l => l !== last);
        } else {
          rejectedFooter = last;
        }
      }
    }
  }

  const headerSet = new Set(outline.header);
  const scan = scanContactLines([...outline.header, ...byKind("contact").flatMap(contactLines), ...footerContact], emptyContact());
  const identity = resolveIdentity(scan, headerSet);
  const contact = scan.contact;
  if (!contact.email) {
    // The legacy whole-document email fallback must not undo the footer
    // ownership guard or take an email from an explicit references block.
    const eligible = lines.filter(l => l !== rejectedFooter);
    const email = EMAIL_RE.exec(eligible.map(l => l.raw).join("\n"));
    if (email) contact.email = email[0];
  }

  const summarySections = byKind("summary");
  // Prose above the first heading comes first, also when a Summary section follows.
  const summary = [...identity.prose, ...summarySections.flatMap(interpretSummary)];

  const experience = byKind("experience").flatMap((section) =>
    interpretEntrySection(section, "experience").map((entry) => {
      const parsed = interpretExperience(entry);
      // "Skills" as somebody's employer: another column was pasted in between the lines of this job.
      const mixed = [parsed.role, parsed.company].some(name => {
        const match = classifySectionTitle(name);
        return match?.strength === "strong" || match?.kind === "languages" || match?.kind === "certifications";
      });
      if (!parsed.role && (parsed.company || parsed.summary) && !entry.titleEmployerUnsure) {
        // The import review reports a missing employer; nothing else reports a missing title.
        diagnostics.push({
          level: "warning",
          code: "experience-untitled",
          message: parsed.company ? `No job title found for ${describeEntry("", parsed.company)}.` : "An experience entry has text but no role or company line above it.",
          line: entry.line,
        });
      } else if (!parsed.role && !parsed.company && parsed.highlights.length) {
        diagnostics.push({
          level: "warning",
          code: "experience-untitled",
          message: "An experience entry has highlights but no role or company line above them.",
          line: entry.line,
        });
      } else if (!parsed.period || isLoneDate(parsed.period) && parsed.period.start?.year == null) {
        diagnostics.push({
          level: "info",
          code: "experience-undated",
          message: `No dates found for ${describeEntry(parsed.role, parsed.company)}.`,
          line: entry.line,
        });
      }
      if (entry.titleEmployerUnsure || mixed) {
        diagnostics.push({
          level: "info",
          code: "job-title-employer-unsure",
          message: `Title and employer were a close call for ${describeEntry(parsed.role, parsed.company)}.`,
          line: entry.line,
        });
      }
      return parsed;
    }),
  );

  const projects = byKind("projects").flatMap((section) => interpretEntrySection(section, "projects").map(interpretProject));
  const educationSections = byKind("education");
  const educationCredentials: RawSection[] = [];
  const education = educationSections.flatMap(section => {
    const combined = /\beducation\s*&\s*(?:certifications|qualifications)\b/i.test(section.title);
    return interpretEntrySection(section, "education").flatMap(entry => {
      // Preserve professional credentials listed beside schools without
      // falsely representing them as academic institutions.
      const first = entry.header[0]?.text ?? "";
      if (combined && (/^Member(?:ship)? of\b/i.test(first) || /\bCertified(?:\s*\(|\s*$)/i.test(first)) ||
          isCredentialEntry(entry, section.title) && !(entry.header.length === 1 && namesCourse(first))) {
        const numbers = new Set([...entry.header, ...entry.body, ...entry.bullets].map(line => line.line));
        educationCredentials.push({ ...section, kind: "certifications", lines: section.lines.filter(line => numbers.has(line.number)) });
        return [];
      }
      return [interpretEducation(entry)];
    });
  });

  const skillGroups: Array<Omit<SkillGroup, "id">> = byKind("skills").flatMap(interpretSkills);
  const certifications = [...byKind("certifications"), ...educationCredentials].flatMap(interpretCertifications);
  const awards = byKind("awards").flatMap(interpretAwards);
  const languages = byKind("languages").flatMap(interpretLanguages);

  const extras = byKind("other")
    .map((section) => ({ title: section.title, items: interpretCustom(section), line: section.line }))
    .filter((section) => section.items.length > 0);
  for (const extra of extras) {
    diagnostics.push({
      level: "info",
      code: "custom-section",
      message: `“${extra.title}” isn't a standard section — it's shown as a custom block.`,
      line: extra.line,
    });
  }

  const resume: Resume = {
    basics: {
      name: identity.name,
      headline: identity.headline,
      availability: scan.availability,
      summary,
      contact,
    },
    experience: experience.map((entry, index) => ({ id: `experience-${index}`, ...entry })),
    projects: projects.map((entry, index) => ({ id: `project-${index}`, ...entry })),
    skills: skillGroups.map((group, index) => ({ id: `skills-${index}`, ...group })),
    education: education.map((entry, index) => ({ id: `education-${index}`, ...entry })),
    certifications: certifications.map((entry, index) => ({ id: `certification-${index}`, ...entry })),
    awards: awards.map((entry, index) => ({ id: `award-${index}`, ...entry })),
    languages: languages.map((entry, index) => ({ id: `language-${index}`, ...entry })),
    extras: extras.map((extra, index) => ({ id: `extra-${index}`, title: extra.title, items: extra.items })),
  };

  return { resume, diagnostics };
}
