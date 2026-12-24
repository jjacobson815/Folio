import type { ThemeId } from "@/lib/themes";
import { parseResume } from "@/parser";
import { renderSite } from "@/export/site/render-site";

interface DesignExample {
  name: string;
  role: string;
  suits: string;
  employer: string;
  summary: string;
  highlights: readonly [string, string];
  skills: readonly [string, string, string, string];
}

// Invented people and workplaces. The image generator renders these through the
// same standalone exporter used for a buyer's downloaded website.
export const DESIGN_EXAMPLES = {
  minimal: { name: "Mara Vale", role: "Backend Engineer", suits: "For clear, understated technical portfolios.", employer: "Northline Dispatch", summary: "Builds reliable services and tools for resilient data imports.", highlights: ["Designed repeatable batch imports and recovery checks.", "Built queue monitoring and deployment runbooks."], skills: ["C#", ".NET", "PostgreSQL", "Git"] },
  brutalist: { name: "Imani Brooks", role: "Visual Designer", suits: "For bold creative and product work.", employer: "Paper Kite Studio", summary: "Creates clear visual identities, packaging and digital experiences.", highlights: ["Designed a visual system for a neighborhood arts festival.", "Built reusable layout guides and print-ready templates."], skills: ["Typography", "Brand identity", "Illustration", "Figma"] },
  glass: { name: "Elliot Park", role: "Motion Designer", suits: "For digital, animation and interactive portfolios.", employer: "Lantern Frame", summary: "Uses motion and thoughtful transitions to explain complex ideas.", highlights: ["Storyboarded short educational animations.", "Developed accessible motion patterns for exhibits."], skills: ["Storyboarding", "Animation", "Compositing", "Prototyping"] },
  classic: { name: "Nora Ellis", role: "Registered Nurse", suits: "For health, education and office roles.", employer: "Willow Creek Clinic", summary: "Coordinates practical, compassionate care with multidisciplinary teams.", highlights: ["Organized patient education and follow-up resources.", "Documented care plans and coordinated daily handoffs."], skills: ["Patient education", "Care coordination", "Documentation", "Teamwork"] },
  craft: { name: "Mateo Reyes", role: "Electrician", suits: "For trades, field service and hospitality.", employer: "Cedar Span Electric", summary: "Installs and maintains electrical systems with a focus on safe, tidy work.", highlights: ["Planned commercial lighting installations.", "Prepared maintenance records and job-site checklists."], skills: ["Troubleshooting", "Wiring", "Blueprint reading", "Safety checks"] },
  dossier: { name: "Leila Haddad", role: "Research Librarian", suits: "For academic, research and senior professional CVs.", employer: "Harbor Field Library", summary: "Supports careful research and access to archival collections.", highlights: ["Created finding aids for special collections.", "Led workshops on source evaluation and research methods."], skills: ["Archival research", "Cataloging", "Information literacy", "Collection management"] },
} as const satisfies Record<ThemeId, DesignExample>;

export function designExampleHtml(theme: ThemeId): string {
  const example = DESIGN_EXAMPLES[theme];
  const source = JSON.stringify({
    basics: { name: example.name, label: example.role, summary: example.summary },
    work: [{ name: example.employer, position: example.role, startDate: "2021-01", endDate: "2025-12", highlights: example.highlights }],
    skills: [{ name: "Skills", keywords: example.skills }],
  });
  const sample = parseResume(source);
  return renderSite(sample.resume, { theme, documentTitle: `${example.name} | Fictional portfolio`, stats: sample.stats });
}

export function designEditorHref(base: "/create" | "/demos/folio", theme: ThemeId) {
  return `${base}?design=${theme}` as const;
}
