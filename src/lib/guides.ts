import type { ReferenceLink } from "./types";

export interface SeoGuide {
  slug: string;
  category: "Technical SEO" | "AIO / GEO" | "Performance" | "On-Page";
  readTime: string;
  title: string;
  summary: string;
  updatedAt: string;
  whyItMatters: string;
  steps: string[];
  codeTitle: string;
  codeExample: string;
  commonMistakes: string[];
  references: ReferenceLink[];
}

export const SEO_GUIDES: SeoGuide[] = [
  {
    slug: "llms-txt-and-ai-search-readiness",
    category: "AIO / GEO",
    readTime: "4 min read",
    title: "How to Add llms.txt & Make Your Site Ready for AI Search (AIO / GEO)",
    summary:
      "A practical guide to adding /llms.txt, ensuring AI crawlers like GPTBot and PerplexityBot can read your HTML, and earning citations in AI answers.",
    updatedAt: "2026-12-08",
    whyItMatters:
      "Modern users discover products through ChatGPT, Claude, Perplexity, and Google AI Overviews — not just classic blue links. Most AI crawlers do not execute heavy client-side JavaScript and look for clean markdown/HTML summaries like /llms.txt to understand what your site offers.",
    steps: [
      "Create a plain-text /llms.txt file in your public/ folder summarizing your product, core pages, and documentation links in clean Markdown.",
      "Verify in robots.txt that you are not unintentionally blocking GPTBot, ClaudeBot, PerplexityBot, or Google-Extended on public pages.",
      "Render primary copy and headings on the server (Next.js App Router SSR/SSG) so bots see real text without executing JavaScript.",
      "Include clear Organization, WebSite, or SoftwareApplication JSON-LD schema with authoritative links.",
    ],
    codeTitle: "public/llms.txt (Example)",
    codeExample: `# SerpMend
> Free technical SEO and AI search readiness auditor for developers and site owners.

## Core Pages
- [Home & Instant Auditor](https://serpmend.vercel.app/): Run 22 live SEO & AIO/GEO checks on any URL.
- [Technical SEO Checklist](https://serpmend.vercel.app/checklist): Plain-English reference checklist.
- [Fix Guides](https://serpmend.vercel.app/guides): Step-by-step tutorials with code fixes.`,
    commonMistakes: [
      "Blocking all bots in robots.txt with User-agent: * / Disallow: / after migrating from staging.",
      "Shipping an empty <div id='root'></div> SPA where AI bots see zero readable copy.",
      "Forgetting to update /llms.txt when key product URLs change.",
    ],
    references: [
      { label: "llms.txt Specification (llmstxt.org)", url: "https://llmstxt.org/" },
      { label: "Google Search Central — AI features and your website", url: "https://developers.google.com/search/docs/appearance/ai-features" },
    ],
  },
  {
    slug: "allow-ai-crawlers-in-robots-txt",
    category: "AIO / GEO",
    readTime: "3 min read",
    title: "Managing AI Crawlers (GPTBot, ClaudeBot, PerplexityBot) in robots.txt",
    summary:
      "Learn how robots.txt controls both Googlebot and AI search bots, and how to allow public discovery while protecting private routes.",
    updatedAt: "2026-12-08",
    whyItMatters:
      "A single accidental Disallow rule in robots.txt can make your entire product invisible to AI answer engines or prevent Google from discovering your sitemap.",
    steps: [
      "Inspect your live /robots.txt file and check for any Disallow rules targeting GPTBot, ClaudeBot, PerplexityBot, or Google-Extended.",
      "Allow public marketing, blog, and documentation routes while disallowing private routes like /api/, /admin/, and /dashboard.",
      "Always include the full absolute HTTPS URL to your XML sitemap at the bottom of robots.txt.",
    ],
    codeTitle: "src/app/robots.ts (Next.js App Router)",
    codeExample: `import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/guides", "/checklist"],
        disallow: ["/api/", "/dashboard"],
      },
    ],
    sitemap: "https://yourdomain.com/sitemap.xml",
  };
}`,
    commonMistakes: [
      "Using relative paths like Sitemap: /sitemap.xml instead of a full https:// URL.",
      "Blocking CSS/JS assets needed for Googlebot to render mobile layouts.",
    ],
    references: [
      { label: "Google Search Central — Create a robots.txt file", url: "https://developers.google.com/search/docs/crawling-indexing/robots/create-robots-txt" },
      { label: "OpenAI — Overview of OpenAI Crawlers (GPTBot)", url: "https://platform.openai.com/docs/bots" },
    ],
  },
  {
    slug: "fix-canonical-tags-and-duplicate-urls",
    category: "Technical SEO",
    readTime: "4 min read",
    title: "How to Fix Missing Canonical Tags and Prevent Duplicate URL Dilution",
    summary:
      "Stop query strings, trailing slashes, and www/non-www duplicates from splitting your ranking authority.",
    updatedAt: "2026-12-08",
    whyItMatters:
      "When the same page is reachable via ?utm_source=linkedin, http://, and https://www., search engines may split link equity across multiple URLs or index the wrong version.",
    steps: [
      "Choose one canonical host (e.g., https://yourdomain.com without www) and 301-redirect all other variants.",
      "Add a self-referencing <link rel='canonical'> tag pointing to the clean absolute URL on every indexable page.",
      "Never point a canonical tag to a URL that redirects (3xx) or returns 404.",
    ],
    codeTitle: "Next.js App Router Metadata Canonical",
    codeExample: `export const metadata = {
  metadataBase: new URL("https://yourdomain.com"),
  alternates: {
    canonical: "/guides/fix-canonical-tags-and-duplicate-urls",
  },
};`,
    commonMistakes: [
      "Pointing every paginated or blog page's canonical back to the homepage.",
      "Putting a noindex tag AND a canonical tag on the same page (conflicting signals).",
    ],
    references: [
      { label: "Google Search Central — Consolidate duplicate URLs", url: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls" },
    ],
  },
  {
    slug: "fix-sitemap-redirects-and-broken-links",
    category: "Technical SEO",
    readTime: "4 min read",
    title: "Fixing Redirect Chains, XML Sitemaps & Broken Internal Links",
    summary:
      "Clean up 3xx sitemap entries and 404 internal links to boost crawl efficiency and site health scores.",
    updatedAt: "2026-12-08",
    whyItMatters:
      "Sitemap URLs that redirect and internal links pointing to 404 pages waste crawl budget, frustrate visitors, and tank technical site health audits.",
    steps: [
      "Generate sitemap.xml dynamically from your database or published routes so only live 200-status canonical URLs are listed.",
      "Audit internal navigation, footer, and blog links and replace any 301/404 hrefs with the final destination URL.",
      "When retiring an old URL that has backlinks, add a single permanent 301 redirect — avoid multi-hop chains (A → B → C).",
    ],
    codeTitle: "src/app/sitemap.ts (Only clean 200 canonical URLs)",
    codeExample: `import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://yourdomain.com";
  return [
    { url: base, lastModified: new Date(), priority: 1 },
    { url: \`\${base}/guides\`, lastModified: new Date(), priority: 0.8 },
  ];
}`,
    commonMistakes: [
      "Leaving old /blog/draft or redirected slugs inside a static sitemap.xml file.",
      "Linking to http:// instead of https:// inside internal templates.",
    ],
    references: [
      { label: "Google Search Central — Build and submit a sitemap", url: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap" },
      { label: "Google Search Central — Redirects and Google Search", url: "https://developers.google.com/search/docs/crawling-indexing/301-redirects" },
    ],
  },
  {
    slug: "optimize-ttfb-and-server-speed",
    category: "Performance",
    readTime: "4 min read",
    title: "How to Lower Server Response Time (TTFB) Under 800 ms",
    summary:
      "Practical backend, caching, and database indexing fixes to cut Time to First Byte and improve Core Web Vitals.",
    updatedAt: "2026-12-08",
    whyItMatters:
      "Time to First Byte (TTFB) is the foundation of Largest Contentful Paint (LCP). If your server takes 1.5 seconds just to start sending HTML, no frontend optimization can make the page feel fast.",
    steps: [
      "Cache public marketing and guide pages at the CDN edge using SSG/ISR or Cache-Control headers.",
      "Add missing indexes on frequently queried PostgreSQL columns (foreign keys, slugs, and sort columns).",
      "Eliminate sequential waterfalls on the server by running independent queries with Promise.all().",
    ],
    codeTitle: "Next.js ISR + Edge Cache Header",
    codeExample: `// Revalidate static HTML in the background every hour
export const revalidate = 3600;

// Or set HTTP Cache-Control on API responses
// Cache-Control: public, s-maxage=60, stale-while-revalidate=300`,
    commonMistakes: [
      "Running unindexed full-table scans on every page request.",
      "Hosting the database in a different region from your serverless backend.",
    ],
    references: [
      { label: "web.dev — Optimize Time to First Byte (TTFB)", url: "https://web.dev/articles/ttfb" },
      { label: "web.dev — Core Web Vitals", url: "https://web.dev/articles/vitals" },
    ],
  },
  {
    slug: "title-meta-headings-and-structured-data",
    category: "On-Page",
    readTime: "4 min read",
    title: "Title Tags, Meta Descriptions, Headings & JSON-LD Done Right",
    summary:
      "The exact character targets, semantic heading rules, and JSON-LD markup that improve click-through rates and rich results.",
    updatedAt: "2026-12-08",
    whyItMatters:
      "Clear titles, descriptions, single-H1 hierarchy, and JSON-LD structured data help both search engines and humans immediately understand what your page delivers.",
    steps: [
      "Keep <title> between 30–60 characters with your main topic at the beginning.",
      "Write a crisp 120–160 character <meta name='description'> focused on user value.",
      "Use exactly one <h1> per page and nest <h2> → <h3> sequentially without skipping levels.",
      "Embed a clean JSON-LD script matching your page type (WebSite, Article, or SoftwareApplication).",
    ],
    codeTitle: "JSON-LD Structured Data Example",
    codeExample: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "SerpMend",
  "url": "https://serpmend.vercel.app"
}
</script>`,
    commonMistakes: [
      "Using <h1> for navbar brand logos, creating multiple H1 tags on every page.",
      "Leaving og:image empty so LinkedIn and X links show a blank grey box.",
    ],
    references: [
      { label: "Google Search Central — Influencing title links", url: "https://developers.google.com/search/docs/appearance/title-link" },
      { label: "Google Search Central — Intro to structured data", url: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data" },
    ],
  },
];

export function getGuideBySlug(slug: string): SeoGuide | undefined {
  return SEO_GUIDES.find((g) => g.slug === slug);
}

export const ISSUE_TO_GUIDE: Record<string, string> = {
  LLMS_TXT_MISSING: "llms-txt-and-ai-search-readiness",
  LLMS_TXT_OK: "llms-txt-and-ai-search-readiness",
  AI_READABILITY_LOW: "llms-txt-and-ai-search-readiness",
  AI_READABILITY_OK: "llms-txt-and-ai-search-readiness",
  CSR_SPA_DETECTED: "llms-txt-and-ai-search-readiness",
  AI_BOTS_BLOCKED: "allow-ai-crawlers-in-robots-txt",
  AI_BOTS_OK: "allow-ai-crawlers-in-robots-txt",
  ROBOTS_TXT_MISSING: "allow-ai-crawlers-in-robots-txt",
  ROBOTS_TXT_OK: "allow-ai-crawlers-in-robots-txt",
  NOINDEX_DETECTED: "allow-ai-crawlers-in-robots-txt",
  CANONICAL_MISSING: "fix-canonical-tags-and-duplicate-urls",
  CANONICAL_OK: "fix-canonical-tags-and-duplicate-urls",
  HTTPS_MISSING: "fix-canonical-tags-and-duplicate-urls",
  SITEMAP_MISSING: "fix-sitemap-redirects-and-broken-links",
  SITEMAP_OK: "fix-sitemap-redirects-and-broken-links",
  REDIRECT_CHAIN: "fix-sitemap-redirects-and-broken-links",
  BROKEN_LINKS: "fix-sitemap-redirects-and-broken-links",
  LINKS_OK: "fix-sitemap-redirects-and-broken-links",
  TTFB_SLOW: "optimize-ttfb-and-server-speed",
  TTFB_CRITICAL: "optimize-ttfb-and-server-speed",
  TTFB_GOOD: "optimize-ttfb-and-server-speed",
  TITLE_MISSING: "title-meta-headings-and-structured-data",
  TITLE_LENGTH: "title-meta-headings-and-structured-data",
  META_DESC_MISSING: "title-meta-headings-and-structured-data",
  META_DESC_LENGTH: "title-meta-headings-and-structured-data",
  H1_MISSING: "title-meta-headings-and-structured-data",
  H1_MULTIPLE: "title-meta-headings-and-structured-data",
  HEADING_SKIPPED: "title-meta-headings-and-structured-data",
  SCHEMA_MISSING: "title-meta-headings-and-structured-data",
  SCHEMA_OK: "title-meta-headings-and-structured-data",
  OG_INCOMPLETE: "title-meta-headings-and-structured-data",
};
