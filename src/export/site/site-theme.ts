import { THEMES, type ThemeId } from "../../lib/themes";
import { accentColor, type SiteAccent } from "./site-options";

/** Offline equivalents of globals.css portfolio tokens. No downloaded font or image assets. */
const THEME_COLORS = {
  minimal: { ink:"#111111", muted:"#505050", rule:"#dedede", card:"#ffffff", brand:"#111111", brand2:"#8a8a8a", brand3:"#dedede", display:'Georgia, "Times New Roman", serif', body:'system-ui, -apple-system, "Segoe UI", Arial, sans-serif' },
  brutalist: { ink:"#0b0b0b", muted:"#3b3b3b", rule:"#0b0b0b", card:"#ffffff", brand:"#c6f432", brand2:"#ff5a36", brand3:"#7b88ff", display:'"Arial Narrow", "Segoe UI", Arial, system-ui, sans-serif', body:'"Segoe UI", Arial, system-ui, sans-serif' },
  glass: { ink:"#f4f4f7", muted:"#b8b8c7", rule:"#3c3b50", card:"#161620", brand:"#a78bfa", brand2:"#22d3ee", brand3:"#f472b6", display:'system-ui, "Segoe UI", Arial, sans-serif', body:'system-ui, "Segoe UI", Arial, sans-serif' },
} as const;

const BASE_CSS = 
`
* { box-sizing: border-box; }
body { margin: 0; color: var(--ink); background: var(--page); font: 1rem/1.65 var(--body); overflow-wrap: anywhere; }
main { width: min(100%, 64rem); margin-inline: auto; padding: 2rem clamp(1rem, 4vw, 2.75rem) 3rem; }
.eyebrow, .meta, nav { color: var(--muted); font-size: .875rem; }
.eyebrow { letter-spacing: .08em; text-transform: uppercase; }
h1, h2, h3 { font-family: var(--display); font-weight: 400; line-height: 1.15; margin: 0; }
h1 { --name-preferred: clamp(2.6rem, 7vw, 5rem); font-size: var(--name-preferred); font-size: min(var(--name-preferred), max(1.25rem, calc(100cqi / var(--name-fit, 1)))); letter-spacing: -.045em; margin-block: .7rem; }
h2 { color: var(--accent); font-size: clamp(1.8rem, 3.6vw, 2.5rem); letter-spacing: -.03em; }
h3 { font-size: 1.5rem; }
.headline { font-size: clamp(1.1rem, 3vw, 1.55rem); color: var(--muted); margin: .5rem 0; }
.lead { font-size: 1.15rem; max-width: 60ch; }
p { margin: .5rem 0; }
a { color: var(--accent); text-decoration: underline; text-underline-offset: .2em; }
a:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
nav { display: flex; flex-wrap: wrap; gap: .65rem 1.2rem; padding-block: 1rem; border-bottom: 1px solid var(--rule); }
section { padding-block: 2.5rem; border-top: 1px solid var(--rule); }
section > h2 { margin-bottom: 1.25rem; }
.section-body, .entry, dd, .hero-identity { min-width: 0; }
.entry { border-bottom: 1px solid var(--rule); padding-block: 1.15rem; }
.entry:first-child { padding-top: 0; }
.entry:last-child { border-bottom: 0; padding-bottom: 0; }
ul { margin: .7rem 0; padding-inline-start: 1.3rem; }
li + li { margin-top: .3rem; }
dl { margin: 0; }
dt { color: var(--muted); font-size: .875rem; font-weight: 600; padding-top: .7rem; }
dd { margin: 0 0 .75rem; }
.credentials > h3 { margin-block: 1.2rem .65rem; }
.credentials > h3:first-child { margin-top: 0; }
.contact-list { display: flex; flex-wrap: wrap; gap: .6rem 1.25rem; list-style: none; padding: 0; }
.contact-list li { margin: 0; min-width: 0; }
footer { border-top: 1px solid var(--rule); padding-block: 2.5rem 0; }
.contact-kicker { color:var(--muted); font: .875rem ui-monospace,monospace; letter-spacing:.09em; text-transform:uppercase; }
footer > h2 { color:var(--ink); font-size:clamp(2.25rem,6vw,4rem); margin:1rem 0 1.4rem; }
footer .contact-list { margin:1.25rem 0 0; }
.hero { padding-block: 3.5rem 3rem; }
.hero-identity { overflow-wrap: anywhere; container-type: inline-size; }
.hero-links { margin-block: 1.25rem; }
.hero-links li a { display: inline-block; padding: .45rem .75rem; border: 1px solid var(--rule); border-radius: .3rem; }
footer .contact-list li a { display:inline-block; padding:.45rem .75rem; }
[data-theme="minimal"] footer .contact-list li a { padding-inline:0; }
.hero-stats { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: .75rem; margin-top: 2rem; border-top: 1px solid var(--rule); padding-top: 1rem; }
.hero-stats div { display: flex; flex-direction: column-reverse; min-width: 0; }
.hero-stats > div:last-child:nth-child(odd) { grid-column:1/-1; }
.hero-stats dd { font-family: var(--display); font-size: clamp(1.4rem, 4vw, 2.6rem); line-height: 1; margin: 0; }
.hero-stats dt { padding: 0; }
.exp-row { display: grid; gap: .75rem; }
.exp-row > .entry-date { color: var(--muted); font-size: .875rem; }
.project-grid, .skill-grid { display: grid; gap: 1rem; }
.skill-tags { display: flex; flex-wrap: wrap; gap: .45rem; list-style: none; padding: 0; }
.skill-tags li { margin: 0; padding: .25rem .55rem; border: 1px solid var(--rule); overflow-wrap: anywhere; }
@media (min-width: 700px) {
  .exp-row { grid-template-columns: minmax(0, 12rem) minmax(0,1fr); gap: 2rem; }
  .project-grid, .skill-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .project-grid > .entry:first-child:nth-last-child(odd):not(:only-child) { grid-column: 1/-1; }
  .hero-stats:has(> div:nth-child(4)) { grid-template-columns: repeat(4,minmax(0,1fr)); }
  .hero-stats:has(> div:nth-child(3):last-child) { grid-template-columns: repeat(3,minmax(0,1fr)); }
  .hero-stats > div:nth-child(3):last-child { grid-column:auto; }
}
@media (max-width: 640px) {
  main { padding-top: 1rem; }
  .hero { padding-block: 1.8rem 2rem; }
  section { padding-block: 1.8rem; }
}
`;

const BRUTAL_CSS = `
body { background-image: linear-gradient(to right,rgba(11,11,11,.06) 1px,transparent 1px),linear-gradient(to bottom,rgba(11,11,11,.06) 1px,transparent 1px); background-size:40px 40px; }
nav { border-bottom:3px solid var(--rule); font: bold .875rem ui-monospace, monospace; text-transform:uppercase; }
.hero-block { display:grid; border:3px solid var(--rule); box-shadow:6px 6px 0 var(--rule); background:var(--card); }
.hero-identity { padding:clamp(1.25rem,4vw,2.5rem); }
.hero-identity h1 { font-weight:900; text-transform:uppercase; line-height:.93; --name-preferred:clamp(2.4rem,8vw,6rem); }
.hero-identity .eyebrow { display:inline-block; padding:.25rem .5rem; background:var(--brand); color:var(--ink); border:2px solid var(--rule); font-weight:700; }
.hero-identity .headline { display:inline-block; background:var(--ink); color:var(--page); padding:.4rem .6rem; font:bold .95rem ui-monospace,monospace; text-transform:uppercase; }
.hero-stats { gap:3px; background:var(--rule); border:0; padding:0; margin-top:0; }
.hero-stats div { padding:1rem; background:var(--card); }
.hero-block .hero-stats:has(> div:nth-child(3):last-child), .hero-block .hero-stats:has(> div:nth-child(4)) { grid-template-columns:repeat(2,minmax(0,1fr)); }
.hero-block .hero-stats > div:nth-child(3):last-child { grid-column:1/-1; }
.hero-stats div:nth-child(4n+1) { background:var(--brand); }
.hero-stats div:nth-child(4n+3) { background:var(--brand3); }
.hero-stats div:nth-child(4n+4) { background:var(--brand2); }
.hero-stats dt,.hero-stats dd { color:var(--ink); font-weight:800; }
.hero-stats dd { font-size:clamp(1.8rem,4vw,3.2rem); }
.hero > .lead { margin-top:2rem; border-left:6px solid var(--brand2); padding-left:1rem; }
section { border-top:3px solid var(--rule); }
section > h2 { display:inline-block; padding:.5rem .8rem; background:var(--ink); color:var(--brand); box-shadow:4px 4px 0 var(--brand2); font:bold .9rem ui-monospace,monospace; text-transform:uppercase; letter-spacing:.1em; }
.exp-card, .project-grid > .entry, .skill-block, .credentials .entry { border:3px solid var(--rule); background:var(--card); box-shadow:5px 5px 0 var(--rule); padding:1rem; margin-bottom:1.25rem; }
.exp-card, .project-grid > .entry { padding:0; }
.exp-card:last-child,.project-grid > .entry:last-child,.credentials .entry:last-child { border:3px solid var(--rule); padding-bottom:1rem; }
.exp-card:last-child,.project-grid > .entry:last-child { padding-bottom:0; }
.exp-card .entry-heading { background:var(--brand); color:var(--ink); padding:.75rem 1rem; border-bottom:3px solid var(--rule); }
.exp-card:nth-child(3n+2) .entry-heading { background:var(--brand3); }
.exp-card:nth-child(3n) .entry-heading { background:var(--brand2); }
.entry-heading h3 { font-weight:800; text-transform:uppercase; }
.entry-heading a { color:var(--ink); }
.exp-card .entry-date { margin: .35rem 0 0; color:var(--ink); font:.875rem ui-monospace,monospace; }
.exp-card .entry-content,.project-grid .entry-content { padding:1rem; }
.exp-card .role-line { font:bold .9rem ui-monospace,monospace; text-transform:uppercase; }
.project-grid > .entry { padding:1.25rem; margin-bottom:0; }
.project-grid > .entry:last-child { padding:1.25rem; }
.project-grid h3 { font-weight:800; text-transform:uppercase; }
.credentials > h3 { font:bold .95rem ui-monospace, monospace; text-transform:uppercase; }
.credentials .entry h3 { font-weight:700; }
.skill-block { padding:0; margin:0; }
.skill-block h3 { background:var(--ink); color:var(--brand); font:bold .85rem ui-monospace, monospace; padding:.65rem; }
.skill-block .skill-tags { padding: .4rem .75rem; }
.skill-tags li { border:2px solid var(--rule); background:var(--card); color:var(--ink); font-size:.875rem; }
.hero-links li a, footer .contact-list li a { border:2px solid var(--rule); border-radius:0; background:var(--brand); color:var(--ink); font-weight:700; }
footer { padding:clamp(1.5rem,4vw,2.75rem); border:3px solid var(--rule); box-shadow:5px 5px 0 var(--rule); background:var(--brand); margin-top:2rem; }
footer .contact-kicker { color:var(--ink); }
footer > h2 { font-weight:800; text-transform:uppercase; }
footer .contact-list li a { background:var(--card); box-shadow:3px 3px 0 var(--rule); }
@media(min-width:760px) {
  .hero-block:has(.hero-stats) { grid-template-columns:minmax(0,1.4fr) minmax(0,1fr); }
  .hero-block .hero-stats { grid-template-columns:repeat(2,minmax(0,1fr)); border-left:3px solid var(--rule); }
}
`;

const GLASS_CSS = `
body { background-image:radial-gradient(ellipse at 20% 0%,#252046 0,transparent 42%),radial-gradient(ellipse at 80% 20%,#102e3a 0,transparent 45%); background-attachment:fixed; }
nav { border-bottom:1px solid var(--rule); }
.hero-spotlight { text-align:center; }
.hero-spotlight .eyebrow { display:inline-block; padding:.3rem .8rem; border:1px solid var(--rule); border-radius:999px; background:var(--card); color:var(--ink); }
.hero-spotlight h1 { font-weight:760; line-height:1; letter-spacing:-.045em; }
.hero-spotlight .headline { color:var(--ink); margin-inline:auto; font-weight:600; }
.hero-spotlight .lead { margin-inline:auto; color:var(--muted); }
.hero-spotlight .hero-links { justify-content:center; }
.hero-stats { max-width:46rem; margin:2rem auto 0; padding:0; border:1px solid var(--rule); border-radius:1rem; overflow:hidden; gap:1px; background:var(--rule); }
.hero-stats div { padding:1rem; background:var(--card); }
.hero-stats dd { color:var(--ink); font-weight:750; }
h2,h3 { color:var(--ink); font-weight:650; }
section { border-top:1px solid var(--rule); }
.exp-timeline { position:relative; padding-left:1.65rem; margin-bottom:1.25rem; }
.exp-timeline::before { content:""; position:absolute; left:.3rem; top:0; bottom:-1.3rem; width:1px; background:linear-gradient(var(--brand),var(--rule)); }
.exp-timeline::after { content:""; position:absolute; top:1.5rem; left:0; width:.65rem; height:.65rem; border-radius:50%; background:var(--brand); box-shadow:0 0 12px var(--brand); }
.exp-timeline .entry-content, .project-grid > .entry,.skill-pill,.credentials .entry { background:var(--card); border:1px solid var(--rule); border-radius:1.25rem; padding:1.25rem; box-shadow:0 10px 28px rgba(0,0,0,.25); }
.exp-timeline,.exp-timeline:last-child { border:0; padding-top:0; padding-bottom:0; }
.project-grid > .entry:last-child,.credentials .entry:last-child { border:1px solid var(--rule); padding:1.25rem; }
.project-grid > .entry { position:relative; overflow:hidden; }
.project-grid > .entry::before { content:""; display:block; width:2.75rem; height:.22rem; background:linear-gradient(90deg,var(--brand),var(--brand2)); border-radius:999px; margin-bottom:.8rem; }
.skill-pill h3 { font-size:1rem; color:var(--accent); }
.skill-tags li { border-radius:999px; background:#252535; color:var(--ink); font-size:.875rem; }
.hero-links li a, footer .contact-list li a { border-radius:999px; border:1px solid var(--rule); background:var(--card); color:var(--accent); }
footer { border:1px solid var(--rule); border-radius:1.25rem; padding:clamp(1.5rem,4vw,3rem); text-align:center; background:radial-gradient(ellipse at 50% 0%,#292341 0,transparent 65%),var(--card); margin-top:2rem; }
footer .contact-kicker { color:var(--accent); }
footer > h2 { color:var(--ink); }
footer .contact-list { justify-content:center; }
`;

const PRINT_CSS = `
@page { margin: 14mm; }
@media print {
  :root { color-scheme:light; --page:#ffffff; --ink:#111111; --muted:#505050; --accent:#111111; --card:#ffffff; --rule:#cccccc; --brand:#ffffff; }
  body { background: white !important; color:#111; font-size:10.5pt; }
  body * { background:transparent !important; color:#111 !important; box-shadow:none !important; border-color:#ccc !important; text-shadow:none !important; }
  body *::before, body *::after { box-shadow:none !important; background:none !important; }
  main { width:100%; padding:0; }
  nav { display:none; }
  .hero, .hero-identity { padding:0 0 1rem; text-align:left; }
  .hero-block, .hero-stats, .project-grid, .skill-grid, .exp-row { display:block; }
  .hero-stats { margin:.5rem 0; }
  .hero-stats div { display:inline-block; margin-right:1.25rem; padding:.25rem; }
  h1 { font-size:32pt !important; text-transform:none !important; }
  h2 { font-size:19pt !important; }
  h3 { font-size:13pt !important; }
  section { display:block; padding-block:1rem; }
  section > h2 { margin-bottom:.75rem; }
  h1, h2, h3, dt { break-after:avoid; }
  p, li { orphans:3; widows:3; }
  a { color:#111111; }
}
`;

export function siteStyles(theme: ThemeId, accent: SiteAccent | undefined): string {
  const colors = THEME_COLORS[theme];
  const selected = THEMES[theme];
  const declarations = [
    "color-scheme: " + selected.colorScheme,
    "--page: " + selected.swatches[0],
    "--ink: " + colors.ink, "--muted: " + colors.muted, "--rule: " + colors.rule,
    "--card: " + colors.card, "--brand: " + colors.brand, "--brand2: " + colors.brand2, "--brand3: " + colors.brand3,
    "--display: " + colors.display, "--body: " + colors.body,
    "--accent: " + accentColor(accent, theme),
  ].join("; ");
  return ":root { " + declarations + "; }\n" + BASE_CSS + (theme === "brutalist" ? BRUTAL_CSS : theme === "glass" ? GLASS_CSS : "") + PRINT_CSS;
}
