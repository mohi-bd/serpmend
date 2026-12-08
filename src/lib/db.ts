import { Pool } from "pg";
import { ISSUE_TO_GUIDE } from "./guides";
import type { AuditRecord, SiteSummary, UserSession } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __serpmendPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __serpmendSchemaInit: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __serpmendMemAudits: Map<string, AuditRecord> | undefined;
  // eslint-disable-next-line no-var
  var __serpmendMemUsers: Map<string, UserSession & { passwordHash: string }> | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getMemoryStores() {
  if (!global.__serpmendMemAudits) {
    global.__serpmendMemAudits = new Map<string, AuditRecord>();
  }
  if (!global.__serpmendMemUsers) {
    global.__serpmendMemUsers = new Map<string, UserSession & { passwordHash: string }>();
  }
  return {
    audits: global.__serpmendMemAudits,
    users: global.__serpmendMemUsers,
  };
}

export function getPool(): Pool | null {
  if (!isDatabaseConfigured()) return null;
  if (!global.__serpmendPool) {
    const connStr = process.env.DATABASE_URL!;
    const needsSsl =
      connStr.includes("sslmode=require") ||
      connStr.includes("neon.tech") ||
      connStr.includes("supabase.co");
    global.__serpmendPool = new Pool({
      connectionString: connStr,
      max: 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return global.__serpmendPool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sites (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain          VARCHAR(255) NOT NULL,
  normalized_url  TEXT NOT NULL,
  latest_score    INTEGER NOT NULL DEFAULT 0 CHECK (latest_score BETWEEN 0 AND 100),
  last_audited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, domain)
);

CREATE TABLE IF NOT EXISTS audits (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_slug       VARCHAR(32) NOT NULL UNIQUE,
  site_id          UUID REFERENCES sites(id) ON DELETE SET NULL,
  user_id          UUID REFERENCES users(id) ON DELETE SET NULL,
  target_url       TEXT NOT NULL,
  final_url        TEXT NOT NULL,
  domain           VARCHAR(255) NOT NULL,
  health_score     INTEGER NOT NULL CHECK (health_score BETWEEN 0 AND 100),
  http_status      INTEGER NOT NULL,
  redirect_count   INTEGER NOT NULL DEFAULT 0,
  ttfb_ms          INTEGER NOT NULL DEFAULT 0,
  page_size_kb     INTEGER NOT NULL DEFAULT 0,
  is_https         BOOLEAN NOT NULL DEFAULT FALSE,
  critical_count   INTEGER NOT NULL DEFAULT 0,
  warning_count    INTEGER NOT NULL DEFAULT 0,
  passed_count     INTEGER NOT NULL DEFAULT 0,
  category_scores  JSONB NOT NULL DEFAULT '{}'::jsonb,
  inspector_data   JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_issues (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_id        UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
  category        VARCHAR(40) NOT NULL,
  severity        VARCHAR(20) NOT NULL CHECK (severity IN ('critical', 'warning', 'pass', 'info')),
  code            VARCHAR(80) NOT NULL,
  title           VARCHAR(255) NOT NULL,
  details         TEXT NOT NULL DEFAULT '',
  why_it_matters  TEXT NOT NULL DEFAULT '',
  fix_steps       JSONB NOT NULL DEFAULT '[]'::jsonb,
  code_snippet    TEXT NOT NULL DEFAULT '',
  references_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_audits_share_slug ON audits (share_slug);
CREATE INDEX IF NOT EXISTS idx_audits_site_created ON audits (site_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audits_user_created ON audits (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_audit_severity ON audit_issues (audit_id, severity);
CREATE INDEX IF NOT EXISTS idx_sites_user_updated ON sites (user_id, last_audited_at DESC);
`;

export async function ensureSchema(): Promise<Pool | null> {
  const pool = getPool();
  if (!pool) return null;
  if (!global.__serpmendSchemaInit) {
    global.__serpmendSchemaInit = (async () => {
      await pool.query(SCHEMA_SQL);
    })().catch((err) => {
      global.__serpmendSchemaInit = undefined;
      throw err;
    });
  }
  await global.__serpmendSchemaInit;
  return pool;
}

export async function saveAudit(record: AuditRecord, userId?: string | null): Promise<AuditRecord> {
  const pool = await ensureSchema();
  if (!pool) {
    const { audits } = getMemoryStores();
    const stored = { ...record, userId: userId ?? null };
    audits.set(record.shareSlug, stored);
    return stored;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    let siteId: string | null = null;
    if (userId) {
      const siteRes = await client.query<{ id: string }>(
        `INSERT INTO sites (user_id, domain, normalized_url, latest_score, last_audited_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (user_id, domain)
         DO UPDATE SET normalized_url = EXCLUDED.normalized_url,
                       latest_score = EXCLUDED.latest_score,
                       last_audited_at = NOW()
         RETURNING id`,
        [userId, record.domain, record.finalUrl, record.healthScore]
      );
      siteId = siteRes.rows[0]?.id ?? null;
    }

    const auditRes = await client.query<{ id: string; created_at: Date }>(
      `INSERT INTO audits (
        share_slug, site_id, user_id, target_url, final_url, domain,
        health_score, http_status, redirect_count, ttfb_ms, page_size_kb,
        is_https, critical_count, warning_count, passed_count,
        category_scores, inspector_data
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      RETURNING id, created_at`,
      [
        record.shareSlug,
        siteId,
        userId ?? null,
        record.targetUrl,
        record.finalUrl,
        record.domain,
        record.healthScore,
        record.httpStatus,
        record.redirectCount,
        record.ttfbMs,
        record.pageSizeKb,
        record.isHttps,
        record.criticalCount,
        record.warningCount,
        record.passedCount,
        JSON.stringify(record.categoryScores),
        JSON.stringify(record.inspectorData),
      ]
    );

    const auditId = auditRes.rows[0].id;

    for (const issue of record.issues) {
      await client.query(
        `INSERT INTO audit_issues (
          audit_id, category, severity, code, title, details,
          why_it_matters, fix_steps, code_snippet, references_json
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          auditId,
          issue.category,
          issue.severity,
          issue.code,
          issue.title,
          issue.details,
          issue.whyItMatters,
          JSON.stringify(issue.fixSteps),
          issue.codeSnippet,
          JSON.stringify(issue.references),
        ]
      );
    }

    await client.query("COMMIT");

    // Lightweight DB retention hygiene (non-blocking):
    // 1. Delete anonymous guest audits older than 14 days
    // 2. Keep at most the latest 20 audits per saved site
    pool
      .query(`DELETE FROM audits WHERE user_id IS NULL AND created_at < NOW() - INTERVAL '14 days'`)
      .catch(() => {});
    if (siteId) {
      pool
        .query(
          `DELETE FROM audits
           WHERE site_id = $1
             AND id NOT IN (
               SELECT id FROM audits WHERE site_id = $1 ORDER BY created_at DESC LIMIT 20
             )`,
          [siteId]
        )
        .catch(() => {});
    }

    return {
      ...record,
      id: auditId,
      createdAt: auditRes.rows[0].created_at.toISOString(),
      userId: userId ?? null,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function getAuditBySlug(slug: string): Promise<AuditRecord | null> {
  const pool = await ensureSchema();
  if (!pool) {
    return getMemoryStores().audits.get(slug) ?? null;
  }

  const auditRes = await pool.query(
    `SELECT * FROM audits WHERE share_slug = $1 LIMIT 1`,
    [slug]
  );
  if (auditRes.rowCount === 0) return null;
  const row = auditRes.rows[0];

  const issuesRes = await pool.query(
    `SELECT * FROM audit_issues WHERE audit_id = $1`,
    [row.id]
  );

  const severityRank: Record<string, number> = { critical: 0, warning: 1, info: 2, pass: 3 };
  const issues = issuesRes.rows
    .map((i) => ({
      code: i.code,
      category: i.category,
      severity: i.severity,
      title: i.title,
      details: i.details,
      whyItMatters: i.why_it_matters,
      fixSteps: Array.isArray(i.fix_steps) ? i.fix_steps : [],
      codeSnippet: i.code_snippet ?? "",
      references: Array.isArray(i.references_json) ? i.references_json : [],
      guideSlug: ISSUE_TO_GUIDE[i.code],
    }))
    .sort((a, b) => (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9));

  return {
    id: row.id,
    shareSlug: row.share_slug,
    targetUrl: row.target_url,
    finalUrl: row.final_url,
    domain: row.domain,
    healthScore: row.health_score,
    httpStatus: row.http_status,
    redirectCount: row.redirect_count,
    ttfbMs: row.ttfb_ms,
    pageSizeKb: row.page_size_kb,
    isHttps: row.is_https,
    criticalCount: row.critical_count,
    warningCount: row.warning_count,
    passedCount: row.passed_count,
    categoryScores: row.category_scores,
    inspectorData: row.inspector_data,
    issues,
    createdAt: new Date(row.created_at).toISOString(),
    userId: row.user_id,
  };
}

export async function getUserSites(userId: string): Promise<SiteSummary[]> {
  const pool = await ensureSchema();
  if (!pool) {
    const byDomain = new Map<string, AuditRecord[]>();
    for (const a of getMemoryStores().audits.values()) {
      if (a.userId !== userId) continue;
      const list = byDomain.get(a.domain) ?? [];
      list.push(a);
      byDomain.set(a.domain, list);
    }
    const summaries: SiteSummary[] = [];
    for (const [domain, list] of byDomain.entries()) {
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const latest = list[list.length - 1];
      summaries.push({
        id: latest.id,
        domain,
        normalizedUrl: latest.finalUrl,
        latestScore: latest.healthScore,
        latestSlug: latest.shareSlug,
        criticalCount: latest.criticalCount,
        warningCount: latest.warningCount,
        lastAuditedAt: latest.createdAt,
        history: list.slice(-6).map((x) => x.healthScore),
      });
    }
    return summaries.sort((a, b) => b.lastAuditedAt.localeCompare(a.lastAuditedAt));
  }

  const sitesRes = await pool.query(
    `SELECT s.id, s.domain, s.normalized_url, s.latest_score, s.last_audited_at,
            (SELECT share_slug FROM audits WHERE site_id = s.id ORDER BY created_at DESC LIMIT 1) AS latest_slug,
            (SELECT critical_count FROM audits WHERE site_id = s.id ORDER BY created_at DESC LIMIT 1) AS critical_count,
            (SELECT warning_count FROM audits WHERE site_id = s.id ORDER BY created_at DESC LIMIT 1) AS warning_count,
            (SELECT ARRAY(SELECT health_score FROM (SELECT health_score, created_at FROM audits WHERE site_id = s.id ORDER BY created_at DESC LIMIT 6) sub ORDER BY created_at ASC)) AS history
     FROM sites s
     WHERE s.user_id = $1
     ORDER BY s.last_audited_at DESC`,
    [userId]
  );

  return sitesRes.rows.map((r) => ({
    id: r.id,
    domain: r.domain,
    normalizedUrl: r.normalized_url,
    latestScore: r.latest_score,
    latestSlug: r.latest_slug ?? "",
    criticalCount: r.critical_count ?? 0,
    warningCount: r.warning_count ?? 0,
    lastAuditedAt: new Date(r.last_audited_at).toISOString(),
    history: Array.isArray(r.history) && r.history.length > 0 ? r.history : [r.latest_score],
  }));
}
