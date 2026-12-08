import Link from "next/link";
import { Intro } from "@/components/sections";
import { EventCards } from "@/components/event-platform";
import { publicEvents, publicContent } from "@/lib/platform/public";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Classes and Workshops","Browse classes, workshops and private session availability.","/classes","/media/breath.webp");
export const dynamic = "force-dynamic";
export default async function Classes({ searchParams }: { searchParams:Promise<{ type?:string;page?:string }> }) {
  const { type,page:requested } = await searchParams;
  const page = Math.max(0,Math.min(999,Math.floor(Number(requested)||1)-1));
  const events = await publicEvents("session",page,undefined,type);
  const [copy] = await publicContent("page","classes");
  return <><Intro eyebrow="Practice together" title={copy?.title || "Classes and workshops"}><p className="whitespace-pre-wrap">{copy?.body || "Find an upcoming group practice, workshop or one-to-one appointment."}</p></Intro>
    <section className="wrap pb-24"><nav aria-label="Session types" className="listing-filters">
      {[["","All sessions"],["class","Classes"],["workshop","Workshops"],["private","Private availability"]].map(([key,label]) =>
        <Link className={type === key || (!type && !key) ? "button button-small" : "text-link"} key={label} href={key ? `/classes?type=${key}` : "/classes"}>{label}</Link>)}
    </nav>
    {events.length ? <EventCards events={events}/> : <div className="empty-state"><h2>Upcoming dates</h2><p>Confirmed dates are published here. Contact the studio to discuss a session.</p><Link className="button" href="/contact?interest=Private%20session">Enquire about a session</Link></div>}
    <Pagination page={page} count={events.length} base={type ? `/classes?type=${encodeURIComponent(type)}&` : "/classes?"}/>
    </section></>;
}

function Pagination({page,count,base}:{page:number;count:number;base:string}) {
  return <div className="actions">{page>0 && <Link className="text-link" href={`${base}page=${page}`}>Previous</Link>}
    {count===24 && <Link className="text-link" href={`${base}page=${page+2}`}>Next</Link>}</div>;
}

