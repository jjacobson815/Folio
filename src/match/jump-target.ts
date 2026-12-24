import type { RequirementCategory } from "./types";

const HEADING_PATTERNS: Record<RequirementCategory, readonly RegExp[]> = {
  skill: [
    /^#{1,4}\s*(?:technical\s+)?skills\b/i,
    /^(?:technical\s+)?skills(?:\s*(?:&|and)\s*\w+)?\s*:?$/i,
    /^#{1,4}\s*(?:summary|profile|about)\b/i,
    /^(?:summary|profile|about)\s*:?$/i,
  ],
  certificate: [
    /^#{1,4}\s*(?:certifications?|licenses?(?:\s*(?:&|and)\s*certifications?)?)\b/i,
    /^(?:certifications?|licenses?(?:\s*(?:&|and)\s*certifications?)?)\s*:?$/i,
    /^#{1,4}\s*(?:technical\s+)?skills\b/i,
    /^(?:technical\s+)?skills\s*:?$/i,
    /^#{1,4}\s*education\b/i,
    /^education\s*:?$/i,
  ],
  education: [
    /^#{1,4}\s*education\b/i,
    /^education\s*:?$/i,
  ],
  years: [
    /^#{1,4}\s*(?:work\s+|professional\s+)?(?:experience|employment|work\s+history)\b/i,
    /^(?:work\s+|professional\s+)?(?:experience|employment|work\s+history)\s*:?$/i,
    /^#{1,4}\s*(?:summary|profile)\b/i,
    /^(?:summary|profile)\s*:?$/i,
  ],
  duty: [
    /^#{1,4}\s*(?:work\s+|professional\s+)?(?:experience|employment|work\s+history)\b/i,
    /^(?:work\s+|professional\s+)?(?:experience|employment|work\s+history)\s*:?$/i,
    /^#{1,4}\s*(?:summary|profile)\b/i,
    /^(?:summary|profile)\s*:?$/i,
  ],
};

/**
 * Finds the best 1-based line number in the raw résumé source for the user to add
 * a requirement that is not mentioned. Never modifies the résumé text.
 */
export function findTargetLineForRequirement(
  source: string,
  category: RequirementCategory,
): number {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const patterns = HEADING_PATTERNS[category];

  for (const pattern of patterns) {
    for (let i = 0; i < lines.length; i += 1) {
      const trimmed = (lines[i] ?? "").trim();
      if (pattern.test(trimmed)) {
        // Prefer the first content line below the heading if one exists, else the heading itself.
        const nextLine = i + 1;
        if (nextLine < lines.length) {
          return nextLine + 1; // 1-based
        }
        return i + 1;
      }
    }
  }

  // Fall back to the last non-empty line, or line 1 if empty.
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if ((lines[i] ?? "").trim().length > 0) {
      return i + 1;
    }
  }
  return 1;
}

/**
 * Extracts a short company or employer name from a job ad if plainly stated,
 * e.g. "Acme is hiring" or "Company: Acme", to suggest a copy name like "Maya Okafor, Acme".
 */
export function extractCompanyHintFromAd(adText: string): string | null {
  if (!adText.trim()) return null;
  const patterns: readonly RegExp[] = [
    /(?:^|\n)\s*(?:company|employer|organization)\s*[:|\t-]\s*([A-Z][A-Za-z0-9&'. -]{1,36})/i,
    /\b(?:about|join)\s+([A-Z][A-Za-z0-9&'.-]+(?:\s+[A-Z][A-Za-z0-9&'.-]+){0,2})\b/,
    /\b([A-Z][A-Za-z0-9&'.-]+(?:\s+[A-Z][A-Za-z0-9&'.-]+){0,2})\s+(?:is\s+hiring|is\s+seeking|is\s+looking\s+for|seeks)\b/,
  ];
  const stopWords = new Set(["we", "our", "the", "a", "an", "this", "us", "you", "team", "company", "role", "position", "job", "equal"]);
  for (const pat of patterns) {
    const m = pat.exec(adText);
    const raw = m?.[1]?.trim().replace(/[.,;:!?]+$/, "").trim();
    if (!raw) continue;
    const firstWord = raw.split(/\s+/)[0]?.toLowerCase() ?? "";
    if (stopWords.has(firstWord)) continue;
    if (raw.length >= 2 && raw.length <= 36) return raw;
  }
  return null;
}

/**
 * Suggests a copy title such as "Maya Okafor, Acme" (or "Maya Okafor, copy" when no employer is given).
 */
export function suggestCopyTitle(baseLabel: string, adText?: string): string {
  const cleanBase = baseLabel.trim() || "Untitled résumé";
  const company = adText ? extractCompanyHintFromAd(adText) : null;
  const suffix = company ?? "copy";
  return `${cleanBase}, ${suffix}`.slice(0, 80);
}
