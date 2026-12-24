"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { matchesFolioHost } from "@/lib/folio-host";

const subscribe = () => () => {};
const serverSnapshot = () => false;
const productSnapshot = () => matchesFolioHost(window.location.host, process.env.NEXT_PUBLIC_FOLIO_HOST);

/** Runtime errors are generic and make no claims about storage we have not verified. */
export default function WorkspaceError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const product = useSyncExternalStore(subscribe, productSnapshot, serverSnapshot);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
      <div className="max-w-md">
        {product && <p className="mb-3 font-semibold">Folio</p>}
        <h1 className="text-2xl font-semibold tracking-tight">{product ? "Folio couldn't load this page" : "Something went wrong"}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{product
          ? "Try again or return to the editor. Recent résumé edits may not have been saved, so you may need to paste your source again."
          : "Try again or return to the home page."}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => retry()} className={buttonVariants()}>Try again</button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>{product ? "Folio home" : "Return home"}</Link>
          {product && <Link href="/create" className={buttonVariants({ variant: "outline" })}>Open the editor</Link>}
        </div>
      </div>
    </main>
  );
}
