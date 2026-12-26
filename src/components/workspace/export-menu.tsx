"use client";

import { Check, ClipboardCopy, Download, FileDown, FileText, Printer } from "lucide-react";
import { useEffect, useId, useImperativeHandle, useRef, useState, type ClipboardEvent, type FocusEvent, type FormEvent, type Ref } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { hostingGuideHref } from "@/lib/folio-hosting-help";
import { checkoutHref } from "@/lib/folio-checkout";
import { FOLIO_EVENTS, recordFolioEvent } from "@/lib/folio-funnel";
import { LICENSE_STORAGE_KEY, verifyWebsiteLicense } from "@/lib/folio-license-client";
import { savedLicenseChanged } from "@/lib/folio-saved-license";
import { licenseFailureMessage, normalizedLicenseKey } from "@/lib/folio-license-contract";
import { KEY_PASTE_HELP, WEBSITE_DOWNLOAD_DESCRIPTION, WEBSITE_FOLDER_FAILED, WEBSITE_FOLDER_LABEL, WEBSITE_FOLDER_NOTE, WEBSITE_FOLDER_REQUESTED, WEBSITE_SAVE_FAILED, WEBSITE_SAVE_REQUESTED, pastedLicenseKey, requestWebsiteFolderSave, requestWebsiteSave, type PreparedWebsite } from "@/lib/folio-purchase-recovery";
import { PurchaseRecoveryHelp, PurchaseSupport } from "./folio-purchase-help";
import { WebsiteHostingHelp } from "./website-hosting-help";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { renderSite } from "@/export/site/render-site";
import { DEFAULT_SITE_PRIVACY, accentColor, defaultSiteAccent, siteAccentsForTheme, sitePrivacyFilter, type SiteAccent, type SitePrivacy } from "@/export/site/site-options";
import { THEMES, THEME_IDS, isThemeId, type ThemeId } from "@/lib/themes";
import { downloadText } from "@/lib/download";
import { cn, slugify } from "@/lib/utils";
import { websiteFileBase } from "@/lib/website-file-name";
import { toJsonResume, type ParseResult, type SourceFormat } from "@/parser";
import { documentLabel } from "@/storage/documents";
import { usePortfolioStore } from "@/store/portfolio-store";

type Feedback = "copied" | "downloaded" | "failed" | null;
/** "key": the entered key is at fault. "failure": something else stopped the action. "info": neither. */
type NoticeKind = "key" | "failure" | "info";

const SITE_EXPORT_ENABLED = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true";
const CHECKOUT_HREF = checkoutHref(process.env.NEXT_PUBLIC_FOLIO_CHECKOUT_URL);

const SOURCE_FILES: Record<SourceFormat, { extension: string; type: string }> = {
  json: { extension: "json", type: "application/json" },
  markdown: { extension: "md", type: "text/markdown" },
  text: { extension: "txt", type: "text/plain" },
};

export const JSON_RESUME_LIMITATION = "JSON Resume may omit custom sections and unparsed text. Download source for a complete backup.";

function serialize(result: ParseResult): string {
  return `${JSON.stringify(toJsonResume(result.resume), null, 2)}\n`;
}

/** Both live regions stay mounted so that whichever receives text is announced. */
function LicenseNotice({ id, error, status }: { id?: string; error: string; status: string }) {
  return (
    <div id={id} className={error || status ? undefined : "sr-only"}>
      <p role="alert" aria-atomic="true" className={error ? "text-sm text-foreground" : "sr-only"}>{error}</p>
      <p role="status" aria-live="polite" aria-atomic="true" className={status ? "text-sm text-foreground" : "sr-only"}>{status}</p>
    </div>
  );
}

/** The second choice once the website is ready. The label is long, so it may wrap on a narrow phone. */
export function WebsiteFolderChoice({ onSave }: { onSave: () => void }) {
  const noteId = useId();
  return (
    <div className="space-y-1.5">
      <Button type="button" variant="outline" aria-describedby={noteId} onClick={onSave} className="h-auto min-h-9 max-w-full shrink whitespace-normal py-1.5">{WEBSITE_FOLDER_LABEL}</Button>
      <p id={noteId} className="text-xs text-muted-foreground">{WEBSITE_FOLDER_NOTE}</p>
    </div>
  );
}

/** Radix wraps dialog focus with preventScroll. Re-reveal controls inside
 * the independently scrolling dialog body when its focus loop wraps. */
function revealFocusedDialogControl(event: FocusEvent<HTMLDivElement>) {
  const target = event.target;
  if (target instanceof HTMLElement && target !== event.currentTarget) {
    // The license field has its label above it and its message below. Restore that context as well.
    const shown = target.id === "folio-license-key" ? target.closest("[data-license-field]") ?? target : target;
    shown.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

/** Opens the website download from outside the menu; focus returns to `trigger` when the dialog closes. */
export interface WebsiteDownloadHandle {
  open: (trigger: HTMLElement) => void;
}

export function ExportMenu({ result, websiteDownload }: { result: ParseResult; websiteDownload?: Ref<WebsiteDownloadHandle> }) {
  const jsonWarningId = useId();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [licenseKey, setLicenseKey] = useState("");
  const [pasteRejected, setPasteRejected] = useState(false);
  const [rememberLicense, setRememberLicense] = useState(true);
  const [notice, setNotice] = useState<{ text: string; kind: NoticeKind }>({ text: "", kind: "info" });
  const licenseMessage = notice.text;
  const licenseError = notice.kind === "info" ? "" : notice.text;
  const licenseStatus = notice.kind === "info" ? notice.text : "";
  const setLicenseMessage = (text: string, kind: NoticeKind = "info") => setNotice({ text, kind });
  const [licenseBusy, setLicenseBusy] = useState(false);
  const [sitePrivacy, setSitePrivacy] = useState<SitePrivacy>({ ...DEFAULT_SITE_PRIVACY });
  const [siteTheme, setSiteTheme] = useState<ThemeId>("minimal");
  const [siteAccent, setSiteAccent] = useState<SiteAccent>("ink");
  const [showLicense, setShowLicense] = useState(false);
  const [verifiedSite, setVerifiedSite] = useState<PreparedWebsite | null>(null);
  const downloadRecorded = useRef(false);
  const storageWarning = useRef("");
  const licenseRequest = useRef<AbortController | null>(null);
  const licenseInput = useRef<HTMLInputElement>(null);
  const exportTrigger = useRef<HTMLButtonElement>(null);
  const dialogContent = useRef<HTMLDivElement>(null);
  const dialogTrigger = useRef<HTMLElement | null>(null);

  useEffect(() => () => licenseRequest.current?.abort(), []);

  // A focused submit button becomes disabled during verification. If the browser
  // drops focus on an error, put it back at the key instead of outside the dialog.
  useEffect(() => {
    const input = licenseInput.current;
    if (licenseOpen && !licenseBusy && licenseMessage && !verifiedSite &&
        input && !input.closest('[role="dialog"]')?.contains(document.activeElement)) {
      input.focus();
    }
  }, [licenseOpen, licenseBusy, licenseMessage, verifiedSite]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 1800);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(serialize(result));
      setFeedback("copied");
    } catch {
      setFeedback("failed");
    }
  };

  const downloadJsonResume = () => {
    downloadText(`${slugify(result.resume.basics.name) || "your-name"}-resume.json`, serialize(result), "application/json");
    setFeedback("downloaded");
  };

  const openWebsiteLicense = (trigger: HTMLElement | null) => {
    if (!SITE_EXPORT_ENABLED || licenseOpen || result.isEmpty) return;
    dialogTrigger.current = trigger;
    let stored = "";
    try { stored = localStorage.getItem(LICENSE_STORAGE_KEY) ?? ""; } catch { /* storage can be disabled */ }
    setLicenseKey(stored);
    setPasteRejected(false);
    setRememberLicense(true);
    setSitePrivacy({ ...DEFAULT_SITE_PRIVACY });
    const theme = usePortfolioStore.getState().theme;
    setSiteTheme(theme);
    setSiteAccent(defaultSiteAccent(theme));
    setLicenseMessage("");
    setShowLicense(false);
    setVerifiedSite(null);
    downloadRecorded.current = false;
    storageWarning.current = "";
    setLicenseOpen(true);
    recordFolioEvent(FOLIO_EVENTS.unlockOpened, theme);
  };

  useImperativeHandle(websiteDownload, () => ({ open: openWebsiteLicense }));

  function changeSiteTheme(value: string) {
    if (!isThemeId(value)) return;
    setSiteTheme(value);
    setSiteAccent(defaultSiteAccent(value));
    usePortfolioStore.getState().setTheme(value);
  }

  const closeWebsiteLicense = (open: boolean) => {
    setLicenseOpen(open);
    if (!open) {
      licenseRequest.current?.abort();
      licenseRequest.current = null;
      setLicenseBusy(false);
      setLicenseKey("");
      setPasteRejected(false);
      setLicenseMessage("");
      setVerifiedSite(null);
    }
  };

  const forgetLicense = () => {
    let removed = false;
    try { localStorage.removeItem(LICENSE_STORAGE_KEY); removed = true; } catch { /* storage can be disabled */ }
    savedLicenseChanged();
    setLicenseKey("");
    setPasteRejected(false);
    setRememberLicense(false);
    setLicenseMessage(removed ? "Saved license removed from this browser." : "The key input was cleared, but browser storage could not be updated. Check your browser storage settings without clearing your résumé data.", removed ? "info" : "failure");
  };

  function pasteKey(event: ClipboardEvent<HTMLInputElement>) {
    const raw = event.clipboardData.getData("text/plain");
    // Read the clipboard before the input's native paste sanitizes line breaks.
    if (!raw) return;
    event.preventDefault();
    const input = event.currentTarget;
    const next = pastedLicenseKey(raw, input.value, input.selectionStart ?? 0, input.selectionEnd ?? input.value.length);
    if (next === null) { setPasteRejected(true); setLicenseMessage(KEY_PASTE_HELP, "key"); return; }
    setLicenseKey(next);
    setPasteRejected(false);
    setLicenseMessage("");
  }

  /** The file and the folder are one download: whichever is saved first counts, once. */
  function recordDownload() {
    if (downloadRecorded.current) return;
    downloadRecorded.current = true;
    recordFolioEvent(FOLIO_EVENTS.fileDownloaded, siteTheme);
  }

  function saveSite(site: PreparedWebsite, retry = false) {
    const requested = requestWebsiteSave(site);
    if (requested) recordDownload();
    setLicenseMessage([requested ? (retry ? WEBSITE_SAVE_REQUESTED : "") : WEBSITE_SAVE_FAILED, storageWarning.current].filter(Boolean).join(" "), requested ? "info" : "failure");
  }

  function saveSiteFolder(site: PreparedWebsite) {
    const requested = requestWebsiteFolderSave(site);
    if (requested) recordDownload();
    setLicenseMessage([requested ? WEBSITE_FOLDER_REQUESTED : WEBSITE_FOLDER_FAILED, storageWarning.current].filter(Boolean).join(" "), requested ? "info" : "failure");
  }

  const verifyAndDownload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!SITE_EXPORT_ENABLED || licenseBusy || licenseRequest.current) return;
    const key = normalizedLicenseKey(licenseKey);
    if (!key || pasteRejected) { setLicenseMessage(KEY_PASTE_HELP, "key"); return; }
    const controller = new AbortController();
    licenseRequest.current = controller;
    setLicenseBusy(true);
    setLicenseMessage("");
    try {
      const answer = await verifyWebsiteLicense(key, controller.signal);
      if (controller.signal.aborted) return;
      if (!answer.valid) {
        // Verification failure never replaces or deletes a remembered key. Every
        // new export still re-verifies it; only explicit Forget/remember updates storage.
        setLicenseMessage(licenseFailureMessage(answer.reason), answer.reason === "invalid" || answer.reason === "disabled" ? "key" : "failure");
        return;
      }
      recordFolioEvent(FOLIO_EVENTS.keyAccepted, siteTheme);
      storageWarning.current = "";
      try {
        if (rememberLicense) localStorage.setItem(LICENSE_STORAGE_KEY, key);
        else localStorage.removeItem(LICENSE_STORAGE_KEY);
      } catch {
        storageWarning.current = "Browser storage could not be updated. Keep your purchase receipt so you can enter the key again.";
      }
      savedLicenseChanged();

      // All résumé content stays in this browser. Re-verify even a remembered key before every export.
      const { personName } = sitePrivacyFilter(result.resume, sitePrivacy);
      const { documents, activeDocumentId } = usePortfolioStore.getState();
      // A copy's suggested title starts with the résumé's name line, so hidden details leave it the same way.
      const title = personName(documents.find((document) => document.id === activeDocumentId)?.title ?? "");
      const site = {
        filename: `${websiteFileBase(personName(result.resume.basics.name), title)}.html`,
        html: renderSite(result.resume, { privacy: sitePrivacy, accent: siteAccent, theme: siteTheme, stats: result.stats }),
      };
      // Safari can drop a download that starts after a network wait, so keep the file ready for a direct press.
      setVerifiedSite(site);
      saveSite(site);
    } catch {
      if (!controller.signal.aborted) setLicenseMessage("The website file could not be prepared. Your key was accepted; try again without buying another license. If it still fails, contact support.", "failure");
    } finally {
      if (licenseRequest.current === controller) {
        licenseRequest.current = null;
        setLicenseBusy(false);
      }
    }
  };

  /** The raw text is the canonical copy (the JSON Resume export is lossy), so this is the real backup. */
  const downloadSource = () => {
    const { source, documents, activeDocumentId } = usePortfolioStore.getState();
    const active = documents.find((document) => document.id === activeDocumentId);
    const file = SOURCE_FILES[result.detected.format];
    downloadText(`${slugify(active ? documentLabel(active) : result.resume.basics.name) || "resume"}.${file.extension}`, source, file.type);
    setFeedback("downloaded");
  };

  const label = feedback === "copied" ? "Copied" : feedback === "downloaded" ? "Saved" : feedback === "failed" ? "Copy failed" : "Export";

  const guideHref = hostingGuideHref(process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT, process.env.NEXT_PUBLIC_FOLIO_GUIDES, process.env.NEXT_PUBLIC_FOLIO_HOST, typeof window === "undefined" ? undefined : window.location.host);

  return (
    <> <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={exportTrigger} variant="default" size="sm" className="h-8 min-w-24" disabled={result.isEmpty}>
          {feedback && feedback !== "failed" ? <Check aria-hidden="true" /> : <FileDown aria-hidden="true" />}
          <span aria-live="polite">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Portfolio</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => window.print()}>
          <Printer aria-hidden="true" />
          Print / save as PDF
        </DropdownMenuItem>
        {SITE_EXPORT_ENABLED ? (
          <DropdownMenuItem onSelect={() => openWebsiteLicense(exportTrigger.current)}>
            <Download aria-hidden="true" />
            Download website (.html)
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Structured data (JSON Resume)</DropdownMenuLabel>
        <DropdownMenuLabel id={jsonWarningId} className="whitespace-normal text-xs font-normal text-muted-foreground">
          {JSON_RESUME_LIMITATION}
        </DropdownMenuLabel>
        <DropdownMenuItem aria-describedby={jsonWarningId} onSelect={() => void copy()}>
          <ClipboardCopy aria-hidden="true" />
          Copy JSON Resume
        </DropdownMenuItem>
        <DropdownMenuItem aria-describedby={jsonWarningId} onSelect={downloadJsonResume}>
          <Download aria-hidden="true" />
          Download resume.json
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Backup</DropdownMenuLabel>
        <DropdownMenuItem onSelect={downloadSource}>
          <FileText aria-hidden="true" />
          Download source (.{SOURCE_FILES[result.detected.format].extension})
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {SITE_EXPORT_ENABLED && (
      <Dialog open={licenseOpen} onOpenChange={closeWebsiteLicense}>
        <DialogContent ref={dialogContent} aria-modal="true" className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0"
          onOpenAutoFocus={event => { event.preventDefault(); (licenseKey ? licenseInput.current : dialogContent.current)?.focus(); }}
          onCloseAutoFocus={event => { event.preventDefault(); (dialogTrigger.current?.isConnected ? dialogTrigger.current : exportTrigger.current)?.focus(); }}>
          <div className="shrink-0 space-y-1.5 border-b py-4 pl-5 pr-12 sm:pl-6">
            <DialogTitle>{verifiedSite ? "Your website is ready" : "Unlock website download"}</DialogTitle>
            <DialogDescription>{verifiedSite
              ? WEBSITE_DOWNLOAD_DESCRIPTION
              : "Your website, saved as one HTML file. Your résumé stays in this browser."}</DialogDescription>
          </div>
          {verifiedSite ? (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain scroll-py-2 px-5 py-4 sm:px-6" onFocusCapture={revealFocusedDialogControl}>
                <p className="text-sm break-words">File name: <span className="font-medium">{verifiedSite.filename}</span></p>
                <LicenseNotice error={licenseError} status={licenseStatus} />
                <WebsiteFolderChoice onSave={() => saveSiteFolder(verifiedSite)} />
                <WebsiteHostingHelp guideHref={guideHref} afterDownload />
                <PurchaseSupport />
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-popover px-5 py-3 sm:px-6">
                <Button type="button" variant="outline" onClick={() => closeWebsiteLicense(false)}>Done</Button>
                <Button type="button" autoFocus onClick={() => saveSite(verifiedSite, true)}>Save website</Button>
              </div>
            </>
          ) : (
            <form onSubmit={verifyAndDownload} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto overscroll-contain scroll-py-2 px-5 py-4 sm:px-6" onFocusCapture={revealFocusedDialogControl}>
                {CHECKOUT_HREF && (
                  <section aria-labelledby="folio-buy-choice" className="grid min-w-0 gap-3 rounded-lg border p-4">
                    <h3 id="folio-buy-choice" className="text-sm font-semibold">New here? Buy for $19 once</h3>
                    <p className="text-center text-sm text-muted-foreground"><a href={CHECKOUT_HREF} rel="noreferrer" onClick={() => recordFolioEvent(FOLIO_EVENTS.buyPressed)} className={cn(buttonVariants({ variant: "brand" }), "mb-2 flex h-11 w-full")}>Buy the website download</a> <span className="whitespace-nowrap">14-day refund</span></p>
                  </section>
                )}
                <section aria-labelledby="folio-key-choice" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-lg border p-4">
                  <div data-license-field className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
                    <h3 id="folio-key-choice" className="text-sm font-semibold">Already bought? Enter your key</h3>
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
                      <label htmlFor="folio-license-key" className="text-sm font-medium">License key</label>
                      <div className="flex gap-2">
                        <input id="folio-license-key" aria-describedby="folio-license-message" aria-invalid={notice.kind === "key" || undefined} ref={licenseInput} type={showLicense ? "text" : "password"} autoComplete="off" spellCheck={false} maxLength={100} value={licenseKey}
                          onChange={event => { setLicenseKey(event.target.value); setPasteRejected(false); setLicenseMessage(""); }} onPaste={pasteKey} disabled={licenseBusy} required
                          className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />
                        {/* The name changes with the visible word, so there is no pressed state to announce as well. */}
                        <Button type="button" variant="outline" aria-controls="folio-license-key" onClick={() => setShowLicense(shown => !shown)}>{showLicense ? "Hide" : "Show"}<span className="sr-only"> license key</span></Button>
                      </div>
                    </div>
                    <LicenseNotice id="folio-license-message" error={licenseError} status={licenseStatus} />
                  </div>
                  {licenseMessage && <PurchaseSupport />}
                  <label className="flex min-h-6 items-center gap-2 text-sm text-muted-foreground">
                    <input type="checkbox" className="size-4 shrink-0" checked={rememberLicense} onChange={event => setRememberLicense(event.target.checked)} disabled={licenseBusy} />
                    Remember the verified key on this browser only
                  </label>
                </section>
                <PurchaseRecoveryHelp />
                <fieldset disabled={licenseBusy} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-md border p-3">
                  <legend className="px-1 text-sm font-medium">What to include in the website</legend>
                  {([
                    ["phone", "Phone number (off by default)"],
                    ["email", "Email address"],
                    ["location", "Locations (contact, work and education)"],
                  ] as const).map(([field, label]) => (
                    <label key={field} className="flex min-h-6 items-start gap-2 py-0.5 text-sm">
                      <input type="checkbox" className="mt-0.5 size-4 shrink-0" checked={sitePrivacy[field]} onChange={event => setSitePrivacy(current => ({ ...current, [field]: event.target.checked }))} />
                      {label}
                    </label>
                  ))}
                  <p className="text-xs text-muted-foreground">Hidden phone and email are removed, including matching links. Hidden location fields are removed, but place names in your own sentences, names and links stay. Review the file before publishing for other personal details.</p>
                  <label htmlFor="folio-design" className="mt-2 text-sm font-medium">Design: {THEMES[siteTheme].shortName}</label>
                  <select id="folio-design" value={siteTheme} onChange={event => changeSiteTheme(event.target.value)} className="w-full min-w-0 rounded-md border bg-background px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    {THEME_IDS.map(id => <option key={id} value={id}>{THEMES[id].shortName}</option>)}
                  </select>
                  <p className="text-xs text-muted-foreground">Changing the design also updates the editor preview.</p>
                  <label htmlFor="folio-accent" className="mt-2 text-sm font-medium">Website accent</label>
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true" className="size-5 shrink-0 rounded-full border" style={{ backgroundColor: accentColor(siteAccent, siteTheme) }} />
                    <select id="folio-accent" value={siteAccent} onChange={event => setSiteAccent(event.target.value as SiteAccent)} className="w-full min-w-0 rounded-md border bg-background px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                      {siteAccentsForTheme(siteTheme).map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </select>
                  </div>
                </fieldset>
                <WebsiteHostingHelp guideHref={guideHref} />
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t bg-popover px-5 py-3 sm:px-6">
                <Button type="button" variant="ghost" disabled={licenseBusy} onClick={forgetLicense}>Forget saved key</Button>
                <Button type="submit" disabled={licenseBusy || pasteRejected || !normalizedLicenseKey(licenseKey)}>{licenseBusy ? "Verifying…" : "Verify and download"}</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    )}
    </>
  );
}
