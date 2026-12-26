import { Check } from "lucide-react";
import type { Metadata } from "next";
import type { StaticImageData } from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { POLICY_LINKS } from "@/app/folio/policy-content";
import sharedPicture from "@/app/folio/design-previews/classic.webp";
import { Button } from "@/components/ui/button";
import { MAIN_CONTENT_ID, SkipLink } from "@/components/ui/skip-link";
import { isGuidesEnabled } from "@/lib/folio-guides";
import {
  HOW_IT_WORKS_CONTENT,
  isHowItWorksEnabled,
  type HowItWorksAnswer,
  type HowItWorksStep,
} from "@/lib/folio-how-it-works";
import addPicture from "./pictures/add.webp";
import designPicture from "./pictures/design.webp";
import downloadPicture from "./pictures/download.webp";

const PICTURES: Record<HowItWorksStep["id"], { image: StaticImageData; alt: string }> = {
  add: { image: addPicture, alt: "The Folio editor with a fictional nurse's résumé pasted in, and an Import button above it" },
  design: { image: designPicture, alt: "The same résumé shown as a website, with six designs to choose from" },
  download: { image: downloadPicture, alt: "The Export menu open, with Download website highlighted" },
  online: { image: sharedPicture, alt: "The finished website of fictional nurse Nora Ellis, open in a browser" },
};

export function generateMetadata(): Metadata {
  if (!isHowItWorksEnabled()) {
    return { title: "Page not found", robots: { index: false, follow: false } };
  }
  return {
    title: `${HOW_IT_WORKS_CONTENT.title} | Folio`,
    description: HOW_IT_WORKS_CONTENT.description,
  };
}

function Step({ step, number }: { step: HowItWorksStep; number: number }) {
  const { image, alt } = PICTURES[step.id];
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-1 items-start gap-4 p-5">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-lg font-semibold text-background">
          {number}
        </span>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{step.title}</h2>
          <p className="mt-1 text-base text-muted-foreground">{step.text}</p>
        </div>
      </div>
      <div className="flex aspect-[3/2] min-h-0 flex-col overflow-hidden border-t bg-muted">
        {step.id === "online" && (
          <div aria-hidden="true" className="flex items-center gap-1.5 border-b px-4 py-2">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="ml-2 min-w-0 flex-1 truncate rounded-md bg-background px-3 py-1 text-xs text-muted-foreground">
              your-free-web-address
            </span>
          </div>
        )}
        {/* Static, already compressed pictures, as in the design gallery. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.src}
          width={image.width}
          height={image.height}
          alt={alt}
          loading={number > 2 ? "lazy" : undefined}
          decoding="async"
          className="block min-h-0 w-full shrink grow basis-0 object-cover object-top"
        />
      </div>
    </li>
  );
}

function PriceCard({ price, note, items }: { price: string; note: string; items: readonly string[] }) {
  return (
    <div className="rounded-2xl border bg-card p-6">
      <h2 className="text-3xl font-semibold tracking-tight">
        {price} <span className="text-base font-normal text-muted-foreground">{note}</span>
      </h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex items-center gap-2.5 text-base">
            <Check aria-hidden="true" className="size-5 shrink-0 text-brand" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Answer({ answer }: { answer: HowItWorksAnswer }) {
  const link = answer.link && (!answer.link.href.startsWith("/guides") || isGuidesEnabled()) ? answer.link : null;
  return (
    <details className="px-5">
      <summary className="cursor-pointer py-4 text-base font-medium focus-visible:ring-2 focus-visible:ring-ring">
        {answer.question}
      </summary>
      <div className="space-y-3 pb-5 text-base leading-relaxed text-muted-foreground">
        {answer.steps && (
          <ol className="list-decimal space-y-1.5 pl-5">
            {answer.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
        {answer.text && <p>{answer.text}</p>}
        {link && (
          <Link href={link.href} prefetch={link.href.startsWith("/guides") ? false : undefined} className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
            {link.label}
          </Link>
        )}
      </div>
    </details>
  );
}

function TryButton() {
  return (
    <Button asChild variant="brand" className="h-auto min-h-12 px-6 py-3 text-base">
      <Link href="/create">Try it free</Link>
    </Button>
  );
}

export default function HowItWorksPage() {
  if (!isHowItWorksEnabled()) notFound();
  const { h1, intro, steps, free, paid, answers } = HOW_IT_WORKS_CONTENT;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SkipLink />
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-8">
        <header className="flex items-center justify-between border-b py-5">
          <Link
            href="/"
            aria-label="Folio home"
            className="font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring"
          >
            Folio<span className="text-brand">.</span>
          </Link>
          <Link href="/" className="text-sm font-medium underline decoration-border underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
            Back to Folio
          </Link>
        </header>
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
          <section className="py-10 text-center sm:py-14">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">How Folio works</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{h1}</h1>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">{intro}</p>
            <div className="mt-6"><TryButton /></div>
          </section>

          <ol className="grid gap-5 md:grid-cols-2">
            {steps.map((step, index) => (
              <Step key={step.id} step={step} number={index + 1} />
            ))}
          </ol>

          <section aria-label="What is free and what costs money" className="mt-12 grid gap-5 md:grid-cols-2">
            <PriceCard price="Free" note="to try" items={free} />
            <PriceCard price="$19" note="once, to download" items={paid} />
          </section>

          <section aria-labelledby="questions-title" className="mt-12">
            <h2 id="questions-title" className="text-2xl font-semibold tracking-tight">Good to know</h2>
            <div className="mt-5 divide-y rounded-2xl border bg-card">
              {answers.map((answer) => (
                <Answer key={answer.question} answer={answer} />
              ))}
            </div>
          </section>

          <section className="py-12 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">See yours now</h2>
            <div className="mt-5"><TryButton /></div>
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
