-- =====================================================================
-- SerpMend — PostgreSQL Relational Schema (3NF + JSONB Inspector Data)
-- Run automatically on first connection via src/lib/db.ts (idempotent).
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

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
