/**
 * Plain-English "How Folio works" page.
 * Shown wherever Folio is on sale (NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true").
 */

export const HOW_IT_WORKS_PATH = "/how-it-works" as const;

export type HowItWorksBlock =
  | { readonly type: "p"; readonly text: string }
  | { readonly type: "ul"; readonly items: readonly string[] }
  | { readonly type: "ol"; readonly items: readonly string[] };

export interface HowItWorksSection {
  readonly id: string;
  readonly heading: string;
  readonly blocks: readonly HowItWorksBlock[];
}

export interface HowItWorksPageContent {
  readonly title: string;
  readonly description: string;
  readonly h1: string;
  readonly intro: string;
  readonly sections: readonly HowItWorksSection[];
}

export const HOW_IT_WORKS_CONTENT: HowItWorksPageContent = {
  title: "How Folio Works",
  description:
    "A plain-English guide to Folio: what you put in, what is free, what $19 buys, how to put one HTML file online for free, and how your data and refunds work.",
  h1: "How Folio works, in plain English",
  intro:
    "Never made a website before? Here is the whole process from start to finish: what you put in, what you get back, what costs nothing, and what happens to your information.",
  sections: [
    {
      id: "what-you-put-in",
      heading: "1. What you put in",
      blocks: [
        {
          type: "p",
          text: "Start with the résumé you already have. Open the [free editor](/create) and either paste your résumé text directly or click Import to pick a file from your phone or computer.",
        },
        {
          type: "ul",
          items: [
            "Supported file types: Word (.docx), PDF (.pdf), plain text (.txt), Markdown (.md), or JSON Resume (.json).",
            "File size limits: up to 10 MB for PDF or Word files, and up to 512 KB for text, Markdown, or JSON files.",
            "Scanned image-only PDFs or photos of paper résumés do not contain selectable text, so copy or type the text instead.",
            "No account or sign-up is needed to try the editor.",
          ],
        },
      ],
    },
    {
      id: "what-you-get",
      heading: "2. What you get",
      blocks: [
        {
          type: "p",
          text: "Folio reads your headings, jobs, skills, education and contact links and turns them into a personal website. You see it right away in the preview.",
        },
        {
          type: "ul",
          items: [
            "Six distinct designs: Minimalist Monochrome, Tech Neo-Brutalism, Glassmorphic Dark, Warm Classic (health, teaching, and office), Workshop Slate (trades and hospitality), and Academic Dossier (long histories and CVs).",
            "One standalone HTML file when you download, named after you (for example, your-name-portfolio.html).",
            "Made to read well on phones, laptops and paper. Nothing in the file runs code or loads anything from other websites.",
            "Your phone number is turned off by default in the download options, and you can also choose whether to include your email or location before saving.",
          ],
        },
      ],
    },
    {
      id: "what-is-free",
      heading: "3. What is free",
      blocks: [
        {
          type: "p",
          text: "You can test the whole experience before spending anything. Previewing your résumé never requires a credit card or an account.",
        },
        {
          type: "ul",
          items: [
            "Paste or import your résumé and edit the text as much as you like.",
            "Switch between all six designs and check how your page looks on phone and desktop.",
            "Try built-in example résumés, keep multiple résumé drafts in your browser, or make copies for different jobs.",
            "Compare your résumé with a job ad to see what it lists and what it doesn't. The ad stays on your device.",
          ],
        },
      ],
    },
    {
      id: "what-19-buys",
      heading: "4. What the $19 buys",
      blocks: [
        {
          type: "p",
          text: "Downloading the finished website file costs $19 once. You buy through Payhip, which issues a unique purchase license key and sends you a receipt.",
        },
        {
          type: "ol",
          items: [
            "Buy through Payhip to receive your purchase license key. Keep the receipt and its link to your purchase.",
            "Open the [Folio editor](/create), paste or import your résumé, and check the preview.",
            "Choose Export, then Download website (.html), and enter your license key exactly as issued to save your file.",
          ],
        },
        {
          type: "p",
          text: "That $19 is a one-time payment for the standalone website download. It is not a subscription, does not include web hosting or a custom domain name, is not a managed update service, and does not promise interviews or job offers.",
        },
      ],
    },
    {
      id: "what-is-html-file",
      heading: "5. What a single HTML file is",
      blocks: [
        {
          type: "p",
          text: "A web page is normally made of HTML, stylesheets, and scripts spread across folders on a server. Folio puts your whole portfolio into one .html file: every word, color and layout.",
        },
        {
          type: "ul",
          items: [
            "Works offline: double-click the file on your computer and it opens in your browser even with Wi-Fi turned off. (Clicking an external link still needs an internet connection.)",
            "Contains no tracking and depends on no outside service, so it loads quickly and keeps working.",
            "Stays yours: you can keep a backup next to your PDF résumé, edit the HTML yourself, or move it between web hosts anytime.",
          ],
        },
      ],
    },
    {
      id: "put-it-online-free",
      heading: "6. How to put it online for free",
      blocks: [
        {
          type: "p",
          text: "Folio does not supply hosting or a domain name, and you do not need to pay a monthly website builder to put one HTML file on the web. Several website hosts will publish one HTML file for free, within their own limits and terms:",
        },
        {
          type: "ol",
          items: [
            "Open your downloaded file on your computer first and check every word, link, and contact detail.",
            "Create a new empty folder on your computer, copy your downloaded file into it, and rename that copy to index.html (all lowercase).",
            "Upload that folder to a free host such as Netlify Drop or Cloudflare Pages (Direct Upload), or upload index.html to a public GitHub Pages repository.",
            "Open the web address your host gives you (for example, a .netlify.app, .pages.dev, or .github.io link) in a private browser window to check how visitors see it.",
          ],
        },
        {
          type: "p",
          text: "If you ever want your own custom address like yourname.com, you can register a domain separately from a domain registrar and connect it to your host. The [guides](/guides) go through it step by step.",
        },
      ],
    },
    {
      id: "how-to-change-later",
      heading: "7. How to change your site later",
      blocks: [
        {
          type: "p",
          text: "Whenever you start a new role, earn a certificate, or want a different design, you have two ways to update your website:",
        },
        {
          type: "ul",
          items: [
            "Return to the [Folio editor](/create), update your résumé text, and download a fresh HTML file using your active license key (each new download checks that your key is still active).",
            "Or edit the saved HTML file directly in any plain-text editor on your computer.",
          ],
        },
        {
          type: "p",
          text: "After saving the updated file, rename a copy to index.html and upload it to your host to replace the old version. If you switch devices or clear browser data, keep your résumé text and Payhip receipt handy so you can reload them.",
        },
      ],
    },
    {
      id: "what-happens-to-data",
      heading: "8. What happens to your data",
      blocks: [
        {
          type: "p",
          text: "The public editor reads your résumé and builds your file inside your browser. Folio does not send your résumé contents to a server to preview or generate a download.",
        },
        {
          type: "ul",
          items: [
            "Local drafts: your résumés are saved in this browser on this device, along with your preferences. Clearing the site's data removes them, so keep a backup.",
            "License check: when you unlock a download, your license key is sent over HTTPS to Folio's server and forwarded to Payhip for verification. Folio does not store keys in a database; if you choose to remember your key in this browser, you can remove it anytime with Forget saved key.",
            "Site analytics: we count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name, or license key.",
          ],
        },
        {
          type: "p",
          text: "Read the complete details on the [privacy note](/privacy) page.",
        },
      ],
    },
    {
      id: "refunds",
      heading: "9. Refunds",
      blocks: [
        {
          type: "p",
          text: "Folio has a simple 14-day refund rule: you can request a full refund within 14 calendar days of purchase, even if you have already downloaded your website. This does not limit any rights you have under applicable law.",
        },
        {
          type: "p",
          text: "To ask for a refund, contact the seller using the contact details in your Payhip purchase receipt with your order reference and purchase email (please do not send card details or your résumé). A refund disables the license key for new downloads; any HTML file already saved on your device stays on your device. Full terms live on the [refund policy](/refunds) page.",
        },
      ],
    },
  ],
};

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
