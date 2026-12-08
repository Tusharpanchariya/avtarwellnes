import Link from "next/link";
import { Intro } from "@/components/sections";
import { EventCards,EventImage } from "@/components/event-platform";
import { publicEvents, publicContent } from "@/lib/platform/public";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Retreats","Explore international retreats centred on sound, movement and meditation.","/retreats","/media/retreat.webp");
export const dynamic = "force-dynamic";

export default async function Retreats({ searchParams }: { searchParams:Promise<{destination?:string;category?:string;page?:string}> }) {
  const { destination,category,page:requested } = await searchParams;
  const page = Math.max(0,Math.min(999,Math.floor(Number(requested)||1)-1));
  const [events,first] = await Promise.all([publicEvents("retreat",page,{destination,category}),destination || category || page ? publicEvents("retreat") : Promise.resolve(null)]);
  const categories = new Set([...(first ?? events).map(event => event.category),category].filter(Boolean));
  const destinations = new Set([...(first ?? events).map(event => event.destination),destination].filter(Boolean));
  const query = new URLSearchParams();
  if (destination) query.set("destination",destination);
  if (category) query.set("category",category);
  const pageUrl = (index:number) => `/retreats?${new URLSearchParams({ ...Object.fromEntries(query),page:String(index+1) })}`;
  const [copy] = await publicContent("page","retreats");
  return <><Intro eyebrow="International retreats" title={copy?.title || "Time away to practice."}><p className="whitespace-pre-wrap">{copy?.body || "Step away from daily commitments and spend time with sound, meditation and gentle movement."}</p></Intro>
    <section className="wrap pb-24">
      {Boolean(categories.size || destinations.size) && <form action="/retreats" className="listing-filters">
        <label>Destination<select name="destination" defaultValue={destination ?? ""}><option value="">All destinations</option>{[...destinations].sort().map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Retreat type<select name="category" defaultValue={category ?? ""}><option value="">All types</option>{[...categories].sort().map(item => <option key={item}>{item}</option>)}</select></label>
        <button className="button button-small">Apply filters</button><Link className="text-link" href="/retreats">Clear filters</Link>
      </form>}
      {events.length>0 ? <><h2>Upcoming retreats</h2><EventCards events={events}/></> : <div className="split">
        <EventImage src="/media/retreat.webp" alt="Editorial landscape of mist over forested mountains"/>
        <div className="prose"><h2>{destination || category ? "No matching retreats" : "Upcoming retreats"}</h2>
          <p>{destination || category ? "Try another destination or practice type." : "Destinations and dates will appear when confirmed."}</p>
          <Link className="button" href="/contact?interest=Retreat">Make a retreat enquiry</Link></div></div>}
      <div className="actions">{page>0 && <Link className="text-link" href={pageUrl(page-1)}>Previous</Link>}
        {events.length===24 && <Link className="text-link" href={pageUrl(page+1)}>Next</Link>}
        <Link className="text-link" href="/past-experiences">See past experiences</Link></div>
    </section></>;
}

