import Link from "next/link";
import { Intro } from "@/components/sections";
import { EventCards } from "@/components/event-platform";
import { publicEvents, publicContent } from "@/lib/platform/public";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Past Experiences","Explore the archive of documented classes, workshops and retreats.","/past-experiences");
export const dynamic = "force-dynamic";
export default async function Past({ searchParams }: {searchParams:Promise<{page?:string}>}) {
  const query = await searchParams;
  const page = Math.max(0,Math.min(999,Math.floor(Number(query.page)||1)-1));
  const events = await publicEvents("past",page);
  const [copy] = await publicContent("page","past-experiences");
  return <><Intro eyebrow="The archive" title={copy?.title || "Past experiences"}><p className="whitespace-pre-wrap">{copy?.body || "A record of completed workshops, group sessions and retreats."}</p></Intro>
    <div className="wrap pb-24">{events.length ? <EventCards events={events}/> : <p>Past experiences will appear here after their details are published.</p>}
      <div className="actions">{page>0 && <Link className="text-link" href={`/past-experiences?page=${page}`}>Previous</Link>}
        {events.length===24 && <Link className="text-link" href={`/past-experiences?page=${page+2}`}>Next</Link>}
        <Link className="text-link" href="/retreats">See upcoming retreats</Link></div></div></>;
}

