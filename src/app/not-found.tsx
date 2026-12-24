import Link from "next/link";
import { headers } from "next/headers";
import { buttonVariants } from "@/components/ui/button";
import { matchesFolioHost } from "@/lib/folio-host";

/** Handles real Next notFound() calls and unmatched paths on the non-product host. */
export default async function NotFound() {
  const requestHeaders = await headers();
  const product = matchesFolioHost(requestHeaders.get("host"), process.env.NEXT_PUBLIC_FOLIO_HOST);
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
      <div className="max-w-md">
        {product && <p className="mb-3 font-semibold">Folio</p>}
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{product
          ? "That page isn't available. Head back to Folio or open the résumé editor."
          : "That page isn't available. Return to the home page to find what you were looking for."}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonVariants({ variant: "outline" })}>{product ? "Folio home" : "Return home"}</Link>
          {product && <Link href="/create" className={buttonVariants()}>Open the editor</Link>}
        </div>
      </div>
    </main>
  );
}
