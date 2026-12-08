export type Severity = "critical" | "warning" | "pass" | "info";

export type AuditCategory = "Crawl" | "Meta" | "Content" | "Links" | "AI";

export interface ReferenceLink {
  label: string;
  url: string;
}

export interface AuditIssue {
  code: string;
  category: AuditCategory;
  severity: Severity;
  title: string;
  details: string;
  whyItMatters: string;
  fixSteps: string[];
  codeSnippet: string;
  references: ReferenceLink[];
  guideSlug?: string;
}

export interface CategoryScores {
  crawl: number;
  meta: number;
  content: number;
  links: number;
  ai: number;
}

export interface CheckedLink {
  url: string;
  type: "internal" | "external";
  status: number | null;
  ok: boolean;
  error?: string;
}

export interface HeadingNode {
  level: number;
  text: string;
}

export interface AiBotRule {
  bot: string;
  allowed: boolean;
}

export interface InspectorData {
  title: string;
  metaDescription: string;
  canonical: string;
  robotsMeta: string;
  viewport: string;
  htmlLang: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterCard: string;
  robotsTxtFound: boolean;
  sitemapFound: boolean;
  sitemapUrl: string;
  llmsTxtFound: boolean;
  aiBots: AiBotRule[];
  wordCount: number;
  jsonLdTypes: string[];
  headings: HeadingNode[];
  missingAltImages: string[];
  totalImages: number;
  checkedLinks: CheckedLink[];
  totalInternalLinks: number;
  totalExternalLinks: number;
  isCsrSuspected: boolean;
  securityHeaders: {
    hsts: boolean;
    xContentTypeOptions: boolean;
    xFrameOptions: boolean;
  };
}

export interface AuditRecord {
  id: string;
  shareSlug: string;
  targetUrl: string;
  finalUrl: string;
  domain: string;
  healthScore: number;
  httpStatus: number;
  redirectCount: number;
  ttfbMs: number;
  pageSizeKb: number;
  isHttps: boolean;
  criticalCount: number;
  warningCount: number;
  passedCount: number;
  categoryScores: CategoryScores;
  inspectorData: InspectorData;
  issues: AuditIssue[];
  createdAt: string;
  userId?: string | null;
}

export interface UserSession {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface SiteSummary {
  id: string;
  domain: string;
  normalizedUrl: string;
  latestScore: number;
  latestSlug: string;
  criticalCount: number;
  warningCount: number;
  lastAuditedAt: string;
  history: number[];
}
