import Link from "next/link";
import { notFound } from "next/navigation";
import { FolioSalesEvents } from "./sales-events";
import { isGuidesEnabled } from "@/lib/folio-guides";
import { isHowItWorksEnabled } from "@/lib/folio-how-it-works";
import { DesignGallery } from "./design-gallery";
import { PurchaseRecoveryHelp } from "@/components/workspace/folio-purchase-help";
import { Button } from "@/components/ui/button";
import { checkoutHref, isSalesEnabled, SAMPLE_RESUME, sampleWebsiteFrame, SALES_TITLE, BUYER_STEPS, POLICY_LINKS } from "./sales-content";
const features = [
  ["One ready-to-open file", "Your experience, projects, skills and contact details, organized into a standalone HTML portfolio. Open it in a browser."],
  ["Yours to keep", "Save your website, edit its HTML or move it to another static host. The file works offline."],
  ["Made to be read", "A clean layout that adapts to small screens and print, with no scripts or remote styles in the exported file."],
];

const faq = [
  ["Can I see mine before paying?", "Yes. Paste your résumé into the free editor or try a sample. Check the result and edit the text before buying."],
  ["What does $19 pay for?", "The one-time website download, not a subscription, hosting plan or managed update service."],
  ["Where can I put the file?", "Open it on your device, upload it to a static web host or put it on your own server. Hosting and domains are separate from Folio."],
  ["Will the file work offline?", "Yes. The HTML contains its styles and uses system fonts. Following an external link still requires an internet connection."],
  ["Can I keep it up to date?", "Edit the file yourself or use Folio to prepare another download with an active license. Review your information before you publish it."],
  ["Does it guarantee a job?", "No. Folio helps present your experience; it does not promise interviews, job offers or other outcomes."],
];

function DemoLink({ href, className = "" }: { href: "/create" | "/demos/folio"; className?: string }) {
  return <Button asChild variant="brand" className={`h-auto min-h-11 px-5 py-3 ${className}`}><Link href={href} data-folio-funnel="editor">Try the free preview</Link></Button>;
}

export function FolioSalesContent({ productHost }: { productHost: boolean }) {
  if (!isSalesEnabled(process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT)) notFound();
  const checkout = checkoutHref(process.env.NEXT_PUBLIC_FOLIO_CHECKOUT_URL);

  const demoHref = productHost ? "/create" : "/demos/folio";
  return (
    <main className="min-h-screen bg-background text-foreground">
      {productHost && <FolioSalesEvents />}
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
        <header className="flex items-center justify-between border-b py-5">
          <Link href={productHost ? "/" : "/folio"} aria-label="Folio sales page" className="font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring">Folio<span className="text-brand">.</span></Link>
          <Button asChild variant="outline"><Link href={demoHref} data-folio-funnel="editor">Free preview</Link></Button>
        </header>
        <section className="py-14 sm:py-20" aria-labelledby="hero-title">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">One file. One-time purchase.</p>
          <h1 id="hero-title" className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">{SALES_TITLE}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">Start with your résumé. See your portfolio for free, then download one HTML file for $19 once. Open it on your device or host it wherever you choose.</p>
          <div className="mt-7 flex flex-wrap items-center gap-4"><DemoLink href={demoHref} /><a className="text-sm font-medium underline decoration-border underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring" href="#example">See the example</a>{productHost && isHowItWorksEnabled() ? <Link href="/how-it-works" prefetch={false} className="text-sm font-medium underline decoration-border underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">How it works</Link> : null}</div>
        </section>
        <section id="example" className="border-t py-12" aria-labelledby="example-title">
          <h2 id="example-title" className="text-2xl font-semibold tracking-tight">See what changes</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">A fictional résumé, followed by the actual Folio HTML export.</p>
          <div className="mt-6 grid min-w-0 gap-4 md:grid-cols-2">
            <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
              <h3 className="border-b bg-muted px-4 py-3 text-sm font-medium">Before · plain text</h3>
              <pre className="min-w-0 whitespace-pre-wrap break-words p-5 text-sm leading-relaxed">{SAMPLE_RESUME}</pre>
            </div>
            <div className="min-w-0 overflow-hidden rounded-xl border bg-white">
              <h3 className="border-b bg-muted px-4 py-3 text-sm font-medium">After · actual exported HTML</h3>
              <iframe title="Example exported website for fictional person Mara Vale" srcDoc={sampleWebsiteFrame()} sandbox="" referrerPolicy="no-referrer" className="block h-[560px] w-full border-0" />
            </div>
          </div>
        </section>
        <DesignGallery editor={demoHref} />
        <section className="border-t py-12" aria-labelledby="includes-title">
          <h2 id="includes-title" className="text-2xl font-semibold tracking-tight">What you get</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">For job seekers and independent professionals, including people in education, health care, trades or design as well as software. Your résumé is processed locally in the public editor; the purchase key is verified separately.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">{features.map(([title, detail]) => <li key={title} className="rounded-xl border bg-card p-5"><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{detail}</p></li>)}</ul>
        </section>
        <section className="border-t py-12" aria-labelledby="hosting-title">
          <h2 id="hosting-title" className="text-2xl font-semibold tracking-tight">Put your own file to work</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {["Paste text or import a Word or PDF file. A scan or photo won't work. Check the preview.", "Download the standalone website file.", "Open it locally or upload it to a static host."].map((step, i) => <li key={step} className="flex items-start gap-3 rounded-xl border p-4"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">{i + 1}</span><span className="text-sm leading-relaxed">{step}</span></li>)}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">Folio does not supply hosting or a domain. Your chosen provider may charge separately.</p>
        </section>
        <section className="border-t py-12" aria-labelledby="price-title">
          <div className="rounded-2xl border bg-card p-6 sm:p-9">
            <h2 id="price-title" className="text-2xl font-semibold tracking-tight">One purchase. Your website file.</h2>
            <p className="mt-5 text-5xl font-semibold tracking-tight">$19<span className="ml-2 text-base font-normal text-muted-foreground">one time</span></p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground"><Link href="/refunds" prefetch={false} className="font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">Full refund within 14 calendar days, even after you download.</Link></p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Preview before paying. You are buying the standalone file, not hosting, an update service or a promise of a job.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {checkout && <Button asChild className="h-auto min-h-11 px-5 py-3"><a href={checkout} rel="noreferrer" data-folio-funnel="buy">Buy the website download</a></Button>}
              <DemoLink href={demoHref} />
            </div>
            {!checkout && <p className="mt-4 text-xs text-muted-foreground">Checkout is not open yet.</p>}
          </div>
        </section>
        <section className="border-t py-12" aria-labelledby="purchase-steps-title">
          <h2 id="purchase-steps-title" className="text-2xl font-semibold tracking-tight">After paying, what happens?</h2>
          <ol className="mt-5 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">
            {BUYER_STEPS.map(step => <li key={step}>{step}</li>)}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">Already have a key? <Link href={demoHref} data-folio-funnel="editor" className="font-medium underline underline-offset-4">Open the editor</Link> to download your website.</p>
          <div className="mt-4 max-w-2xl"><PurchaseRecoveryHelp /></div>
        </section>
        <section className="border-t py-12" aria-labelledby="faq-title">
          <h2 id="faq-title" className="text-2xl font-semibold tracking-tight">Before you buy</h2>
          <div className="mt-6 divide-y rounded-xl border">{faq.map(([q,a]) => <details key={q} className="px-5 py-4"><summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-ring">{q}</summary><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a}</p></details>)}</div>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8"><p className="text-sm text-muted-foreground">Start with your experience. Keep the result.</p><div className="flex flex-wrap items-center gap-4">{POLICY_LINKS.map(({href, label}) => <Link key={href} href={href} className="text-sm underline underline-offset-4">{label}</Link>)}{productHost && isGuidesEnabled() ? <Link href="/guides" prefetch={false} className="text-sm underline underline-offset-4">Guides</Link> : null}{productHost && isHowItWorksEnabled() ? <Link href="/how-it-works" prefetch={false} className="text-sm underline underline-offset-4">How it works</Link> : null}<DemoLink href={demoHref} /></div></footer>
      </div>
    </main>
  );
}
