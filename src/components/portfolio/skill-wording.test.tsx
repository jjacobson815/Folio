import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyResume } from "@/parser";
import type { ResumeStats } from "@/parser";
import { THEMES, THEME_IDS } from "@/lib/themes";
import { renderSite } from "@/export/site/render-site";
import { HeroSection } from "./hero-section";
import { SkillsSection } from "./skills-section";
import { PortfolioThemeContext } from "./theme-context";
import { PortfolioView } from "./portfolio-view";

describe.each(THEME_IDS)("skill wording in %s", (theme) => {
  it.each([
    { name: "Developer Example", skills: ["React", "TypeScript", "Patient care"], technical: true },
    { name: "Nurse Example", skills: ["Patient care", "Triage", "Care planning", "Medication administration", "Scheduling"], technical: false },
    { name: "Cook Example", skills: ["Menu planning", "Food safety", "Inventory", "Excel"], technical: false },
    { name: "Mixed Example", skills: ["React", "Patient care"], technical: false },
    { name: "Welder Example", skills: ["Arc welding"], technical: false },
  ])("uses matching preview and file language for $name", ({ name, skills, technical }) => {
    const resume = emptyResume();
    resume.basics.name = name;
    resume.skills = [{ id: "s", category: "Skills", inferred: false, items: skills }];
    const stats: ResumeStats = { yearsOfExperience: null, roles: 0, projects: 0, technologies: skills.length, sections: 1 };
    const preview = renderToStaticMarkup(<PortfolioThemeContext.Provider value={THEMES[theme]}>
      <HeroSection resume={resume} stats={stats} /><SkillsSection groups={resume.skills} index={1} />
    </PortfolioThemeContext.Provider>);
    const file = renderSite(resume, { theme, stats });
    const count = technical ? "Technologies" : skills.length === 1 ? "Skill" : "Skills";
    const title = technical ? theme === "minimal" ? "Toolkit" : "Tech stack" : "Skills";
    for (const html of [preview, file]) {
      expect(html).toMatch(new RegExp("<dt[^>]*>" + count + "</dt>"));
      expect(html.match(/<h2[^>]*>[\s\S]*?<\/h2>/)?.[0]).toContain(title);
    }
  });

  it.each([1, 2, 3, 4])("keeps all %i populated stats in the preview and export", (count) => {
    const resume = emptyResume();
    resume.basics.name = "Nurse Example";
    resume.skills = [{ id: "s", category: "Clinical", inferred: false, items: ["Triage", "Care planning"] }];
    const stats: ResumeStats = {
      yearsOfExperience: count >= 2 ? 6 : null, roles: count >= 3 ? 2 : 0,
      projects: count >= 4 ? 1 : 0, technologies: 2, sections: 1,
    };
    const preview = renderToStaticMarkup(<PortfolioView resume={resume} stats={stats} themeId={theme} />);
    const file = renderSite(resume, { theme, stats });
    const labels = (html: string) => Array.from(html.matchAll(/<dt[^>]*>([^<]*)<\/dt>/g), match => match[1]).filter(label => label !== "Clinical");
    const expected = [...(count >= 2 ? ["Years experience"] : []), ...(count >= 3 ? ["Roles"] : []),
      ...(count >= 4 ? ["Project"] : []), "Skills"];
    expect(labels(preview)).toEqual(expected);
    expect(labels(file)).toEqual(expected);
    expect(preview).not.toMatch(/>Stack<\/a>/);
  });
});
