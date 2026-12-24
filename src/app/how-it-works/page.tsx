import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { POLICY_LINKS } from "@/app/folio/policy-content";
import { Button } from "@/components/ui/button";
import {
  HOW_IT_WORKS_CONTENT,
  isHowItWorksEnabled,
  type HowItWorksBlock,
} from "@/lib/folio-how-it-works";

export function generateMetadata(): Metadata {
  if (!isHowItWorksEnabled()) {
    return { title: "Page not found", robots: { index: false, follow: false } };
  }
  return {
    title: `${HOW_IT_WORKS_CONTENT.title} | Folio`,
    description: HOW_IT_WORKS_CONTENT.description,
  };
}

/** Render approved internal markdown links safely as React elements. */
function renderInlineText(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const regex = /\[([^\]]+)\]\((\/(?:create|privacy|refunds|guides))\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const label = match[1] ?? "";
    const href = match[2] ?? "";
    parts.push(
      <Link
        key={`${match.index}-${href}`}
        href={href}
        className="font-medium text-foreground underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
      </Link>,
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderBlock(block: HowItWorksBlock, key: string): ReactNode {
  if (block.type === "p") {
    return (
      <p key={key} className="text-base leading-relaxed text-muted-foreground">
        {renderInlineText(block.text)}
      </p>
    );
  }
  if (block.type === "ul") {
    return (
      <ul key={key} className="list-disc space-y-2 pl-5 text-base leading-relaxed text-muted-foreground">
        {block.items.map((item, idx) => (
          <li key={idx}>{renderInlineText(item)}</li>
        ))}
      </ul>
    );
  }
  return (
    <ol key={key} className="list-decimal space-y-2 pl-5 text-base leading-relaxed text-muted-foreground">
      {block.items.map((item, idx) => (
        <li key={idx}>{renderInlineText(item)}</li>
      ))}
    </ol>
  );
}

export default function HowItWorksPage() {
  if (!isHowItWorksEnabled()) notFound();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-8">
        <header className="flex items-center justify-between border-b py-5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Folio home"
              className="font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring"
            >
              Folio<span className="text-brand">.</span>
            </Link>
            <span aria-hidden="true" className="text-muted-foreground">/</span>
            <span className="text-sm text-muted-foreground">How it works</span>
          </div>
          <Button asChild variant="outline">
            <Link href="/create">Free preview</Link>
          </Button>
        </header>

        <article className="py-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Plain-English guide
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {HOW_IT_WORKS_CONTENT.h1}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {HOW_IT_WORKS_CONTENT.intro}
          </p>

          <nav aria-label="On this page" className="mt-6 rounded-xl border bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Jump to a section
            </p>
            <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
              {HOW_IT_WORKS_CONTENT.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-8 space-y-8">
            {HOW_IT_WORKS_CONTENT.sections.map((section) => (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="space-y-4">
                <h2 id={`${section.id}-heading`} className="text-xl font-semibold tracking-tight text-foreground">
                  {section.heading}
                </h2>
                {section.blocks.map((block, blockIdx) =>
                  renderBlock(block, `${section.id}-${blockIdx}`),
                )}
              </section>
            ))}
          </div>

          <section className="mt-10 rounded-xl border bg-card p-6" aria-labelledby="try-it-heading">
            <h2 id="try-it-heading" className="text-lg font-semibold tracking-tight">
              Try your own résumé for free
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Paste your résumé or load a built-in example in the editor to see all six designs before deciding whether to pay $19 once for the HTML download.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild variant="brand">
                <Link href="/create">Open the free preview</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/">Back to Folio</Link>
              </Button>
            </div>
          </section>
        </article>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8 text-sm text-muted-foreground">
          <Link href="/" className="underline underline-offset-4">
            Back to Folio
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            {POLICY_LINKS.map(({ href, label }) => (
              <Link key={href} href={href} className="underline underline-offset-4">
                {label}
              </Link>
            ))}
          </div>
        </footer>
      </div>
    </main>
  );
}
