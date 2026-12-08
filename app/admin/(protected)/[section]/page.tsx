import { notFound } from "next/navigation";
import Link from "next/link";
import { adminSections } from "@/lib/platform/admin-nav";
import { adminDb } from "@/lib/platform/db";
import type { WellnessEvent } from "@/lib/platform/public";
import { EventDetail } from "@/components/event-platform";
import { BookingManager, EventManager, OperationsBoard } from "../boards";

type Props = { params:Promise<{section:string}>;searchParams:Promise<Record<string,string|string[]|undefined>> };
export default async function AdminSection({ params,searchParams }:Props) {
  const { section } = await params;
  const definition = adminSections.find(([key]) => key === section);
  if (!definition) notFound();
  const db = await adminDb();
  if (section === "settings" && !(await db.rpc("is_owner")).data) notFound();
  const query = Object.fromEntries(Object.entries(await searchParams).map(([key,value]) => [key,typeof value === "string" ? value : undefined]));
  const { id,state,q,event,notice,error,checkout,preview } = query;
  const parsed = Number(query.page) || 1;
  const page = Number.isSafeInteger(parsed) ? Math.max(0,Math.min(999,parsed-1)) : 0;
  if (preview && id && ["retreats","sessions"].includes(section)) {
    const { data } = await db.from("events").select("*,retreat_packages(*),retreat_days(*)").eq("id",id).maybeSingle();
    if (!data) notFound();
    return <><p className="admin-notice">Administrator preview</p><Link className="text-link" href={`/admin/${section}?id=${id}`}>Back to editing</Link><EventDetail event={data as WellnessEvent} preview/></>;
  }
  let checkoutLink: string | undefined;
  if (checkout) {
    try {
      const url = new URL(checkout);
      if (url.protocol === "https:" && url.hostname === "checkout.stripe.com") checkoutLink = url.href;
    } catch { /* Do not render a malformed checkout URL. */ }
  }
  return <><h1>{definition[1]}</h1>{notice && <p role="status" className="admin-notice">{notice}</p>}
    {error && <p role="alert" className="admin-notice admin-error">{error}</p>}
    {checkoutLink && <p><a className="text-link" href={checkoutLink}>Open or copy the private Stripe payment link</a></p>}
    {section === "retreats" || section === "sessions" ? <EventManager db={db} section={section} id={id} page={page} month={query.month}/> :
      section === "bookings" || section === "payments" ? <BookingManager db={db} section={section} id={id} state={state} q={q} event={event} page={page}/> :
      <OperationsBoard db={db} section={section} id={id} page={page}/>}
  </>;
}
