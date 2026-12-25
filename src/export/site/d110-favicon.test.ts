import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { THEME_IDS } from "@/lib/themes";
import { renderSite } from "./render-site";
import { accentColor, siteAccentsForTheme } from "./site-options";
import type { ThemeId } from "@/lib/themes";

const resumeFor = (name: string) => {
  const resume = parseResume("Mara Example").resume;
  resume.basics.name = name;
  return resume;
};

function icon(html: string) {
  const link = html.match(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,([^"]+)">/g);
  expect(link).toHaveLength(1);
  const encoded = html.match(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,([^"]+)">/)?.[1];
  expect(encoded).toBeTruthy();
  return decodeURIComponent(encoded!);
}
function luminance(color: string) {
  const channels = color.match(/[0-9a-f]{2}/gi)!.map(hex => parseInt(hex, 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c+.055)/1.055)**2.4);
  return .2126*channels[0]!+.7152*channels[1]!+.0722*channels[2]!;
}
const textOf = (svg: string) => svg.match(/<text[^>]*>([^<]*)<\/text>/)?.[1];

describe.each(THEME_IDS)("D110 %s standalone browser tab icon", (theme: ThemeId) => {
  it.each([...siteAccentsForTheme(theme)])("uses $id accent with readable initials", (choice) => {
    const html = renderSite(resumeFor("Mara Vale"), { theme, accent: choice.id });
    const svg = icon(html);
    expect(svg).toContain('fill="' + accentColor(choice.id,theme) + '"');
    expect(textOf(svg)).toBe("MV");
    const foreground = svg.match(/<text[^>]*fill="(#[a-f0-9]{6})"/i)?.[1];
    expect(foreground).toBeTruthy();
    const levels = [luminance(choice.color),luminance(foreground!)].sort((a,b)=>b-a);
    expect((levels[0]!+.05)/(levels[1]!+.05)).toBeGreaterThanOrEqual(4.5);
    expect(html).toContain("default-src 'none'; style-src 'unsafe-inline'; img-src data:");
  });
  it.each([["Mara","M"],["Élodie Brontë","ÉB"],["E\u0301lodie Brontë","ÉB"],["山田 太郎","山太"],["佐藤","佐"],["محمد علي","مع"],["",""]] as const)("handles %j safely", (name, expected) => {
    const svg = icon(renderSite(resumeFor(name), {theme}));
    if (expected) expect(textOf(svg)).toBe(expected);
    else { expect(textOf(svg)).toBeUndefined(); expect(svg).toContain("<circle"); }
  });
});
it("never builds initials from a hidden contact value or the placeholder name", () => {
  const resume=resumeFor("secret@example.test");
  resume.basics.contact.email="secret@example.test";
  const html=renderSite(resume,{privacy:{email:false,phone:false,location:false}});
  const svg=icon(html);
  expect(textOf(svg)).toBeUndefined();
  expect(html).not.toContain("secret@example.test");
  expect(svg).not.toContain("secret");
  expect(svg).toContain("<circle");
});
it("escapes hostile names and exposes no external SVG references", () => {
  const html=renderSite(resumeFor('É"><script>alert(1)</script> 山'));
  const svg=icon(html);
  expect(svg).not.toMatch(/<script|onload=|onerror=|href=|<image|alert\(/i);
  expect(textOf(svg)).toBe("É山");
  expect(html).not.toContain("<script>");
});
