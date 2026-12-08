import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { AccretionDemo } from "@/components/demos/accretion/accretion-demo";
import { ProfileIcon } from "@/components/icons/profile-icon";

export const metadata: Metadata = {
  title: "Accretion (Devour the Game) — Interactive .NET WASM Demo",
  description:
    "Playable 60 Hz deterministic gravity-ARPG simulation compiled from Accretion.Core C#/.NET 8 to single-threaded WebAssembly on Canvas 2D.",
};

const ACCRETION_REPO_URL = "https://github.com/jjacobson815/Devour_The_Game";

export default function AccretionDemoPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              <span>Back to Portal</span>
            </Link>
            <span aria-hidden="true" className="h-3.5 w-px bg-border" />
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight">
                Accretion (Devour the Game)
              </h1>
              <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-500 sm:inline-flex">
                .NET 8 WASM · 60 Hz
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={ACCRETION_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border/70 px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ProfileIcon network="github" className="size-3.5" />
              <span>Source</span>
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3 py-3 sm:px-6 sm:py-4">
        <AccretionDemo />
      </main>
    </div>
  );
}
