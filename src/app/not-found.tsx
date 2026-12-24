import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Static neutral fallback for in-app notFound() calls and non-product paths.
 * The proxy handles denied product document paths with dedicated Folio 404 HTML.
 * No request APIs: letting a root fallback read headers makes static routes dynamic. */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
      <div className="max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">That page isn&apos;t available. Return to the home page to find what you were looking for.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonVariants({ variant: "outline" })}>Return home</Link>
        </div>
      </div>
    </main>
  );
}
