import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { POLICY_LINKS } from "@/app/folio/policy-content";
import { Button } from "@/components/ui/button";
import { MAIN_CONTENT_ID, SkipLink } from "@/components/ui/skip-link";
import { guidesFor, isGuidesEnabled } from "@/lib/folio-guides";

export function generateMetadata(): Metadata {
  if (!isGuidesEnabled()) {
    return { title: "Page not found", robots: { index: false, follow: false } };
  }
  return {
    title: "Portfolio & Résumé Guides | Folio",
    description: "Practical guides on turning a résumé into a static HTML portfolio, hosting it for free, and keeping control of your web page.",
  };
}

export default function GuidesIndexPage() {
  const guides = guidesFor();
  if (!guides) notFound();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SkipLink />
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-8">
        <header className="flex items-center justify-between border-b py-5">
          <Link
            href="/"
            aria-label="Folio home"
            className="font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring"
          >
            Folio<span className="text-brand">.</span>
          </Link>
          <Button asChild variant="outline">
            <Link href="/create">Free preview</Link>
          </Button>
        </header>
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
          <section className="py-12" aria-labelledby="guides-title">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Guides
            </p>
            <h1 id="guides-title" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Practical guides to owning your portfolio website
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Step-by-step comparisons and hosting walkthroughs written to be useful whether you build by hand, use a free template, or export a single HTML file.
            </p>

            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {guides.map((guide) => (
                <li key={guide.slug} className="rounded-xl border bg-card p-5">
                  <h2 className="text-lg font-semibold leading-snug tracking-tight">
                    <Link
                      href={`/guides/${guide.slug}`}
                      className="underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {guide.title}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {guide.description}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Sources checked {guide.checkedDate}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8 text-sm text-muted-foreground">
          <Link href="/" className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
            Back to Folio
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            {POLICY_LINKS.map(({ href, label }) => (
              <Link key={href} href={href} className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
                {label}
              </Link>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
