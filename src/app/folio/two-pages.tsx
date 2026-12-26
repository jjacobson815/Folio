import events from "./design-previews/two-pages-events.webp";
import service from "./design-previews/two-pages-service.webp";

const picture = "block h-auto w-[88%] rounded-xl border bg-muted shadow-md sm:w-full";

export function TwoPages() {
  return (
    <section id="two-pages" className="grid min-w-0 gap-6 border-t py-12 lg:grid-cols-[1fr_2fr] lg:items-center lg:gap-10" aria-labelledby="two-pages-title">
      <div>
        <h2 id="two-pages-title" className="text-2xl font-semibold tracking-tight">Applying for different kinds of work?</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Make a copy for each job or client and give each its own page. One purchase covers every page you make for yourself.</p>
      </div>
      {/* Overlapped on phones, side by side from 640 px. Static, already compressed pictures, as in the design gallery. */}
      <div className="min-w-0 sm:grid sm:grid-cols-2 sm:gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={events.src} width={events.width} height={events.height} loading="lazy" decoding="async" alt="Two websites made from one résumé for fictional Tilda Fernlow: a light page for an Event Coordinator and a dark page for a Customer Service Assistant." className={picture} />
        {/* The first picture's alt text describes the pair. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={service.src} width={service.width} height={service.height} loading="lazy" decoding="async" alt="" className={`relative -mt-[62%] ml-auto sm:mt-0 ${picture}`} />
      </div>
    </section>
  );
}
