import { notFound } from "next/navigation";
import { EventDetail } from "@/components/event-platform";
import { pageMeta } from "@/lib/metadata";
import { publicEvent } from "@/lib/platform/public";

export const dynamic = "force-dynamic";
type Props = { params:Promise<{slug:string}> };
async function retreat(params: Props["params"]) {
  const { slug } = await params;
  const event = await publicEvent(slug);
  if (!event || event.kind !== "retreat") notFound();
  return event;
}
export async function generateMetadata({ params }:Props) {
  const event = await retreat(params);
  return pageMeta(event.title,event.subtitle || event.description.slice(0,160),`/retreats/${event.slug}`,event.cover_url || "/media/retreat.webp");
}
export default async function RetreatPage({ params }:Props) {
  return <div className="wrap"><EventDetail event={await retreat(params)}/></div>;
}
