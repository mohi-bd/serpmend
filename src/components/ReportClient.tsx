"use client";

import Link from "next/link";
import { useState } from "react";
import type { AuditIssue, AuditRecord, Severity } from "@/lib/types";

interface ReportClientProps {
  audit: AuditRecord;
  unlocked: boolean;
  lockedCount: number;
}

const SEV_LABEL: Record<Severity, string> = {
  critical: "Critical",
  warning: "Warn",
  pass: "Pass",
  info: "Info",
};

function scoreBadge(score: number): { text: string; cls: string } {
  if (score >= 85) return { text: "Healthy", cls: "stamp--pass" };
  if (score >= 60) return { text: "Needs work", cls: "stamp--warning" };
  return { text: "Critical", cls: "stamp--critical" };
}

function buildMarkdownExport(audit: AuditRecord): string {
  const lines = [
    `# SerpMend Technical SEO Report — ${audit.domain}`,
    ``,
    `- **URL:** ${audit.finalUrl}`,
    `- **Health Score:** ${audit.healthScore} / 100`,
    `- **HTTP Status:** ${audit.httpStatus} · **TTFB:** ${audit.ttfbMs} ms · **HTTPS:** ${audit.isHttps ? "Yes" : "No"}`,
    `- **Summary:** ${audit.criticalCount} Critical, ${audit.warningCount} Warnings, ${audit.passedCount} Passed`,
    ``,
    `## Actionable Fix Checklist`,
    ``,
  ];

  for (const issue of audit.issues) {
    if (issue.severity === "pass") continue;
    lines.push(`### [${issue.severity.toUpperCase()}] ${issue.title}`);
    if (issue.details) lines.push(`- **Finding:** ${issue.details}`);
    if (issue.whyItMatters) lines.push(`- **Why it matters:** ${issue.whyItMatters}`);
    if (issue.fixSteps.length > 0) {
      lines.push(`- **How to fix:**`);
      issue.fixSteps.forEach((s, idx) => lines.push(`  ${idx + 1}. ${s}`));
    }
    if (issue.references.length > 0) {
      lines.push(`- **References:** ${issue.references.map((r) => `[${r.label}](${r.url})`).join(", ")}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function ReportClient({ audit, unlocked, lockedCount }: ReportClientProps) {
  const [filter, setFilter] = useState<"all" | Severity>("all");
  const [activeTab, setActiveTab] = useState<"fixes" | "ai" | "meta" | "headings" | "links" | "images">("fixes");
  const [openCode, setOpenCode] = useState<string | null>(
    unlocked ? (audit.issues[0]?.code ?? null) : null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const badge = scoreBadge(audit.healthScore);
  const filteredIssues =
    filter === "all" ? audit.issues : audit.issues.filter((i) => i.severity === filter);

  function copyText(text: string, id: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    });
  }

  function downloadMarkdown() {
    const md = buildMarkdownExport(audit);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `serpmend-${audit.domain}-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const nextParam = encodeURIComponent(`/report/${audit.shareSlug}`);

  return (
    <>
      <div className="report-top">
        <div className="container">
          <div>
            <p className="label">Inspection report</p>
            <div style={{ font: "500 var(--text-xl) var(--font-sans)", marginTop: 4, wordBreak: "break-all" }}>
              {audit.finalUrl}
            </div>
          </div>

          <div className="facts">
            <div className="fact">
              <span className="label">Status</span>
              <b>{audit.httpStatus}</b>
            </div>
            <div className="fact">
              <span className="label">TTFB</span>
              <b>{audit.ttfbMs} ms</b>
            </div>
            <div className="fact">
              <span className="label">HTTPS</span>
              <b>{audit.isHttps ? "Yes" : "No"}</b>
            </div>
            <div className="fact">
              <span className="label">Size</span>
              <b>{audit.pageSizeKb} KB</b>
            </div>
          </div>

          <div className="row">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => copyText(window.location.href, "share")}
            >
              {copiedId === "share" ? "Copied link" : "Copy share link"}
            </button>
            {unlocked && (
              <button type="button" className="btn btn--ink btn--sm" onClick={downloadMarkdown}>
                Export checklist (.md)
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="container report-grid">
        <aside className="aside-sticky">
          <div className="card">
            <div className="card__body">
              <p className="label">Health score</p>
              <div
                className="row"
                style={{ alignItems: "flex-end", justifyContent: "space-between", marginTop: 8 }}
              >
                <div className="score">
                  {audit.healthScore}
                  <small> / 100</small>
                </div>
                <span className={`stamp ${badge.cls}`}>{badge.text}</span>
              </div>
              <div className="ruler" style={{ marginTop: 16 }}>
                <div className="ruler__fill" style={{ width: `${audit.healthScore}%` }} />
              </div>
              <div className="row" style={{ marginTop: 20, gap: 18, fontSize: 14, flexWrap: "wrap" }}>
                <span>
                  <b style={{ color: "var(--color-critical)" }}>{audit.criticalCount}</b> critical
                </span>
                <span>
                  <b style={{ color: "var(--color-warning)" }}>{audit.warningCount}</b> warnings
                </span>
                <span>
                  <b style={{ color: "var(--color-pass)" }}>{audit.passedCount}</b> passed
                </span>
              </div>
            </div>

            <hr className="rule" />

            <div className="card__body" style={{ display: "grid", gap: 16 }}>
              {[
                ["Crawl & server", audit.categoryScores.crawl],
                ["Meta & social", audit.categoryScores.meta],
                ["Content", audit.categoryScores.content],
                ["Links & security", audit.categoryScores.links],
                ["AI Search (AIO/GEO)", audit.categoryScores.ai ?? 0],
              ].map(([name, val]) => (
                <div className="cat" key={String(name)}>
                  <span>{name}</span>
                  <span className="mono">{val}</span>
                  <div className="bar">
                    <span style={{ width: `${val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card__body">
              <p className="label">Google search preview</p>
              <div className="serp" style={{ marginTop: 12 }}>
                <div className="serp__url">{audit.finalUrl}</div>
                <div className="serp__title">
                  {audit.inspectorData.title
                    ? audit.inspectorData.title.length > 60
                      ? `${audit.inspectorData.title.slice(0, 58)}…`
                      : audit.inspectorData.title
                    : "(Missing title tag)"}
                </div>
                <div className="serp__desc">
                  {audit.inspectorData.metaDescription
                    ? audit.inspectorData.metaDescription.length > 160
                      ? `${audit.inspectorData.metaDescription.slice(0, 158)}…`
                      : audit.inspectorData.metaDescription
                    : "No meta description found. Google will auto-generate a snippet from page copy."}
                </div>
              </div>
              <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>
                Title: {audit.inspectorData.title.length} chars · Description:{" "}
                {audit.inspectorData.metaDescription.length} chars
              </p>
            </div>
          </div>
        </aside>

        <main>
          <div className="tabs" role="tablist" aria-label="Report views">
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "fixes"}
              onClick={() => setActiveTab("fixes")}
            >
              Fix list ({audit.issues.length + (unlocked ? 0 : lockedCount)})
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "ai"}
              onClick={() => setActiveTab("ai")}
            >
              AI Search (AIO/GEO)
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "meta"}
              onClick={() => setActiveTab("meta")}
            >
              Meta &amp; social
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "headings"}
              onClick={() => setActiveTab("headings")}
            >
              Headings ({audit.inspectorData.headings.length})
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "links"}
              onClick={() => setActiveTab("links")}
            >
              Links ({audit.inspectorData.checkedLinks.length})
            </button>
            <button
              type="button"
              className="tab-btn"
              role="tab"
              aria-selected={activeTab === "images"}
              onClick={() => setActiveTab("images")}
            >
              Images &amp; schema
            </button>
          </div>

          {activeTab === "fixes" && (
            <>
              <div
                className="row"
                style={{ justifyContent: "space-between", flexWrap: "wrap", marginBottom: 16 }}
              >
                <h1 className="h3">
                  Fix list{" "}
                  <span className="muted" style={{ fontWeight: 400 }}>
                    — sorted by impact
                  </span>
                </h1>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  {(["all", "critical", "warning", "pass"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className="chip"
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                    >
                      {f === "all" ? "All" : SEV_LABEL[f]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card">
                {filteredIssues.map((issue: AuditIssue, idx: number) => {
                  const isOpen = unlocked && openCode === issue.code;
                  return (
                    <div className="issue" key={issue.code} style={idx === 0 ? { borderTop: 0 } : undefined}>
                      <button
                        type="button"
                        className="issue__head"
                        aria-expanded={isOpen}
                        onClick={() => {
                          if (!unlocked) return;
                          setOpenCode(isOpen ? null : issue.code);
                        }}
                      >
                        <span className={`stamp stamp--${issue.severity}`}>
                          {SEV_LABEL[issue.severity]}
                        </span>
                        <span className="issue__title">{issue.title}</span>
                        <span className="label cat-tag">{issue.category}</span>
                        <span aria-hidden="true">{unlocked ? (isOpen ? "−" : "+") : "🔒"}</span>
                      </button>

                      {isOpen && (
                        <div className="issue__body">
                          {issue.details && (
                            <div>
                              <p className="label">Observed</p>
                              <p style={{ margin: "6px 0 0" }} className="mono">
                                {issue.details}
                              </p>
                            </div>
                          )}

                          {issue.whyItMatters && (
                            <div>
                              <p className="label">Why it matters</p>
                              <p style={{ margin: "6px 0 0" }}>{issue.whyItMatters}</p>
                            </div>
                          )}

                          {issue.fixSteps.length > 0 && (
                            <div>
                              <p className="label">How to fix</p>
                              <ol className="steps-list" style={{ marginTop: 6 }}>
                                {issue.fixSteps.map((step, sIdx) => (
                                  <li key={sIdx}>{step}</li>
                                ))}
                              </ol>
                            </div>
                          )}

                          {issue.codeSnippet && (
                            <div className="code">
                              <button
                                type="button"
                                className="btn btn--sm code__copy"
                                style={{ background: "#2a2c32", color: "#e9e6dd" }}
                                onClick={() => copyText(issue.codeSnippet, issue.code)}
                              >
                                {copiedId === issue.code ? "Copied" : "Copy"}
                              </button>
                              <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                                {issue.codeSnippet}
                              </pre>
                            </div>
                          )}

                          {(issue.guideSlug || issue.references.length > 0) && (
                            <div>
                              <p className="label">Learn more &amp; references</p>
                              <ul className="ref-list" style={{ marginTop: 6 }}>
                                {issue.guideSlug && (
                                  <li>
                                    <Link href={`/guides/${issue.guideSlug}`} style={{ fontWeight: 600 }}>
                                      SerpMend Step-by-Step Guide
                                    </Link>
                                  </li>
                                )}
                                {issue.references.map((ref) => (
                                  <li key={ref.url}>
                                    <a href={ref.url} target="_blank" rel="noopener noreferrer">
                                      {ref.label}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!unlocked && (
                  <div className="locked" style={{ minHeight: 280 }}>
                    <div className="locked__content">
                      {[1, 2, 3, 4].map((n) => (
                        <div className="issue" key={n}>
                          <div className="issue__head">
                            <span className="stamp stamp--warning">Warn</span>
                            <span className="issue__title">
                              Detailed technical fix guide, code snippet &amp; Google reference
                            </span>
                            <span className="label cat-tag">SEO</span>
                            <span>+</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="locked__gate">
                      <div className="gate-card">
                        <p className="label">
                          {lockedCount > 0 ? `${lockedCount} more checks` : "Full fix guides"} inside
                        </p>
                        <h2 className="h2" style={{ fontSize: "var(--text-2xl)", marginTop: 8 }}>
                          Unlock every fix &amp; code snippet
                        </h2>
                        <p className="muted" style={{ margin: "8px 0 20px" }}>
                          Create a free account with your email to see step-by-step fixes, Google
                          Search Central links, exportable checklists, and score history.
                        </p>
                        <Link
                          href={`/register?next=${nextParam}`}
                          className="btn btn--primary btn--lg"
                          style={{ width: "100%" }}
                        >
                          Unlock full report — free
                        </Link>
                        <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>
                          Already have an account?{" "}
                          <Link href={`/login?next=${nextParam}`}>Sign in</Link>
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab !== "fixes" && !unlocked && (
            <div className="card">
              <div className="card__body" style={{ textAlign: "center", padding: "48px 24px" }}>
                <p className="label">Free account required</p>
                <h2 className="h2" style={{ fontSize: "var(--text-2xl)", marginTop: 8 }}>
                  Inspect full DOM, headings &amp; broken links
                </h2>
                <p className="muted" style={{ maxWidth: 420, margin: "10px auto 24px" }}>
                  Sign in with a free email account to inspect raw meta tags, heading hierarchy,
                  sampled link status codes, and missing image alt attributes.
                </p>
                <Link href={`/register?next=${nextParam}`} className="btn btn--primary btn--lg">
                  Create free account
                </Link>
              </div>
            </div>
          )}

          {activeTab === "ai" && unlocked && (
            <div className="stack">
              <div className="card">
                <div className="sheet-head">
                  <span className="label">AI Search Readiness (AIO / GEO)</span>
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    Score: {audit.categoryScores.ai ?? 0} / 100
                  </span>
                </div>
                <table className="table">
                  <tbody>
                    <tr>
                      <td className="mono">/llms.txt</td>
                      <td>
                        <span
                          className={`stamp ${audit.inspectorData.llmsTxtFound ? "stamp--pass" : "stamp--warning"}`}
                        >
                          {audit.inspectorData.llmsTxtFound ? "Found" : "Missing"}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="mono">SSR Initial HTML Copy</td>
                      <td>
                        <b>{audit.inspectorData.wordCount ?? 0} words</b>{" "}
                        <span className="muted">
                          ({audit.inspectorData.isCsrSuspected ? "CSR SPA detected" : "Readable without JS"})
                        </span>
                      </td>
                    </tr>
                    {(audit.inspectorData.aiBots ?? []).map((b) => (
                      <tr key={b.bot}>
                        <td className="mono">{b.bot}</td>
                        <td>
                          <span className={`stamp ${b.allowed ? "stamp--pass" : "stamp--warning"}`}>
                            {b.allowed ? "Allowed" : "Blocked"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <Link href="/guides/llms-txt-and-ai-search-readiness" className="btn btn--outline btn--sm">
                  Read full AIO / GEO optimization guide →
                </Link>
              </div>
            </div>
          )}

          {activeTab === "meta" && unlocked && (
            <div className="card" style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Tag</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Title", audit.inspectorData.title || "(missing)"],
                    ["Meta Description", audit.inspectorData.metaDescription || "(missing)"],
                    ["Canonical", audit.inspectorData.canonical || "(missing)"],
                    ["Robots Meta", audit.inspectorData.robotsMeta || "(default: index, follow)"],
                    ["Viewport", audit.inspectorData.viewport || "(missing)"],
                    ["HTML Lang", audit.inspectorData.htmlLang || "(missing)"],
                    ["og:title", audit.inspectorData.ogTitle || "(missing)"],
                    ["og:image", audit.inspectorData.ogImage || "(missing)"],
                    ["twitter:card", audit.inspectorData.twitterCard || "(missing)"],
                    ["robots.txt", audit.inspectorData.robotsTxtFound ? "Accessible (200)" : "Not found"],
                    ["sitemap.xml", audit.inspectorData.sitemapFound ? audit.inspectorData.sitemapUrl : "Not detected"],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="mono" style={{ whiteSpace: "nowrap" }}>
                        {k}
                      </td>
                      <td style={{ wordBreak: "break-word" }}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "headings" && unlocked && (
            <div className="card">
              <div className="card__body">
                {audit.inspectorData.headings.length === 0 ? (
                  <p className="muted">No headings (H1–H6) found in the initial HTML response.</p>
                ) : (
                  <div style={{ display: "grid", gap: 8 }}>
                    {audit.inspectorData.headings.map((h, i) => (
                      <div
                        key={i}
                        className="row"
                        style={{ paddingLeft: (h.level - 1) * 18 }}
                      >
                        <span className="stamp stamp--info" style={{ minWidth: 44 }}>
                          H{h.level}
                        </span>
                        <span>{h.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "links" && unlocked && (
            <div className="card" style={{ overflowX: "auto" }}>
              <div className="sheet-head">
                <span className="label">Sampled live link check</span>
                <span className="mono muted" style={{ fontSize: 12 }}>
                  {audit.inspectorData.totalInternalLinks} internal ·{" "}
                  {audit.inspectorData.totalExternalLinks} external found
                </span>
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Type</th>
                    <th>URL</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.inspectorData.checkedLinks.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="muted">
                        No crawlable HTTP links found on this page.
                      </td>
                    </tr>
                  ) : (
                    audit.inspectorData.checkedLinks.map((l, i) => (
                      <tr key={i}>
                        <td>
                          <span className={`stamp ${l.ok ? "stamp--pass" : "stamp--critical"}`}>
                            {l.status ?? l.error ?? "ERR"}
                          </span>
                        </td>
                        <td className="label">{l.type}</td>
                        <td className="mono" style={{ wordBreak: "break-all" }}>
                          {l.url}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "images" && unlocked && (
            <div className="stack">
              <div className="card">
                <div className="sheet-head">
                  <span className="label">Structured data (JSON-LD)</span>
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    {audit.inspectorData.jsonLdTypes.length} type(s)
                  </span>
                </div>
                <div className="card__body">
                  {audit.inspectorData.jsonLdTypes.length === 0 ? (
                    <p className="muted" style={{ margin: 0 }}>
                      No JSON-LD schema blocks found on this page.
                    </p>
                  ) : (
                    <div className="row" style={{ flexWrap: "wrap" }}>
                      {audit.inspectorData.jsonLdTypes.map((t) => (
                        <span key={t} className="stamp stamp--pass">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="sheet-head">
                  <span className="label">Images missing alt text</span>
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    {audit.inspectorData.missingAltImages.length} of {audit.inspectorData.totalImages}
                  </span>
                </div>
                <div className="card__body">
                  {audit.inspectorData.missingAltImages.length === 0 ? (
                    <p className="muted" style={{ margin: 0 }}>
                      All inspected images include alt attributes.
                    </p>
                  ) : (
                    <ul className="steps-list mono" style={{ fontSize: 13 }}>
                      {audit.inspectorData.missingAltImages.map((src, i) => (
                        <li key={i} style={{ wordBreak: "break-all" }}>
                          {src}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
