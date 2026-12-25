import { tokenize, type SourceLine } from "./lines";
import { normalizeSource } from "./text";
import { classifySectionTitle, isPublicationSectionTitle, isShortCustomSectionTitle, normalizeHeading } from "./sections";

export const REFERENCES_OMITTED_MESSAGE = "References were left out of the portfolio and comparison. Your original text is unchanged.";

const REFERENCE_LABEL = /^(?:(?:professional|personal|employment|work|character)\s+)?(?:references?|referees)$/i;
const REFERENCE_REQUEST = /^(?:(?:professional|personal|employment|work|character)\s+)?(?:references?|referees)\s+(?:available|furnished|provided)\s+(?:upon|on)\s+request$/i;

export function isReferenceHeading(title: string): boolean {
  const normalized = normalizeHeading(title);
  // A conventional reference label followed by inline details is itself a
  // reference section, not a job or a contact row.
  const colon = normalized.indexOf(":");
  return REFERENCE_LABEL.test(normalized) || REFERENCE_REQUEST.test(normalized) ||
    (colon >= 0 && REFERENCE_LABEL.test(normalized.slice(0, colon).trim()));
}

function resumesSections(line: SourceLine, referenceLevel: number | null, separated: boolean): boolean {
  if (line.kind !== "text" && line.kind !== "heading") return false;
  if (line.kind === "heading" && referenceLevel !== null) {
    // Nested headings belong to the reference; a sibling or parent heading
    // always ends it, even if the owner uses an unfamiliar section name.
    return line.level <= referenceLevel;
  }
  const title = line.text;
  const match = classifySectionTitle(title);
  // Reference entries often carry a contact label, which is not a new
  // owner contact section unless explicitly marked as a Markdown heading.
  if (match && (match.strength === "strong" || line.style !== null)) {
    return match.kind !== "contact" || line.kind === "heading";
  }
  if (isPublicationSectionTitle(title) || isShortCustomSectionTitle(title)) return true;
  const inline = /^([^:]{2,40}):\s+\S/.exec(title);
  const inlineMatch = inline ? classifySectionTitle(inline[1]!) : null;
  // Inline entry labels ("Experience: knows me ...") are reference details.
  // Keep the established separated, explicit inline skills section idiom.
  return separated && inlineMatch?.strength === "strong" && inlineMatch.kind === "skills";
}

/** Remove reference sections before segmenting or reading any contact data.
 * Keep the original line numbers and a separator so following headings work. */
export function omitReferenceLines(lines: readonly SourceLine[]): { lines: SourceLine[]; first: number | null } {
  const kept: SourceLine[] = [];
  let inReferences = false;
  let referenceLevel: number | null = null;
  let first: number | null = null;
  let previous: SourceLine | null = null;
  for (const line of lines) {
    const separated = previous === null || previous.kind === "blank" || previous.kind === "rule";
    previous = line;
    if ((line.kind === "heading" || line.kind === "text") && isReferenceHeading(line.text)) {
      if (!inReferences) {
        kept.push({...line,raw:"",text:"",kind:"blank",style:null,level:0,links:[]});
        referenceLevel = line.kind === "heading" ? line.level : null;
      } else if (line.kind === "heading" && referenceLevel !== null) {
        referenceLevel = Math.min(referenceLevel, line.level);
      }
      inReferences = true;
      first ??= line.number;
      continue;
    }
    if (inReferences && resumesSections(line, referenceLevel, separated)) {
      inReferences = false;
      referenceLevel = null;
    }
    if (!inReferences) kept.push(line);
  }
  return {lines:kept,first};
}

/** Strict reference-section keys, not ordinary singular "reference" fields. */
export function isReferenceJsonKey(key: string): boolean {
  return /^(?:(?:professional|personal|employment|work|character))?(?:references|referees)(?:availableuponrequest)?$/i.test(key.replace(/[^a-z0-9]/gi,""));
}

export function omitJsonReferenceFields(value: unknown): {value: unknown; omitted: boolean} {
  let omitted = false;
  const visit = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(visit);
    if (item && typeof item === "object") {
      return Object.fromEntries(Object.entries(item).filter(([key]) => {
        if (!isReferenceJsonKey(key)) return true;
        omitted = true;
        return false;
      }).map(([key,entry])=>[key,visit(entry)]));
    }
    return item;
  };
  return {value:visit(value),omitted};
}

export function omitReferenceText(source: string): string {
  const filtered = omitReferenceLines(tokenize(normalizeSource(source)));
  return filtered.first === null ? source : filtered.lines.map(l=>l.raw).join("\n");
}
