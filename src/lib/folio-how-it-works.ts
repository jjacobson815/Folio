/**
 * Plain-English "How Folio works" page.
 * Shown wherever Folio is on sale (NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true").
 */

import { HOSTING_GUIDE_LABEL, HOSTING_GUIDE_PATH, HOSTING_NOTE, HOSTING_STEPS } from "./folio-hosting-help";

export const HOW_IT_WORKS_PATH = "/how-it-works" as const;

export interface HowItWorksStep {
  readonly id: "add" | "design" | "download" | "online";
  readonly title: string;
  readonly text: string;
}

export interface HowItWorksAnswer {
  readonly question: string;
  readonly text?: string;
  readonly steps?: readonly string[];
  readonly link?: { readonly href: "/guides" | typeof HOSTING_GUIDE_PATH | "/privacy" | "/refunds"; readonly label: string };
}

export const HOW_IT_WORKS_CONTENT = {
  title: "How Folio Works",
  description:
    "Turn your résumé into a website in four steps. See yours for free, then download it for $19 once.",
  h1: "Your résumé, as a website",
  intro: "Four steps. No account, no coding. See yours before you pay.",
  steps: [
    { id: "add", title: "Add your résumé", text: "Paste the text, or import a Word or PDF file." },
    { id: "design", title: "Pick a look", text: "See your website right away in six designs." },
    { id: "download", title: "Download it", text: "$19 once. One purchase covers every page you make for yourself." },
    { id: "online", title: "Share it", text: "Put the file on a free web host and send the link." },
  ] satisfies readonly HowItWorksStep[],
  free: ["Try it with your own résumé", "See all six designs", "Edit as much as you like", "Compare it with a job ad"],
  paid: ["Every page you make for yourself", "Works on phones and computers", "No monthly fee", "14-day refund"],
  answers: [
    {
      question: "How do I put it online for free?",
      steps: HOSTING_STEPS,
      text: HOSTING_NOTE + " Your own address, like yourname.com, is optional and sold separately.",
      link: { href: HOSTING_GUIDE_PATH, label: HOSTING_GUIDE_LABEL },
    },
    {
      question: "Which files can I use?",
      text: "Word (.docx), PDF, plain text, Markdown or JSON Resume. A scan or photo won't work, so paste the text instead.",
    },
    {
      question: "What happens after I pay?",
      steps: [
        "Payhip, our checkout, gives you a license key and a receipt.",
        "In the editor, press Download website under the preview.",
        "Enter your key and save your file.",
      ],
    },
    {
      question: "Can I change it later?",
      text: "Yes. Update your résumé in the editor, download again with the same key while it is active, and replace the old file on your host. Your résumé is saved only in this browser, so keep your own copy too.",
    },
    {
      question: "Is my résumé private?",
      text: "Your résumé stays in your browser while you edit, preview and download. The phone contact field is hidden by default. Check the downloaded file for personal information before putting it online. We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key.",
      link: { href: "/privacy", label: "Read the privacy note" },
    },
    {
      question: "What if I don't like it?",
      text: "Ask for a full refund within 14 calendar days, even if you already downloaded your website. Use the contact details in your receipt.",
      link: { href: "/refunds", label: "Read the refund policy" },
    },
  ] satisfies readonly HowItWorksAnswer[],
} as const;

export function isHowItWorksEnabled(
  salesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT,
): boolean {
  return salesFlag === "true";
}

export function howItWorksPaths(
  salesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT,
): readonly string[] {
  return isHowItWorksEnabled(salesFlag) ? [HOW_IT_WORKS_PATH] : [];
}
