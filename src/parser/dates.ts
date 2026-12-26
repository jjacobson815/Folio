import { stripInlineMarkdown } from "./text";
import type { DateRange, DateValue } from "./types";

const MONTH_INDEX: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
const SEASON_INDEX: Record<string, number> = { spring: 3, summer: 6, fall: 9, autumn: 9, winter: 12 };
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;
const SEASON = String.raw`(?:springs?|summers?|falls?|autumns?|winters?)`;
const YEAR = String.raw`(?:19\d{2}|20\d{2})(?!\d)`;
const SHORT_YEAR = String.raw`'\d{2}(?!\d)`;
const MONTH_NUMBER = String.raw`(?:0?[1-9]|1[0-2])`;
const PRESENT = String.raw`(?:present|current(?:ly)?|now|today|ongoing|to\s+date|till\s+date|date)`;

const QUARTER = String.raw`Q[1-4]\s+${YEAR}`;
const US_FULL_DATE = String.raw`${MONTH_NUMBER}/(?:1[3-9]|2\d|3[01])/${YEAR}`;
const DMY_FULL_DATE = String.raw`(?:1[3-9]|2\d|3[01])/${MONTH_NUMBER}/${YEAR}`;
const SHORT_MONTH_YEAR = String.raw`${MONTH_NUMBER}/\d{2}(?!\d)`;
const UNKNOWN_END = String.raw`(?:\?{1,3}(?!\?)|unknown|tbd)`;

const TOKEN = [
  QUARTER,
  US_FULL_DATE,
  DMY_FULL_DATE,
  String.raw`(?:${MONTH}|${SEASON})\s*,?\s*(?:${YEAR}|${SHORT_YEAR})`,
  String.raw`${YEAR}\s*[-/.]\s*${MONTH_NUMBER}(?:\s*[-/.]\s*(?:0?[1-9]|[12]\d|3[01]))?(?![\d])`,
  String.raw`${MONTH_NUMBER}\s*[/.]\s*${YEAR}`,
  String.raw`${MONTH_NUMBER}-${YEAR}`,
  YEAR,
].join("|");

const SEPARATOR = String.raw`\s*(?:-{1,2}|–|—|―|‒|to|until|till|through|thru|→|->|~)\s*`;

const RANGE_TOKEN = TOKEN + "|" + SHORT_MONTH_YEAR;
const RANGE_RE = new RegExp(String.raw`(?<![\w'/])(?:since\s+)?(${RANGE_TOKEN})${SEPARATOR}(${RANGE_TOKEN}|${PRESENT}|${UNKNOWN_END})(?![\w/])`, "i");
const FULL_SLASH_RANGE = new RegExp(String.raw`(?<![\w/])(\d{1,2}/\d{1,2}/${YEAR})${SEPARATOR}(\d{1,2}/\d{1,2}/${YEAR})(?![\w/])`, "i");
const SINCE_RE = new RegExp(String.raw`(?<![\w])(?:since|from)\s+(${TOKEN})(?![\w])`, "i");
const OPEN_RANGE_RE = new RegExp(String.raw`(?<![\w'])(${TOKEN})\s*(?:-|–|—)\s*(?=$|[)\]|,])`, "i");
const SINGLE_RE = new RegExp(String.raw`(?<![\w'])(${TOKEN})(?![\w])`, "i");
const PRESENT_ONLY = new RegExp(String.raw`^${PRESENT}$`, "i");

export interface DateMatch {
  range: DateRange;
  /** Exact text that matched, so callers can remove it from the surrounding header. */
  text: string;
  index: number;
}

function expandShortYear(value: string): number {
  const twoDigits = Number(value.replace(/\D/g, ""));
  const pivot = (new Date().getFullYear() % 100) + 5;
  return twoDigits <= pivot ? 2000 + twoDigits : 1900 + twoDigits;
}

/** "2018-21" and "2009–12". With a hyphen and an end below 13, "2018-09" is a month instead. */
function shortSpan(text: string): DateMatch | null {
  const match = /(?<![\w'/.-])((?:19|20)\d{2})\s?([-–—])\s?'?(\d{2})(?![\w/]|[-.]\d)/.exec(text);
  if (!match) return null;
  const start = Number(match[1]), end = Number(match[3]);
  if (end <= start % 100 || match[2] === "-" && end < 13) return null;
  const year = start - start % 100 + end;
  return { text: match[0], index: match.index, range: {
    start: { raw: match[1]!, year: start, month: null, isPresent: false },
    end: { raw: String(year), year, month: null, isPresent: false } } };
}

/** Parses a single date token ("Mar 2021", "2021-03-15", "03/2021", "Summer '19", "Present"). */
export function parseDateToken(input: string): DateValue | null {
  const raw = input.trim().replace(/[.,]$/, "");
  if (!raw) return null;
  if (PRESENT_ONLY.test(raw)) return { raw, year: null, month: null, isPresent: true };

  if (/^(?:\?{1,3}|unknown|tbd)$/i.test(raw)) return { raw, year: null, month: null, isPresent: false };
  const quarter = /^Q([1-4])\s+((?:19|20)\d{2})$/i.exec(raw);
  if (quarter) return { raw, year: Number(quarter[2]), month: null, isPresent: false };
  // Only recognize an unambiguous month/day/year (day > 12). Do not guess an ambiguous locale.
  const usDate = /^(0?[1-9]|1[0-2])\/(1[3-9]|2\d|3[01])\/((?:19|20)\d{2})$/.exec(raw);
  if (usDate) return { raw, year: Number(usDate[3]), month: Number(usDate[1]), isPresent: false };
  const dmDate = /^(1[3-9]|2\d|3[01])\/(0?[1-9]|1[0-2])\/((?:19|20)\d{2})$/.exec(raw);
  if (dmDate) return { raw, year: Number(dmDate[3]), month: Number(dmDate[2]), isPresent: false };
  const shortMonth = /^(0?[1-9]|1[0-2])\/(\d{2})$/.exec(raw);
  if (shortMonth) return { raw, year: expandShortYear(shortMonth[2]!), month: Number(shortMonth[1]), isPresent: false };

  let match = /^([a-z]+)\.?\s*,?\s*('?\d{2}|\d{4})$/i.exec(raw);
  if (match) {
    const word = (match[1] ?? "").toLowerCase();
    // A season is not a month: only its year is certain.
    const season = SEASON_INDEX[word.replace(/s$/, "")];
    const month = season ? null : MONTH_INDEX[word.slice(0, 3)] ?? null;
    const yearText = match[2] ?? "";
    const year = yearText.length === 4 ? Number(yearText) : expandShortYear(yearText);
    if (month !== null || season) return { raw, year, month, isPresent: false };
  }

  match = /^(\d{4})\s*[-/.]\s*(\d{1,2})(?:\s*[-/.]\s*\d{1,2})?(?:T.*)?$/.exec(raw);
  if (match) {
    const month = Number(match[2]);
    return { raw, year: Number(match[1]), month: month >= 1 && month <= 12 ? month : null, isPresent: false };
  }

  match = /^(\d{1,2})\s*[-/.]\s*(\d{4})$/.exec(raw);
  if (match) {
    const month = Number(match[1]);
    return { raw, year: Number(match[2]), month: month >= 1 && month <= 12 ? month : null, isPresent: false };
  }

  match = /^(\d{4})$/.exec(raw);
  if (match) return { raw, year: Number(match[1]), month: null, isPresent: false };

  return null;
}

/**
 * Finds the first date range in free text. Handles "Jan 2020 – Present", "2019-2021", "03/2018 to 06/2020",
 * "Since 2021", open ranges like "2022 –", and falls back to a lone date ("2016") when no range exists.
 */
export function findDateRange(text: string): DateMatch | null {
  // Two full slash dates can disambiguate each other without imposing a
  // locale on an ambiguous standalone date. Preserve the exact raw token.
  const paired = FULL_SLASH_RANGE.exec(text);
  if (paired) {
    const parts = [paired[1]!, paired[2]!].map(raw => raw.split("/").map(Number));
    const dmy = parts.some(p => p[0]! > 12) && parts.every(p => p[1]! <= 12 && p[1]! >= 1 && p[0]! >= 1 && p[0]! <= 31);
    const mdy = parts.some(p => p[1]! > 12) && parts.every(p => p[0]! <= 12 && p[0]! >= 1 && p[1]! >= 1 && p[1]! <= 31);
    if (dmy || mdy) {
      const values = parts.map((p,i) => ({raw: paired[i+1]!, year: p[2]!, month: p[dmy ? 1 : 0]!, isPresent: false}));
      return {range:{start: values[0]!, end: values[1]!},text:paired[0],index:paired.index};
    }
  }
  const range = RANGE_RE.exec(text);
  if (range) {
    const start = parseDateToken(range[1] ?? "");
    const end = parseDateToken(range[2] ?? "");
    if (start || end) return { range: { start, end }, text: range[0], index: range.index };
  }

  const span = shortSpan(text);
  if (span) return span;

  const since = SINCE_RE.exec(text);
  if (since) {
    const start = parseDateToken(since[1] ?? "");
    if (start) {
      return { range: { start, end: { raw: "Present", year: null, month: null, isPresent: true } }, text: since[0], index: since.index };
    }
  }

  const open = OPEN_RANGE_RE.exec(text);
  if (open) {
    const start = parseDateToken(open[1] ?? "");
    if (start) {
      return { range: { start, end: { raw: "Present", year: null, month: null, isPresent: true } }, text: open[0], index: open.index };
    }
  }

  const single = SINGLE_RE.exec(text);
  if (single) {
    const start = parseDateToken(single[1] ?? "");
    if (start) return { range: { start, end: null }, text: single[0], index: single.index };
  }
  return null;
}

export function hasDateRange(text: string): boolean {
  return RANGE_RE.test(text) || shortSpan(text) !== null || FULL_SLASH_RANGE.test(text) && Boolean(findDateRange(text)?.range.end) || SINCE_RE.test(text) || OPEN_RANGE_RE.test(text);
}

export function hasAnyDate(text: string): boolean {
  return hasDateRange(text) || SINGLE_RE.test(text);
}

const NOTE = /^(?=.*\b(?:dates?|years?)\b)(?=.*(?:\b(?:no|not|unknown|unavailable|unsure|forg[eo]t(?:ten)?|missing|n\/a)\b|n['’]t\b)|undated$).*$/i;
const isNoDatesNote = (text: string) => NOTE.test(text.trim()) && !/\d/.test(text) && text.trim().split(/\s+/).length <= 6;

/** Sets apart a note that stands in for the dates: "Oak Mill (no dates)" or "Oak Mill, dates not available". */
export function splitNoDatesNote(text: string): { text: string; note: string } | null {
  if (!/\bdates?\b|\byears?\b|undated/i.test(text)) return null;
  const bracket = [...text.matchAll(/\s*[([]([^()[\]]+)[)\]]/g)].find(match => isNoDatesNote(match[1]!));
  if (bracket) return { text: `${text.slice(0, bracket.index)}${text.slice(bracket.index + bracket[0].length)}`.trim(), note: bracket[1]!.trim() };
  const tail = /^(.*\S)\s*(?:[,;|]|\s[-–—])\s*([^,;|]+)$/.exec(text);
  return tail && isNoDatesNote(tail[2]!) ? { text: tail[1]!.replace(/[\s,;|–—-]+$/, ""), note: tail[2]!.trim() } : null;
}

/** A line set in columns with its dates in one of them, with "|" between the columns; otherwise the text itself. */
export function columnText(line: { text: string; raw?: string; links: readonly unknown[] }): string {
  const { raw } = line;
  // "Trimmer / Bixby Packing / 2019 - 2023": a slash that sets off the dates divides the rest too.
  const slashed = !line.links.length && / \/ /.test(line.text) ? findDateRange(line.text) : null;
  if (slashed && (/\s\/\s*$/.test(line.text.slice(0, slashed.index)) || !slashed.index && /^\s*\/\s/.test(line.text.slice(slashed.text.length)))) {
    return line.text.replace(/\s+\/\s+/g, " | ");
  }
  if (!raw || line.links.length || !/\S(?: {2,}|\t)\S/.test(raw)) return line.text;
  const cells = raw.trim().split(/ {2,}|\t+/).map(cell => stripInlineMarkdown(cell).text).filter(Boolean);
  const dated = cells.some(cell => {
    const found = findDateRange(cell);
    return found !== null && found.text.length >= cell.replace(/^[(\[]|[)\]]$/g, "").length;
  });
  return dated && cells.length > 1 ? cells.join(" | ") : line.text;
}

/** Removes the matched date text (and any brackets that wrapped it) from a header string. */
export function removeDateText(text: string, match: DateMatch): string {
  let before = text.slice(0, match.index);
  let after = text.slice(match.index + match.text.length);
  if (/[([]\s*$/.test(before) && /^\s*[)\]]/.test(after)) {
    before = before.replace(/[([]\s*$/, "");
    after = after.replace(/^\s*[)\]]/, "");
  }
  before = before.replace(/\s+/g, " ").trim();
  after = after.replace(/\s+/g, " ").trim();
  // Keep a boundary where the date was, so column-aligned text ("Anna University   2016   GPA 8.9") still splits.
  if (before && after) return `${before} | ${after}`;
  // "2019 - 2023. Trimmer, ..." and "2019 - 2023: ..."
  if (!before) return after.replace(/^[.:,;]\s+/, "");
  return before || after;
}

/** Converts free-form input (JSON values, loose strings) into a DateValue. */
export function coerceDate(value: unknown): DateValue | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isFinite(value)) return parseDateToken(String(Math.trunc(value)));
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const direct = parseDateToken(trimmed);
  if (direct) return direct;
  const found = SINGLE_RE.exec(trimmed);
  return found ? parseDateToken(found[1] ?? "") : null;
}

const SEASON_RAW = /^((spring|summer|fall|autumn|winter)s?)\b/i;

export function formatDate(value: DateValue | null): string {
  if (!value) return "";
  if (value.isPresent) return "Present";
  if (/^Q[1-4]\s+(?:19|20)\d{2}$/i.test(value.raw)) return value.raw.toUpperCase();
  const season = SEASON_RAW.exec(value.raw);
  if (season && value.year !== null) return `${(season[1] ?? "").charAt(0).toUpperCase()}${(season[1] ?? "").slice(1).toLowerCase()} ${value.year}`;
  if (value.year !== null && value.month !== null) return `${MONTH_LABELS[value.month - 1] ?? ""} ${value.year}`.trim();
  if (value.year !== null) return String(value.year);
  return value.raw;
}

export function formatRange(range: DateRange | null): string {
  if (!range) return "";
  const start = formatDate(range.start);
  const end = formatDate(range.end);
  if (start && end && start !== end) return `${start} – ${end}`;
  return start || end;
}

function toMonthIndex(value: DateValue, fallbackMonth: number, now: Date): number | null {
  if (value.isPresent) return now.getFullYear() * 12 + now.getMonth();
  if (value.year === null) return null;
  const quarter = /^Q([1-4])\s+(?:19|20)\d{2}$/i.exec(value.raw);
  if (quarter) return value.year * 12 + (Number(quarter[1]) - 1) * 3 + (fallbackMonth === 12 ? 2 : 0);
  return value.year * 12 + ((value.month ?? seasonMonth(value) ?? fallbackMonth) - 1);
}

/** Roughly when a season falls, for adding up durations only. Never shown or exported. */
export function seasonMonth(value: DateValue): number | null {
  const season = value.month === null ? SEASON_RAW.exec(value.raw) : null;
  return season ? SEASON_INDEX[season[2]!.toLowerCase()]! : null;
}

/** "2018" or "Summer 2018" beside a job is when it began and when it ended. A lone month may only be the start. */
export function wholePeriod(period: DateRange): DateRange {
  const { start, end } = period;
  return start && !end && start.year !== null && start.month === null ? { start, end: start } : period;
}

/** Whether a period was written as one year or season, so it says when but not how long. */
export function isLoneDate({ start, end }: DateRange): boolean {
  return Boolean(start && end && !start.isPresent && start.month === null && start.raw === end.raw);
}

/** Converts a range into a half-open [start, end) interval measured in absolute months. */
export function rangeToInterval(range: DateRange | null, now: Date = new Date()): [number, number] | null {
  if (!range?.start) return null;
  const start = toMonthIndex(range.start, 1, now);
  const endValue = range.end ?? (range.start.isPresent ? null : range.start);
  const end = endValue ? toMonthIndex(endValue, 12, now) : null;
  if (start === null || end === null || end < start) return null;
  return [start, end + 1];
}

export function formatDuration(months: number): string {
  if (months <= 0) return "";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years) parts.push(`${years} yr${years === 1 ? "" : "s"}`);
  if (rest) parts.push(`${rest} mo${rest === 1 ? "" : "s"}`);
  return parts.join(" ");
}

export function rangeDuration(range: DateRange | null, now: Date = new Date()): string {
  const interval = rangeToInterval(range, now);
  return interval ? formatDuration(interval[1] - interval[0]) : "";
}

function isYearOnly(value: DateValue): boolean {
  return !value.isPresent && value.year !== null && value.month === null && !/^Q[1-4]\s/i.test(value.raw);
}

/**
 * The fewest months a set of ranges can cover, merging overlaps so concurrent roles are not double counted.
 * A year-only start counts from the end of that year and a year-only end from its beginning. Ranges that can
 * meet within a shared year ("2010 – 2014", "2014 – 2018") are one unbroken stretch, so only its outer edges
 * are narrowed. After a year-only start, the unfinished current month is not counted either: "2025 – Present"
 * may have begun on 31 December. Dates that state a month are used as written.
 */
export function totalMonths(ranges: ReadonlyArray<DateRange | null>, now: Date = new Date()): number {
  const periods = ranges
    .flatMap((range) => {
      const widest = rangeToInterval(range, now);
      if (!range?.start || !widest) return [];
      const end = range.end ?? range.start;
      const vagueStart = isYearOnly(range.start);
      return [{
        widest,
        latestStart: widest[0] + (vagueStart ? 12 : 0),
        earliestEnd: widest[1] - (isYearOnly(end) ? 12 : vagueStart && end.isPresent ? 1 : 0),
      }];
    })
    .sort((a, b) => a.widest[0] - b.widest[0]);
  let total = 0;
  let current: { reach: number; start: number; end: number } | null = null;
  for (const { widest, latestStart, earliestEnd } of periods) {
    if (!current || widest[0] >= current.reach) {
      if (current) total += Math.max(0, current.end - current.start);
      current = { reach: widest[1], start: latestStart, end: earliestEnd };
    } else {
      current.reach = Math.max(current.reach, widest[1]);
      current.start = Math.min(current.start, latestStart);
      current.end = Math.max(current.end, earliestEnd);
    }
  }
  if (current) total += Math.max(0, current.end - current.start);
  return total;
}

/** "2021-03" style ISO string used by the JSON Resume exporter. */
export function toIsoDate(value: DateValue | null): string | undefined {
  if (!value || value.isPresent || value.year === null) return undefined;
  return value.month ? `${value.year}-${String(value.month).padStart(2, "0")}` : String(value.year);
}
