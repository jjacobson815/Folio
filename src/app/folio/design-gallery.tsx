import type { StaticImageData } from "next/image";
import Link from "next/link";
import { THEME_IDS, THEMES, type ThemeId } from "@/lib/themes";
import { DESIGN_EXAMPLES, designEditorHref } from "./design-examples";
import minimal from "./design-previews/minimal.webp";
import brutalist from "./design-previews/brutalist.webp";
import glass from "./design-previews/glass.webp";
import classic from "./design-previews/classic.webp";
import craft from "./design-previews/craft.webp";
import dossier from "./design-previews/dossier.webp";

const previews: Record<ThemeId, StaticImageData> = { minimal, brutalist, glass, classic, craft, dossier };

export function DesignGallery({ editor }: { editor: "/create" | "/demos/folio" }) {
  return (
    <section id="designs" aria-labelledby="designs-title" className="border-t py-12">
      <h2 id="designs-title" className="text-2xl font-semibold tracking-tight">Six designs. One website file.</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">See previews of real Folio website exports for fictional people. Try any design with your own résumé before buying.</p>
      <ul className="mt-6 grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {THEME_IDS.map(theme => {
          const example = DESIGN_EXAMPLES[theme];
          return (
            <li key={theme} className="min-w-0 overflow-hidden rounded-xl border bg-card">
              {/* Already compressed, content-hashed static WebP: native lazy loading without a client image component or image optimizer endpoint. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previews[theme].src} width={previews[theme].width} height={previews[theme].height} loading="lazy" decoding="async" alt={`${THEMES[theme].shortName} website preview for fictional ${example.role.toLowerCase()} ${example.name}`} className="block h-auto w-full border-b bg-muted" />
              <div className="flex flex-col gap-2 p-4">
                <h3 className="font-semibold">{THEMES[theme].name}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{example.suits}</p>
                <Link href={designEditorHref(editor, theme)} prefetch={false} data-folio-funnel="editor" className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">
                  Try {THEMES[theme].shortName}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
