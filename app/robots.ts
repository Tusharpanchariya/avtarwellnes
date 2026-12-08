import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/content";

export default function robots(): MetadataRoute.Robots {
  return process.env.SITE_INDEXABLE === "true"
    ? { rules: { userAgent: "*", allow: "/", disallow: ["/api/","/admin/","/book/"] }, sitemap: new URL("/sitemap.xml", siteUrl).href }
    : { rules: { userAgent: "*", disallow: "/" } };
}
