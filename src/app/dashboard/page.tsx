import Link from "next/link";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { UrlAuditForm } from "@/components/UrlAuditForm";
import { getSession } from "@/lib/auth";
import { getUserSites, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

function Sparkline({ values }: { values: number[] }) {
  const pts = values.length > 1 ? values : [values[0] ?? 0, values[0] ?? 0];
  const step = 120 / (pts.length - 1);
  const poly = pts
    .map((v, idx) => {
      const x = Math.round(idx * step);
      const y = Math.round(26 - (Math.max(0, Math.min(100, v)) / 100) * 24);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg className="spark" viewBox="0 0 120 28" aria-label={`Score trend: ${pts.join(", ")}`}>
      <polyline fill="none" stroke="currentColor" strokeWidth="1.8" points={poly} />
    </svg>
  );
}

export default async function DashboardPage() {
  const user = await getSession();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const sites = await getUserSites(user.id);
  const dbReady = isDatabaseConfigured();

  return (
    <>
      <Navbar initialUser={user} />
      <main className="container" style={{ padding: "48px 24px 96px" }}>
        <div
          className="row"
          style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}
        >
          <div>
            <p className="label">Dashboard · {user.email}</p>
            <h1 className="h2" style={{ marginTop: 6 }}>
              Your audited sites
            </h1>
          </div>

          <UrlAuditForm compact showSamples={false} buttonLabel="Check" />
        </div>

        {!dbReady && (
          <div className="card" style={{ marginTop: 20 }}>
            <div className="card__body" style={{ padding: "14px 20px", fontSize: 14 }}>
              <span className="stamp stamp--info" style={{ marginRight: 10 }}>
                Local Mode
              </span>
              Running with temporary in-memory storage. Add <code className="mono">DATABASE_URL</code> in{" "}
              <code className="mono">.env.local</code> to persist users and score history in PostgreSQL.
            </div>
          </div>
        )}

        <div className="card" style={{ marginTop: 28, overflowX: "auto" }}>
          {sites.length === 0 ? (
            <div className="card__body" style={{ textAlign: "center", padding: "56px 24px" }}>
              <p className="label">No sites saved yet</p>
              <h2 className="h3" style={{ marginTop: 8 }}>
                Run your first audit above to start tracking health history
              </h2>
              <p className="muted" style={{ marginTop: 8 }}>
                Every URL you inspect while signed in is automatically saved here with trend tracking.
              </p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Score</th>
                  <th>Trend</th>
                  <th>Open issues</th>
                  <th>Last check</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sites.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.domain}</b>
                      <div className="muted mono" style={{ fontSize: 12 }}>
                        {s.normalizedUrl}
                      </div>
                    </td>
                    <td>
                      <span className="mono" style={{ fontSize: 18 }}>
                        {s.latestScore}
                      </span>
                    </td>
                    <td>
                      <Sparkline values={s.history} />
                    </td>
                    <td>
                      {s.criticalCount > 0 ? (
                        <span className="stamp stamp--critical">{s.criticalCount} crit</span>
                      ) : s.warningCount > 0 ? (
                        <span className="stamp stamp--warning">{s.warningCount} warn</span>
                      ) : (
                        <span className="stamp stamp--pass">Clean</span>
                      )}
                    </td>
                    <td className="muted">{new Date(s.lastAuditedAt).toLocaleDateString()}</td>
                    <td>
                      {s.latestSlug && (
                        <Link className="btn btn--outline btn--sm" href={`/report/${s.latestSlug}`}>
                          Open report
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </>
  );
}
