import * as cheerio from "cheerio";
import { nanoid } from "nanoid";
import { randomUUID } from "crypto";
import { assertSafePublicHost, normalizeTargetUrl } from "./ssrf";
import { ISSUE_TO_GUIDE } from "./guides";
import type {
  AiBotRule,
  AuditIssue,
  AuditRecord,
  CategoryScores,
  CheckedLink,
  HeadingNode,
  InspectorData,
} from "./types";

const USER_AGENT =
  "Mozilla/5.0 (compatible; SerpMendBot/1.0; +https://serpmend.vercel.app)";

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = 9000, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        ...(rest.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFollowingRedirects(startUrl: URL): Promise<{
  response: Response;
  finalUrl: URL;
  redirectCount: number;
  ttfbMs: number;
}> {
  let currentUrl = startUrl;
  let redirectCount = 0;
  const maxRedirects = 5;
  const startedAt = performance.now();

  while (true) {
    await assertSafePublicHost(currentUrl);
    const res = await fetchWithTimeout(currentUrl.toString(), {
      redirect: "manual",
      timeoutMs: 10_000,
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || redirectCount >= maxRedirects) {
        return {
          response: res,
          finalUrl: currentUrl,
          redirectCount,
          ttfbMs: Math.round(performance.now() - startedAt),
        };
      }
      currentUrl = new URL(location, currentUrl);
      redirectCount++;
      continue;
    }

    return {
      response: res,
      finalUrl: currentUrl,
      redirectCount,
      ttfbMs: Math.round(performance.now() - startedAt),
    };
  }
}

async function checkSingleLink(
  linkUrl: string,
  type: "internal" | "external"
): Promise<CheckedLink> {
  try {
    const parsed = new URL(linkUrl);
    await assertSafePublicHost(parsed);
    let res = await fetchWithTimeout(linkUrl, {
      method: "HEAD",
      redirect: "follow",
      timeoutMs: 4500,
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetchWithTimeout(linkUrl, {
        method: "GET",
        redirect: "follow",
        timeoutMs: 4500,
      });
    }
    return {
      url: linkUrl,
      type,
      status: res.status,
      ok: res.status >= 200 && res.status < 400,
    };
  } catch (err) {
    return {
      url: linkUrl,
      type,
      status: null,
      ok: false,
      error: err instanceof Error ? err.name : "Timeout",
    };
  }
}

export async function runLiveAudit(rawUrl: string): Promise<AuditRecord> {
  const startUrl = normalizeTargetUrl(rawUrl);

  let fetched: Awaited<ReturnType<typeof fetchFollowingRedirects>>;
  try {
    fetched = await fetchFollowingRedirects(startUrl);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not reach website";
    throw new Error(msg.includes("abort") ? "Target website timed out after 10 seconds." : msg);
  }

  const { response, finalUrl, redirectCount, ttfbMs } = fetched;
  const httpStatus = response.status;

  if (httpStatus === 403 || httpStatus === 429) {
    throw new Error(
      `Target site blocked automated inspection (HTTP ${httpStatus} — WAF / Bot Protection). SerpMend never invents fake scores when a site blocks access.`
    );
  }

  const html = await response.text();
  const pageSizeKb = Math.max(1, Math.round(Buffer.byteLength(html, "utf8") / 1024));
  const $ = cheerio.load(html);

  const origin = `${finalUrl.protocol}//${finalUrl.host}`;
  const isHttps = finalUrl.protocol === "https:";
  const domain = finalUrl.hostname.replace(/^www\./, "");

  // Fetch robots.txt, sitemap.xml & llms.txt in parallel
  let robotsTxtFound = false;
  let robotsText = "";
  let sitemapFound = false;
  let sitemapUrl = `${origin}/sitemap.xml`;
  let llmsTxtFound = false;

  const [robotsRes, defaultSitemapRes, llmsRes] = await Promise.allSettled([
    fetchWithTimeout(`${origin}/robots.txt`, { timeoutMs: 4500 }),
    fetchWithTimeout(`${origin}/sitemap.xml`, { method: "HEAD", timeoutMs: 4500 }),
    fetchWithTimeout(`${origin}/llms.txt`, { method: "HEAD", timeoutMs: 4000 }),
  ]);

  if (robotsRes.status === "fulfilled" && robotsRes.value.ok) {
    robotsTxtFound = true;
    robotsText = await robotsRes.value.text();
    const smMatch = robotsText.match(/^sitemap:\s*(\S+)/im);
    if (smMatch?.[1]) {
      sitemapUrl = smMatch[1].trim();
    }
  }

  if (defaultSitemapRes.status === "fulfilled" && defaultSitemapRes.value.ok) {
    sitemapFound = true;
  } else if (sitemapUrl !== `${origin}/sitemap.xml`) {
    try {
      const customSm = await fetchWithTimeout(sitemapUrl, { method: "HEAD", timeoutMs: 4500 });
      sitemapFound = customSm.ok;
    } catch {
      sitemapFound = false;
    }
  }

  if (llmsRes.status === "fulfilled" && llmsRes.value.ok) {
    llmsTxtFound = true;
  }

  // Parse AI crawler access rules from robots.txt
  const targetAiBots = ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];
  const aiBots: AiBotRule[] = targetAiBots.map((bot) => {
    if (!robotsText) return { bot, allowed: true };
    const lines = robotsText.split(/\r?\n/).map((l) => l.split("#")[0].trim());
    let inBotSection = false;
    let inWildcardSection = false;
    let botDisallowedAll = false;
    let botAllowed = false;
    let wildcardDisallowedAll = false;

    for (const line of lines) {
      if (!line) continue;
      const uaMatch = line.match(/^user-agent:\s*(.+)$/i);
      if (uaMatch) {
        const ua = uaMatch[1].trim().toLowerCase();
        inBotSection = ua === bot.toLowerCase();
        inWildcardSection = ua === "*";
        continue;
      }
      if (inBotSection) {
        if (/^disallow:\s*\/\s*$/i.test(line)) botDisallowedAll = true;
        if (/^allow:\s*\/\s*$/i.test(line)) botAllowed = true;
      } else if (inWildcardSection) {
        if (/^disallow:\s*\/\s*$/i.test(line)) wildcardDisallowedAll = true;
      }
    }

    const allowed = botDisallowedAll ? botAllowed : !wildcardDisallowedAll;
    return { bot, allowed };
  });

  // Extract On-Page DOM data
  const title = $("title").first().text().trim();
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() ?? "";
  const canonical = $('link[rel="canonical"]').attr("href")?.trim() ?? "";
  const robotsMeta = $('meta[name="robots"]').attr("content")?.trim() ?? "";
  const xRobotsHeader = response.headers.get("x-robots-tag") ?? "";
  const viewport = $('meta[name="viewport"]').attr("content")?.trim() ?? "";
  const htmlLang = $("html").attr("lang")?.trim() ?? "";
  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() ?? "";
  const ogDescription = $('meta[property="og:description"]').attr("content")?.trim() ?? "";
  const ogImage = $('meta[property="og:image"]').attr("content")?.trim() ?? "";
  const twitterCard = $('meta[name="twitter:card"]').attr("content")?.trim() ?? "";

  // Headings
  const headings: HeadingNode[] = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const tag = (el.tagName || "").toLowerCase();
    const level = Number(tag.replace("h", ""));
    const text = $(el).text().replace(/\s+/g, " ").trim().slice(0, 120);
    if (level >= 1 && level <= 6 && text) {
      headings.push({ level, text });
    }
  });
  const h1List = headings.filter((h) => h.level === 1);

  let skippedHeading = false;
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level - headings[i - 1].level > 1) {
      skippedHeading = true;
      break;
    }
  }

  // Images
  const missingAltImages: string[] = [];
  let totalImages = 0;
  $("img").each((_, el) => {
    totalImages++;
    const alt = $(el).attr("alt");
    const src = $(el).attr("src") || "(inline image)";
    if (alt === undefined || alt.trim() === "") {
      if (missingAltImages.length < 25) missingAltImages.push(src);
    }
  });

  // Structured data (JSON-LD)
  const jsonLdTypes: string[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).text());
      const items = Array.isArray(parsed)
        ? parsed
        : parsed["@graph"] && Array.isArray(parsed["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of items) {
        if (item && typeof item["@type"] === "string") {
          jsonLdTypes.push(item["@type"]);
        } else if (item && Array.isArray(item["@type"])) {
          jsonLdTypes.push(...item["@type"].map(String));
        }
      }
    } catch {
      // ignore malformed JSON-LD block
    }
  });

  // CSR SPA & AI readability word count heuristic
  const bodyPlainText = $("body")
    .clone()
    .find("script, style, noscript")
    .remove()
    .end()
    .text()
    .replace(/\s+/g, " ")
    .trim();
  const bodyTextLen = bodyPlainText.length;
  const wordCount = bodyPlainText ? bodyPlainText.split(" ").filter(Boolean).length : 0;
  const hasSpaRoot = $("#root, #app, #__next").length > 0;
  const isCsrSuspected = hasSpaRoot && bodyTextLen < 120 && headings.length === 0;

  // Links extraction & top-10 live check
  const internalSet = new Set<string>();
  const externalSet = new Set<string>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")?.trim();
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
      return;
    }
    try {
      const resolved = new URL(href, finalUrl);
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return;
      resolved.hash = "";
      const clean = resolved.toString();
      if (resolved.hostname === finalUrl.hostname) {
        internalSet.add(clean);
      } else {
        externalSet.add(clean);
      }
    } catch {
      // skip invalid href
    }
  });

  const sampleLinks: Array<{ url: string; type: "internal" | "external" }> = [
    ...Array.from(internalSet)
      .slice(0, 7)
      .map((u) => ({ url: u, type: "internal" as const })),
    ...Array.from(externalSet)
      .slice(0, 3)
      .map((u) => ({ url: u, type: "external" as const })),
  ];

  const checkedLinks = await Promise.all(
    sampleLinks.map((item) => checkSingleLink(item.url, item.type))
  );
  const brokenLinks = checkedLinks.filter((l) => l.status !== null && l.status >= 400);

  // Security headers
  const securityHeaders = {
    hsts: Boolean(response.headers.get("strict-transport-security")),
    xContentTypeOptions: Boolean(response.headers.get("x-content-type-options")),
    xFrameOptions: Boolean(
      response.headers.get("x-frame-options") ||
        (response.headers.get("content-security-policy") || "").includes("frame-ancestors")
    ),
  };

  // =========================================================================
  // 18 DETERMINISTIC TECHNICAL SEO CHECKS (4 Categories = 100 pts)
  // =========================================================================
  const issues: AuditIssue[] = [];
  let crawlPts = 0; // max 30
  let metaPts = 0; // max 30
  let contentPts = 0; // max 20
  let linksPts = 0; // max 20

  // --- CRAWL & SERVER (30 pts) ---
  // 1. HTTPS (5 pts)
  if (isHttps) {
    crawlPts += 5;
    issues.push({
      code: "HTTPS_OK",
      category: "Crawl",
      severity: "pass",
      title: "Site served over HTTPS",
      details: `Final URL uses secure HTTPS (${finalUrl.origin}).`,
      whyItMatters: "HTTPS is a confirmed Google ranking signal and protects user trust.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Secure your site with HTTPS", url: "https://developers.google.com/search/docs/crawling-indexing/https" },
      ],
    });
  } else {
    issues.push({
      code: "HTTPS_MISSING",
      category: "Crawl",
      severity: "critical",
      title: "Page is not served over HTTPS",
      details: `Loaded over insecure HTTP (${finalUrl.toString()}).`,
      whyItMatters: "Browsers mark HTTP pages as 'Not Secure', increasing bounce rates and hurting Google rankings.",
      fixSteps: [
        "Install a free SSL/TLS certificate (Vercel, Cloudflare, or Let's Encrypt).",
        "Add a permanent 301 redirect from http:// to https://.",
        "Update internal links and canonical URLs to https://.",
      ],
      codeSnippet: "# Nginx 301 redirect\nserver {\n  listen 80;\n  return 301 https://$host$request_uri;\n}",
      references: [
        { label: "Google Search Central — HTTPS as a ranking signal", url: "https://developers.google.com/search/docs/crawling-indexing/https" },
      ],
    });
  }

  // 2. HTTP Status (6 pts)
  if (httpStatus >= 200 && httpStatus < 300) {
    crawlPts += 6;
    issues.push({
      code: "HTTP_STATUS_OK",
      category: "Crawl",
      severity: "pass",
      title: `Page returns HTTP ${httpStatus} OK`,
      details: "Search crawlers can fetch and index this URL cleanly.",
      whyItMatters: "Google only indexes pages that return a clean 200 status code.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — HTTP status codes", url: "https://developers.google.com/search/docs/crawling-indexing/http-network-errors" },
      ],
    });
  } else {
    issues.push({
      code: "HTTP_STATUS_ERROR",
      category: "Crawl",
      severity: "critical",
      title: `Page returned HTTP ${httpStatus}`,
      details: `Expected 200 OK, received ${httpStatus}.`,
      whyItMatters: "4xx and 5xx pages are dropped from Google's index.",
      fixSteps: [
        "Verify the route exists and returns HTTP 200.",
        "If the page moved permanently, return a 301 redirect to the new canonical URL.",
      ],
      codeSnippet: "// Next.js permanent redirect\nimport { permanentRedirect } from 'next/navigation';\npermanentRedirect('/new-url');",
      references: [
        { label: "Google Search Central — HTTP status codes", url: "https://developers.google.com/search/docs/crawling-indexing/http-network-errors" },
      ],
    });
  }

  // 3. Redirect Chain (4 pts)
  if (redirectCount <= 1) {
    crawlPts += 4;
    issues.push({
      code: "REDIRECTS_CLEAN",
      category: "Crawl",
      severity: "pass",
      title: redirectCount === 0 ? "No redirect hops" : "Single clean redirect hop",
      details: `Resolved in ${redirectCount} hop(s) to ${finalUrl.toString()}.`,
      whyItMatters: "Keeping redirect hops minimal preserves crawl budget and reduces page latency.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Redirects and Google Search", url: "https://developers.google.com/search/docs/crawling-indexing/301-redirects" },
      ],
    });
  } else {
    crawlPts += 1;
    issues.push({
      code: "REDIRECT_CHAIN",
      category: "Crawl",
      severity: "warning",
      title: `Redirect chain detected (${redirectCount} hops)`,
      details: `Started at ${startUrl.toString()} and hopped ${redirectCount} times to ${finalUrl.toString()}.`,
      whyItMatters: "Multi-hop redirect chains slow down TTFB and waste Googlebot crawl budget.",
      fixSteps: [
        "Point the initial URL directly to the final destination with a single 301 redirect.",
        "Update internal links and XML sitemaps to use the final canonical URL.",
      ],
      codeSnippet: "// next.config.ts\nredirects: async () => [\n  { source: '/old-path', destination: '/final-path', permanent: true },\n]",
      references: [
        { label: "Google Search Central — Redirects and Google Search", url: "https://developers.google.com/search/docs/crawling-indexing/301-redirects" },
      ],
    });
  }

  // 4. Server Response Time / TTFB (5 pts)
  if (ttfbMs <= 800) {
    crawlPts += 5;
    issues.push({
      code: "TTFB_GOOD",
      category: "Crawl",
      severity: "pass",
      title: `Fast server response (${ttfbMs} ms TTFB)`,
      details: "Meets Google's recommended Time to First Byte threshold (≤ 800 ms).",
      whyItMatters: "Fast TTFB improves Largest Contentful Paint (LCP) and crawler throughput.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "web.dev — Optimize Time to First Byte (TTFB)", url: "https://web.dev/articles/ttfb" },
      ],
    });
  } else if (ttfbMs <= 1800) {
    crawlPts += 3;
    issues.push({
      code: "TTFB_SLOW",
      category: "Crawl",
      severity: "warning",
      title: `Moderate server response (${ttfbMs} ms TTFB)`,
      details: "Google recommends TTFB under 800 ms for strong Core Web Vitals.",
      whyItMatters: "Slow server responses delay every downstream render step including LCP.",
      fixSteps: [
        "Cache public HTML responses at the CDN/Edge with Cache-Control headers.",
        "Use SSG/ISR or reduce blocking database queries on page load.",
      ],
      codeSnippet: "Cache-Control: public, s-maxage=60, stale-while-revalidate=300",
      references: [
        { label: "web.dev — Optimize Time to First Byte (TTFB)", url: "https://web.dev/articles/ttfb" },
      ],
    });
  } else {
    issues.push({
      code: "TTFB_CRITICAL",
      category: "Crawl",
      severity: "critical",
      title: `Very slow server response (${ttfbMs} ms TTFB)`,
      details: "Exceeded 1,800 ms before the first HTML byte arrived.",
      whyItMatters: "High TTFB directly degrades LCP and causes Googlebot to throttle crawl rate.",
      fixSteps: [
        "Enable CDN edge caching (Cloudflare / Vercel Edge).",
        "Profile slow database queries and add missing PostgreSQL/SQL indexes.",
        "Avoid cold-starting serverless functions on critical landing pages.",
      ],
      codeSnippet: "// Next.js ISR caching\nexport const revalidate = 3600;",
      references: [
        { label: "web.dev — Optimize Time to First Byte (TTFB)", url: "https://web.dev/articles/ttfb" },
      ],
    });
  }

  // 5. robots.txt (3 pts)
  if (robotsTxtFound) {
    crawlPts += 3;
    issues.push({
      code: "ROBOTS_TXT_OK",
      category: "Crawl",
      severity: "pass",
      title: "robots.txt file is accessible",
      details: `Found valid robots.txt at ${origin}/robots.txt.`,
      whyItMatters: "robots.txt tells crawlers which sections to skip and where to find your sitemap.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Introduction to robots.txt", url: "https://developers.google.com/search/docs/crawling-indexing/robots/intro" },
      ],
    });
  } else {
    issues.push({
      code: "ROBOTS_TXT_MISSING",
      category: "Crawl",
      severity: "warning",
      title: "No robots.txt file found",
      details: `${origin}/robots.txt did not return HTTP 200.`,
      whyItMatters: "Without robots.txt, crawlers cannot see your crawl directives or sitemap pointer.",
      fixSteps: [
        "Create a /robots.txt file at the root of your domain.",
        "Allow public routes, disallow private routes (/admin, /api), and reference your sitemap URL.",
      ],
      codeSnippet: "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://yourdomain.com/sitemap.xml",
      references: [
        { label: "Google Search Central — Create a robots.txt file", url: "https://developers.google.com/search/docs/crawling-indexing/robots/create-robots-txt" },
      ],
    });
  }

  // 6. XML Sitemap (4 pts)
  if (sitemapFound) {
    crawlPts += 4;
    issues.push({
      code: "SITEMAP_OK",
      category: "Crawl",
      severity: "pass",
      title: "XML sitemap detected",
      details: `Sitemap responded OK at ${sitemapUrl}.`,
      whyItMatters: "An XML sitemap helps Google discover new and updated URLs quickly.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Build and submit a sitemap", url: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap" },
      ],
    });
  } else {
    issues.push({
      code: "SITEMAP_MISSING",
      category: "Crawl",
      severity: "warning",
      title: "No XML sitemap detected",
      details: `Checked ${sitemapUrl} and robots.txt Sitemap directives.`,
      whyItMatters: "Without a sitemap, deeper pages take longer for Google to discover and index.",
      fixSteps: [
        "Generate an XML sitemap listing only canonical 200-status URLs.",
        "Add a Sitemap: line to robots.txt and submit it in Google Search Console.",
      ],
      codeSnippet: "// src/app/sitemap.ts (Next.js App Router)\nexport default function sitemap() {\n  return [{ url: 'https://yourdomain.com', lastModified: new Date() }];\n}",
      references: [
        { label: "Google Search Central — Build and submit a sitemap", url: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap" },
      ],
    });
  }

  // 7. Noindex Directive (3 pts)
  const isNoindex = /noindex/i.test(robotsMeta) || /noindex/i.test(xRobotsHeader);
  if (!isNoindex) {
    crawlPts += 3;
    issues.push({
      code: "INDEXABLE_OK",
      category: "Crawl",
      severity: "pass",
      title: "Page is indexable (no noindex directive)",
      details: "No blocking noindex directive found in meta robots or X-Robots-Tag header.",
      whyItMatters: "Accidental noindex tags completely remove pages from Google Search.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Block Search indexing with noindex", url: "https://developers.google.com/search/docs/crawling-indexing/block-indexing" },
      ],
    });
  } else {
    issues.push({
      code: "NOINDEX_DETECTED",
      category: "Crawl",
      severity: "critical",
      title: "Page has a noindex directive",
      details: `Detected via ${robotsMeta ? `meta robots="${robotsMeta}"` : `X-Robots-Tag: ${xRobotsHeader}`}.`,
      whyItMatters: "Google will not show this page in search results while noindex is present.",
      fixSteps: [
        "If this page should rank on Google, remove noindex from the meta tag or HTTP header.",
        "Check staging environment flags so production deployments don't ship noindex.",
      ],
      codeSnippet: '<meta name="robots" content="index, follow" />',
      references: [
        { label: "Google Search Central — Block Search indexing with noindex", url: "https://developers.google.com/search/docs/crawling-indexing/block-indexing" },
      ],
    });
  }

  // --- META & SOCIAL (30 pts) ---
  // 8. Title Tag (7 pts)
  if (!title) {
    issues.push({
      code: "TITLE_MISSING",
      category: "Meta",
      severity: "critical",
      title: "Missing <title> tag",
      details: "No non-empty <title> element was found in the HTML head.",
      whyItMatters: "The title tag is one of the strongest on-page signals for both rankings and click-through rate.",
      fixSteps: [
        "Add a unique, descriptive <title> tag inside <head>.",
        "Keep it between 30 and 60 characters with your main topic up front.",
      ],
      codeSnippet: "<title>Your Primary Keyword — Brand Name</title>",
      references: [
        { label: "Google Search Central — Influencing title links", url: "https://developers.google.com/search/docs/appearance/title-link" },
      ],
    });
  } else if (title.length < 25 || title.length > 65) {
    metaPts += 4;
    issues.push({
      code: "TITLE_LENGTH",
      category: "Meta",
      severity: "warning",
      title: `Title tag is ${title.length} characters (${title.length > 65 ? "may be truncated" : "a bit short"})`,
      details: `Current title: "${title}"`,
      whyItMatters: "Google typically displays ~50–60 characters. Very long titles get cut off; very short titles miss context.",
      fixSteps: [
        "Tighten or expand the title to 30–60 characters.",
        "Front-load the primary keyword so it remains visible even on mobile screens.",
      ],
      codeSnippet: `// Next.js Metadata API\nexport const metadata = {\n  title: "${title.slice(0, 55)}",\n};`,
      references: [
        { label: "Google Search Central — Influencing title links", url: "https://developers.google.com/search/docs/appearance/title-link" },
      ],
    });
  } else {
    metaPts += 7;
    issues.push({
      code: "TITLE_OK",
      category: "Meta",
      severity: "pass",
      title: `Title tag length is optimal (${title.length} chars)`,
      details: `"${title}"`,
      whyItMatters: "Well-sized titles display cleanly in Google Search without truncation.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Influencing title links", url: "https://developers.google.com/search/docs/appearance/title-link" },
      ],
    });
  }

  // 9. Meta Description (6 pts)
  if (!metaDescription) {
    issues.push({
      code: "META_DESC_MISSING",
      category: "Meta",
      severity: "critical",
      title: "Missing meta description",
      details: 'No <meta name="description"> tag was found.',
      whyItMatters: "Without a meta description, Google generates random snippets from page text, often lowering CTR.",
      fixSteps: [
        "Write a clear 120–160 character summary explaining the value of this page.",
        "Include a natural call to action and primary keyword.",
      ],
      codeSnippet: '<meta name="description" content="Concise 140-character summary explaining what users get on this page." />',
      references: [
        { label: "Google Search Central — Control your snippets", url: "https://developers.google.com/search/docs/appearance/snippet" },
      ],
    });
  } else if (metaDescription.length < 70 || metaDescription.length > 165) {
    metaPts += 3;
    issues.push({
      code: "META_DESC_LENGTH",
      category: "Meta",
      severity: "warning",
      title: `Meta description is ${metaDescription.length} characters`,
      details: `Aim for 120–160 characters for clean search snippets.`,
      whyItMatters: "Descriptions over ~160 characters get truncated in Google search results.",
      fixSteps: [
        "Rewrite the description to fit cleanly within 120–160 characters.",
        "Keep the most compelling benefit in the first 120 characters.",
      ],
      codeSnippet: `<meta name="description" content="${metaDescription.slice(0, 152)}..." />`,
      references: [
        { label: "Google Search Central — Control your snippets", url: "https://developers.google.com/search/docs/appearance/snippet" },
      ],
    });
  } else {
    metaPts += 6;
    issues.push({
      code: "META_DESC_OK",
      category: "Meta",
      severity: "pass",
      title: `Meta description length is solid (${metaDescription.length} chars)`,
      details: metaDescription,
      whyItMatters: "Well-written descriptions improve organic click-through rate from SERPs.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Control your snippets", url: "https://developers.google.com/search/docs/appearance/snippet" },
      ],
    });
  }

  // 10. Canonical Tag (6 pts)
  if (canonical) {
    metaPts += 6;
    issues.push({
      code: "CANONICAL_OK",
      category: "Meta",
      severity: "pass",
      title: "Canonical tag is configured",
      details: `Canonical URL: ${canonical}`,
      whyItMatters: "Canonical tags consolidate ranking signals and prevent duplicate-URL dilution.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Consolidate duplicate URLs", url: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls" },
      ],
    });
  } else {
    issues.push({
      code: "CANONICAL_MISSING",
      category: "Meta",
      severity: "warning",
      title: "Missing canonical tag",
      details: 'No <link rel="canonical"> tag found in <head>.',
      whyItMatters: "Query parameters (?utm_source=...) or trailing slashes can split ranking signals without a canonical URL.",
      fixSteps: [
        'Add a self-referencing <link rel="canonical"> pointing to the clean absolute HTTPS URL.',
        "In Next.js, set alternates.canonical inside your metadata export.",
      ],
      codeSnippet: `<link rel="canonical" href="${finalUrl.origin}${finalUrl.pathname}" />`,
      references: [
        { label: "Google Search Central — Consolidate duplicate URLs", url: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls" },
      ],
    });
  }

  // 11. Mobile Viewport (4 pts)
  if (viewport && /width=device-width/i.test(viewport)) {
    metaPts += 4;
    issues.push({
      code: "VIEWPORT_OK",
      category: "Meta",
      severity: "pass",
      title: "Mobile viewport meta tag is set",
      details: `viewport="${viewport}"`,
      whyItMatters: "Google uses mobile-first indexing; responsive viewport configuration is required.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Mobile-first indexing best practices", url: "https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing" },
      ],
    });
  } else {
    issues.push({
      code: "VIEWPORT_MISSING",
      category: "Meta",
      severity: "critical",
      title: "Missing responsive viewport meta tag",
      details: "Mobile browsers will render this page zoomed out.",
      whyItMatters: "Mobile usability directly affects Google's mobile-first indexing.",
      fixSteps: ["Add the standard responsive viewport meta tag inside <head>."],
      codeSnippet: '<meta name="viewport" content="width=device-width, initial-scale=1" />',
      references: [
        { label: "MDN — Viewport meta tag", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag" },
      ],
    });
  }

  // 12. Open Graph Social Tags (4 pts)
  if (ogTitle && ogImage) {
    metaPts += 4;
    issues.push({
      code: "OG_OK",
      category: "Meta",
      severity: "pass",
      title: "Open Graph social preview tags present",
      details: "Both og:title and og:image are configured for LinkedIn/X sharing.",
      whyItMatters: "Rich social cards dramatically increase click-through rates when links are shared.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Open Graph Protocol Specification", url: "https://ogp.me/" },
      ],
    });
  } else {
    metaPts += ogTitle ? 2 : 0;
    issues.push({
      code: "OG_INCOMPLETE",
      category: "Meta",
      severity: "warning",
      title: !ogImage ? "Missing Open Graph image (og:image)" : "Incomplete Open Graph tags",
      details: `og:title=${ogTitle ? "present" : "missing"}, og:image=${ogImage ? "present" : "missing"}`,
      whyItMatters: "Without og:image, links shared on LinkedIn, X, and Slack look blank and get fewer clicks.",
      fixSteps: [
        "Create a 1200×630 px social preview image.",
        "Add og:title, og:description, and og:image meta tags inside <head>.",
      ],
      codeSnippet: `<meta property="og:title" content="${title || "Your Page Title"}" />\n<meta property="og:image" content="${origin}/og-image.png" />`,
      references: [
        { label: "Open Graph Protocol Specification", url: "https://ogp.me/" },
      ],
    });
  }

  // 13. HTML lang attribute (3 pts)
  if (htmlLang) {
    metaPts += 3;
    issues.push({
      code: "HTML_LANG_OK",
      category: "Meta",
      severity: "pass",
      title: `HTML language declared (lang="${htmlLang}")`,
      details: "Helps search engines and screen readers identify the document language.",
      whyItMatters: "Clear language declaration improves accessibility and international search targeting.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "MDN — HTML lang attribute", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/lang" },
      ],
    });
  } else {
    issues.push({
      code: "HTML_LANG_MISSING",
      category: "Meta",
      severity: "warning",
      title: "Missing lang attribute on <html>",
      details: 'Add lang="en" (or your primary locale) to the root <html> tag.',
      whyItMatters: "Screen readers and crawlers rely on the lang attribute to interpret text accurately.",
      fixSteps: ['Set lang="en" on the <html> element in your root layout.'],
      codeSnippet: '<html lang="en">',
      references: [
        { label: "MDN — HTML lang attribute", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/lang" },
      ],
    });
  }

  // --- CONTENT & SEMANTIC STRUCTURE (20 pts) ---
  // 14. Single H1 Tag (6 pts)
  if (h1List.length === 1) {
    contentPts += 6;
    issues.push({
      code: "H1_OK",
      category: "Content",
      severity: "pass",
      title: "Single clear <h1> heading found",
      details: `H1: "${h1List[0].text}"`,
      whyItMatters: "One clear H1 establishes the primary topic for readers, accessibility tools, and crawlers.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "MDN — HTML Heading elements", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements" },
      ],
    });
  } else if (h1List.length === 0) {
    issues.push({
      code: "H1_MISSING",
      category: "Content",
      severity: "critical",
      title: "No <h1> heading found on page",
      details: isCsrSuspected
        ? "No H1 found in initial HTML — likely client-side rendered."
        : "Page lacks a primary <h1> heading.",
      whyItMatters: "The H1 heading communicates the core topic of the page to both users and search engines.",
      fixSteps: [
        "Add one descriptive <h1> tag for the main headline.",
        "Avoid using styled <div> or <p> tags for the primary page title.",
      ],
      codeSnippet: "<h1>Your Clear Page Headline</h1>",
      references: [
        { label: "MDN — HTML Heading elements", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements" },
      ],
    });
  } else {
    contentPts += 3;
    issues.push({
      code: "H1_MULTIPLE",
      category: "Content",
      severity: "warning",
      title: `Page has ${h1List.length} <h1> tags`,
      details: `Found: ${h1List.slice(0, 3).map((h) => `"${h.text}"`).join(", ")}`,
      whyItMatters: "Using a single H1 keeps document hierarchy clean and avoids diluting the main topic.",
      fixSteps: [
        "Keep one <h1> for the primary headline.",
        "Convert secondary <h1> elements to <h2>.",
      ],
      codeSnippet: "<h1>Main Page Topic</h1>\n<h2>Supporting Section</h2>",
      references: [
        { label: "MDN — HTML Heading elements", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements" },
      ],
    });
  }

  // 15. Heading Order (4 pts)
  if (!skippedHeading && headings.length > 0) {
    contentPts += 4;
    issues.push({
      code: "HEADING_ORDER_OK",
      category: "Content",
      severity: "pass",
      title: `Clean heading hierarchy (${headings.length} headings)`,
      details: "No skipped heading levels detected.",
      whyItMatters: "Logical H1 → H2 → H3 nesting helps crawlers parse topical sections cleanly.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "MDN — Heading hierarchy best practices", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements" },
      ],
    });
  } else if (skippedHeading) {
    contentPts += 1;
    issues.push({
      code: "HEADING_SKIPPED",
      category: "Content",
      severity: "warning",
      title: "Heading hierarchy skips levels (e.g., H2 → H4)",
      details: "Inspect the Heading Tree tab to see which levels jump.",
      whyItMatters: "Skipping heading levels confuses screen readers and weakens semantic structure.",
      fixSteps: [
        "Nest headings sequentially (H1 → H2 → H3) without skipping levels.",
        "Use CSS classes for visual font size instead of picking H4/H5 for smaller text.",
      ],
      codeSnippet: "<h2>Section Title</h2>\n<h3>Subsection Title</h3>",
      references: [
        { label: "MDN — Heading hierarchy best practices", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements" },
      ],
    });
  }

  // 16. Image Alt Text (5 pts)
  if (totalImages === 0 || missingAltImages.length === 0) {
    contentPts += 5;
    issues.push({
      code: "IMG_ALT_OK",
      category: "Content",
      severity: "pass",
      title: totalImages === 0 ? "No missing image alt attributes" : `All ${totalImages} images have alt text`,
      details: "Images are accessible and understandable by Google Image Search.",
      whyItMatters: "Alt attributes support screen readers and help images rank in Google Images.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Image SEO best practices", url: "https://developers.google.com/search/docs/appearance/google-images" },
      ],
    });
  } else {
    const ratio = (totalImages - missingAltImages.length) / totalImages;
    contentPts += Math.round(ratio * 4);
    issues.push({
      code: "IMG_ALT_MISSING",
      category: "Content",
      severity: missingAltImages.length >= 5 ? "critical" : "warning",
      title: `${missingAltImages.length} of ${totalImages} images missing alt text`,
      details: `Sample missing: ${missingAltImages.slice(0, 3).join(", ")}`,
      whyItMatters: "Missing alt text hurts accessibility (WCAG) and prevents Google from understanding image context.",
      fixSteps: [
        "Add concise, descriptive alt text to every informative image.",
        'For purely decorative icons, explicitly set alt="" so screen readers skip them.',
      ],
      codeSnippet: '<img src="/dashboard.png" alt="Technical SEO health score report" width="800" height="450" />',
      references: [
        { label: "Google Search Central — Image SEO best practices", url: "https://developers.google.com/search/docs/appearance/google-images" },
      ],
    });
  }

  // 17. Structured Data / JSON-LD (5 pts)
  if (jsonLdTypes.length > 0) {
    contentPts += 5;
    issues.push({
      code: "SCHEMA_OK",
      category: "Content",
      severity: "pass",
      title: `Structured data detected (${[...new Set(jsonLdTypes)].slice(0, 3).join(", ")})`,
      details: "Valid JSON-LD markup found in document.",
      whyItMatters: "JSON-LD helps Google understand entities and qualify pages for Rich Results.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Intro to structured data", url: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data" },
      ],
    });
  } else {
    issues.push({
      code: "SCHEMA_MISSING",
      category: "Content",
      severity: "warning",
      title: "No JSON-LD structured data found",
      details: 'No <script type="application/ld+json"> schema blocks were detected.',
      whyItMatters: "Structured data gives Google and AI search engines explicit context about your brand, articles, or software.",
      fixSteps: [
        "Add a JSON-LD script block matching your page type (Organization, WebSite, Article, or SoftwareApplication).",
        "Validate it using Google's Rich Results Test.",
      ],
      codeSnippet: `<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "WebSite",\n  "name": "${domain}",\n  "url": "${origin}"\n}\n</script>`,
      references: [
        { label: "Google Search Central — Intro to structured data", url: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data" },
      ],
    });
  }

  // --- LINKS & SECURITY (20 pts) ---
  // 18a. Broken Links Sample (12 pts)
  if (brokenLinks.length === 0) {
    linksPts += 12;
    issues.push({
      code: "LINKS_OK",
      category: "Links",
      severity: "pass",
      title: `No broken links found (${checkedLinks.length} sampled)`,
      details: `Detected ${internalSet.size} internal and ${externalSet.size} external links on page.`,
      whyItMatters: "Healthy internal links distribute PageRank and keep crawlers moving smoothly.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — Link best practices", url: "https://developers.google.com/search/docs/crawling-indexing/links-crawlable" },
      ],
    });
  } else {
    linksPts += Math.max(0, 12 - brokenLinks.length * 4);
    issues.push({
      code: "BROKEN_LINKS",
      category: "Links",
      severity: "critical",
      title: `${brokenLinks.length} broken link(s) detected (4xx/5xx)`,
      details: brokenLinks.map((l) => `${l.status} → ${l.url}`).join(" · "),
      whyItMatters: "Broken links create dead ends for users and crawlers and leak internal link equity.",
      fixSteps: [
        "Inspect the Links tab to identify each failing URL.",
        "Update the href to the valid destination or implement a 301 redirect.",
      ],
      codeSnippet: "<!-- Replace dead link with canonical live URL -->\n<a href=\"/updated-guide\">Read the guide</a>",
      references: [
        { label: "Google Search Central — Link best practices", url: "https://developers.google.com/search/docs/crawling-indexing/links-crawlable" },
      ],
    });
  }

  // 18b. Security Headers (8 pts)
  const secScore =
    (securityHeaders.hsts ? 3 : 0) +
    (securityHeaders.xContentTypeOptions ? 3 : 0) +
    (securityHeaders.xFrameOptions ? 2 : 0);
  linksPts += secScore;
  if (secScore >= 6) {
    issues.push({
      code: "SECURITY_HEADERS_OK",
      category: "Links",
      severity: "pass",
      title: "Core HTTP security headers present",
      details: `HSTS: ${securityHeaders.hsts ? "Yes" : "No"}, X-Content-Type-Options: ${securityHeaders.xContentTypeOptions ? "Yes" : "No"}, Frame Protection: ${securityHeaders.xFrameOptions ? "Yes" : "No"}`,
      whyItMatters: "Security headers prevent clickjacking, MIME sniffing, and downgrade attacks.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "MDN — HTTP Security Headers", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers#security" },
      ],
    });
  } else {
    issues.push({
      code: "SECURITY_HEADERS_MISSING",
      category: "Links",
      severity: "warning",
      title: "Missing recommended HTTP security headers",
      details: `Missing: ${[
        !securityHeaders.hsts && "Strict-Transport-Security",
        !securityHeaders.xContentTypeOptions && "X-Content-Type-Options",
        !securityHeaders.xFrameOptions && "X-Frame-Options / CSP frame-ancestors",
      ]
        .filter(Boolean)
        .join(", ")}`,
      whyItMatters: "Modern browsers and security audits expect HSTS and MIME-type protection on production sites.",
      fixSteps: [
        "Configure security response headers in next.config.ts, Vercel headers, or Nginx.",
      ],
      codeSnippet: "Strict-Transport-Security: max-age=63072000; includeSubDomains\nX-Content-Type-Options: nosniff\nX-Frame-Options: DENY",
      references: [
        { label: "MDN — Strict-Transport-Security", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Strict-Transport-Security" },
      ],
    });
  }

  // Honest CSR SPA Notice (if applicable)
  if (isCsrSuspected) {
    issues.unshift({
      code: "CSR_SPA_DETECTED",
      category: "Crawl",
      severity: "info",
      title: "Client-Side Rendered (CSR) SPA detected",
      details: "Initial HTML returned almost no visible text or headings. Search bots that don't execute JS (and AI crawlers) may see a blank page.",
      whyItMatters: "Server-Side Rendering (SSR) or Static Generation (Next.js App Router) ensures search engines and AI bots see full content immediately.",
      fixSteps: [
        "Consider migrating public marketing/SEO pages to SSR or SSG (e.g., Next.js App Router).",
        "Verify rendered output in Google Search Console's URL Inspection tool.",
      ],
      codeSnippet: "// Next.js Server Component renders full HTML on the server automatically",
      references: [
        { label: "Google Search Central — Understand JavaScript SEO basics", url: "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics" },
      ],
    });
  }

  // --- AI SEARCH READINESS / AIO & GEO (20 pts) ---
  let aiPts = 0;

  // 19. /llms.txt Check (5 pts)
  if (llmsTxtFound) {
    aiPts += 5;
    issues.push({
      code: "LLMS_TXT_OK",
      category: "AI",
      severity: "pass",
      title: "AI discovery file (/llms.txt) detected",
      details: `Found accessible /llms.txt at ${origin}/llms.txt.`,
      whyItMatters: "llms.txt gives AI assistants and coding agents a clean, structured map of your site's core pages.",
      fixSteps: [],
      codeSnippet: "",
      references: [{ label: "llms.txt Specification", url: "https://llmstxt.org/" }],
    });
  } else {
    issues.push({
      code: "LLMS_TXT_MISSING",
      category: "AI",
      severity: "warning",
      title: "No /llms.txt file found for AI crawlers",
      details: `${origin}/llms.txt returned non-200.`,
      whyItMatters: "Adding /llms.txt helps ChatGPT, Claude, and Perplexity understand your product and cite the right URLs.",
      fixSteps: [
        "Create a plain Markdown file at /public/llms.txt.",
        "List your product summary and links to your main pages and docs.",
      ],
      codeSnippet: `# ${domain}\n> Short one-line description of your product.\n\n## Key Pages\n- [Home](${origin}/): Main overview and features.`,
      references: [{ label: "llms.txt Specification", url: "https://llmstxt.org/" }],
    });
  }

  // 20. AI Crawler Access in robots.txt (6 pts)
  const blockedAiBots = aiBots.filter((b) => !b.allowed);
  if (blockedAiBots.length === 0) {
    aiPts += 6;
    issues.push({
      code: "AI_BOTS_OK",
      category: "AI",
      severity: "pass",
      title: "AI search bots allowed (GPTBot, ClaudeBot, PerplexityBot)",
      details: "No blocking Disallow rules found for major AI search crawlers in robots.txt.",
      whyItMatters: "Allowing AI search crawlers lets your public pages appear and be cited in AI answers.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — AI features and your website", url: "https://developers.google.com/search/docs/appearance/ai-features" },
      ],
    });
  } else {
    aiPts += Math.max(0, 6 - blockedAiBots.length * 2);
    issues.push({
      code: "AI_BOTS_BLOCKED",
      category: "AI",
      severity: "warning",
      title: `${blockedAiBots.length} AI search bot(s) blocked in robots.txt`,
      details: `Blocked: ${blockedAiBots.map((b) => b.bot).join(", ")}`,
      whyItMatters: "Blocking AI search bots prevents your content from being indexed or cited in AI answer engines.",
      fixSteps: [
        "Review your robots.txt Disallow rules for GPTBot, ClaudeBot, PerplexityBot, and Google-Extended.",
        "Allow public marketing/guide paths while keeping /api and /admin disallowed.",
      ],
      codeSnippet: "User-agent: GPTBot\nAllow: /\nDisallow: /api/",
      references: [
        { label: "Google Search Central — AI features and your website", url: "https://developers.google.com/search/docs/appearance/ai-features" },
      ],
    });
  }

  // 21. AI Content Readability / Initial HTML Word Count (5 pts)
  if (!isCsrSuspected && wordCount >= 120) {
    aiPts += 5;
    issues.push({
      code: "AI_READABILITY_OK",
      category: "AI",
      severity: "pass",
      title: `Server-rendered text ready for AI bots (${wordCount} words)`,
      details: "Meaningful copy is present directly in initial HTML without requiring JS execution.",
      whyItMatters: "Most LLM crawlers fetch raw HTML without running client-side JavaScript.",
      fixSteps: [],
      codeSnippet: "",
      references: [
        { label: "Google Search Central — JavaScript SEO basics", url: "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics" },
      ],
    });
  } else {
    aiPts += wordCount >= 40 ? 2 : 0;
    issues.push({
      code: "AI_READABILITY_LOW",
      category: "AI",
      severity: isCsrSuspected ? "critical" : "warning",
      title: `Low server-rendered copy for AI crawlers (${wordCount} words)`,
      details: isCsrSuspected
        ? "Client-side SPA detected — initial HTML is almost empty."
        : "Page has fewer than 120 visible words in initial HTML.",
      whyItMatters: "AI answer engines need clear, factual server-rendered copy to summarize and cite your page.",
      fixSteps: [
        "Render key value propositions, headings, and FAQs on the server (SSR/SSG).",
        "Keep at least 150–300 clear, factual words on core landing pages.",
      ],
      codeSnippet: "// Next.js App Router pages are Server Components by default (full SSR HTML)",
      references: [
        { label: "Google Search Central — AI features and your website", url: "https://developers.google.com/search/docs/appearance/ai-features" },
      ],
    });
  }

  // 22. Entity & Citation Schema Readiness (4 pts)
  const richEntityTypes = jsonLdTypes.filter((t) =>
    /organization|website|article|softwareapplication|person|faqpage|product|howto/i.test(t)
  );
  if (richEntityTypes.length > 0) {
    aiPts += 4;
  }

  // Normalize 5-category score cleanly to 0..100 (raw max = 30+30+20+20+20 = 120)
  const rawTotal = crawlPts + metaPts + contentPts + linksPts + aiPts;
  const healthScore = Math.max(0, Math.min(100, Math.round((rawTotal / 120) * 100)));
  const categoryScores: CategoryScores = {
    crawl: Math.round((crawlPts / 30) * 100),
    meta: Math.round((metaPts / 30) * 100),
    content: Math.round((contentPts / 20) * 100),
    links: Math.round((linksPts / 20) * 100),
    ai: Math.round((aiPts / 20) * 100),
  };

  // Attach internal SerpMend guide slug to every matching issue
  for (const issue of issues) {
    if (ISSUE_TO_GUIDE[issue.code]) {
      issue.guideSlug = ISSUE_TO_GUIDE[issue.code];
    }
  }

  const severityRank: Record<string, number> = { critical: 0, warning: 1, info: 2, pass: 3 };
  issues.sort((a, b) => (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9));

  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const passedCount = issues.filter((i) => i.severity === "pass").length;

  const inspectorData: InspectorData = {
    title,
    metaDescription,
    canonical,
    robotsMeta,
    viewport,
    htmlLang,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard,
    robotsTxtFound,
    sitemapFound,
    sitemapUrl,
    llmsTxtFound,
    aiBots,
    wordCount,
    jsonLdTypes: [...new Set(jsonLdTypes)],
    headings: headings.slice(0, 40),
    missingAltImages,
    totalImages,
    checkedLinks,
    totalInternalLinks: internalSet.size,
    totalExternalLinks: externalSet.size,
    isCsrSuspected,
    securityHeaders,
  };

  return {
    id: randomUUID(),
    shareSlug: nanoid(10),
    targetUrl: startUrl.toString(),
    finalUrl: finalUrl.toString(),
    domain,
    healthScore,
    httpStatus,
    redirectCount,
    ttfbMs,
    pageSizeKb,
    isHttps,
    criticalCount,
    warningCount,
    passedCount,
    categoryScores,
    inspectorData,
    issues,
    createdAt: new Date().toISOString(),
  };
}
