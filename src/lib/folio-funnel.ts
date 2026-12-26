"use client";

import { track, type BeforeSendEvent } from "@vercel/analytics";
import { matchesFolioHost } from "./folio-host";
import { isThemeId } from "./themes";

export const FOLIO_EVENTS = {
  salesToEditor: "folio_sales_to_editor",
  buyPressed: "folio_buy_pressed",
  firstResumeParsed: "folio_first_resume_parsed",
  unlockOpened: "folio_unlock_opened",
  keyAccepted: "folio_key_accepted",
  fileDownloaded: "folio_file_downloaded",
  copyMade: "folio_copy_made",
  comparisonRun: "folio_comparison_run",
} as const;

type FunnelEvent = typeof FOLIO_EVENTS[keyof typeof FOLIO_EVENTS];
const EVENTS = new Set<string>(Object.values(FOLIO_EVENTS));
const DESIGN_EVENTS = new Set<string>([FOLIO_EVENTS.unlockOpened, FOLIO_EVENTS.keyAccepted, FOLIO_EVENTS.fileDownloaded]);
const FIRST_PARSE_KEY = "folio:first-resume-parsed:v1";
let countedInDocument = false;

function productEnabled(): boolean {
  return typeof window !== "undefined" && process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true" &&
    matchesFolioHost(window.location.host, process.env.NEXT_PUBLIC_FOLIO_HOST);
}

function allowedPath(event: FunnelEvent): boolean {
  const path = window.location.pathname;
  if (event === FOLIO_EVENTS.salesToEditor) return path === "/";
  if (event === FOLIO_EVENTS.buyPressed) return path === "/" || path === "/create";
  return path === "/create";
}

/** The only new analytics payload boundary. No free-form metadata or user input is accepted.
 * A blocked script, storage restriction or tracker exception must never affect the buyer path. */
export function recordFolioEvent(event: FunnelEvent, design?: unknown): void {
  if (!productEnabled() || !EVENTS.has(event) || !allowedPath(event)) return;
  try {
    if (DESIGN_EVENTS.has(event) && typeof design === "string" && isThemeId(design)) {
      track(event, { design });
    } else {
      track(event);
    }
  } catch { /* analytics is optional */ }
}

/** A visit is the current browser tab session; use a document-only fallback if storage is blocked. */
export function recordFirstResumeParsed(): void {
  if (!productEnabled() || window.location.pathname !== "/create" || countedInDocument) return;
  try {
    if (window.sessionStorage.getItem(FIRST_PARSE_KEY) === "1") {
      countedInDocument = true;
      return;
    }
    window.sessionStorage.setItem(FIRST_PARSE_KEY, "1");
  } catch { /* session storage may be unavailable */ }
  countedInDocument = true;
  recordFolioEvent(FOLIO_EVENTS.firstResumeParsed);
}

/** Custom events on the product use only the canonical page path; no query or fragment reaches
 * the analytics event URL. Keep the existing page-view behavior and other hosts unchanged. */
export function sanitizeFolioAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  if (event.type !== "event" || typeof window === "undefined" ||
      !matchesFolioHost(window.location.host, process.env.NEXT_PUBLIC_FOLIO_HOST)) return event;
  try {
    const url = new URL(event.url, window.location.origin);
    if (url.origin !== window.location.origin || !["/", "/create"].includes(url.pathname)) return null;
    return { ...event, url: url.origin + url.pathname };
  } catch { return null; }
}
