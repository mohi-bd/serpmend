import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { SEO_GUIDES, getGuideBySlug } from "@/lib/guides";
import { getSession } from "@/lib/auth";

export function generateStaticParams() {
  return SEO_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return { title: "Guide not found" };
  return {
    title: guide.title,
    description: guide.summary,
    alternates: { canonical: `/guides/${guide.slug}` },
    openGraph: {
      type: "article",
      title: guide.title,
      description: guide.summary,
    },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const user = await getSession();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://serpmend.vercel.app";

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.summary,
    dateModified: guide.updatedAt,
    author: {
      "@type": "Person",
      name: "Mohammad Mohiuddin",
      url: "https://github.com/mohiqudraty",
    },
    publisher: {
      "@type": "Organization",
      name: "SerpMend",
      url: appUrl,
    },
    mainEntityOfPage: `${appUrl}/guides/${guide.slug}`,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <Navbar initialUser={user} />

      <main className="container container--narrow" style={{ padding: "48px 24px 96px" }}>
        <div className="row" style={{ marginBottom: 16 }}>
          <Link href="/guides" className="label" style={{ textDecoration: "none" }}>
            ← All guides
          </Link>
          <span className="muted">·</span>
          <span className="stamp stamp--info">{guide.category}</span>
          <span className="label">{guide.readTime}</span>
        </div>

        <h1 className="display" style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
          {guide.title}
        </h1>
        <p className="lead" style={{ marginTop: 14 }}>
          {guide.summary}
        </p>

        <hr className="rule" style={{ margin: "32px 0" }} />

        <section className="stack" style={{ gap: 28, display: "grid" }}>
          <div>
            <p className="label">Why it matters</p>
            <p style={{ marginTop: 8 }}>{guide.whyItMatters}</p>
          </div>

          <div>
            <p className="label">Step-by-step fix</p>
            <ol className="steps-list" style={{ marginTop: 10 }}>
              {guide.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div>
            <p className="label" style={{ marginBottom: 8 }}>
              {guide.codeTitle}
            </p>
            <div className="code">
              <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{guide.codeExample}</pre>
            </div>
          </div>

          <div>
            <p className="label">Common mistakes to avoid</p>
            <ul className="steps-list" style={{ marginTop: 10 }}>
              {guide.commonMistakes.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </div>

          <div className="card">
            <div className="card__body">
              <p className="label">Official references</p>
              <ul className="ref-list" style={{ marginTop: 10 }}>
                {guide.references.map((r) => (
                  <li key={r.url}>
                    <a href={r.url} target="_blank" rel="noopener noreferrer">
                      {r.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="card">
            <div
              className="card__body row"
              style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}
            >
              <div>
                <h2 className="h3">Check if your site passes this automatically</h2>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                  Run 22 live Technical SEO &amp; AIO/GEO checks in 5 seconds — free.
                </p>
              </div>
              <Link href="/" className="btn btn--primary">
                Audit my site →
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
