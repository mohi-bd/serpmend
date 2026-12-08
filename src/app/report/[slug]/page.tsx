import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { ReportClient } from "@/components/ReportClient";
import { getAuditBySlug } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [audit, session] = await Promise.all([getAuditBySlug(slug), getSession()]);

  if (!audit) {
    return (
      <>
        <Navbar initialUser={session} />
        <main className="container auth-wrap">
          <div className="card auth-card">
            <div className="card__body" style={{ textAlign: "center", padding: 36 }}>
              <p className="label">404 · Not found</p>
              <h1 className="h2" style={{ fontSize: "var(--text-2xl)", marginTop: 8 }}>
                Report not found
              </h1>
              <p className="muted" style={{ margin: "10px 0 24px" }}>
                This inspection sheet may have expired or the link is incorrect.
              </p>
              <Link href="/" className="btn btn--primary">
                Run a fresh check
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const unlocked = Boolean(session);
  const lockedCount = unlocked ? 0 : Math.max(0, audit.issues.length - 4);
  const visibleAudit = unlocked
    ? audit
    : {
        ...audit,
        issues: audit.issues.slice(0, 4).map((i) => ({
          ...i,
          fixSteps: [],
          codeSnippet: "",
          references: [],
        })),
      };

  return (
    <>
      <Navbar initialUser={session} />
      <ReportClient audit={visibleAudit} unlocked={unlocked} lockedCount={lockedCount} />
    </>
  );
}
