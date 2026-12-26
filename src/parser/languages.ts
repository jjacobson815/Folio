import { hasAnyDate } from "./dates";
import { splitList } from "./text";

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
export const spokenLanguageIn = (text: string): string | null => SPOKEN.exec(text)?.[0] ?? null;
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

/** The languages on one line, one by one. "I speak Polish and Greek." loses its lead-in, and "fluent in" covers both. */
export function languagePieces(text: string): string[] {
  const spoken = statesLanguages(text) ? text.replace(/[.!]+$/, "").replace(/^(?:i\s+|i['’]m\s+|i\s+am\s+)?(?:(?:can|also)\s+)*(?:speaks?\s+(?=.)|am\s+)?(?:both\s+)?/i, "") : text;
  return splitList(spoken).flatMap(item => {
    const shared = /^(fluent|bilingual|proficient|conversational)\s+in\s+(?:both\s+)?(.+)$/i.exec(item);
    const names = shared ? splitJoinedLanguages(shared[2]!) : [];
    return names.length > 1 ? names.map(name => `${shared![1]} in ${name}`) : splitJoinedLanguages(item);
  });
}

const FILLER = /^(?:i|am|i'm|can|also|both|and|or|in|at|of|the|a|to|with|as|my|is|are|me|home|very|well|language|languages|level|second|other|&)$/i;

/** "I speak English and Spanish." or "Polish - fluent": names of languages and how well, and nothing else to say. */
export function statesLanguages(text: string): boolean {
  if (!listsSpokenLanguages([text]) || !namesSpokenLanguage(text)) return false;
  const rest = text.replace(new RegExp(SPOKEN.source, "giu"), " ").replace(new RegExp(LEVEL_WORD.source, "gi"), " ")
    .split(/[^\p{L}'’]+/u).filter(word => word && !FILLER.test(word.replace("’", "'")));
  return rest.length === 0;
}
