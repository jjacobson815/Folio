import { renderSite } from "@/export/site/render-site";
import type { ThemeId } from "@/lib/themes";
import { parseResume } from "@/parser";
import { SAMPLE_RESUME } from "./sales-content";

interface PageCopy {
  theme: ThemeId;
  headline: string;
  source: string;
}

function edited(changes: readonly (readonly [from: string, to: string])[]): string {
  return changes.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`The sample résumé no longer contains: ${from}`);
    return text.replace(from, to);
  }, SAMPLE_RESUME);
}

const [marketJob, townJob] = SAMPLE_RESUME.split("EXPERIENCE\n")[1]!.split("\n\nSKILLS")[0]!.split("\n\n") as [string, string];

/** Two copies of the invented sales-page résumé, as someone applying for two kinds of work would edit them. */
export const PAGE_COPIES = {
  events: { theme: "classic", headline: "Event Coordinator", source: SAMPLE_RESUME },
  service: {
    theme: "glass",
    headline: "Customer Service Assistant",
    source: edited([
      ["Tilda Fernlow\nEvent Coordinator", "Tilda Fernlow\nCustomer Service Assistant"],
      ["Plans friendly local events that start on time and run smoothly.\nBrings vendors, volunteers and neighbors together.", "Gives guests and neighbors a warm welcome and a clear answer."],
      [`${marketJob}\n\n${townJob}`, `${townJob}\n\n${marketJob}`],
    ]),
  },
} as const satisfies Record<string, PageCopy>;

export function pageCopyHtml(copy: keyof typeof PAGE_COPIES): string {
  const { theme, source } = PAGE_COPIES[copy];
  const sample = parseResume(source);
  return renderSite(sample.resume, { theme, documentTitle: "Tilda Fernlow | Fictional portfolio", stats: sample.stats });
}
