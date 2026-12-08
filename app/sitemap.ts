import type { MetadataRoute } from "next";
import { experiences, siteUrl } from "@/lib/content";
import { publicDb } from "@/lib/platform/db";
import { eventPath } from "@/lib/platform/format";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = ["/","/about","/experiences",...experiences.map(item => `/experiences/${item.slug}`),"/retreats","/classes",
    "/past-experiences","/testimonials","/journal","/contact","/privacy","/terms","/cancellation"];
  const db = publicDb();
  if (db) {
    const [events, journal] = await Promise.all([
      db.from("events").select("slug,kind").in("state",["published","closed","archived"]).limit(1000),
      db.from("site_content").select("slug").eq("kind","journal").eq("published",true).limit(1000),
    ]);
    if (events.error || journal.error) throw new Error("Sitemap content could not be loaded.");
    paths.push(...events.data.map(eventPath),...journal.data.map(entry => `/journal/${entry.slug}`));
  }
  return paths.map(path => ({ url:new URL(path,siteUrl).href }));
}
