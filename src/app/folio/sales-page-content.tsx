import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { checkoutHref, isSalesEnabled, SAMPLE_RESUME, sampleWebsite, SALES_TITLE, BUYER_STEPS, POLICY_LINKS } from "./sales-content";
const features = [
  ["One HTML file", "A complete, standalone website made from your résumé, with a clean minimal design."],
  ["Keep your copy", "Save the file, edit it yourself or move it to a different host. It works offline."],
  ["Phone and print ready", "The exported layout adapts to smaller screens and printing."],
];

const faq = [
  ["Can I try it before paying?", "Yes. Open the free demo, paste your résumé or use a sample, and see the portfolio preview."],
  ["What am I buying?", "A standalone HTML website download, not a subscription or managed hosting plan."],
  ["Can I host it anywhere?", "You can upload the HTML file to a static web host or your own server. Hosting and custom domains are separate from Folio."],
  ["Does the file work without the internet?", "Yes. The exported HTML includes its styles and uses system fonts; external links themselves still need an internet connection."],
  ["Can I update my website?", "You own the downloaded file and can edit its HTML yourself. Review what you want to share before publishing."],
  ["Will this guarantee a job?", "No. Folio helps you present what you have done; it cannot guarantee interviews, offers or other outcomes."],
];

function DemoLink({ href, className = "" }: { href: "/create" | "/demos/folio"; className?: string }) {
  return <Button asChild variant="brand" className={`h-auto min-h-11 px-5 py-3 ${className}`}><Link href={href}>Try the free preview</Link></Button>;
}

export function FolioSalesContent({ productHost }: { productHost: boolean }) {
  if (!isSalesEnabled(process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT)) notFound();
  const checkout = checkoutHref(process.env.NEXT_PUBLIC_FOLIO_CHECKOUT_URL);

  const demoHref = productHost ? "/create" : "/demos/folio";
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
        <header className="flex items-center justify-between border-b py-5">
          <Link href={productHost ? "/" : "/folio"} aria-label="Folio sales page" className="font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring">Folio<span className="text-brand">.</span></Link>
          <Button asChild variant="outline"><Link href={demoHref}>Free preview</Link></Button>
        </header>
        <section className="py-14 sm:py-20" aria-labelledby="hero-title">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Résumés into real websites</p>
          <h1 id="hero-title" className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">{SALES_TITLE}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">Paste your résumé, see a real portfolio, and take the website file with you when you are ready. No hosting subscription required.</p>
          <div className="mt-7 flex flex-wrap items-center gap-4"><DemoLink href={demoHref} /><a className="text-sm font-medium underline decoration-border underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring" href="#example">See the example</a></div>
        </section>
        <section id="example" className="border-t py-12" aria-labelledby="example-title">
          <h2 id="example-title" className="text-2xl font-semibold tracking-tight">From résumé text to website</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">One invented example, rendered using Folio&apos;s actual website export.</p>
          <div className="mt-6 grid min-w-0 gap-4 md:grid-cols-2">
            <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
              <h3 className="border-b bg-muted px-4 py-3 text-sm font-medium">Before · plain text</h3>
              <pre className="min-w-0 whitespace-pre-wrap break-words p-5 text-sm leading-relaxed">{SAMPLE_RESUME}</pre>
            </div>
            <div className="min-w-0 overflow-hidden rounded-xl border bg-white">
              <h3 className="border-b bg-muted px-4 py-3 text-sm font-medium">After · actual exported HTML</h3>
              <iframe title="Example exported website for fictional person Mara Vale" srcDoc={sampleWebsite()} sandbox="" referrerPolicy="no-referrer" className="block h-[560px] w-full border-0" />
            </div>
          </div>
        </section>
        <section className="border-t py-12" aria-labelledby="includes-title">
          <h2 id="includes-title" className="text-2xl font-semibold tracking-tight">What you get</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3">{features.map(([title, detail]) => <li key={title} className="rounded-xl border bg-card p-5"><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{detail}</p></li>)}</ul>
        </section>
        <section className="border-t py-12" aria-labelledby="hosting-title">
          <h2 id="hosting-title" className="text-2xl font-semibold tracking-tight">Your file. Your hosting.</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {["Paste your résumé and check the preview.", "Download the standalone website file.", "Open it locally or upload it to a static host."].map((step, i) => <li key={step} className="flex items-start gap-3 rounded-xl border p-4"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold">{i + 1}</span><span className="text-sm leading-relaxed">{step}</span></li>)}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">A hosting account or custom domain may cost extra, depending on your chosen provider.</p>
        </section>
        <section className="border-t py-12" aria-labelledby="price-title">
          <div className="rounded-2xl border bg-card p-6 sm:p-9">
            <h2 id="price-title" className="text-2xl font-semibold tracking-tight">One-time website download</h2>
            <p className="mt-5 text-5xl font-semibold tracking-tight">$19<span className="ml-2 text-base font-normal text-muted-foreground">one time</span></p>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Try the preview for free first. The purchase is for the standalone HTML download. Hosting is not included.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {checkout && <Button asChild className="h-auto min-h-11 px-5 py-3"><a href={checkout} rel="noreferrer">Buy the website download</a></Button>}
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
          <p className="mt-4 text-sm text-muted-foreground">Already have a key? <Link href={demoHref} className="font-medium underline underline-offset-4">Open the editor</Link> to download your website.</p>
        </section>
        <section className="border-t py-12" aria-labelledby="faq-title">
          <h2 id="faq-title" className="text-2xl font-semibold tracking-tight">Common questions</h2>
          <div className="mt-6 divide-y rounded-xl border">{faq.map(([q,a]) => <details key={q} className="px-5 py-4"><summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-ring">{q}</summary><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a}</p></details>)}</div>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8"><p className="text-sm text-muted-foreground">See what your résumé can become.</p><div className="flex flex-wrap items-center gap-4">{POLICY_LINKS.map(({href, label}) => <Link key={href} href={href} className="text-sm underline underline-offset-4">{label}</Link>)}<DemoLink href={demoHref} /></div></footer>
      </div>
    </main>
  );
}
