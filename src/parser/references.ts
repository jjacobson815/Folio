import { tokenize, type SourceLine } from "./lines";
import { classifySectionTitle, isPublicationSectionTitle, isShortCustomSectionTitle, normalizeHeading } from "./sections";

export const REFERENCES_OMITTED_MESSAGE = "References were left out of the portfolio and comparison. Your original text is unchanged.";

export function isReferenceHeading(title: string): boolean {
  return /^(?:(?:professional|personal|employment|work|character)\s+)?(?:references?|referees)(?:\s+available\s+upon\s+request)?$/i.test(normalizeHeading(title));
}

function resumesSections(line: SourceLine): boolean {
  if (line.kind !== "text" && line.kind !== "heading") return false;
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
  return inlineMatch?.strength === "strong" && inlineMatch.kind !== "contact";
}

/** Remove reference sections before segmenting or reading any contact data.
 * Keep the original line numbers and a separator so following headings work. */
export function omitReferenceLines(lines: readonly SourceLine[]): { lines: SourceLine[]; first: number | null } {
  const kept: SourceLine[] = [];
  let inReferences = false;
  let first: number | null = null;
  for (const line of lines) {
    if ((line.kind === "heading" || line.kind === "text") && isReferenceHeading(line.text)) {
      if (!inReferences) kept.push({...line,raw:"",text:"",kind:"blank",style:null,level:0,links:[]});
      inReferences = true;
      first ??= line.number;
      continue;
    }
    if (inReferences && resumesSections(line)) inReferences = false;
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
  const filtered = omitReferenceLines(tokenize(source.replace(/\r\n?/g,"\n")));
  return filtered.first === null ? source : filtered.lines.map(l=>l.raw).join("\n");
}
