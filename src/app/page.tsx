import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { UrlAuditForm } from "@/components/UrlAuditForm";
import { getSession } from "@/lib/auth";

export default async function HomePage() {
  const user = await getSession();

  return (
    <>
      <Navbar initialUser={user} />

      <main>
        <section className="hero">
          <div className="container hero__grid">
            <div>
              <p className="label">Free technical SEO + AIO/GEO checker</p>
              <h1 className="display" style={{ marginTop: 12 }}>
                Find what&apos;s hurting your rankings. Then <em>mend</em> it.
              </h1>
              <p className="lead" style={{ marginTop: 20 }}>
                Paste any URL. In about five seconds you get a health score across 22 real
                Technical SEO &amp; AI Search (AIO/GEO) checks — with plain-English fixes,
                copy-ready code, and step-by-step guides.
              </p>

              <UrlAuditForm />
            </div>

            <div className="card" aria-label="Sample inspection sheet">
              <div className="sheet-head">
                <span className="label">Inspection sheet</span>
                <span className="mono muted" style={{ fontSize: 12 }}>
                  pristren.com · 0.41s
                </span>
              </div>
              <div className="card__body">
                <div
                  className="row"
                  style={{ alignItems: "flex-end", justifyContent: "space-between" }}
                >
                  <div className="score">
                    94<small> / 100</small>
                  </div>
                  <span className="stamp stamp--pass">Healthy</span>
                </div>
                <div className="ruler" style={{ marginTop: 16 }}>
                  <div className="ruler__fill" style={{ width: "94%" }} />
                </div>
              </div>
              <div className="issue">
                <div className="issue__head" style={{ cursor: "default" }}>
                  <span className="stamp stamp--warning">Warn</span>
                  <span className="issue__title">Meta description is 172 characters</span>
                  <span />
                  <span />
                </div>
              </div>
              <div className="issue">
                <div className="issue__head" style={{ cursor: "default" }}>
                  <span className="stamp stamp--warning">Warn</span>
                  <span className="issue__title">2 images missing alt text</span>
                  <span />
                  <span />
                </div>
              </div>
              <div className="issue">
                <div className="issue__head" style={{ cursor: "default" }}>
                  <span className="stamp stamp--pass">Pass</span>
                  <span className="issue__title">Canonical tag points to itself</span>
                  <span />
                  <span />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="how-it-works">
          <div className="container">
            <div className="section__head">
              <p className="label">How it works</p>
              <h2 className="h2">Three steps. No jargon.</h2>
            </div>
            <div className="steps">
              <div>
                <div className="num">01</div>
                <h3 className="h3" style={{ marginTop: 12 }}>
                  Check
                </h3>
                <p className="muted">
                  We fetch your page like Googlebot and AI crawlers do, running 22 real checks on
                  live HTML, headers, robots.txt, sitemap.xml, llms.txt, and links.
                </p>
              </div>
              <div>
                <div className="num">02</div>
                <h3 className="h3" style={{ marginTop: 12 }}>
                  Understand
                </h3>
                <p className="muted">
                  Each check is stamped Critical, Warn, or Pass — with one clear sentence on why
                  it affects search visibility or speed.
                </p>
              </div>
              <div>
                <div className="num">03</div>
                <h3 className="h3" style={{ marginTop: 12 }}>
                  Mend
                </h3>
                <p className="muted">
                  Follow the step-by-step fix, copy the code snippet, verify against Google Search
                  Central docs, and re-check to watch your score climb.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section__head">
              <p className="label">What we check</p>
              <h2 className="h2">22 real checks across SEO &amp; AI Search.</h2>
            </div>
            <div className="check-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
              <div>
                <p className="label">01 · Crawl &amp; server</p>
                <ul>
                  <li>HTTPS &amp; protocol</li>
                  <li>HTTP status code</li>
                  <li>Redirect chain hops</li>
                  <li>Response time (TTFB)</li>
                  <li>robots.txt &amp; sitemap</li>
                  <li>noindex directives</li>
                </ul>
              </div>
              <div>
                <p className="label">02 · Meta &amp; social</p>
                <ul>
                  <li>Title length (30–60)</li>
                  <li>Meta description</li>
                  <li>Canonical tag</li>
                  <li>Mobile viewport</li>
                  <li>Open Graph tags</li>
                  <li>HTML lang attribute</li>
                </ul>
              </div>
              <div>
                <p className="label">03 · Content</p>
                <ul>
                  <li>Single clear H1</li>
                  <li>Heading hierarchy</li>
                  <li>Image alt text</li>
                  <li>JSON-LD schema</li>
                </ul>
              </div>
              <div>
                <p className="label">04 · Links &amp; security</p>
                <ul>
                  <li>Live broken links</li>
                  <li>HSTS &amp; headers</li>
                  <li>CSR SPA detection</li>
                </ul>
              </div>
              <div>
                <p className="label">05 · AI Search (AIO/GEO)</p>
                <ul>
                  <li>/llms.txt discovery</li>
                  <li>GPTBot &amp; ClaudeBot</li>
                  <li>PerplexityBot access</li>
                  <li>SSR AI readability</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <span>
            serpmend — built by{" "}
            <a href="https://github.com/mohiqudraty" target="_blank" rel="noopener noreferrer">
              Mohammad Mohiuddin
            </a>
          </span>
          <div className="row" style={{ gap: 20 }}>
            <Link href="/guides">Fix Guides</Link>
            <Link href="/checklist">Checklist</Link>
            <a href="https://github.com/mohiqudraty" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
