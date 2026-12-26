import { hasAnyDate } from "./dates";

/** Names of spoken languages, for telling "Languages: English, Polish" from "Languages: Go, Python". */
const SPOKEN = new RegExp(String.raw`(?<!\p{L})(?:` + (
  "english spanish french german italian portuguese polish russian ukrainian romanian bulgarian serbian croatian bosnian slovak slovenian czech " +
  "hungarian greek turkish albanian macedonian lithuanian latvian estonian finnish swedish norwegian danish icelandic dutch flemish irish gaelic " +
  "welsh catalan basque galician arabic hebrew yiddish persian farsi dari pashto kurdish armenian georgian azerbaijani kazakh uzbek hindi urdu punjabi " +
  "bengali gujarati marathi tamil telugu kannada malayalam sinhala nepali burmese thai lao khmer cambodian vietnamese hmong karen mandarin cantonese " +
  "chinese taiwanese hokkien japanese korean mongolian tibetan malay indonesian javanese tagalog filipino ilocano cebuano visayan hawaiian samoan " +
  "tongan maori chamorro marshallese swahili amharic tigrinya oromo somali yoruba igbo hausa twi akan fante wolof lingala kinyarwanda kirundi shona zulu " +
  "xhosa afrikaans creole kreyol patois navajo quechua nahuatl mixtec latin esperanto asl"
).split(" ").join("|") + String.raw`|(?:american\s+)?sign\s+language|k'iche'|mam(?=\s*(?:$|[,(–-])))(?!\p{L})`, "iu");

const LEVEL = String.raw`(?:native(?:\s+speaker)?|first\s+language|mother\s+tongue|bilingual|fluent(?:ly)?|proficient|conversational|intermediate|advanced|basic|beginner|elementary|limited|some|a\s+little)`;
const LEVEL_WORD = new RegExp(String.raw`\b(?:${LEVEL}|(?:speak|read|writ|understand)(?:s|e|ing)?|spoken|written|professional|working|full|proficiency|good|well)\b`, "i");
const LEADING_LEVEL = new RegExp(String.raw`^(?:(?:i\s+)?speaks?\s+)?(${LEVEL})(?:\s+(?:in|with|speaker\s+of))?\s*:?\s+(.+)$`, "i");

export const namesSpokenLanguage = (text: string): boolean => SPOKEN.test(text);
export const isLanguageLevel = (text: string): boolean => LEVEL_WORD.test(text) && !SPOKEN.test(text);

/** Whether every line is about spoken languages: names, or how well one is spoken. */
export function listsSpokenLanguages(lines: readonly string[]): boolean {
  return lines.some(namesSpokenLanguage) && lines.every(line => line.length <= 120 && !hasAnyDate(line) && (namesSpokenLanguage(line) || LEVEL_WORD.test(line)));
}

/** "Fluent in Polish" or "basic Polish": the level written before the name. */
export function splitLeadingLevel(text: string): { language: string; fluency: string } | null {
  const match = LEADING_LEVEL.exec(text);
  return match && SPOKEN.test(match[2]!) ? { language: match[2]!, fluency: match[1]! } : null;
}

/** "English and Polish" or "English/Polish" as separate names; anything else unchanged. */
export function splitJoinedLanguages(text: string): string[] {
  const names = text.split(/\s+(?:and|&)\s+|\s*\/\s*/i);
  return names.length > 1 && names.every(name => SPOKEN.test(name)) ? names : [text];
}
