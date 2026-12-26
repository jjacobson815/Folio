import { HOSTING_GUIDE_LABEL, HOSTING_NOTE, HOSTING_STEPS } from "@/lib/folio-hosting-help";

export function WebsiteHostingHelp({ guideHref, afterDownload = false }: { guideHref: string | null; afterDownload?: boolean }) {
  const instructions = (
    <div className="mt-2 space-y-2 text-muted-foreground">
      <ol className="list-decimal space-y-1 pl-5">
        {HOSTING_STEPS.map(step => <li key={step}>{step}</li>)}
      </ol>
      <p>{HOSTING_NOTE} Check any costs before adding a custom domain.</p>
      {guideHref && (
        <a href={guideHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
          {HOSTING_GUIDE_LABEL} (new tab)
        </a>
      )}
    </div>
  );
  return afterDownload ? (
    <section className="rounded-md border p-3 text-sm" aria-label="How to put this online">
      <h3 className="font-medium">How to put this online</h3>
      {instructions}
    </section>
  ) : (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-ring">How to put this online</summary>
      {instructions}
    </details>
  );
}
