import { stripLeadingSymbols, wordCount } from "./text";

export type SectionKind =
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education"
  | "certifications"
  | "awards"
  | "languages"
  | "contact"
  | "other";

export type KnownSectionKind = Exclude<SectionKind, "other">;

/** Sections whose content is a list of dated, titled entries. */
export const ENTRY_SECTIONS: ReadonlySet<SectionKind> = new Set(["experience", "projects", "education"]);

/**
 * "strong" aliases are unambiguous section titles. "weak" aliases ("Tools", "Languages") are only treated as
 * section headings when they appear with a structural heading style (Markdown heading, ALL CAPS, underline),
 * because inside an entry they are usually labels such as "Tools: Figma, Jira".
 */
const SECTION_ALIASES: Record<KnownSectionKind, { strong: readonly string[]; weak: readonly string[] }> = {
  summary: {
    strong: [
      "summary", "professional summary", "career summary", "executive summary", "profile", "professional profile",
      "about", "about me", "objective", "career objective", "overview", "bio", "introduction", "personal statement",
      "who i am",
    ],
    weak: [],
  },
  experience: {
    strong: [
      "experience", "work experience", "professional experience", "relevant experience", "employment",
      "employment history", "work history", "career history", "professional background", "industry experience",
      "technical experience", "academic & clinical appointments", "positions held", "career", "experience highlights", "leadership experience",
    ],
    weak: ["work", "positions"],
  },
  projects: {
    strong: [
      "projects", "selected projects", "personal projects", "side projects", "key projects", "notable projects",
      "featured projects", "open source", "open-source", "open source contributions", "open source projects",
      "portfolio", "selected work", "project experience", "academic projects", "things i've built", "things i have built",
    ],
    weak: ["work samples", "builds"],
  },
  skills: {
    strong: [
      "skills", "technical skills", "clinical skills", "trade skills", "top skills", "technical toolkit", "core competencies", "competencies", "areas of expertise", "expertise",
      "skills & tools", "skills and tools", "technical proficiencies", "proficiencies", "skill set", "skillset",
      "key skills", "core skills", "technical expertise", "tools & technologies", "tools and technologies",
      "skills & technologies", "skills and technologies", "tech stack", "technology stack", "skills & tooling",
    ],
    weak: ["technologies", "stack", "toolbox", "toolkit", "tools", "tech", "software"],
  },
  education: {
    strong: [
      "education", "academic background", "academics", "education & training", "education and training",
      "academic history", "training & education", "education & licensure", "education & licenses", "education & qualifications", "education & military training", "degrees", "formal education", "education & certifications", "education & credentials",
    ],
    weak: ["training", "qualifications"],
  },
  certifications: {
    strong: [
      "certifications", "certificates", "licenses & certifications", "licenses and certifications",
      "certifications & licenses", "licenses & endorsements", "licences & endorsements", "credentials", "courses & certifications", "professional certifications",
    ],
    weak: ["licenses", "courses"],
  },
  awards: {
    strong: [
      "awards", "honors", "honours", "honors & awards", "awards & honors", "awards & achievements", "achievements",
      "accomplishments", "recognition", "awards & recognition",
    ],
    weak: [],
  },
  languages: {
    strong: ["spoken languages", "human languages", "language proficiency"],
    weak: ["languages", "language skills", "language"],
  },
  contact: {
    strong: [
      "contact", "contact info", "contact information", "contact details", "links", "socials", "social",
      "find me", "get in touch", "elsewhere", "online",
    ],
    weak: [],
  },
};

const ALIAS_INDEX = new Map<string, { kind: KnownSectionKind; strength: "strong" | "weak" }>();
for (const [kind, aliases] of Object.entries(SECTION_ALIASES) as Array<[KnownSectionKind, (typeof SECTION_ALIASES)[KnownSectionKind]]>) {
  for (const alias of aliases.strong) ALIAS_INDEX.set(alias, { kind, strength: "strong" });
  for (const alias of aliases.weak) if (!ALIAS_INDEX.has(alias)) ALIAS_INDEX.set(alias, { kind, strength: "weak" });
}

/** Keyword fallback for heading variants that are not listed verbatim ("Relevant Industry Experience"). */
const KEYWORD_RULES: ReadonlyArray<[RegExp, KnownSectionKind]> = [
  [/\b(experience|employment|work history)\b/, "experience"],
  [/\bprojects?\b|\bopen[ -]source\b/, "projects"],
  [/\b(skills?|competenc(?:y|ies)|tech(?:nology)? stack|technolog(?:y|ies)|proficienc(?:y|ies))\b/, "skills"],
  [/\b(education|academic|degrees?)\b/, "education"],
  [/\b(certifications?|certificates?|licen[cs]es?)\b/, "certifications"],
  [/\b(awards?|honou?rs|achievements)\b/, "awards"],
  [/\b(summary|profile|objective|about)\b/, "summary"],
];

const TITLES_BY_LETTERS = new Map([...ALIAS_INDEX.keys()].map(title => [title.replace(/[^\p{L}]/gu, ""), title]));

/** The known title whose letters these are, wherever the spaces fell: "W O R K H I S T O R Y". */
export function sectionTitleFromLetters(text: string): string | null {
  return TITLES_BY_LETTERS.get(text.toLowerCase().replace(/[^\p{L}]/gu, "")) ?? null;
}

export interface SectionMatch {
  kind: KnownSectionKind;
  strength: "strong" | "weak";
}

/** Normalises a heading: strips emoji, numbering ("01.", "II —"), trailing colons and brackets. */
export function normalizeHeading(title: string): string {
  return stripLeadingSymbols(title)
    .toLowerCase()
    .replace(/^(?:\d{1,2}|[ivx]{1,4})\s*[.)\-–—:/]\s*/, "")
    .replace(/^[#>*\-–—\s[\]]+/, "")
    .replace(/[:.\-–—\s[\]]+$/, "")
    .replace(/\s+and\s+/g, " & ")
    .replace(/\s*&\s*/g, " & ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Classifies a heading. With `allowKeywords`, headings that merely contain a section keyword
 * ("Selected Open Source Work") are accepted as weak matches.
 */
export function classifySectionTitle(title: string, options: { allowKeywords?: boolean } = {}): SectionMatch | null {
  const normalized = normalizeHeading(title);
  if (!normalized || normalized.length > 48) return null;
  const exact = ALIAS_INDEX.get(normalized) ?? ALIAS_INDEX.get(normalized.replace(/\s*\(.*\)$/, "")) ??
    bilingualSectionMatch(normalized);
  if (exact) return exact;
  if (!options.allowKeywords || wordCount(normalized) > 4) return null;
  for (const [pattern, kind] of KEYWORD_RULES) {
    if (pattern.test(normalized)) return { kind, strength: "weak" };
  }
  return null;
}

/** Damerau–Levenshtein distance: insert, delete, replace, or swap two neighbouring letters. */
function editDistance(a: string, b: string): number {
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, beforeLast[j - 2]! + 1);
      row.push(cost);
    }
    beforeLast = last;
    last = row;
  }
  return last[b.length]!;
}

/** Same word with a typing slip: one edit from five letters, two from eight, or two swapped letters from four. */
export function isMisspelling(written: string, word: string): boolean {
  if (written === word) return true;
  // Singular and plural are both words, not slips.
  if (written + "s" === word || word + "s" === written) return false;
  if (word.length < 4 || Math.abs(written.length - word.length) > 2) return false;
  const distance = editDistance(written, word);
  if (word.length === 4) return distance === 1 && written.length === 4 && [...written].sort().join("") === [...word].sort().join("");
  return distance <= (word.length >= 8 ? 2 : 1);
}

const FUZZY_TITLES = [...ALIAS_INDEX].filter(([, match]) => match.strength === "strong")
  .map(([title, { kind }]) => ({ words: title.split(" "), kind }));

/**
 * The section kind of a known title written with a spelling slip ("Experiance", "Wrok Histroy").
 * Only supporting evidence: the caller has to check that the content agrees.
 */
export function fuzzySectionTitle(title: string): KnownSectionKind | null {
  const words = normalizeHeading(title).split(" ");
  if (words.length > 4) return null;
  return FUZZY_TITLES.find(known => known.words.length === words.length &&
    known.words.every((word, i) => isMisspelling(words[i]!, word)))?.kind ?? null;
}

/** A known section title followed by a translated label in another script. */
function bilingualSectionMatch(normalized: string): SectionMatch | undefined {
  const [primary = "", translated, ...rest] = normalized.split(/\s+\/\s+/);
  if (!translated || rest.length || !/^[\p{L}\p{M} ]+$/u.test(translated)) return undefined;
  const anotherScript = Array.from(translated).some(c => /\p{L}/u.test(c) && !/\p{Script_Extensions=Latin}/u.test(c));
  return anotherScript ? ALIAS_INDEX.get(primary) : undefined;
}

export function isBilingualSectionTitle(title: string): boolean {
  return Boolean(bilingualSectionMatch(normalizeHeading(title)));
}

/** Unambiguous custom headings that must not be swallowed by dated entries. */
export function isPublicationSectionTitle(title: string): boolean {
  const normalized = normalizeHeading(title).replace(/\s*\([^)]*\)$/, "");
  return /^(?:selected )?(?:publications(?:,? patents)?(?: & (?:whitepapers|white papers|patents))?|patents)$/.test(normalized);
}

/** Conventional non-paid sections, independent of their typography. */
export function isPortfolioExtraSectionTitle(title: string): boolean {
  const names = normalizeHeading(title).split(/\s*(?:&|\/)\s*/);
  const extraName = /^(?:hobbies|interests|volunteer(?:ing| experience| work)?|military service|additional information|professional memberships|affiliations|availability|community (?:involvement|service)|activities)$/;
  return names.every(name => extraName.test(name));
}

/** Familiar short custom section titles, which must not be mistaken for a credential code. */
export function isShortCustomSectionTitle(title: string): boolean {
  return isPortfolioExtraSectionTitle(title) || /^(?:clubs|other|goals|events|service|memberships|references|community)$/.test(normalizeHeading(title));
}

export const SECTION_TITLES: Record<KnownSectionKind, string> = {
  summary: "About",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  education: "Education",
  certifications: "Certifications",
  awards: "Awards",
  languages: "Languages",
  contact: "Contact",
};
