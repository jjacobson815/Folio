/**
 * Draft static guide articles for Folio (NEON-4 corrections + NEON-7).
 * Switched OFF by default: requires BOTH NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true"
 * and NEXT_PUBLIC_FOLIO_GUIDES === "true". Nothing is published without owner approval.
 */

export interface GuideSource {
  readonly label: string;
  readonly url: string;
  readonly checked: string;
}

export type GuideBlock =
  | { readonly type: "p"; readonly text: string }
  | { readonly type: "ul"; readonly items: readonly string[] }
  | { readonly type: "ol"; readonly items: readonly string[] }
  | { readonly type: "table"; readonly headers: readonly string[]; readonly rows: readonly (readonly string[])[] };

export interface GuideSection {
  readonly heading: string | null;
  readonly blocks: readonly GuideBlock[];
}

export interface GuideArticle {
  readonly slug: string;
  readonly filename: string;
  readonly title: string;
  readonly description: string;
  readonly primaryQuery: string;
  readonly checkedDate: string;
  readonly h1: string;
  readonly sources: readonly GuideSource[];
  readonly sections: readonly GuideSection[];
}

export const FOLIO_GUIDES: readonly GuideArticle[] = [
  {
    "slug": "turn-resume-into-portfolio-website",
    "filename": "01-turn-your-resume-into-a-portfolio-website.md",
    "title": "Turn Your Résumé Into a Portfolio Website",
    "description": "Compare free templates, hosted builders, and single-file HTML exports to turn your PDF, Word, or text résumé into a clean portfolio website.",
    "primaryQuery": "turn resume into portfolio website",
    "checkedDate": "2026-12-24",
    "h1": "How to Turn Your Résumé Into a Portfolio Website You Own",
    "sources": [
      {
        "label": "Squarespace Pricing Plans & Features",
        "url": "https://www.squarespace.com/pricing",
        "checked": "2026-12-24"
      },
      {
        "label": "Wix Premium Plans (US annual prices before tax)",
        "url": "https://www.wix.com/blog/wix-premium-plans",
        "checked": "2026-12-24"
      },
      {
        "label": "Carrd Pro Plans Documentation",
        "url": "https://carrd.co/docs/pro/plans",
        "checked": "2026-12-24"
      },
      {
        "label": "PortfolioAI Pricing",
        "url": "https://portfolioai.company/",
        "checked": "2026-12-24"
      },
      {
        "label": "HTML5 UP Free Responsive Templates",
        "url": "https://html5up.net/",
        "checked": "2026-12-24"
      },
      {
        "label": "Jekyll Resume Template",
        "url": "https://jekyllthemes.io/theme/resume-template",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Pages Limits",
        "url": "https://developers.cloudflare.com/pages/platform/limits/",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Registrar .com Pricing",
        "url": "https://www.cloudflare.com/application-services/products/registrar/buy-com-domains/",
        "checked": "2026-12-24"
      }
    ],
    "sections": [
      {
        "heading": null,
        "blocks": [
          {
            "type": "p",
            "text": "Most job seekers and independent professionals run into the same friction when they decide to put their work online. A PDF résumé works inside an application portal, yet the moment you email a hiring manager, update a profile bio, or pitch a client, you want one clean link that opens neatly on a phone. Mainstream website builders charge recurring fees—Squarespace Basic starts at $19/month billed annually ($25/month monthly) and Wix Light starts at $17/month billed yearly in the US (before tax). Free drag-and-drop tools restrict custom domains or show platform branding, while free developer templates on GitHub expect you to edit HTML, CSS, or YAML by hand."
          },
          {
            "type": "p",
            "text": "There is a faster, calmer approach: treat the résumé you already maintain as your single source of truth, convert it into a responsive static web page, and host that HTML file yourself without a monthly builder subscription."
          }
        ]
      },
      {
        "heading": "Why Your Résumé Is Already Most of a Strong Portfolio",
        "blocks": [
          {
            "type": "p",
            "text": "People rarely delay building a personal website because they lack visual taste. They delay because staring at a blank canvas makes it feel like you must write an autobiography, commission artwork, and invent multi-page case studies before publishing anything."
          },
          {
            "type": "p",
            "text": "In practice, hiring managers and prospective clients scan for four concrete items in the first thirty seconds:"
          },
          {
            "type": "ul",
            "items": [
              "Identity and role: your name, plain-language headline, and location or availability.",
              "Evidence of recent work: job titles, employers, date ranges, and clear accomplishment bullets.",
              "Relevant skills and credentials: grouped skills, licenses, certifications, and education.",
              "One direct contact path: an email link or professional profile without nested menus."
            ]
          },
          {
            "type": "p",
            "text": "Every one of those details already sits inside your current résumé—whether it is a Word document (.docx), a PDF, a Markdown file, plain text, or JSON Resume. Building directly from your résumé also prevents the most common failure of personal sites: letting your web page drift two years out of date while your PDF stays current."
          }
        ]
      },
      {
        "heading": "Comparing Your Three Real Options",
        "blocks": [
          {
            "type": "p",
            "text": "Before spending a weekend coding or signing up for a recurring plan, compare the three realistic paths side by side (all competitor prices checked December 24, 2026):"
          },
          {
            "type": "table",
            "headers": [
              "Route",
              "Published Cost (Checked 2026-12-24)",
              "Setup Effort",
              "HTML File Ownership"
            ],
            "rows": [
              [
                "Free HTML/Jekyll templates (HTML5 UP, Jekyll Resume Template)",
                "$0 (optional custom domain paid separately)",
                "High for non-coders (manual HTML/CSS/Git editing)",
                "Full"
              ],
              [
                "Hosted builders (Squarespace, Wix, Carrd Pro, PortfolioAI)",
                "PortfolioAI $9.99 one-time hosted; Carrd Pro Standard $19/yr (Pro Plus $49/yr for HTML download); Wix Light $17/mo billed yearly, US before tax; Squarespace Basic $19/mo annual",
                "Low to medium",
                "Hosted on platform (except Carrd Pro Plus export)"
              ],
              [
                "Single-file résumé-to-HTML export",
                "Free browser preview; $19 one-time HTML download (hosting separate)",
                "Minutes (paste or upload résumé)",
                "Full (one offline-safe HTML file you keep)"
              ]
            ]
          },
          {
            "type": "p",
            "text": "If you enjoy editing raw HTML and CSS, a free template from HTML5 UP or the open-source Jekyll Resume Template on GitHub Pages costs nothing and gives you complete control. If you run a visual studio that depends on client galleries, appointment booking, or integrated checkout, a hosted builder like Squarespace or Wix can earn its recurring price."
          },
          {
            "type": "p",
            "text": "A single-file HTML converter serves the middle ground: professionals who want a readable, mobile-friendly site today without learning Git, paying an annual builder renewal, or leaving their only copy inside a hosted service."
          }
        ]
      },
      {
        "heading": "Step-by-Step: From Résumé File to Live Web Page",
        "blocks": [
          {
            "type": "p",
            "text": "Whether you build your HTML page manually or generate it with a browser-based converter such as [Folio](/create) (free preview with no account; $19 one-time download for the standalone HTML file), follow five steps so the finished site is accurate and safe to share:"
          },
          {
            "type": "ol",
            "items": [
              "Start from your latest résumé file: gather your clean .pdf, .docx, Markdown, plain-text, or JSON Resume copy rather than retyping dates from memory.",
              "Verify every parsed section on mobile and desktop widths: two-column PDFs and wrapped bullets can occasionally scramble dates or employers, so inspect every heading, job title, and bullet before exporting.",
              "Scrub private details before publishing: leave your personal phone number off a public web page unless you want unsolicited calls (in the download options, phone numbers are off by default, and email or location fields can be toggled off too). Always open the saved file locally and check every word before uploading.",
              "Pick a layout that fits your field: choose clean editorial, structured light, high-contrast trade, dark modern, or compact archival styling that matches how people in your profession read credentials, and verify that the page prints cleanly in black ink on white paper.",
              "Rename and publish on a free static host: the downloaded file arrives named after you (for example, your-name-portfolio.html). Open it locally to verify, save a copy named index.html inside a fresh folder, and upload the folder to Cloudflare Pages or Netlify Drop, or the index.html file to a public GitHub Pages repository (free-tier limits apply). Hosting and custom domains are separate—if you later want your own .com, registrars like Cloudflare Registrar sell domains at wholesale registry cost without builder markups."
            ]
          }
        ]
      },
      {
        "heading": "Privacy and Keeping Your Site Up to Date",
        "blocks": [
          {
            "type": "p",
            "text": "Before pasting your résumé into any online tool, check what data is sent to a server. In a local-first browser editor, your résumé is parsed and rendered inside your browser rather than uploaded to a profile database. For transparency on site analytics: We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key. Full details live on the [privacy note](/privacy) and [refund policy](/refunds) pages."
          },
          {
            "type": "p",
            "text": "Keeping a static site fresh takes minutes: whenever you finish a major project or start a new role, update your résumé text, check the preview, save an updated copy of your standalone HTML file, rename it to index.html, and drop it onto your static host. Your file stays yours—even if you switch hosting providers later—and you never face a surprise annual builder renewal."
          }
        ]
      }
    ]
  },
  {
    "slug": "portfolio-website-without-subscription",
    "filename": "02-portfolio-website-without-a-monthly-subscription.md",
    "title": "Portfolio Website Without a Monthly Subscription",
    "description": "Compare 3-year costs of Squarespace, Wix, and Carrd against a single standalone HTML portfolio file hosted on free static infrastructure.",
    "primaryQuery": "portfolio website without monthly subscription",
    "checkedDate": "2026-12-24",
    "h1": "Portfolio Website Without a Monthly Subscription: Single HTML File vs. Squarespace and Wix",
    "sources": [
      {
        "label": "Squarespace Pricing Plans & Features",
        "url": "https://www.squarespace.com/pricing",
        "checked": "2026-12-24"
      },
      {
        "label": "Wix Premium Plans (US annual prices before tax)",
        "url": "https://www.wix.com/blog/wix-premium-plans",
        "checked": "2026-12-24"
      },
      {
        "label": "Carrd Pro Plans Documentation",
        "url": "https://carrd.co/docs/pro/plans",
        "checked": "2026-12-24"
      },
      {
        "label": "PortfolioAI Pricing",
        "url": "https://portfolioai.company/",
        "checked": "2026-12-24"
      },
      {
        "label": "HTML5 UP Free Templates",
        "url": "https://html5up.net/",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Pages Limits",
        "url": "https://developers.cloudflare.com/pages/platform/limits/",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Registrar .com Pricing",
        "url": "https://www.cloudflare.com/application-services/products/registrar/buy-com-domains/",
        "checked": "2026-12-24"
      }
    ],
    "sections": [
      {
        "heading": null,
        "blocks": [
          {
            "type": "p",
            "text": "Many professionals who build a personal portfolio on a mainstream website builder hit the same realization twelve months later: they are paying an ongoing monthly subscription to host what is effectively one static web page. They are not running an online storefront, taking table bookings, or managing a multi-author publication. They simply want recruiters, hiring managers, or prospective clients to read their work history and click an email address."
          },
          {
            "type": "p",
            "text": "When the annual renewal arrives, canceling feels uncomfortable because the layout lives inside the builder's proprietary system. Stop paying, and the site goes offline. Comparing the real three-year cost of subscription builders against a single standalone HTML file makes the trade-off plain."
          }
        ]
      },
      {
        "heading": "The 3-Year Math for a Simple Portfolio Site",
        "blocks": [
          {
            "type": "p",
            "text": "The table below compares published platform fees over three years for a straightforward personal portfolio or résumé site, excluding separate custom-domain registration (which is paid directly to a domain registrar if you want one; Squarespace and Wix include a first-year domain promo on annual plans before renewing at standard rates). All prices were checked December 24, 2026:"
          },
          {
            "type": "table",
            "headers": [
              "Option",
              "Published Rate (Checked 2026-12-24)",
              "3-Year Platform Cost",
              "If You Stop Paying"
            ],
            "rows": [
              [
                "Squarespace Basic (annual billing)",
                "$19/mo billed annually ($25/mo monthly)",
                "$684",
                "Site goes offline; no standalone HTML export"
              ],
              [
                "Wix Light / Core (annual plans page)",
                "$17/mo (Light) to $29/mo (Core), US yearly billing before tax",
                "$612–$1,044",
                "Site goes offline; proprietary editor"
              ],
              [
                "Carrd Pro Standard / Pro Plus",
                "$19/yr (Standard, custom domain); $49/yr (Pro Plus, adds HTML download)",
                "$57 (Standard) / $147 (Pro Plus)",
                "Custom domain lapses unless exported on Pro Plus"
              ],
              [
                "PortfolioAI (hosted one-time)",
                "$9.99 one-time hosted URL",
                "$9.99",
                "Hosted on PortfolioAI; no downloadable HTML advertised"
              ],
              [
                "Single HTML export + free static host",
                "$19 one-time HTML download; $0/mo static hosting separate",
                "$19",
                "You keep your HTML file and can upload it to any static host"
              ],
              [
                "Free HTML template (HTML5 UP) + free static host",
                "$0 (manual HTML/CSS editing)",
                "$0",
                "You keep your HTML files and can move hosts anytime"
              ]
            ]
          },
          {
            "type": "p",
            "text": "Paying $612 to $1,000+ over three years makes sense for a business generating direct sales through integrated checkout, client scheduling, or membership paywalls. For an individual job seeker or consultant updating a résumé site twice a year, paying hundreds of dollars for static text is avoidable overhead."
          }
        ]
      },
      {
        "heading": "Why Hosted Builders Cost More Than Static Hosting",
        "blocks": [
          {
            "type": "p",
            "text": "A monthly subscription to Squarespace, Wix, or a visual SaaS builder pays for a large cloud application stack:"
          },
          {
            "type": "ul",
            "items": [
              "Browser-based drag-and-drop editors, versioned databases, and asset CDNs.",
              "E-commerce checkout engines, invoicing, scheduling modules, and form backends.",
              "24/7 customer support, marketing teams, and ongoing infrastructure overhead."
            ]
          },
          {
            "type": "p",
            "text": "If you actively use those features, a hosted builder is often worth the bill. The mismatch occurs when you only need one crisp, readable page—and end up subsidizing twenty features you never switch on."
          }
        ]
      },
      {
        "heading": "What Owning One Standalone HTML File Changes",
        "blocks": [
          {
            "type": "p",
            "text": "A standalone static HTML portfolio reverses the relationship. Instead of renting layout space inside a hosted dashboard, your entire page—structured content, responsive CSS, and print rules—lives inside one self-contained HTML file:"
          },
          {
            "type": "ol",
            "items": [
              "Zero runtime dependencies: no database to maintain, no plugins to patch, and no framework upgrades breaking next year.",
              "Offline-verifiable: double-click the file on your laptop without Wi-Fi and inspect every word, link, and print layout before publishing.",
              "Portable across free static hosts: Cloudflare Pages, Netlify, and GitHub Pages host static HTML on their free tiers. A host can still change terms or shut down later, so owning the file itself is what lets you move to a different host without rebuilding the site.",
              "Fast on mobile connections: with zero external scripts, tracking tags, or web-font downloads, the page renders nearly instantaneously."
            ]
          }
        ]
      },
      {
        "heading": "Honest Trade-Offs: When a Subscription Builder Wins",
        "blocks": [
          {
            "type": "p",
            "text": "A single-file HTML portfolio is not the right fit for every career. Stick with a richer platform or static-site generator if:"
          },
          {
            "type": "ul",
            "items": [
              "You showcase dozens of high-resolution photography or illustration galleries and need client proofing, lightboxes, or print sales.",
              "You publish weekly blog posts, multi-page interactive case studies, or sell digital goods on the same domain.",
              "You already enjoy editing HTML and CSS by hand—in that case, a free template from HTML5 UP or Jekyll keeps your platform cost at $0."
            ]
          }
        ]
      },
      {
        "heading": "Migrating Off a Monthly Builder in Twenty Minutes",
        "blocks": [
          {
            "type": "p",
            "text": "If you are paying $18 to $30 a month for a basic résumé or bio page and want off recurring renewals, the switch is straightforward. Copy your current résumé text (or use your latest .pdf or .docx file), build or generate your standalone HTML page—for instance, [Folio](/create) offers a free browser preview with no account and a one-time $19 download named your-name-portfolio.html—open the file locally to verify every detail, rename a copy to index.html, upload the folder to Cloudflare Pages or Netlify, or commit index.html at the root of a GitHub Pages repository, and point your custom domain (registered separately at a registrar such as Cloudflare Registrar) to the new host before canceling your old subscription."
          },
          {
            "type": "p",
            "text": "You keep your domain address, keep a clean mobile-friendly page that prints well, and avoid hundreds of dollars in recurring builder renewals. Full refund terms live on the [refund policy](/refunds) page."
          }
        ]
      }
    ]
  },
  {
    "slug": "host-single-html-portfolio-free",
    "filename": "03-how-to-host-a-single-html-portfolio-for-free.md",
    "title": "How to Host a Single HTML Portfolio for Free",
    "description": "Step-by-step guide to publishing one index.html portfolio file for $0/month on Netlify Drop, Cloudflare Pages, or GitHub Pages—no Git required.",
    "primaryQuery": "how to host a static HTML portfolio for free",
    "checkedDate": "2026-12-24",
    "h1": "How to Host a Single HTML Portfolio Website for Free (Step-by-Step Guide)",
    "sources": [
      {
        "label": "Netlify Credit-Based Pricing Plans Docs",
        "url": "https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Pages Limits Docs",
        "url": "https://developers.cloudflare.com/pages/platform/limits/",
        "checked": "2026-12-24"
      },
      {
        "label": "GitHub Pages Limits Docs",
        "url": "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Registrar .com Pricing",
        "url": "https://www.cloudflare.com/application-services/products/registrar/buy-com-domains/",
        "checked": "2026-12-24"
      }
    ],
    "sections": [
      {
        "heading": null,
        "blocks": [
          {
            "type": "p",
            "text": "Once you have a standalone HTML portfolio file on your computer, putting it online does not require renting a server, paying a monthly hosting bill, or installing command-line Git. Because a single self-contained HTML file needs no backend database or server runtime, three static hosts—Netlify, Cloudflare Pages, and GitHub Pages—can publish it over HTTPS on their free tiers, subject to their limits."
          },
          {
            "type": "p",
            "text": "This step-by-step guide covers all three beginner-friendly upload workflows, their published free-tier limits (checked December 24, 2026), and how to connect a custom domain later if you choose to buy one."
          }
        ]
      },
      {
        "heading": "Before You Upload: Rename and Check Locally",
        "blocks": [
          {
            "type": "ol",
            "items": [
              "Rename a copy to index.html: these static hosts use index.html (all lowercase) as the usual folder homepage. If your downloaded file is named something like your-name-portfolio.html, copy it into a new empty folder (for example, my-portfolio/) and rename that copy to index.html.",
              "Inspect it offline first: double-click index.html on your computer so it opens in your browser. Narrow the window to phone width, test print preview, inspect link destinations offline, and make sure no private contact details appear unless you intentionally included them. Test external links once online."
            ]
          },
          {
            "type": "p",
            "text": "With a single-file HTML export, there are no separate CSS folders, image folders, or JavaScript bundles to upload—just that one index.html file inside your folder."
          }
        ]
      },
      {
        "heading": "Option 1: Netlify Drop (Fastest Drag-and-Drop)",
        "blocks": [
          {
            "type": "p",
            "text": "Netlify lets you publish a folder directly from your browser with no Git setup:"
          },
          {
            "type": "ol",
            "items": [
              "Sign in to your free Netlify account (or create one to manage the site).",
              "Open [Netlify Drop](https://app.netlify.com/drop) and drag in your my-portfolio folder with index.html at its root.",
              "Open the assigned netlify.app preview address. If the project defaults to private, make it public only after checking the content; verify the link in a signed-out window.",
              "In the project settings, look for its name/address or domain controls to choose a cleaner subdomain or attach a separately registered domain. See [Netlify Drop Quickstart](https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/) for current controls."
            ]
          },
          {
            "type": "p",
            "text": "How to update later: on the project dashboard, under Production deploys, drop the updated folder into the upload area. Verify the public link again. Free plan limits (checked December 24, 2026): 300 monthly credits with a hard limit (no surprise overage charges), where a production deploy uses 15 credits, 1 GB of web bandwidth uses 20 credits, and 10,000 web requests use 2 credits."
          }
        ]
      },
      {
        "heading": "Option 2: Cloudflare Pages (Direct Upload)",
        "blocks": [
          {
            "type": "p",
            "text": "Cloudflare Pages serves static files over Cloudflare's global network and supports direct folder uploads without a Git repository:"
          },
          {
            "type": "ol",
            "items": [
              "Create a free account at dash.cloudflare.com.",
              "Open Workers & Pages in the Cloudflare dashboard. Follow the [Pages Direct Upload guide](https://developers.cloudflare.com/pages/get-started/direct-upload/) to create an application and choose the drag-and-drop upload option.",
              "Enter a project name and upload your my-portfolio folder with index.html at its root.",
              "Choose Deploy site, then complete any Save and Deploy prompt. Verify the assigned pages.dev link; it may include extra characters if your name is taken."
            ]
          },
          {
            "type": "p",
            "text": "How to update later: open the Pages project, choose Create a new deployment, select production rather than preview, and upload the updated folder. Note that a Direct Upload project stays on Direct Upload rather than converting to Git later. Free plan limits (checked December 24, 2026): 500 builds/month for Git builds, 1,000 files per browser drag-and-drop upload (20,000 site files), 25 MiB max per file, and 100 custom domains per Free project."
          }
        ]
      },
      {
        "heading": "Option 3: GitHub Pages (Browser Upload, No Local Git)",
        "blocks": [
          {
            "type": "p",
            "text": "GitHub Pages is widely used by developers and academics and gives you a clean yourusername.github.io address straight from a public repository:"
          },
          {
            "type": "ol",
            "items": [
              "Sign in or create a free account at github.com.",
              "Click the + menu and select New repository. Name it yourusername.github.io (matching your exact GitHub username), leave it Public, and create the repository.",
              "Use the browser upload link (or Add file, Upload files) and commit index.html at the root of main. Check the repository shows index.html directly, not inside another folder.",
              "Open Settings, then Pages. Under Build and deployment select Deploy from a branch, main, and /(root); save. Allow up to ten minutes, then open the published URL shown in Pages settings."
            ]
          },
          {
            "type": "p",
            "text": "How to update later: on the same publishing branch, upload the replacement index.html at the root and commit; confirm the deployment completed. See [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) for the current interface. Free plan limits (checked December 24, 2026): public repositories only on GitHub Free, 1 GB site limit, 100 GB/month soft bandwidth limit, and 10 builds/hour soft limit; GitHub Pages is for personal/project pages, not commercial storefronts."
          }
        ]
      },
      {
        "heading": "If You Already Use Google Sites",
        "blocks": [
          {
            "type": "p",
            "text": "Google Sites is not a static-file hosting replacement. First publish index.html on a static host, then use Insert > Embed (or Pages > Add > Full page embed) and paste its public HTTPS address. Some hosts disallow embedding; if so, add a normal link instead. Test the embedded page signed out. See [Google Sites embedding help](https://support.google.com/sites/answer/90569)."
          }
        ]
      },
      {
        "heading": "Do You Need a Custom Domain?",
        "blocks": [
          {
            "type": "p",
            "text": "You do not need a paid domain to start—a .pages.dev, .netlify.app, or .github.io link works cleanly on résumés and profiles. If you later decide to register yourname.com, buy the domain separately from a standalone registrar (for example, Cloudflare Registrar passes through wholesale registry pricing with no markup and includes free WHOIS privacy) and point it to whichever static host you prefer. Because you own the HTML file on your own computer, if a host changes its free tier or shuts down, the same file can be uploaded elsewhere; allow time for publishing and any DNS updates."
          },
          {
            "type": "p",
            "text": "If you still need a clean single-file HTML portfolio built from your résumé, [Folio](/create) lets you preview free in your browser with no account and download a standalone file (your-name-portfolio.html) for $19 once, ready to rename to index.html and upload to any host above."
          }
        ]
      }
    ]
  },
  {
    "slug": "portfolio-website-non-tech-jobs",
    "filename": "04-portfolio-website-for-non-tech-jobs.md",
    "title": "Portfolio Websites for Non-Tech Jobs",
    "description": "Build a clear, readable portfolio website for nursing, teaching, trades, or career changes without developer jargon or monthly builders.",
    "primaryQuery": "portfolio website for non tech jobs",
    "checkedDate": "2026-12-24",
    "h1": "How to Build a Clean Portfolio Website for Non-Tech Jobs (Nursing, Teaching, Trades, and Career Changes)",
    "sources": [
      {
        "label": "Squarespace Pricing Plans & Features",
        "url": "https://www.squarespace.com/pricing",
        "checked": "2026-12-24"
      },
      {
        "label": "Wix Premium Plans (US annual prices before tax)",
        "url": "https://www.wix.com/blog/wix-premium-plans",
        "checked": "2026-12-24"
      },
      {
        "label": "Google Sites Help: Use a Custom Domain",
        "url": "https://support.google.com/sites/answer/9068867",
        "checked": "2026-12-24"
      },
      {
        "label": "HTML5 UP Free Responsive Templates",
        "url": "https://html5up.net/",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Pages Limits Docs",
        "url": "https://developers.cloudflare.com/pages/platform/limits/",
        "checked": "2026-12-24"
      }
    ],
    "sections": [
      {
        "heading": null,
        "blocks": [
          {
            "type": "p",
            "text": "Search online for portfolio website templates and almost every result looks built for a Silicon Valley programmer: glowing dark neon backgrounds, code blocks, and headings like Tech Stack and Shipped Apps. If you are a registered nurse moving into care coordination, a teacher transitioning into instructional design, a structural welder or shop lead documenting certifications, or an operations coordinator pitching freelance clients, those developer layouts miss the mark."
          },
          {
            "type": "p",
            "text": "At the same time, sharing a cluttered cloud-drive folder or attaching four separate files to an introductory email slows down hiring managers reading on a phone. You do not need to learn code—or pay a recurring builder fee—to share one clean, mobile-friendly professional page."
          }
        ]
      },
      {
        "heading": "When a Portfolio Website Actually Helps Outside Tech",
        "blocks": [
          {
            "type": "p",
            "text": "Not every job search requires a personal website. When applying purely through large automated job portals, your standard PDF or Word résumé still does the main work. A clean companion link pays off most in four situations:"
          },
          {
            "type": "ul",
            "items": [
              "Career transitions (such as classroom teacher to instructional designer, or bedside clinician to healthcare operations): a structured web page highlights transferable skills, training projects, and credentials in plain English.",
              "Skilled trades, field leads, and independent contractors: listing active licenses (OSHA 30, welding certifications, electrical licenses), safety records, and completed builds on one readable page looks far sharper than texting camera-roll photos.",
              "Direct outreach to clinic directors, principals, or department leads: one concise link in an email signature lets a busy manager verify your background in seconds without downloading attachments.",
              "Independent writers, trainers, and consultants: clients routinely ask for a single web address showing credentials, sample work, and a direct email link."
            ]
          }
        ]
      },
      {
        "heading": "What to Highlight on One Page by Field",
        "blocks": [
          {
            "type": "p",
            "text": "Keep your page focused on verifiable evidence that a hiring manager in your field checks immediately:"
          },
          {
            "type": "ul",
            "items": [
              "Nursing and allied health: active state license and certifications (RN, BSN, ACLS, BLS), unit types, shift coordination scope, onboarding/precepting work, and quality or safety initiatives—never patient-identifying information.",
              "Education and instructional design: grade levels or adult-learning audiences taught, curriculum or training modules built, measurable student or trainee outcomes, and LMS or authoring tools used.",
              "Skilled trades and field operations: active trade licenses and safety credentials (OSHA 10/30, AWS welding, EPA 608), equipment or systems maintained, crew leadership, and notable completed jobs or inspection pass rates."
            ]
          }
        ]
      },
      {
        "heading": "What Makes a Non-Tech Portfolio Credible",
        "blocks": [
          {
            "type": "p",
            "text": "Hiring managers outside design agencies do not score candidates on flashy animations. They reward scannable hierarchy and zero friction:"
          },
          {
            "type": "ol",
            "items": [
              "Lead with plain-language identity: put your name, clear role headline (for example, Charge Nurse — Acute Care & Shift Coordination or Certified Structural Welder & Shop Lead), and city right at the top.",
              "Use accurate section headings: label your capabilities Skills or Core Competencies—never Tech Stack—and place licenses, certifications, and degrees in a clear Education & Credentials block.",
              "Keep bullets concrete and brief: two to four outcome-focused lines per role beat dense paragraphs. Mention team sizes, compliance standards, safety milestones, or training outcomes where accurate.",
              "Leave your personal phone number off public pages: publish a professional email address or profile link instead, and keep your mobile number for private applications.",
              "Check how it prints: clinics, school districts, and operations teams still print candidate pages for interview panels. Verify that your page prints crisply in black ink on white paper."
            ]
          }
        ]
      },
      {
        "heading": "Weighing Free Options vs. Subscription Builders",
        "blocks": [
          {
            "type": "p",
            "text": "Non-technical professionals usually look at three routes (all prices and capabilities checked December 24, 2026):"
          },
          {
            "type": "ul",
            "items": [
              "Google Sites ($0): free to publish and officially supports custom domains (per Google Sites Help), making it a solid zero-cost choice if you want a basic cloud-hosted page—though you cannot export a clean standalone HTML file to host elsewhere.",
              "Subscription builders (Squarespace Basic at $19/month billed annually; Wix Light at $17/month billed yearly in the US before tax): polished drag-and-drop editing, but $600+ over three years for a simple profile you only update a few times a year.",
              "Standalone HTML file + free static host ($0 with a free template like HTML5 UP if you edit HTML by hand, or a one-time résumé-to-HTML export): fast to load, clean to print, and portable across free hosts like Cloudflare Pages, Netlify Drop, or GitHub Pages."
            ]
          }
        ]
      },
      {
        "heading": "Going Straight From Your Résumé to One Clean File",
        "blocks": [
          {
            "type": "p",
            "text": "If you already have a Word (.docx), PDF, or plain-text résumé and want to skip hand-editing HTML, [Folio](/create) parses your résumé locally in your browser for a free preview with no account, labels non-technical skills as Skills (not Tech Stack), includes calm editorial and high-contrast designs suited to health care, teaching, office, and trades roles (Warm Classic and Workshop Slate), hides phone numbers by default in its download options, and lets you download one standalone HTML file (your-name-portfolio.html) for $19 once."
          },
          {
            "type": "p",
            "text": "Before uploading any HTML portfolio online, double-click the saved file on your device to verify every employer, credential, and privacy choice, rename a copy to index.html inside a fresh folder, and upload that folder to Cloudflare Pages or Netlify Drop, or commit index.html at the root of a GitHub Pages repository (hosting is separate; free-tier limits apply). You end up with a clear, print-ready link tailored to your profession—with zero monthly builder bills."
          }
        ]
      }
    ]
  },
  {
    "slug": "academic-cv-website-portable-html",
    "filename": "05-academic-cv-website-between-institutions.md",
    "title": "Portable Academic CV Website You Own",
    "description": "Stop losing your university or postdoc web page between appointments. Build a portable static HTML CV site you can host anywhere for $0/mo.",
    "primaryQuery": "personal academic website without university hosting",
    "checkedDate": "2026-12-24",
    "h1": "How to Build a Personal Academic CV Website You Can Take Between Institutions",
    "sources": [
      {
        "label": "Owlstown Pricing",
        "url": "https://www.owlstown.com/pricing",
        "checked": "2026-12-24"
      },
      {
        "label": "Squarespace Pricing Plans & Features",
        "url": "https://www.squarespace.com/pricing",
        "checked": "2026-12-24"
      },
      {
        "label": "Google Sites Help: Use a Custom Domain",
        "url": "https://support.google.com/sites/answer/9068867",
        "checked": "2026-12-24"
      },
      {
        "label": "Jekyll Resume Template",
        "url": "https://jekyllthemes.io/theme/resume-template",
        "checked": "2026-12-24"
      },
      {
        "label": "GitHub Pages Limits Docs",
        "url": "https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Registrar .com Pricing",
        "url": "https://www.cloudflare.com/application-services/products/registrar/buy-com-domains/",
        "checked": "2026-12-24"
      }
    ],
    "sections": [
      {
        "heading": null,
        "blocks": [
          {
            "type": "p",
            "text": "Nearly every graduate student, postdoctoral fellow, and early-career researcher runs into the same trap with university web hosting: the month your appointment ends or you move to a new institution, your department faculty page disappears or freezes at a URL you can no longer edit. Links printed on conference slides, journal bios, and grant profiles suddenly break."
          },
          {
            "type": "p",
            "text": "Experienced researchers give two practical rules for avoiding that disruption: register one personal domain name at a standalone registrar, and keep your academic CV website in plain static HTML that you can move between hosts in minutes."
          }
        ]
      },
      {
        "heading": "What Search Committees and Colleagues Actually Look For",
        "blocks": [
          {
            "type": "p",
            "text": "An academic website is not an agency pitch deck. Search committees, journal editors, grant reviewers, and prospective students visit your page for structured, verifiable information—fast:"
          },
          {
            "type": "ul",
            "items": [
              "Current appointment, affiliation, and research focus in a clear, compact header.",
              "Complete chronological appointments, fellowships, and teaching history without oversized hero cards wasting half a screen per entry.",
              "Structured credentials: degrees, awards, languages, and dedicated sections for publications, talks, and grants.",
              "Permanent contact and scholarly links: email, ORCID, Google Scholar, or open-science repositories.",
              "Fast printability: committees still print web CVs for review packets, so your layout should print cleanly in black ink on white paper."
            ]
          }
        ]
      },
      {
        "heading": "Comparing Four Common Academic Hosting Routes",
        "blocks": [
          {
            "type": "p",
            "text": "Across university departments and academic forums, four setups appear repeatedly (prices and features checked December 24, 2026):"
          },
          {
            "type": "table",
            "headers": [
              "Option",
              "Published Cost (Checked 2026-12-24)",
              "Portability",
              "Main Trade-Off"
            ],
            "rows": [
              [
                "University department page",
                "$0",
                "None—tied to current affiliation",
                "Vanishes or freezes when you change institutions"
              ],
              [
                "GitHub Pages + Jekyll / Quarto / Hugo",
                "$0 hosting (custom domain separate)",
                "Full (you own the static files)",
                "Setup and theme-maintenance curve for non-programmers"
              ],
              [
                "Google Sites",
                "$0 hosting (supports custom domains)",
                "Low—no standalone HTML export",
                "Basic layout and print control; tied to Google account"
              ],
              [
                "Hosted builders (Owlstown Pro, Squarespace)",
                "Owlstown Basic $0 / Pro $6/mo annual ($8 monthly); Squarespace Basic $19/mo annual",
                "Low—tied to hosted platform",
                "Ongoing subscription for a static CV page"
              ]
            ]
          },
          {
            "type": "p",
            "text": "Before committing your CV to any hosted platform, ask one exit question: can you export clean standalone HTML and move it to another host today? If not, you have traded university lock-in for commercial lock-in."
          }
        ]
      },
      {
        "heading": "Organizing Publications, Grants, and Teaching Without Clutter",
        "blocks": [
          {
            "type": "p",
            "text": "Long academic CVs fail on the web when authors paste twenty pages of raw text into a template designed for a four-bullet tech résumé. Three simple habits keep dense histories readable on both laptops and phones:"
          },
          {
            "type": "ul",
            "items": [
              "Put your current role and research summary above the fold in two or three clear sentences, followed immediately by links to ORCID, Google Scholar, or your code and dataset repositories.",
              "Group peer-reviewed articles, working papers, invited talks, and grants under explicit section headings (Publications, Grants, Selected Talks) with consistent year formatting so committee members can scan them rapidly.",
              "Link out to publisher DOIs, arXiv, or OSF preprints rather than uploading large PDFs directly into a page builder—keeping your HTML lightweight and fast to load anywhere."
            ]
          }
        ]
      },
      {
        "heading": "A Resilient Two-Part Setup for a Multi-Institution Career",
        "blocks": [
          {
            "type": "p",
            "text": "The most durable academic web setup relies on just two independent pieces:"
          },
          {
            "type": "ol",
            "items": [
              "Your own domain name registered separately at a standalone registrar (for example, Cloudflare Registrar offers wholesale registry pricing without annual builder markups). Keeping your domain independent of both your university and your website tool ensures your public address survives every move.",
              "One static HTML CV file hosted at $0/month on GitHub Pages, Cloudflare Pages, or Netlify. Because the entire page and stylesheet sit inside one self-contained file with zero external scripts or databases, it opens offline, loads quickly on conference Wi-Fi, prints cleanly, and can be copied to a new host if your current host changes terms."
            ]
          }
        ]
      },
      {
        "heading": "From Existing CV to a Portable Academic Dossier",
        "blocks": [
          {
            "type": "p",
            "text": "If you already maintain your CV in Word (.docx), PDF, Markdown, or plain text and do not want to configure Jekyll or maintain a monthly builder subscription, [Folio](/create) parses your CV locally in your browser for a free preview with no account—preserving appointments, education, awards, languages, and custom sections such as Publications, Talks, and Grants—offers a compact Academic Dossier design built for long histories, hides phone numbers by default in its download options, and exports one standalone HTML file (your-name-portfolio.html) for $19 once."
          },
          {
            "type": "p",
            "text": "Open the saved file locally to verify every publication and link, save a copy named index.html inside an empty folder, and upload the folder to Cloudflare Pages or Netlify, or commit index.html at the root of the GitHub Pages repository (hosting is separate; free-tier limits apply). Whenever a paper is accepted or your affiliation changes, update your CV text, export a fresh file, rename a copy to index.html, and re-upload in seconds. Your web address stays under your control across every fellowship and faculty transition."
          }
        ]
      }
    ]
  },
  {
    "slug": "portable-portfolio-own-your-html",
    "filename": "06-owning-your-html-when-a-portfolio-platform-shuts-down.md",
    "title": "Why Owning Your Portfolio HTML Matters",
    "description": "Read.cv wound down and Bento shut down. Learn how owning one offline-safe HTML file protects your portfolio from platform lock-in.",
    "primaryQuery": "portable portfolio website own your HTML",
    "checkedDate": "2026-12-24",
    "h1": "What Happens When a Hosted Portfolio Platform Shuts Down? Why Owning Your HTML Matters",
    "sources": [
      {
        "label": "TechCrunch: Perplexity acquires Read.cv (Jan 17, 2025)",
        "url": "https://techcrunch.com/2025/01/17/perplexity-acquires-read-cv-a-social-media-platform-for-professionals/",
        "checked": "2026-12-24"
      },
      {
        "label": "Daily.dev / Bento Sunset Notice (Feb 13, 2026 shutdown)",
        "url": "https://daily.dev/posts/another-app-going-away-soon-will-miss-this-clean-looking-app-for-easy-personal-website-jxxwbs6pu",
        "checked": "2026-12-24"
      },
      {
        "label": "PortfolioAI Pricing",
        "url": "https://portfolioai.company/",
        "checked": "2026-12-24"
      },
      {
        "label": "Carrd Pro Plans Documentation",
        "url": "https://carrd.co/docs/pro/plans",
        "checked": "2026-12-24"
      },
      {
        "label": "HTML5 UP Free Responsive Templates",
        "url": "https://html5up.net/",
        "checked": "2026-12-24"
      },
      {
        "label": "Cloudflare Registrar .com Pricing",
        "url": "https://www.cloudflare.com/application-services/products/registrar/buy-com-domains/",
        "checked": "2026-12-24"
      }
    ],
    "sections": [
      {
        "heading": null,
        "blocks": [
          {
            "type": "p",
            "text": "Every year or two, the same scramble plays out across design, engineering, and freelance communities. A polished hosted profile or online-CV service gets acquired, changes its pricing, or announces a sunset date. People who put that platform's link on résumés, speaker bios, and business cards suddenly have a short window to export their data before their public page disappears."
          },
          {
            "type": "p",
            "text": "In January 2025, Perplexity acquired Read.cv and Read.cv began winding down operations (TechCrunch, January 17, 2025). In February 2026, Bento—a visual profile platform acquired by Linktree—shut down permanently and deleted hosted user data after its export deadline. The takeaway is practical rather than dramatic: if your portfolio exists only inside someone else's hosted app, you are renting your professional presence."
          }
        ]
      },
      {
        "heading": "Three Questions to Ask Before Trusting Any Hosted Portfolio App",
        "blocks": [
          {
            "type": "p",
            "text": "Whether a hosted portfolio platform is free or charges a small one-time hosted fee (such as PortfolioAI at $9.99 one-time for a hosted URL, checked December 24, 2026), ask three blunt questions before printing its URL on your résumé:"
          },
          {
            "type": "ol",
            "items": [
              "What pays for the servers three years from now? Databases, SSL certificates, and CDN bandwidth cost money every month. Hosted tools without durable recurring revenue often end up adding branding, pivoting to monthly subscriptions, being acquired, or shutting down.",
              "Where does your résumé data live? A résumé carries sensitive personal history: full employment timeline, education, city, email, and often a phone number. Check whether the tool requires creating an account and uploading your file to remote servers or third-party AI APIs.",
              "Can you leave in five minutes with a working HTML file? Even on flexible one-page builders like Carrd, downloading HTML source is gated behind the $49/year Pro Plus tier (checked December 24, 2026). If a platform has no clean HTML export, leaving means rebuilding from scratch."
            ]
          }
        ]
      },
      {
        "heading": "What Owning One Self-Contained HTML File Actually Protects",
        "blocks": [
          {
            "type": "p",
            "text": "Plain HTML is the most durable format on the web. When your portfolio—content, responsive styling, and print CSS—lives inside a single self-contained HTML file with zero external scripts or remote asset dependencies, platform lock-in disappears:"
          },
          {
            "type": "ul",
            "items": [
              "Independent of the tool that made it: even if the generator or template site vanishes next year, the HTML file on your computer still opens in any browser.",
              "No rotting dependencies: no remote JavaScript libraries, no broken font CDNs, and no CMS plugins needing security updates.",
              "Interchangeable hosting: a file stays yours, though any third-party host can still change terms or go away. Because you hold the actual HTML file, you can upload the same index.html copy to another static host; the deployment and DNS updates can take time.",
              "Offline inspection: open the file locally with Wi-Fi off to audit every link and word before anyone else sees it."
            ]
          }
        ]
      },
      {
        "heading": "How to Rescue Your Content Before a Platform Deadline",
        "blocks": [
          {
            "type": "p",
            "text": "If a service you rely on announces an acquisition or sunset window, act in three calm steps before the cutoff date:"
          },
          {
            "type": "ol",
            "items": [
              "Export your raw text and links immediately into a plain-text or Markdown résumé file stored on your own machine—never rely solely on a platform's proprietary backup archive.",
              "Check every place your old profile URL appears (résumé PDFs, LinkedIn, GitHub bio, email signatures, and speaker bios) and list them so you can update them in one pass once your new static page is live.",
              "Move to a standalone HTML page on a free static host (Cloudflare Pages, Netlify, or GitHub Pages) behind a domain you control directly so no future shutdown forces another scramble."
            ]
          }
        ]
      },
      {
        "heading": "Privacy Without an Account Wall",
        "blocks": [
          {
            "type": "p",
            "text": "Ownership works best when creation respects your privacy too. If you prefer not to hand-code a free HTML5 UP template, [Folio](/create) parses your résumé locally in your browser with no account required for the free preview, hides phone numbers by default in its download options, and charges $19 once to download a standalone offline-safe HTML file (your-name-portfolio.html; rename a copy to index.html when uploading to a static host). On site analytics and privacy, the live policy is explicit: We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key. You can read the full details on the [privacy note](/privacy) and 14-day [refund policy](/refunds) pages."
          }
        ]
      },
      {
        "heading": "A Five-Minute Portability Checklist",
        "blocks": [
          {
            "type": "p",
            "text": "No matter which tool or template you use to build your site, four simple habits protect your professional link from platform shutdowns:"
          },
          {
            "type": "ol",
            "items": [
              "Register your own domain separately at a standalone registrar (such as Cloudflare Registrar, which passes through wholesale registry pricing) rather than locking it inside a hosted site builder.",
              "Keep a local backup of your standalone HTML file right next to your master PDF résumé.",
              "Host on interchangeable static infrastructure (Cloudflare Pages, Netlify, or GitHub Pages) so switching hosts requires only uploading your index.html file and updating DNS.",
              "Treat hosted profile networks as secondary mirrors, never as the sole copy of your career history."
            ]
          }
        ]
      }
    ]
  }
];

export const GUIDE_SLUGS: readonly string[] = FOLIO_GUIDES.map((guide) => guide.slug);

export function isGuidesEnabled(
  salesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT,
  guidesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_GUIDES,
): boolean {
  return salesFlag === "true" && guidesFlag === "true";
}

export function guidesFor(
  salesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT,
  guidesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_GUIDES,
): readonly GuideArticle[] | null {
  return isGuidesEnabled(salesFlag, guidesFlag) ? FOLIO_GUIDES : null;
}

export function guideBySlug(
  slug: string,
  salesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT,
  guidesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_GUIDES,
): GuideArticle | null {
  if (!isGuidesEnabled(salesFlag, guidesFlag)) return null;
  return FOLIO_GUIDES.find((guide) => guide.slug === slug) ?? null;
}

export function guidePaths(
  salesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT,
  guidesFlag: string | undefined = process.env.NEXT_PUBLIC_FOLIO_GUIDES,
): readonly string[] {
  if (!isGuidesEnabled(salesFlag, guidesFlag)) return [];
  return ["/guides", ...FOLIO_GUIDES.map((guide) => `/guides/${guide.slug}`)];
}

export function guideWordCount(guide: GuideArticle): number {
  const parts: string[] = [guide.h1];
  for (const section of guide.sections) {
    if (section.heading) parts.push(section.heading);
    for (const block of section.blocks) {
      if (block.type === "p") parts.push(block.text);
      else if (block.type === "ul" || block.type === "ol") parts.push(...block.items);
      else {
        parts.push(...block.headers);
        for (const row of block.rows) parts.push(...row);
      }
    }
  }
  const matches = parts.join(" ").match(/\b[\w'-]+\b/g);
  return matches ? matches.length : 0;
}
