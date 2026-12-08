import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL || "https://serpmend.vercel.app";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/checklist"],
        disallow: ["/api/", "/dashboard", "/login", "/register"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
