/**
 * Degree abbreviations people write with and without dots: "B.Sc.", "B. Eng.", "M.B.A.". The dots are taken out, so
 * that the patterns elsewhere need to know one spelling of each. "B.S.", "M.S." and "Ph.D." are known there already.
 */
const DOTTED: readonly [RegExp, string][] = (
  ["BSc", "BEng", "BTech", "BEd", "BCom", "BBA", "BFA", "MSc", "MEng", "MTech", "MBA", "MFA", "MPH", "MSW", "MPA", "MSN"] as const
).map((name) => {
  const parts = /^[BM][A-Z][a-z]+$/.test(name) ? [name[0]!, name.slice(1)] : [...name];
  return [new RegExp(`(?<![\\w.])${parts.join("\\.\\s?")}(?:\\.(?!\\w)|(?!\\w))`, "g"), name];
});

export const plainDegreeNames = (text: string) => DOTTED.reduce((left, [pattern, name]) => left.replace(pattern, name), text);
