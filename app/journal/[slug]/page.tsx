import { notFound } from "next/navigation";
import { Intro } from "@/components/sections";
import { EventImage } from "@/components/event-platform";
import { pageMeta } from "@/lib/metadata";
import { publicContent } from "@/lib/platform/public";

export const dynamic = "force-dynamic";
type Props = { params:Promise<{slug:string}> };
async function post(params:Props["params"]) {
  const { slug } = await params;
  const [entry] = await publicContent("journal",slug);
  if (!entry) notFound();
  return entry;
}
export async function generateMetadata({params}:Props) {
  const entry = await post(params);
  return pageMeta(entry.title,entry.body.slice(0,160),`/journal/${entry.slug}`,entry.photo_url || "/media/breath.webp");
}
export default async function Entry({params}:Props) {
  const entry = await post(params);
  return <><Intro eyebrow="Journal" title={entry.title}/><article className="wrap prose pb-24">{entry.photo_url && <EventImage src={entry.photo_url} alt="" priority/>}
    <div className="whitespace-pre-wrap mt-8">{entry.body}</div></article></>;
}
