import { parseResume } from "./index";
import { classifyUrl } from "./contact";
import { readLines } from "./lines";
import { segment } from "./segment";
import { normalizeSource, normalizeUrl } from "./text";
import type { FormatPreference, ParseResult, Resume } from "./types";
import type { JobEditResult } from "./job-edit";

export interface DetailsFields {
  name: string;
  headline: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  links: string[];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const partsOf = (source: string) => source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
const labels = { name: "Name", headline: "Headline", location: "Location", email: "Email", phone: "Phone", website: "Website" };
type DetailKey = keyof typeof labels;
const singleKeys = Object.keys(labels) as DetailKey[];

export function detailsFields(resume: Resume): DetailsFields {
  const { name, headline, contact } = resume.basics;
  return { name, headline, location: contact.location ?? "", email: contact.email ?? "",
    phone: contact.phone ?? "", website: contact.website ?? "", links: contact.profiles.map(p => p.url) };
}

export function canEditDetails(result: ParseResult) {
  return !result.isEmpty && result.format !== "json" && result.detected.format !== "json";
}

function safeUrl(raw: string): string | null {
  if (!raw) return "";
  try {
    const normalized = normalizeUrl(raw);
    const url = new URL(normalized);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username && !url.password ? normalized : null;
  } catch { return null; }
}

// Never edit a work, education, or summary line even if it repeats the same text.
// Contact header lines can include inline pipe-delimited chunks.
function contactIndices(source: string) {
  const outline = segment(readLines(normalizeSource(source)));
  return new Set([...outline.header, ...outline.sections.filter(s => s.kind === "contact").flatMap(s => s.lines)]
    .map(l => l.number - 1));
}

function candidates(source: string, old: string, next: string, label: string, canInsert: boolean) {
  const parts = partsOf(source);
  const indices = contactIndices(source);
  const variants = [...new Set([old, old.replace(/^https?:\/\//i, "")])].filter(Boolean);
  const result = new Set<string>();
  for (const variant of variants) {
    for (const index of indices) {
      const part = parts[index] ?? "";
      const line = part.replace(/(?:\r\n|\r|\n)$/, "");
      const eol = part.slice(line.length);
      const at = line.toLocaleLowerCase().indexOf(variant.toLocaleLowerCase());
      if (at < 0 || line.toLocaleLowerCase().indexOf(variant.toLocaleLowerCase(), at + variant.length) >= 0) continue;
      const updated = parts.slice();
      if (next) {
        updated[index] = line.slice(0, at) + next + line.slice(at + variant.length) + eol;
        result.add(updated.join(""));
      } else {
        // Remove only a whole contact line or one complete pipe-delimited chunk.
        const chunks = line.split(/\s*\|\s*/);
        const matches = chunks.map((c, i) => c.toLowerCase().includes(variant.toLowerCase()) ? i : -1).filter(i => i >= 0);
        const matching = chunks[matches[0] ?? -1]?.trim() ?? "";
        const exact = matching.toLowerCase() === variant.toLowerCase() ||
          matching.toLowerCase().endsWith(": " + variant.toLowerCase());
        if (!exact || matches.length !== 1) continue;
        if (chunks.length === 1) updated.splice(index, 1);
        else { chunks.splice(matches[0]!, 1); updated[index] = chunks.join(" | ") + eol; }
        result.add(updated.join(""));
      }
    }
  }
  if (next && canInsert) {
    const eol = source.match(/\r\n|\r|\n/)?.[0] ?? "\n";
    result.add(label + ": " + next + eol + source);
  }
  return [...result];
}

/** Rewrite only a demonstrably owned contact value. Reparse every candidate,
 * accept only the exact requested semantic change, and retain original bytes otherwise.
 * Unsupported ambiguous/structured layouts are explicitly refused. */
export function rewriteDetails(source: string, preference: FormatPreference, requested: DetailsFields): JobEditResult {
  const original = parseResume(source, preference);
  const fail = (label: string): JobEditResult => ({ ok: false, reason: "Folio couldn't safely change " + label + " without changing other résumé information. Nothing was saved." });
  if (same(detailsFields(original.resume), requested)) return { ok: true, source };
  if (!canEditDetails(original)) return fail("details in this format");
  if ([...singleKeys.map(k => requested[k]), ...requested.links].some(v => /[\r\n|]/.test(v))) return fail("a multi-line or separated field");
  let current = source;
  for (const key of singleKeys) {
    const parsed = parseResume(current, preference);
    const existing = detailsFields(parsed.resume)[key];
    if (existing === requested[key]) continue;
    let next = requested[key].trim();
    if (key === "website") {
      const url = safeUrl(next);
      if (url === null) return fail("Website");
      next = url;
    }
    const expected = structuredClone(parsed.resume);
    if (key === "name" || key === "headline") expected.basics[key] = next;
    else expected.basics.contact[key] = next || null;
    const canInsert = !existing || (key === "name" && parsed.diagnostics.some(d => d.code === "name-from-email")) ||
      (key === "headline" && parsed.diagnostics.some(d => d.code === "headline-fallback"));
    const valid = candidates(current, existing, next, labels[key], canInsert)
      .filter(candidate => same(parseResume(candidate, preference).resume, expected));
    if (valid.length !== 1) return fail(labels[key]);
    current = valid[0]!;
  }
  // Preserve link order. Edit a single link at a time; insertion/deletion and
  // multiple simultaneous links are refused if source ownership is ambiguous.
  const parsed = parseResume(current, preference);
  const previousLinks = detailsFields(parsed.resume).links;
  if (!same(previousLinks, requested.links)) {
    // Existing link slots are safe to edit if their unique text can be located.
    if (previousLinks.length !== requested.links.length) return fail("profile links");
    for (let i = 0; i < previousLinks.length; i++) {
      const before = parseResume(current, preference);
      const old = before.resume.basics.contact.profiles[i];
      if (!old || old.url === requested.links[i]) continue;
      const next = safeUrl(requested.links[i]!);
      if (!next) return fail("profile link");
      const updated = classifyUrl(next);
      if (updated.network === "website") return fail("profile link");
      const expected = structuredClone(before.resume);
      expected.basics.contact.profiles[i] = updated;
      const valid = candidates(current, old.url, next, old.label, false)
        .filter(candidate => same(parseResume(candidate, preference).resume, expected));
      if (valid.length !== 1) return fail("profile link");
      current = valid[0]!;
    }
  }
  return { ok: true, source: current };
}
