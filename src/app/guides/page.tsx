import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { SEO_GUIDES } from "@/lib/guides";
import { getSession } from "@/lib/auth";

export const metadata = {
  title: "Technical SEO & AIO/GEO Fix Guides",
  description:
    "Plain-English tutorials with copy-ready code and official Google Search Central references for fixing technical SEO, Core Web Vitals, and AI search readiness (AIO/GEO).",
  alternates: { canonical: "/guides" },
};

export default async function GuidesIndexPage() {
  const user = await getSession();

  return (
    <>
      <Navbar initialUser={user} />
      <main className="container container--narrow" style={{ padding: "56px 24px 96px" }}>
        <p className="label">Fix guides &amp; tutorials</p>
        <h1 className="display" style={{ fontSize: "clamp(2.2rem, 4vw, 3.2rem)", marginTop: 10 }}>
          Technical SEO &amp; AIO/GEO Guides
        </h1>
        <p className="lead" style={{ marginTop: 14 }}>
          Every issue SerpMend flags has a step-by-step guide here — with real Next.js/HTML code
          fixes and official references.
        </p>

        <div className="stack" style={{ marginTop: 36, display: "grid", gap: 18 }}>
          {SEO_GUIDES.map((g) => (
            <article className="card" key={g.slug}>
              <div className="card__body">
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                  <span className="stamp stamp--info">{g.category}</span>
                  <span className="label">{g.readTime}</span>
                </div>
                <h2 className="h3" style={{ marginTop: 12, fontSize: "var(--text-xl)" }}>
                  <Link
                    href={`/guides/${g.slug}`}
                    style={{ color: "var(--color-text)", textDecoration: "none" }}
                  >
                    {g.title}
                  </Link>
                </h2>
                <p className="muted" style={{ margin: "8px 0 16px" }}>
                  {g.summary}
                </p>
                <Link href={`/guides/${g.slug}`} className="btn btn--outline btn--sm">
                  Read guide →
                </Link>
              </div>
            </article>
          ))}
        </div>

        <div style={{ marginTop: 44 }}>
          <Link href="/" className="btn btn--primary btn--lg">
            Run a free 22-point audit on your site
          </Link>
        </div>
      </main>
    </>
  );
}
