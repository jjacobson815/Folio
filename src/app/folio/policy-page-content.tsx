import Link from "next/link";
import { notFound } from "next/navigation";
import { MAIN_CONTENT_ID, SkipLink } from "@/components/ui/skip-link";
import { policyFor, POLICY_LINKS, supportEmail, type PolicyKind } from "./policy-content";

export function FolioPolicyContent({ kind }: { kind: PolicyKind }) {
  const policy = policyFor(kind, process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT);
  if (!policy) notFound();
  const email = supportEmail(process.env.NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SkipLink />
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
        <header>
          <Link href="/folio" className="text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">Back to Folio</Link>
        </header>
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
          <div className="border-b pb-6">
            <h1 className="mt-5 text-4xl font-semibold tracking-tight">{policy.title}</h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">{policy.intro}</p>
          </div>
          {policy.sections.map(section => (
            <section key={section.heading} className="border-b py-6">
              <h2 className="text-xl font-semibold">{section.heading}</h2>
              {section.paragraphs.map(paragraph => <p key={paragraph} className="mt-3 text-sm leading-relaxed text-muted-foreground">{paragraph}</p>)}
              {section.links && <ul className="mt-3 space-y-2 text-sm">{section.links.map(({href,label}) => <li key={href}><a href={href} rel="noreferrer" className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">{label}</a></li>)}</ul>}
            </section>
          ))}
          {email && <section className="border-b py-6"><h2 className="text-xl font-semibold">Contact Folio</h2><p className="mt-3 break-all text-sm"><a href={"mailto:" + email} className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">{email}</a></p></section>}
        </main>
        <footer className="flex flex-wrap gap-4 py-6 text-sm">
          {POLICY_LINKS.filter(link => link.href !== "/" + kind).map(link => <Link key={link.href} href={link.href} className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">{link.label}</Link>)}
          <Link href="/folio" className="underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">Folio</Link>
        </footer>
      </div>
    </div>
  );
}
