"use client";

import { Check, ClipboardCopy, Download, FileDown, FileText, Printer } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { checkoutHref } from "@/lib/folio-checkout";
import { FOLIO_EVENTS, recordFolioEvent } from "@/lib/folio-funnel";
import { LICENSE_STORAGE_KEY, verifyWebsiteLicense } from "@/lib/folio-license-client";
import { licenseFailureMessage, normalizedLicenseKey } from "@/lib/folio-license-contract";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { renderSite } from "@/export/site/render-site";
import { DEFAULT_SITE_PRIVACY, accentColor, defaultSiteAccent, siteAccentsForTheme, sitePrivacyFilter, type SiteAccent, type SitePrivacy } from "@/export/site/site-options";
import { THEMES, THEME_IDS, isThemeId, type ThemeId } from "@/lib/themes";
import { downloadText } from "@/lib/download";
import { slugify } from "@/lib/utils";
import { toJsonResume, type ParseResult, type SourceFormat } from "@/parser";
import { documentLabel } from "@/storage/documents";
import { usePortfolioStore } from "@/store/portfolio-store";

type Feedback = "copied" | "downloaded" | "failed" | null;

const SITE_EXPORT_ENABLED = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true";
const CHECKOUT_HREF = checkoutHref(process.env.NEXT_PUBLIC_FOLIO_CHECKOUT_URL);

const SOURCE_FILES: Record<SourceFormat, { extension: string; type: string }> = {
  json: { extension: "json", type: "application/json" },
  markdown: { extension: "md", type: "text/markdown" },
  text: { extension: "txt", type: "text/plain" },
};

function serialize(result: ParseResult): string {
  return `${JSON.stringify(toJsonResume(result.resume), null, 2)}\n`;
}

export function ExportMenu({ result }: { result: ParseResult }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [licenseKey, setLicenseKey] = useState("");
  const [rememberLicense, setRememberLicense] = useState(true);
  const [licenseMessage, setLicenseMessage] = useState("");
  const [licenseBusy, setLicenseBusy] = useState(false);
  const [sitePrivacy, setSitePrivacy] = useState<SitePrivacy>({ ...DEFAULT_SITE_PRIVACY });
  const [siteTheme, setSiteTheme] = useState<ThemeId>("minimal");
  const [siteAccent, setSiteAccent] = useState<SiteAccent>("ink");
  const [showLicense, setShowLicense] = useState(false);
  const [verifiedSite, setVerifiedSite] = useState<{ filename: string; html: string } | null>(null);
  const licenseRequest = useRef<AbortController | null>(null);
  const licenseInput = useRef<HTMLInputElement>(null);
  const exportTrigger = useRef<HTMLButtonElement>(null);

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

  const openWebsiteLicense = () => {
    if (!SITE_EXPORT_ENABLED || licenseOpen) return;
    let stored = "";
    try { stored = localStorage.getItem(LICENSE_STORAGE_KEY) ?? ""; } catch { /* storage can be disabled */ }
    setLicenseKey(stored);
    setRememberLicense(true);
    setSitePrivacy({ ...DEFAULT_SITE_PRIVACY });
    const theme = usePortfolioStore.getState().theme;
    setSiteTheme(theme);
    setSiteAccent(defaultSiteAccent(theme));
    setLicenseMessage("");
    setShowLicense(false);
    setVerifiedSite(null);
    setLicenseOpen(true);
    recordFolioEvent(FOLIO_EVENTS.unlockOpened, theme);
  };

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
      setLicenseMessage("");
      setVerifiedSite(null);
    }
  };

  const forgetLicense = () => {
    try { localStorage.removeItem(LICENSE_STORAGE_KEY); } catch { /* storage can be disabled */ }
    setLicenseKey("");
    setRememberLicense(false);
    setLicenseMessage("Saved license removed from this browser.");
  };

  const saveSite = (site: { filename: string; html: string }) => downloadText(site.filename, site.html, "text/html;charset=utf-8");

  const verifyAndDownload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!SITE_EXPORT_ENABLED || licenseBusy || licenseRequest.current) return;
    const key = normalizedLicenseKey(licenseKey);
    if (!key) { setLicenseMessage(licenseFailureMessage("invalid")); return; }
    const controller = new AbortController();
    licenseRequest.current = controller;
    setLicenseBusy(true);
    setLicenseMessage("");
    try {
      const answer = await verifyWebsiteLicense(key, controller.signal);
      if (controller.signal.aborted) return;
      if (!answer.valid) {
        if (answer.reason === "invalid" || answer.reason === "disabled") {
          try {
            if (localStorage.getItem(LICENSE_STORAGE_KEY) === key) localStorage.removeItem(LICENSE_STORAGE_KEY);
          } catch { /* storage can be disabled */ }
        }
        setLicenseMessage(licenseFailureMessage(answer.reason));
        return;
      }
      recordFolioEvent(FOLIO_EVENTS.keyAccepted, siteTheme);
      try {
        if (rememberLicense) localStorage.setItem(LICENSE_STORAGE_KEY, key);
        else localStorage.removeItem(LICENSE_STORAGE_KEY);
      } catch { /* a verified download still works without local storage */ }

      // All résumé content stays in this browser. Re-verify even a remembered key before every export.
      const publicName = sitePrivacyFilter(result.resume, sitePrivacy).text(result.resume.basics.name);
      const site = {
        filename: `${slugify(publicName) || "your-name"}-portfolio.html`,
        html: renderSite(result.resume, { privacy: sitePrivacy, accent: siteAccent, theme: siteTheme, stats: result.stats }),
      };
      // Safari can drop a download that starts after a network wait, so keep the file ready for a direct press.
      setVerifiedSite(site);
      saveSite(site);
      recordFolioEvent(FOLIO_EVENTS.fileDownloaded, siteTheme);
    } catch {
      if (!controller.signal.aborted) setLicenseMessage("The website file could not be saved. Please try again.");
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

  const hostingHelp = (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">How to put this online</summary>
      <p className="mt-2 text-muted-foreground">Open your downloaded HTML to check it first. Save a copy named index.html and upload it to your chosen static website host. Use the public address your host provides; check the host&apos;s terms and any costs before adding a custom domain.</p>
    </details>
  );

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
          <DropdownMenuItem onSelect={openWebsiteLicense}>
            <Download aria-hidden="true" />
            Download website (.html)
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Structured data (JSON Resume)</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => void copy()}>
          <ClipboardCopy aria-hidden="true" />
          Copy JSON Resume
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={downloadJsonResume}>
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
        <DialogContent aria-modal="true" className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto"
          onOpenAutoFocus={event => { event.preventDefault(); licenseInput.current?.focus(); }}
          onCloseAutoFocus={event => { event.preventDefault(); exportTrigger.current?.focus(); }}>
          <DialogTitle>{verifiedSite ? "Your website is ready" : "Unlock website download"}</DialogTitle>
          <DialogDescription>{verifiedSite
            ? "Your key was accepted and the download has started. If your browser didn't save the file, press Save website."
            : "Enter your purchase license key to save the standalone HTML file. Your résumé stays in this browser."}</DialogDescription>
          {verifiedSite && <>
            <p className="text-sm break-words">File name: <span className="font-medium">{verifiedSite.filename}</span></p>
            {licenseMessage && <p role="status" className="text-sm text-muted-foreground">{licenseMessage}</p>}
            {hostingHelp}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => closeWebsiteLicense(false)}>Done</Button>
              <Button type="button" autoFocus onClick={() => saveSite(verifiedSite)}>Save website</Button>
            </div>
          </>}
          {!verifiedSite && CHECKOUT_HREF && <p className="text-sm text-muted-foreground">Don&apos;t have a key? <a href={CHECKOUT_HREF} rel="noreferrer" onClick={() => recordFolioEvent(FOLIO_EVENTS.buyPressed)} className="font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">Buy the website download</a></p>}
          {!verifiedSite && <form onSubmit={verifyAndDownload} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
            <label htmlFor="folio-license-key" className="text-sm font-medium">License key</label>
            <div className="flex gap-2">
              <input id="folio-license-key" aria-describedby="folio-license-message" ref={licenseInput} type={showLicense ? "text" : "password"} autoComplete="off" spellCheck={false} maxLength={100} value={licenseKey}
                onChange={event => setLicenseKey(event.target.value)} disabled={licenseBusy} required
                className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" />
              <Button type="button" variant="outline" aria-pressed={showLicense} aria-label="Show license key" onClick={() => setShowLicense(shown => !shown)}>{showLicense ? "Hide" : "Show"}</Button>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={rememberLicense} onChange={event => setRememberLicense(event.target.checked)} disabled={licenseBusy} />
              Remember the verified key on this browser only
            </label>
            <fieldset disabled={licenseBusy} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">What to include in the website</legend>
              {([
                ["phone", "Phone number (off by default)"],
                ["email", "Email address"],
                ["location", "Locations (contact, work and education)"],
              ] as const).map(([field, label]) => (
                <label key={field} className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={sitePrivacy[field]} onChange={event => setSitePrivacy(current => ({ ...current, [field]: event.target.checked }))} />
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
            {hostingHelp}
            <p id="folio-license-message" role="status" aria-live="polite" aria-atomic="true" className={licenseMessage ? "text-sm text-foreground" : "sr-only"}>{licenseMessage}</p>
            <div className="flex flex-wrap justify-between gap-2">
              <Button type="button" variant="ghost" disabled={licenseBusy} onClick={forgetLicense}>Forget saved key</Button>
              <Button type="submit" disabled={licenseBusy || !normalizedLicenseKey(licenseKey)}>{licenseBusy ? "Verifying…" : "Verify and download"}</Button>
            </div>
          </form>}
        </DialogContent>
      </Dialog>
    )}
    </>
  );
}
