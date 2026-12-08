import { notFound } from "next/navigation";
import { EventDetail } from "@/components/event-platform";
import { pageMeta } from "@/lib/metadata";
import { publicEvent } from "@/lib/platform/public";

export const dynamic = "force-dynamic";
type Props = { params:Promise<{slug:string}> };
async function session(params: Props["params"]) {
  const { slug } = await params;
  const event = await publicEvent(slug);
  if (!event || event.kind === "retreat") notFound();
  return event;
}
export async function generateMetadata({ params }:Props) {
  const event = await session(params);
  return pageMeta(event.title,event.subtitle || event.description.slice(0,160),`/classes/${event.slug}`,event.cover_url || "/media/breath.webp");
}
export default async function SessionPage({ params }:Props) {
  const event = await session(params);
  return <div className="wrap"><EventDetail event={event}/></div>;
}
