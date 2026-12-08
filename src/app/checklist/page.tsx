import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Technical SEO Checklist (18 Checks)",
  description:
    "A plain-English 18-point technical SEO checklist with official Google Search Central, web.dev, and MDN references.",
  alternates: { canonical: "/checklist" },
};

const GROUPS = [
  {
    name: "01 · Crawl & Server",
    items: [
      {
        title: "Serve every page over HTTPS with 301 HTTP → HTTPS redirect",
        ref: "https://developers.google.com/search/docs/crawling-indexing/https",
        refLabel: "Google Search Central — HTTPS",
      },
      {
        title: "Keep HTTP 200 status clean and avoid multi-hop redirect chains",
        ref: "https://developers.google.com/search/docs/crawling-indexing/301-redirects",
        refLabel: "Google Search Central — Redirects",
      },
      {
        title: "Target Time to First Byte (TTFB) under 800 ms",
        ref: "https://web.dev/articles/ttfb",
        refLabel: "web.dev — Optimize TTFB",
      },
      {
        title: "Provide a valid /robots.txt and canonical XML /sitemap.xml",
        ref: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap",
        refLabel: "Google Search Central — Sitemaps",
      },
    ],
  },
  {
    name: "02 · Meta & Social",
    items: [
      {
        title: "Write unique <title> tags between 30 and 60 characters",
        ref: "https://developers.google.com/search/docs/appearance/title-link",
        refLabel: "Google Search Central — Title links",
      },
      {
        title: "Add compelling meta descriptions between 120 and 160 characters",
        ref: "https://developers.google.com/search/docs/appearance/snippet",
        refLabel: "Google Search Central — Snippets",
      },
      {
        title: "Set self-referencing canonical URLs on every indexable page",
        ref: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls",
        refLabel: "Google Search Central — Canonical URLs",
      },
      {
        title: "Include mobile viewport, html lang, and Open Graph (og:image) tags",
        ref: "https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing",
        refLabel: "Google Search Central — Mobile-first indexing",
      },
    ],
  },
  {
    name: "03 · Content, Links & Security",
    items: [
      {
        title: "Use one clear <h1> and sequential H2 → H3 heading hierarchy",
        ref: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements",
        refLabel: "MDN — Heading elements",
      },
      {
        title: "Add descriptive alt text to all informative images",
        ref: "https://developers.google.com/search/docs/appearance/google-images",
        refLabel: "Google Search Central — Image SEO",
      },
      {
        title: "Add valid JSON-LD structured data (WebSite, Article, SoftwareApplication)",
        ref: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data",
        refLabel: "Google Search Central — Structured data",
      },
      {
        title: "Eliminate broken internal 404 links and configure HSTS / nosniff headers",
        ref: "https://developers.google.com/search/docs/crawling-indexing/links-crawlable",
        refLabel: "Google Search Central — Crawlable links",
      },
    ],
  },
];

export default async function ChecklistPage() {
  const user = await getSession();

  return (
    <>
      <Navbar initialUser={user} />
      <main className="container container--narrow" style={{ padding: "56px 24px 96px" }}>
        <p className="label">Reference guide</p>
        <h1 className="display" style={{ fontSize: "clamp(2.2rem, 4vw, 3.2rem)", marginTop: 10 }}>
          Technical SEO Checklist
        </h1>
        <p className="lead" style={{ marginTop: 14 }}>
          Every check SerpMend runs — grounded in official Google Search Central, web.dev, and MDN
          documentation.
        </p>

        <div className="stack" style={{ marginTop: 40, gap: 24, display: "grid" }}>
          {GROUPS.map((g) => (
            <section className="card" key={g.name}>
              <div className="sheet-head">
                <span className="label">{g.name}</span>
              </div>
              <div className="card__body" style={{ display: "grid", gap: 16 }}>
                {g.items.map((item) => (
                  <div
                    key={item.title}
                    style={{ paddingBottom: 14, borderBottom: "var(--rule)" }}
                  >
                    <div style={{ fontWeight: 500 }}>{item.title}</div>
                    <div style={{ marginTop: 4, fontSize: 13 }}>
                      <a href={item.ref} target="_blank" rel="noopener noreferrer">
                        {item.refLabel} ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div style={{ marginTop: 40 }}>
          <Link href="/" className="btn btn--primary btn--lg">
            Run a live audit on your site
          </Link>
        </div>
      </main>
    </>
  );
}
