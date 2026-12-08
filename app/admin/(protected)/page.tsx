import Link from "next/link";
import { adminDb } from "@/lib/platform/db";
import { money } from "@/lib/platform/format";

export default async function Overview() {
  const db = await adminDb();
  const now = new Date().toISOString();
  const [bookings, classes, retreats, people, enquiries, pending, recent] = await Promise.all([
    db.from("bookings").select("id",{ count:"exact",head:true }),
    db.from("events").select("id",{ count:"exact",head:true }).neq("kind","retreat").eq("state","published").gte("starts_at",now),
    db.from("events").select("id",{ count:"exact",head:true }).eq("kind","retreat").eq("state","published").gte("starts_at",now),
    db.from("profiles").select("id",{ count:"exact",head:true }),
    db.from("enquiries").select("id",{ count:"exact",head:true }).eq("status","new"),
    db.from("booking_balances").select("id",{ count:"exact",head:true }).gt("balance",0).in("state",["pending","confirmed"]),
    db.from("bookings").select("id,state,total,currency,events(title),profiles(name)").order("created_at",{ ascending:false }).limit(8),
  ]);
  const metrics = [[bookings,"Total bookings"],[classes,"Upcoming classes"],[retreats,"Upcoming retreats"],
    [people,"Registered participants"],[enquiries,"New enquiries"],[pending,"Pending payments"]] as const;
  const entries = recent.data as unknown as { id:string;state:string;total:number;currency:string;events:{title:string};profiles:{name:string} }[] | null;
  return <><h1>Overview</h1><div className="admin-metrics">{metrics.map(([result,label]) =>
    <div key={label}><strong>{result.error ? "Unavailable" : result.count ?? 0}</strong><span>{label}</span></div>)}</div>
    <section className="admin-panel"><h2>Recent booking activity</h2>{recent.error ? <p>Booking activity could not be loaded.</p> : entries?.length ?
      <ul className="admin-list">{entries.map(entry => <li key={entry.id}><Link className="text-link" href={`/admin/bookings?id=${entry.id}`}>{entry.events.title} · {entry.profiles.name}</Link><span>{entry.state} · {money(entry.total,entry.currency)}</span></li>)}</ul>
      : <p>No bookings yet.</p>}</section></>;
}
