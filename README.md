# SerpMend — Technical SEO & Web Health Auditor

**SerpMend** is a full-stack technical SEO and web health inspection tool built with **Next.js (App Router), TypeScript, PostgreSQL (`pg`), Cheerio, Zod, and HttpOnly JWT Auth**.

Paste any public URL to run **22 live technical checks** across Crawl & Server, Meta & Social, Content Structure, Links & Security, and **AI Search Readiness (AIO / GEO)** — with plain-English fix steps, copy-ready code snippets, internal `/guides` tutorials, and official **Google Search Central**, **web.dev**, and **MDN** documentation links.

---

## Core Features

- **Real-Time 22-Point SEO + AIO/GEO Audit Engine:** Inspects live HTTP status, redirect chains, TTFB, HTTPS, `robots.txt`, `sitemap.xml`, `noindex`, title/meta length, canonical, viewport, Open Graph, `html lang`, H1 & heading hierarchy, image `alt` coverage, `JSON-LD` schema, top-10 live link health (`4xx/5xx`), security headers, `/llms.txt`, AI bot rules (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`), and SSR AI content readability.
- **Built-In `/guides` Tutorial Hub:** Every flagged issue links directly to a dedicated SerpMend fix guide (`/guides/[slug]`) with `Article` JSON-LD, copyable code, and official references — auto-indexed in `/sitemap.xml`.
- **Security & PostgreSQL Retention Hygiene:** Built-in SSRF protection (blocks `localhost` & private IPs), IP rate limiting (`429 Retry-After`), honest WAF `403` & CSR SPA detection, 14-day TTL auto-cleanup for anonymous guest audits, and a 20-snapshot rolling history cap per saved site.
- **Freemium Unlock & PostgreSQL History:** Guests run instant audits with zero friction (score, Google SERP preview, top 4 findings). Creating a free email account unlocks full fix guides, deep DOM inspector tabs, Markdown checklist export, and historical score tracking in PostgreSQL.
- **Tokenized Editorial Design System:** Centralized CSS tokens (`design/tokens.css` & `design/components.css`) supporting Light and Dark themes from a single source of truth.
- **Built-In SEO:** Server-rendered pages, `sitemap.ts`, `robots.ts`, `SoftwareApplication` JSON-LD, and Google Search Console meta verification support.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`)
- **Database:** PostgreSQL (`pg` connection pool + normalized 3NF schema in `sql/schema.sql`)
- **Parsing & Validation:** Cheerio, Zod
- **Authentication:** `bcryptjs` + `jose` (HS256 JWT in `HttpOnly` cookies)

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and set your PostgreSQL `DATABASE_URL` (e.g., free Neon.tech Postgres) and `JWT_SECRET`:
   ```env
   DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
   JWT_SECRET=your-32-char-random-secret
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_GSC_VERIFICATION=
   ```
   > Tables (`users`, `sites`, `audits`, `audit_issues`) and indexes are initialized automatically on first database query. Without `DATABASE_URL`, the app runs in local preview mode with in-memory storage.

3. **Run the development server**
   ```bash
   npm run dev
   ```

---

## Free Deployment (Vercel + Neon PostgreSQL)

1. Create a free PostgreSQL database at [neon.tech](https://neon.tech) and copy the connection string.
2. Push this repository to GitHub and import it on [vercel.com](https://vercel.com).
3. Add `DATABASE_URL`, `JWT_SECRET`, and `NEXT_PUBLIC_APP_URL` in Vercel Environment Variables and deploy.
4. Verify your deployed `.vercel.app` URL in **Google Search Console** via `NEXT_PUBLIC_GSC_VERIFICATION` and submit `/sitemap.xml`.
