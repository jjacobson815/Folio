import type { ReactNode } from "react";
import { HOSTING_GUIDE_LABEL, hostingGuideHref } from "@/lib/folio-hosting-help";
import { HOW_IT_WORKS_PATH, isHowItWorksEnabled } from "@/lib/folio-how-it-works";

export const FILE_TO_LINK_ID = "file-to-link";

/** The short, provider-free version of HOSTING_STEPS; keep the two in the same order. */
const steps: readonly { title: string; detail: string; drawing: ReactNode }[] = [
  {
    title: "Download your file",
    detail: "Open it once to check it.",
    drawing: <><path d="M12 5h16l8 8v30H12z" /><path d="M28 5v8h8" /><path d="M24 19v14m-6-6 6 6 6-6" /></>,
  },
  {
    title: "Make a folder",
    detail: "Put a copy inside, named index.html.",
    drawing: <><path d="M5 40V11h13l4 5h21v24z" /><path d="M18 21h8l4 4v10H18z" /></>,
  },
  {
    title: "Upload the folder",
    detail: "Sign in to a web host first.",
    drawing: <><path d="M14 36a9 9 0 0 1-1-18 12 12 0 0 1 23-1 9.5 9.5 0 0 1-1 19" /><path d="M24 43V25m-6 6 6-6 6 6" /></>,
  },
  {
    title: "Open your link",
    detail: "Check it in a signed-out window, then share it.",
    drawing: <><rect x="5" y="8" width="38" height="32" rx="3" /><path d="M5 17h38M10 12.5h.01M15 12.5h.01" /><path d="m17 28 5 5 9-9" /></>,
  },
];

export function FileToLink({ productHost }: { productHost: boolean }) {
  const host = process.env.NEXT_PUBLIC_FOLIO_HOST;
  const guide = hostingGuideHref(process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT, process.env.NEXT_PUBLIC_FOLIO_GUIDES, host, productHost ? host : undefined);
  const help = guide ? { href: guide, label: HOSTING_GUIDE_LABEL }
    : productHost && isHowItWorksEnabled() ? { href: HOW_IT_WORKS_PATH, label: "How to put it online" } : null;
  return (
    <section id={FILE_TO_LINK_ID} className="scroll-mt-4 border-t py-12" aria-labelledby="hosting-title">
      <h2 id="hosting-title" className="text-2xl font-semibold tracking-tight">From file to link</h2>
      <ol className="mt-6 grid gap-3 lg:grid-cols-4 lg:gap-4">
        {steps.map(({ title, detail, drawing }, index) => (
          <li key={title} className="flex items-center gap-4 rounded-xl border bg-card p-4 lg:flex-col lg:items-start lg:p-5">
            <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
              <svg aria-hidden="true" viewBox="0 0 48 48" className="size-10" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">{drawing}</svg>
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold"><span aria-hidden="true">{index + 1}. </span>{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">The web host is separate from Folio. It may need its own account and may charge. A computer is easiest for this step.</p>
      {help ? <a href={help.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">{help.label}</a> : null}
    </section>
  );
}
