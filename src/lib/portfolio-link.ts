/** Only explicit, non-obfuscated absolute URLs with an allowed scheme are clickable. */
export function safePortfolioHref(value: string): string | null {
  let candidate = value.trim();
  if (/^mailto:/i.test(candidate)) candidate = candidate.split("?")[0]!;
  const containsControl = Array.from(candidate).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 32 || code === 127 || /\s/.test(character);
  });
  if (candidate.startsWith("#")) return containsControl ? null : candidate;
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

