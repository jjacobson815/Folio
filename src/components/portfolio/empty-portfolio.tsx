"use client";

import { Code, GraduationCap, Stethoscope, Wrench } from "lucide-react";
import type { SampleId } from "@/lib/samples";
import { usePortfolioStore } from "@/store/portfolio-store";

/** Examples by person. The Markdown, JSON and plain-text format samples stay in the editor's Example menu. */
const PEOPLE: ReadonlyArray<{ id: SampleId; label: string; icon: typeof Code }> = [
  { id: "nurse", label: "Nurse", icon: Stethoscope },
  { id: "trades", label: "Welder", icon: Wrench },
  { id: "markdown", label: "Software developer", icon: Code },
  { id: "academic", label: "Researcher", icon: GraduationCap },
];

export function EmptyPortfolio() {
  const loadSample = usePortfolioStore((state) => state.loadSample);
  return (
    <div className="grid min-h-full place-items-center bg-card p-8">
      <div className="max-w-md text-center transition-[opacity,translate] motion-reduce:transition-none duration-700 ease-out-expo starting:translate-y-3 starting:opacity-0">
        <div aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-cyan-400 text-2xl font-semibold text-white shadow-lg shadow-violet-500/30">
          F
        </div>
        <h2 className="mt-6 text-xl font-semibold tracking-tight">Your website appears here</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Paste your résumé into the editor, or import a PDF or Word file. This preview updates as you type. Or start from an example:
        </p>
        <div className="mt-6 grid gap-2">
          {PEOPLE.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => loadSample(id)}
              className="flex items-center gap-3 rounded-lg border bg-background px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
              <span className="font-medium">{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
