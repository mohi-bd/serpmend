import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://serpmend.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "SerpMend — Free Technical SEO & Web Health Auditor",
    template: "%s | SerpMend",
  },
  description:
    "Audit any website's technical SEO, meta tags, headings, robots.txt, sitemap, and broken links in 5 seconds — with step-by-step fixes, copy-ready code, and official Google references.",
  keywords: [
    "free technical SEO audit",
    "website SEO checker",
    "meta tag analyzer",
    "broken link checker",
    "robots.txt checker",
    "sitemap validator",
    "Core Web Vitals TTFB",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: appUrl,
    siteName: "SerpMend",
    title: "SerpMend — Find what's hurting your rankings. Then mend it.",
    description:
      "Instant 18-point technical SEO inspection with plain-English fixes, copy-ready code, and Google Search Central references.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SerpMend — Free Technical SEO & Web Health Auditor",
    description:
      "Run an instant 18-point technical SEO check on any URL with copy-ready fixes and official Google references.",
  },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION }
    : undefined,
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "SerpMend",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: appUrl,
  description:
    "Free real-time technical SEO and web health auditor providing actionable code fixes and Google Search Central references.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  author: {
    "@type": "Person",
    name: "Mohammad Mohiuddin",
    url: "https://github.com/mohiqudraty",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('serpmend_theme');if(t==='dark')document.documentElement.dataset.theme='dark';}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
