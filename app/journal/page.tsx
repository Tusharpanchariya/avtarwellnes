import Link from "next/link";
import { Intro } from "@/components/sections";
import { EventImage } from "@/components/event-platform";
import { publicContent } from "@/lib/platform/public";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Journal","Notes from the studio on sound, breath and meditation.","/journal");
export const dynamic = "force-dynamic";
export default async function Journal() {
  const posts = await publicContent("journal");
  const [copy] = await publicContent("page","journal");
  return <><Intro eyebrow="Notes from practice" title={copy?.title || "Journal"}><p className="whitespace-pre-wrap">{copy?.body || "Reflections on sound, breath and bringing meditation into daily life."}</p></Intro>
    <section className="wrap pb-24">{posts.length ? <div className="listing-grid">{posts.map(post => <article className="event-card" key={post.slug}>
      {post.photo_url && <EventImage src={post.photo_url} alt=""/>}<div><h3>{post.title}</h3><p>{post.body.slice(0,175)}{post.body.length>175 ? "…" : ""}</p>
        <Link className="text-link" href={`/journal/${post.slug}`}>Read {post.title}</Link></div></article>)}</div> :
      <p>Journal entries will appear as they are published.</p>}</section></>;
}

