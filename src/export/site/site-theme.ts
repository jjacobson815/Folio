import { THEMES, type ThemeId } from "../../lib/themes";
import { accentColor, type SiteAccent } from "./site-options";

/** Offline equivalents of globals.css portfolio tokens. No downloaded font or image assets. */
const THEME_COLORS = {
  minimal: { ink: "#111111", muted: "#505050", rule: "#dedede", card: "#ffffff", subtle: "#f5f5f5", brand: "#111111", brandFg: "#ffffff", brand2: "#8a8a8a", brand3: "#dedede", display: 'Georgia, "Times New Roman", serif', body: 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif' },
  brutalist: { ink: "#0b0b0b", muted: "#3b3b3b", rule: "#0b0b0b", card: "#ffffff", subtle: "#e7e2d4", brand: "#c6f432", brandFg: "#0b0b0b", brand2: "#ff5a36", brand3: "#7b88ff", display: '"Arial Narrow", "Segoe UI", Arial, system-ui, sans-serif', body: '"Segoe UI", Arial, system-ui, sans-serif' },
  glass: { ink: "#f4f4f7", muted: "#b8b8c7", rule: "#3c3b50", card: "#161620", subtle: "#1d1d2b", brand: "#a78bfa", brandFg: "#0b0718", brand2: "#22d3ee", brand3: "#f472b6", display: 'system-ui, "Segoe UI", Arial, sans-serif', body: 'system-ui, "Segoe UI", Arial, sans-serif' },
  classic: { ink: "#1c242b", muted: "#4b5563", rule: "#d6cfc2", card: "#ffffff", subtle: "#efeae0", brand: "#1d4e89", brandFg: "#ffffff", brand2: "#1f5c4e", brand3: "#7c4a03", display: 'Georgia, "Times New Roman", serif', body: 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif' },
  craft: { ink: "#181a1c", muted: "#454b52", rule: "#2d3238", card: "#ffffff", subtle: "#e5e1d8", brand: "#9a3412", brandFg: "#ffffff", brand2: "#1e3a5f", brand3: "#6b4407", display: '"Segoe UI", "Trebuchet MS", Arial, system-ui, sans-serif', body: 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif' },
  dossier: { ink: "#14181f", muted: "#4b5260", rule: "#d4d2ca", card: "#ffffff", subtle: "#f1f0ec", brand: "#7f1d1d", brandFg: "#ffffff", brand2: "#1e3a5f", brand3: "#14532d", display: 'Georgia, "Times New Roman", serif', body: 'Georgia, "Times New Roman", serif' },
} as const;

const BASE_CSS = `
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
.skip-link { position: absolute; left: -9999px; top: auto; width: 1px; height: 1px; overflow: hidden; }
.skip-link:focus, .skip-link:focus-visible { position: fixed; left: 1rem; top: 1rem; width: auto; height: auto; overflow: visible; z-index: 1000; padding: .6rem 1rem; background: var(--card); color: var(--ink); border: 2px solid var(--accent); border-radius: .35rem; font-weight: 700; text-decoration: none; }
.hero-links li:first-child a:focus-visible { outline-color: var(--ink); }
main:focus { outline: none; }
nav { display: flex; flex-wrap: wrap; gap: .65rem 1.2rem; padding-block: 1rem; border-bottom: 1px solid var(--rule); }
section { padding-block: 2.5rem; border-top: 1px solid var(--rule); }
section > h2 { margin-bottom: 1.25rem; }
.section-body, .entry, dd, .hero-identity { min-width: 0; }
.entry { border-bottom: 1px solid var(--rule); padding-block: 1.15rem; }
.entry:first-child { padding-top: 0; }
.entry:last-child { border-bottom: 0; padding-bottom: 0; }
ul { margin: .7rem 0; padding: 0; }
/* The marker follows each bullet's direction, which can differ from the list. */
.bullets > li { margin-inline-start: 1.3rem; }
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
@media screen and (max-width: 299px) {
  .hero-stats { display: flex; flex-direction: column; }
  .hero.hero-letterhead, .hero-letterhead .hero-stats { padding-inline: .5rem; }
  .hero .hero-identity h1 { line-height: 1.3; }
  .hero-letterhead.hero .eyebrow, .hero-spotlight.hero .eyebrow { border-radius: 1.25em; }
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
.hero-identity h1 { font-weight:900; text-transform:uppercase; line-height:1.2; --name-preferred:clamp(2.4rem,8vw,6rem); }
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
body { background-image:radial-gradient(ellipse at 20% 0%,#252046 0,transparent 42%),radial-gradient(ellipse at 80% 20%,#102e3a 0,transparent 45%); }
@media (prefers-reduced-motion: no-preference) { body { background-attachment:fixed; } }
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
.skill-tags li { border-radius:1.25em; background:#252535; color:var(--ink); font-size:.875rem; }
.hero-links li a, footer .contact-list li a { border-radius:1.5em; border:1px solid var(--rule); background:var(--card); color:var(--accent); }
footer { border:1px solid var(--rule); border-radius:1.25rem; padding:clamp(1.5rem,4vw,3rem); text-align:center; background:radial-gradient(ellipse at 50% 0%,#292341 0,transparent 65%),var(--card); margin-top:2rem; }
footer .contact-kicker { color:var(--accent); }
footer > h2 { color:var(--ink); }
footer .contact-list { justify-content:center; }
`;

const CLASSIC_CSS = `
nav { border-bottom:2px solid var(--accent); justify-content:center; background:var(--card); padding:1rem; border-radius:.5rem .5rem 0 0; }
nav a { text-decoration:none; font-weight:600; color:var(--ink); }
nav a:hover { text-decoration:underline; color:var(--accent); }
.hero-letterhead { text-align:center; background:var(--card); border:1px solid var(--rule); border-top:4px solid var(--accent); border-radius:.75rem; padding:clamp(1.75rem,4vw,3rem); margin-top:1.25rem; box-shadow:0 2px 10px -4px rgba(28,36,43,.08); }
.hero-letterhead .eyebrow { display:inline-block; padding:.25rem .75rem; border-radius:999px; background:var(--subtle); color:var(--accent); font-weight:600; }
.hero-letterhead h1 { color:var(--ink); letter-spacing:-.02em; --name-preferred:clamp(2.3rem,6.5vw,4.5rem); }
.hero-letterhead .headline { color:var(--accent); font-weight:500; margin-inline:auto; max-width:44ch; }
.hero-letterhead .lead { margin-inline:auto; color:var(--muted); }
.hero-letterhead .hero-links { justify-content:center; }
.hero-links li a { border-radius:.5rem; border:1px solid var(--accent); background:var(--card); color:var(--accent); font-weight:600; text-decoration:none; }
.hero-links li:first-child a { background:var(--accent); color:var(--brand-fg); }
.hero-stats { background:var(--subtle); border:1px solid var(--rule); border-radius:.6rem; padding:1rem; margin-top:1.75rem; gap:1rem; }
.hero-stats dd { color:var(--accent); }
section { border-top:1px solid var(--rule); }
section > h2 { color:var(--accent); border-bottom:2px solid var(--subtle); padding-bottom:.5rem; }
.exp-ledger { background:var(--card); border:1px solid var(--rule); border-left:4px solid var(--accent); border-radius:.75rem; padding:1.25rem 1.4rem; margin-bottom:1rem; box-shadow:0 2px 10px -4px rgba(28,36,43,.06); }
.exp-ledger:first-child { padding-top:1.25rem; }
.exp-ledger:last-child { border-bottom:1px solid var(--rule); padding-bottom:1.25rem; }
.exp-ledger .entry-heading { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:.5rem 1rem; border-bottom:1px solid var(--subtle); padding-bottom:.65rem; margin-bottom:.75rem; }
.exp-ledger .entry-date { margin:0; padding:.2rem .65rem; border-radius:999px; background:var(--subtle); color:var(--ink); font-size:.825rem; font-weight:600; }
.project-grid > .entry, .skill-column, .credentials .entry { background:var(--card); border:1px solid var(--rule); border-radius:.75rem; padding:1.25rem; margin-bottom:1rem; box-shadow:0 2px 10px -4px rgba(28,36,43,.06); }
.project-grid > .entry:nth-child(n), .credentials .entry:nth-child(n) { border-bottom:1px solid var(--rule); padding-block:1.25rem; }
.project-grid > .entry { margin-bottom:0; }
.skill-column { margin-bottom:0; border-top:3px solid var(--brand2); }
.skill-column h3 { font-size:1.05rem; color:var(--accent); margin-bottom:.65rem; font-weight:600; }
.skill-tags li { border-radius:1.25em; background:var(--subtle); border-color:var(--rule); color:var(--ink); font-size:.875rem; }
.credentials > h3 { color:var(--brand2); font-size:1.15rem; font-weight:600; }
footer { background:var(--card); border:1px solid var(--rule); border-top:4px solid var(--accent); border-radius:.75rem; padding:clamp(1.5rem,4vw,2.5rem); margin-top:2rem; }
footer .contact-kicker { color:var(--accent); font-weight:600; }
footer > h2 { font-size:clamp(1.85rem,4.5vw,2.8rem); color:var(--ink); }
footer .contact-list li a { border:1px solid var(--rule); border-radius:.5rem; background:var(--subtle); color:var(--accent); font-weight:600; text-decoration:none; }
`;

const CRAFT_CSS = `
nav { border-bottom:2px solid var(--rule); font:600 .85rem ui-monospace,monospace; text-transform:uppercase; letter-spacing:.06em; }
nav a { color:var(--ink); text-decoration:none; }
nav a:hover { color:var(--accent); text-decoration:underline; }
.hero-banner { padding:0; margin-top:1rem; border:2px solid var(--rule); border-radius:.25rem; background:var(--card); overflow:hidden; box-shadow:0 2px 0 rgba(45,50,56,.16); }
.hero-banner-bar { background:var(--brand2); color:#ffffff; padding:.55rem 1.25rem; font:600 .8rem ui-monospace,monospace; text-transform:uppercase; letter-spacing:.08em; }
.hero-banner-grid { display:grid; gap:0; }
.hero-identity { padding:clamp(1.25rem,3.5vw,2.25rem); }
.hero-identity h1 { font-weight:800; letter-spacing:-.03em; --name-preferred:clamp(2.3rem,6.5vw,4.5rem); color:var(--ink); }
.hero-identity .headline { color:var(--accent); font-weight:700; }
.hero-banner-grid { border-bottom:2px solid var(--rule); }
.hero-banner .lead { padding:1.25rem clamp(1.25rem,3.5vw,2.25rem) 1rem; margin:0; max-width:66ch; color:var(--muted); }
.hero-banner .hero-links { padding:.25rem clamp(1.25rem,3.5vw,2.25rem) 1.5rem; margin:0; }
.hero-links li a { border:2px solid var(--rule); border-radius:.25rem; background:var(--subtle); color:var(--ink); font-weight:700; text-decoration:none; }
.hero-links li:first-child a { background:var(--accent); border-color:var(--accent); color:#ffffff; }
.hero-stats { margin:0; border-top:2px solid var(--rule); padding:1rem clamp(1.25rem,3.5vw,2.25rem); background:var(--subtle); gap:.85rem; }
.hero-stats dd { font-weight:800; color:var(--ink); }
.hero-stats dt { font:700 .75rem ui-monospace,monospace; text-transform:uppercase; color:var(--muted); }
section { border-top:2px solid var(--rule); }
section > h2 { display:inline-flex; align-items:center; gap:.5rem; color:var(--ink); font-weight:800; text-transform:uppercase; letter-spacing:.04em; border-left:5px solid var(--accent); padding-left:.75rem; font-size:clamp(1.35rem,2.8vw,1.9rem); }
.exp-field { display:grid; gap:.75rem; border:2px solid var(--rule); border-radius:.25rem; background:var(--card); padding:1.15rem 1.25rem; margin-bottom:1rem; }
.exp-field:first-child { padding-top:1.15rem; }
.exp-field:last-child { border-bottom:2px solid var(--rule); padding-bottom:1.15rem; }
.exp-field .entry-date { margin:0; padding:.3rem .65rem; background:var(--subtle); border-left:3px solid var(--accent); font:700 .8rem ui-monospace,monospace; color:var(--ink); align-self:start; }
.exp-field h3 { font-weight:700; color:var(--ink); }
.project-grid > .entry, .skill-chip-card, .credentials .entry { border:2px solid var(--rule); border-radius:.25rem; background:var(--card); padding:1.15rem; margin-bottom:1rem; }
.project-grid > .entry:nth-child(n), .credentials .entry:nth-child(n) { border-bottom:2px solid var(--rule); padding-block:1.15rem; }
.project-grid h3, .credentials .entry h3 { font-weight:700; font-size:1.25rem; }
.project-grid > .entry, .skill-chip-card { margin-bottom:0; }
.skill-chip-card h3 { font:700 .85rem ui-monospace,monospace; text-transform:uppercase; color:var(--accent); border-bottom:1px solid var(--subtle); padding-bottom:.45rem; margin-bottom:.75rem; }
.skill-tags li { border:1px solid var(--rule); border-radius:.2rem; background:var(--subtle); color:var(--ink); font-size:.85rem; font-weight:600; }
.credentials > h3 { font:700 .85rem ui-monospace,monospace; text-transform:uppercase; color:var(--brand2); }
footer { border:2px solid var(--rule); border-top:5px solid var(--accent); border-radius:.25rem; background:var(--card); padding:clamp(1.5rem,4vw,2.5rem); margin-top:2rem; }
footer .contact-kicker { color:var(--accent); font-weight:700; }
footer > h2 { font-size:clamp(1.75rem,4vw,2.6rem); font-weight:800; color:var(--ink); }
footer .contact-list li a { border:2px solid var(--rule); border-radius:.25rem; background:var(--subtle); color:var(--ink); font-weight:700; text-decoration:none; }
@media (min-width: 720px) {
  .hero-banner-grid:has(.hero-stats) { grid-template-columns:minmax(0,1.55fr) minmax(0,1fr); }
  .hero-banner-grid .hero-stats { border-top:0; border-left:2px solid var(--rule); align-content:center; }
  .hero-banner-grid .hero-stats:has(> div:nth-child(3):last-child), .hero-banner-grid .hero-stats:has(> div:nth-child(4)) { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .hero-banner-grid .hero-stats > div:nth-child(3):last-child { grid-column:1/-1; }
  .exp-field { grid-template-columns:minmax(0,11.5rem) minmax(0,1fr); gap:1.5rem; }
  .skill-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
}
`;

const DOSSIER_CSS = `
main { width:min(100%, 56rem); }
nav { border-bottom:3px double var(--rule); font:500 .8rem ui-monospace,monospace; text-transform:uppercase; letter-spacing:.08em; padding-block:.75rem; }
nav a { color:var(--muted); text-decoration:none; }
nav a:hover { color:var(--accent); text-decoration:underline; }
.hero-dossier { padding-block:2rem 1.75rem; border-bottom:3px double var(--rule); }
.hero-dossier .eyebrow { font:500 .78rem ui-monospace,monospace; color:var(--accent); letter-spacing:.1em; }
.hero-dossier h1 { --name-preferred:clamp(2.2rem,5.5vw,3.6rem); letter-spacing:-.02em; font-weight:400; margin-block:.4rem; }
.hero-dossier .headline { font-size:1.15rem; font-style:italic; color:var(--muted); margin:.25rem 0 .75rem; }
.hero-dossier .lead { font-size:1rem; max-width:68ch; line-height:1.65; }
.hero-dossier .hero-links { margin-block:1rem 0; gap:.45rem 1rem; }
.hero-dossier .hero-links li a { padding:.25rem .6rem; border:1px solid var(--rule); border-radius:.125rem; font-size:.875rem; background:var(--card); }
.hero-stats { margin-top:1.25rem; padding-top:.85rem; border-top:1px solid var(--rule); gap:.5rem 1.25rem; }
.hero-stats dd { font-size:clamp(1.35rem,2.6vw,1.9rem); color:var(--accent); }
.hero-stats dt { font:500 .72rem ui-monospace,monospace; text-transform:uppercase; letter-spacing:.08em; }
section { padding-block:1.65rem; border-top:1px solid var(--rule); }
section > h2 { font-size:clamp(1.3rem,2.4vw,1.65rem); color:var(--accent); text-transform:uppercase; letter-spacing:.08em; font-weight:400; border-bottom:1px solid var(--rule); padding-bottom:.35rem; margin-bottom:1rem; }
.exp-cv { display:grid; gap:.35rem; padding-block:.85rem; border-bottom:1px solid var(--subtle); }
.exp-cv:first-child { padding-top:0; }
.exp-cv:last-child { border-bottom:0; padding-bottom:0; }
.exp-cv .entry-date { margin:0; font:500 .8rem ui-monospace,monospace; color:var(--muted); }
.exp-cv h3 { font-size:1.15rem; font-weight:700; color:var(--ink); }
.exp-cv ul { margin:.45rem 0; }
.exp-cv li { font-size:.95rem; line-height:1.55; }
.entry { padding-block:.85rem; }
.entry h3 { font-size:1.15rem; font-weight:700; }
dl { display:grid; gap:.25rem 1.25rem; }
.credentials > h3 { font:600 .82rem ui-monospace,monospace; text-transform:uppercase; letter-spacing:.08em; color:var(--accent); border-bottom:1px solid var(--subtle); padding-bottom:.25rem; }
footer { border-top:3px double var(--rule); padding-block:1.75rem 0; margin-top:1rem; }
footer .contact-kicker { color:var(--accent); }
footer > h2 { font-size:clamp(1.6rem,3.5vw,2.25rem); margin:.5rem 0 1rem; }
footer .contact-list li a { padding:.25rem .6rem; border:1px solid var(--rule); border-radius:.125rem; background:var(--card); }
@media (min-width: 700px) {
  .exp-cv { grid-template-columns:minmax(0,10.5rem) minmax(0,1fr); gap:1.5rem; }
  section dl:not(.hero-stats) { grid-template-columns:minmax(0,11.5rem) minmax(0,1fr); }
  section dl:not(.hero-stats) dt { padding-top:.35rem; border-top:1px solid var(--subtle); }
  section dl:not(.hero-stats) dd { padding-top:.35rem; border-top:1px solid var(--subtle); margin-bottom:.35rem; }
}
`;

const THEME_EXTRA_CSS: Record<ThemeId, string> = {
  minimal: "",
  brutalist: BRUTAL_CSS,
  glass: GLASS_CSS,
  classic: CLASSIC_CSS,
  craft: CRAFT_CSS,
  dossier: DOSSIER_CSS,
};

const PRINT_CSS = `
@page { margin: 12mm; }
@media print {
  :root { color-scheme:light; --page:#ffffff; --ink:#111111; --muted:#505050; --accent:#111111; --card:#ffffff; --subtle:#ffffff; --rule:#cccccc; --brand:#ffffff; --brand-fg:#111111; --brand2:#505050; }
  body { background: white !important; color:#111; font-size:10.5pt; }
  body * { background:transparent !important; color:#111 !important; box-shadow:none !important; border-color:#ccc !important; text-shadow:none !important; }
  body *::before, body *::after { box-shadow:none !important; background:none !important; }
  main { width:100%; padding:0; }
  nav, .skip-link { display:none; }
  .hero, .hero-identity { padding:0 0 1rem; text-align:left; }
  .hero-block, .hero-banner-grid, .hero-stats, .project-grid, .skill-grid, .exp-row, .exp-field, .exp-cv { display:block; }
  .hero-stats { margin:.5rem 0; }
  .hero-stats div { display:inline-block; margin-right:1.25rem; padding:.25rem; }
  .hero-letterhead .headline, .hero-letterhead .lead { margin-inline:0; }
  .hero-letterhead .hero-links { justify-content:flex-start; }
  .hero-letterhead, .hero-banner { border:0; }
  .hero-banner .lead, .hero-banner .hero-links, .hero-banner-bar { padding-inline:0; }
  /* Print fragmentation needs normal block flow: inline headings and nested
     grid/flex or clipped cards can strand a heading on the preceding page. */
  section > h2, .section-body, .entry-heading, section dl:not(.hero-stats) { display:block; }
  .entry, .entry-heading, .entry-content, .hero-banner, .project-grid > .entry { overflow:visible; }
  .entry, .skill-grid > div, section:has(> .section-body > ul:only-child), footer { break-inside:avoid-page; }
  .entry-heading, .entry-date, .entry-content > h3, .entry-content > .role-line,
  .entry-content > p:has(+ p), .credentials > h3, #skills dt { break-after:avoid-page; }
  h1 { font-size:32pt !important; text-transform:none !important; }
  h2 { font-size:19pt !important; }
  h3 { font-size:13pt !important; }
  section { display:block; padding-block:1rem; }
  section > h2 { margin-bottom:.75rem; break-after:avoid-page; }
  h1, h2, h3, dt { break-after:avoid-page; }
  p, li { orphans:3; widows:3; }
  a { color:#111111; }
  body .contact-list li a, body .hero-dossier .hero-links li a { border:0; padding:0; text-decoration:underline; }
  /* Paper keeps content together without carrying the roomy screen card
     margins and footer spacing onto nearly empty extra sheets. */
  body { line-height: 1.35; }
  body .hero, body .hero-identity { margin:0; padding:0 0 .45rem; }
  body .hero h1 { margin-block:.25rem; }
  body .hero .headline { margin:.2rem 0; padding:0; font-size:12pt; }
  body .hero .lead { margin:.35rem 0; padding:0; font-size:10.5pt; }
  body .hero .hero-links { margin:.35rem 0; padding:0; gap:.25rem .65rem; }
  body .hero-stats { margin:.35rem 0; padding:0; }
  body .hero-stats div { padding:.15rem .3rem; margin-right:.85rem; }
  body .hero-stats dt { font-size:9.5pt; }
  body .hero-stats dd { font-size:16pt; }
  body section { padding-block:.55rem; }
  body section > h2 { padding:.15rem .25rem; margin-bottom:.35rem; }
  body .entry, body .project-grid > .entry, body .credentials .entry { padding:.45rem .5rem; margin-bottom:.35rem; }
  body .exp-row, body .exp-cv { padding:.35rem 0; }
  body .exp-timeline { padding-left:.65rem; }
  body .entry .entry-heading, body .entry .entry-content { padding:.25rem .45rem; margin-bottom:.2rem; }
  body .entry p, body .entry ul { margin:.25rem 0; }
  body .skill-grid > div { padding:.3rem .5rem; margin:0; }
  body .skill-grid h3 { padding:.15rem 0; margin:0 0 .2rem; }
  body .skill-tags { padding:0; margin:.25rem 0; }
  body .skill-tags li { padding:.1rem .35rem; }
  body footer { margin-top:.5rem; padding:.45rem .5rem; }
  body footer > h2 { margin:.25rem 0 .35rem; }
  body footer .contact-list { margin:.25rem 0 0; gap:.25rem .65rem; }
  /* The hero renders the first three entries of the same contact list.
     Only that repeated footer prefix disappears on paper. Later links stay. */
  body footer#contact > .contact-list > li:nth-child(-n+3) { display:none; }
  body footer#contact:not(:has(> .contact-list > li:nth-child(4))) { display:none; }
  body .hero-spotlight .hero-links { justify-content:flex-start; }
}
`;

export function siteStyles(theme: ThemeId, accent: SiteAccent | undefined): string {
  const colors = THEME_COLORS[theme];
  const selected = THEMES[theme];
  const declarations = [
    "color-scheme: " + selected.colorScheme,
    "--page: " + selected.swatches[0],
    "--ink: " + colors.ink, "--muted: " + colors.muted, "--rule: " + colors.rule,
    "--card: " + colors.card, "--subtle: " + colors.subtle,
    "--brand: " + colors.brand, "--brand-fg: " + colors.brandFg,
    "--brand2: " + colors.brand2, "--brand3: " + colors.brand3,
    "--display: " + colors.display, "--body: " + colors.body,
    "--accent: " + accentColor(accent, theme),
  ].join("; ");
  return ":root { " + declarations + "; }\n" + BASE_CSS + THEME_EXTRA_CSS[theme] + PRINT_CSS;
}
