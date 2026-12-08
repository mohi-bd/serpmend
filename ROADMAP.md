# SerpMend — Product Goal, Design System & Step-by-Step Build Roadmap

> **Brand Name:** **SerpMend** *(SERP + Mend — "Find what's hurting your rankings. Then mend it.")*  
> **Why SerpMend?** `SitePulse` নামে ইতিমধ্যেই একাধিক ওয়েবসাইট, ক্রোম এক্সটেনশন ও অ্যান্ড্রয়েড অ্যাপ আছে। রিসার্চ করে দেখা গেছে **`SerpMend`** নামে কোনো SEO টুল নেই এবং `.com`, `.io`, `.app`, `.dev`, ও `serpmend.vercel.app` সবই অ্যাভেইলেবল!  
> **Folder:** `d:\MoHi\Professional Branding\serpmend\` *(রেডি হয়ে গেলে এখান থেকেই আলাদা GitHub রিপো তৈরি করে পুশ করবেন।)*

---

## 1. আমাদের প্রোডাক্ট গোল (Product Goal)
এমন একটি ফ্রি, দ্রুত ও ১০০% রিয়েল **Technical SEO & Web Health Auditor** তৈরি করা যা:
1. **লগইন ছাড়াই** ৫ সেকেন্ডে যেকোনো URL-এর ১৮টি আসল টেকনিক্যাল চেক করে **0–100 Health Score**, Google SERP Preview ও টপ ৪টি সমস্যা দেখায়।
2. **ফ্রি ইমেইল অ্যাকাউন্টে (Freemium Gate)** বাকি সব সমস্যা, **Step-by-Step সমাধান**, **Copy-Ready Code Fix**, **Google Search Central / MDN রেফারেন্স**, **Markdown Export**, এবং **Saved Sites History Dashboard** আনলক করে—ফলে অর্গানিকভাবে ইমেইল কালেকশন হয়।
3. **নিজেই ১০০/১০০ SEO-অপ্টিমাইজড (Next.js App Router)**—যাতে Vercel ফ্রি ডোমেইনেই সরাসরি **Google Search Console**-এ ইনডেক্স করে অর্গানিক ট্রাফিক আনা যায়।

---

## 2. ইউনিক ডিজাইন সিস্টেম (Zero AI Slop — "Inspection Sheet" Aesthetic)
সাধারণ AI ওয়েবসাইটের পার্পল গ্রেডিয়েন্ট, নিওন গ্লো আর গ্লাসমরফিজম বাদ দিয়ে **Editorial Inspection Sheet** স্টাইল নেওয়া হয়েছে (Linear, Stripe Docs, Plausible ও প্রিন্ট ইন্সপেকশন শীট থেকে অনুপ্রাণিত):
- **Single Source of Truth:** [design/tokens.css](file:///d:/MoHi/Professional%20Branding/serpmend/design/tokens.css) — সব কালার, ফন্ট, স্পেসিং, বর্ডার ও বাটন টোকেন এখানে। **এক জায়গায় বদলালেই পুরো অ্যাপ (Light + Dark উভয় মোড) বদলে যাবে!**
- **Reusable Components:** [design/components.css](file:///d:/MoHi/Professional%20Branding/serpmend/design/components.css) — বাটন (`btn--primary`, `btn--ink`, `btn--outline`, `btn--ghost`), Severity Stamps (`Critical / Warn / Pass`), Score Ruler, Issue Row, Code Block, Locked Gate।
- **Clickable Prototype:** [prototype/index.html](file:///d:/MoHi/Professional%20Branding/serpmend/prototype/index.html) — ব্রাউজারে ওপেন করে ৫টি স্ক্রিনই (**Home → Report Guest → Sign In → Report Unlocked → Dashboard**) এবং **Light/Dark মোড** ক্লিক করে টেস্ট করতে পারবেন!

---

## 3. ধাপে ধাপে ডেভেলপমেন্ট রোডম্যাপ (Step-by-Step Build Plan)

কোড শুরু করার পর যেন বারবার আর্কিটেকচার বদলাতে না হয়, তাই আমরা ঠিক এই ৬ ধাপে এগোবো:

### Step 1: Prototype & Brand Approval *(এখন আমরা এখানে)*
- [prototype/index.html](file:///d:/MoHi/Professional%20Branding/serpmend/prototype/index.html) ব্রাউজারে খুলে ডিজাইন, ফ্লো, লাইট/ডার্ক থিম এবং `SerpMend` নামটি কনফার্ম করুন।

### Step 2: Next.js (App Router) + Design System Setup
- `serpmend/` ফোল্ডারে **Next.js (App Router + TypeScript strict)** ইনিশিয়ালাইজ করা।
- `design/tokens.css` ও `design/components.css` সরাসরি Next.js `globals.css`-এ যুক্ত করা যাতে প্রোটোটাইপ আর আসল অ্যাপের ডিজাইন ১০০% হুবহু এক হয়।
- `src/app/sitemap.ts`, `src/app/robots.ts`, `JSON-LD SoftwareApplication` Schema ও Google Search Console verification metadata সেটআপ।

### Step 3: PostgreSQL Database Schema & Auth Layer
- `pg.Pool` দিয়ে কানেকশন (`src/lib/db.ts`) ও `sql/schema.sql` (`users`, `sites`, `audits`, `audit_issues` + Proper Indexes)।
- `bcryptjs` + `jose` JWT (`HttpOnly` secure cookies) + `zod` validation দিয়ে `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`।

### Step 4: Real 18-Check Technical SEO Engine (`/api/audits`)
- **SSRF Protection:** `localhost` ও প্রাইভেট IP ব্লক।
- **Live Fetch + Cheerio DOM Parser:** HTTP Status, Redirects, TTFB, HTTPS, `robots.txt`, `sitemap.xml`, `noindex`, `<title>`, `<meta description>`, Canonical, Viewport, OpenGraph, `html lang`, Single H1, Heading order, Image `alt`, JSON-LD, Top-12 live link `404` checker, Security headers।
- **Honest Edge Cases:** CSR SPA detect ও WAF `403` honest message (কখনো ফেইক স্কোর নয়)।
- **Fix Knowledge Base (`src/lib/fix-guides.ts`):** প্রতিটি ইস্যুর জন্য *Why it matters*, *Step-by-step fix*, *Copy-ready code snippet* এবং *Official Google Search Central / MDN link*।

### Step 5: Complete UI Integration (5 Pages + Checklist Page)
- `/` (Landing + Instant Live Audit)
- `/report/[slug]` (Guest Preview + Freemium Email Gate → Full Unlocked Report + Copy Share Link + Markdown Export)
- `/dashboard` (Saved Sites Table + Score Trend Sparkline + Re-run Audit)
- `/login` & `/register`
- `/checklist` (Public Google-indexable Technical SEO Reference Page)

### Step 6: Verification, Free Deployment & Branding Integration
- `npm run build` + এন্ড-টু-এন্ড লাইভ অডিট টেস্ট (`pristren.com`, `vercel.com`, `example.com`)।
- **Neon PostgreSQL (Free)** + **Vercel (Free)** ডিপ্লয়মেন্ট।
- **Google Search Console**-এ ভেরিফাই করে `sitemap.xml` সাবমিট।
- প্রফেশনাল `README.md` লিখে GitHub-এ Pin + LinkedIn Featured + ৫০ দিনের চ্যালেঞ্জের লঞ্চ পোস্ট!

---

## 4. কাজ শুরু করার আগে আপনার কাছ থেকে যা যা লাগবে (Needs List)

**এখনই কিছু লাগবে না** — শুরুতে শুধু ৩টি সিদ্ধান্ত/জিনিস জানালেই হবে:

| আইটেম | কখন লাগবে? | আপনার করণীয় |
| :--- | :---: | :--- |
| **১. নাম ও ডিজাইন কনফার্মেশন** | **এখনই (Step 1)** | `SerpMend` নাম আর [prototype/index.html](file:///d:/MoHi/Professional%20Branding/serpmend/prototype/index.html) ডিজাইন পছন্দ হয়েছে কি না জানান (কোনো কালার/লেআউট বদলাতে চাইলে এখনই বলুন)। |
| **২. Free PostgreSQL `DATABASE_URL`** | **Step 3-এ** | [neon.tech](https://neon.tech) (বা Supabase) থেকে ১ মিনিটে একটি ফ্রি প্রজেক্ট খুলে `DATABASE_URL` নেবেন (পরে `.env.local`-এ বসাবেন; আমার কাছে শেয়ার করার দরকার নেই)। |
| **৩. Vercel Account + নতুন GitHub Repo** | **Step 6 (Deploy)-এ** | অ্যাপ রেডি হয়ে গেলে আপনি নিজেই নতুন `serpmend` GitHub রিপোতে পুশ করে Vercel-এ কানেক্ট করবেন। |
| **৪. (Optional) Google Search Console Meta Tag** | **Step 6-এ** | লাইভ হওয়ার পর GSC-র ভেরিফিকেশন কোড `.env`-এ বসালেই গুগলে ইনডেক্স শুরু হবে। |
