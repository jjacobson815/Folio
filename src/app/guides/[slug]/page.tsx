import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { POLICY_LINKS } from "@/app/folio/policy-content";
import { Button } from "@/components/ui/button";
import { MAIN_CONTENT_ID, SkipLink } from "@/components/ui/skip-link";
import { FOLIO_GUIDES, guideBySlug, type GuideBlock } from "@/lib/folio-guides";

export const dynamicParams = false;

export function generateStaticParams() {
  return FOLIO_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) {
    return { title: "Page not found", robots: { index: false, follow: false } };
  }
  return {
    title: `${guide.title} | Folio`,
    description: guide.description,
  };
}

/** Render inline HTTPS and approved internal markdown links safely as React elements. */
function renderInlineText(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const regex = /\[([^\]]+)\]\((https:\/\/[^)\s]+|\/(?:create|privacy|refunds))\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const label = match[1] ?? "";
    const href = match[2] ?? "";
    parts.push(
      <a
        key={`${match.index}-${href}`}
        href={href}
        className="font-medium text-foreground underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
      </a>,
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderBlock(block: GuideBlock, key: string): ReactNode {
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
  if (block.type === "ol") {
    return (
      <ol key={key} className="list-decimal space-y-2 pl-5 text-base leading-relaxed text-muted-foreground">
        {block.items.map((item, idx) => (
          <li key={idx}>{renderInlineText(item)}</li>
        ))}
      </ol>
    );
  }
  return (
    <div key={key} role="region" aria-label="Comparison table (scroll horizontally)" tabIndex={0} className="overflow-x-auto rounded-lg border focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b bg-muted/50">
          <tr>
            {block.headers.map((header) => (
              <th key={header} scope="col" className="px-3 py-2.5 font-semibold text-foreground">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {block.rows.map((row, rowIdx) => (
            <tr key={rowIdx}>
              {row.map((cell, cellIdx) => (
                <td key={cellIdx} className="px-3 py-2.5 align-top text-muted-foreground">
                  {renderInlineText(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function GuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();

  const related = FOLIO_GUIDES.filter((entry) => entry.slug !== guide.slug).slice(0, 2);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SkipLink />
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
            <Link
              href="/guides"
              className="text-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              Guides
            </Link>
          </div>
          <Button asChild variant="outline">
            <Link href="/create">Free preview</Link>
          </Button>
        </header>
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
          <article className="py-10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Sources checked {guide.checkedDate}
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {guide.h1}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              {guide.description}
            </p>

            <div className="mt-8 space-y-8">
              {guide.sections.map((section, sectionIdx) => (
                <section key={section.heading ?? `intro-${sectionIdx}`} className="space-y-4">
                  {section.heading ? (
                    <h2 className="text-xl font-semibold tracking-tight text-foreground">
                      {section.heading}
                    </h2>
                  ) : null}
                  {section.blocks.map((block, blockIdx) =>
                    renderBlock(block, `${sectionIdx}-${blockIdx}`),
                  )}
                </section>
              ))}
            </div>

            <section aria-labelledby="sources-heading" className="mt-10 border-t pt-6">
              <h2 id="sources-heading" className="text-lg font-semibold tracking-tight">
                Sources
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                {guide.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      rel="noopener noreferrer"
                      className="underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {source.label}
                    </a>{" "}
                    (checked {source.checked})
                  </li>
                ))}
              </ul>
            </section>

            <nav aria-label="More guides" className="mt-10 border-t pt-6">
              <h2 className="text-base font-semibold tracking-tight">More guides</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/guides/${item.slug}`}
                      className="underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </article>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8 text-sm text-muted-foreground">
          <Link href="/guides" className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
            All guides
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
