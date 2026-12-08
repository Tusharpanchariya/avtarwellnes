import { Intro } from "@/components/sections";
import { Reviews } from "@/components/event-platform";
import { publicTestimonials, publicContent } from "@/lib/platform/public";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Testimonials","Read approved reflections from verified participants.","/testimonials");
export const dynamic = "force-dynamic";
export default async function Testimonials() {
  const reviews = await publicTestimonials();
  const [copy] = await publicContent("page","testimonials");
  return <><Intro eyebrow="Student reflections" title={copy?.title || "Words from practice"}><p className="whitespace-pre-wrap">{copy?.body || "Reflections shared with permission by people who took part."}</p></Intro>
    <section className="wrap pb-24"><Reviews reviews={reviews}/></section></>;
}

