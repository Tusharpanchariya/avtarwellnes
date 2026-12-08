import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { Intro } from "@/components/sections";
import { RegistrationForm } from "@/components/registration-form";
import { availability, publicEvent } from "@/lib/platform/public";
import { serviceDb } from "@/lib/platform/db";
import { eventPath } from "@/lib/platform/format";
import { bankInstructions, register } from "../actions";

export const metadata = { title:"Registration",robots:{index:false,follow:false} };
export const dynamic = "force-dynamic";

export default async function Registration({ params }: { params:Promise<{slug:string}> }) {
  const { slug } = await params;
  const event = await publicEvent(slug);
  if (!event) notFound();
  if (!serviceDb() || event.state !== "published" || !event.policy || Date.parse(event.booking_deadline)<=Date.now()) {
    return <><Intro eyebrow="Registration" title={event.title}><p>Online registration is currently unavailable for this event.</p></Intro>
      <div className="wrap pb-24"><Link className="button" href={eventPath(event)}>Return to event details</Link></div></>;
  }
  const packages = event.retreat_packages ?? [];
  const [bank,options] = await Promise.all([
    bankInstructions(),
    packages.length ? Promise.all(packages.map(async item => ({ ...item,seats:await availability(event.id,item.id) }))) :
      availability(event.id).then(seats => [{ id:"",name:event.title,price:event.price,deposit:event.deposit,seats }]),
  ]);
  const policy = [event.policy,event.details.cancellation && `Cancellation policy\n${event.details.cancellation}`,
    event.details.refunds && `Refund policy\n${event.details.refunds}`].filter(Boolean).join("\n\n");
  const submit = register.bind(null,slug,randomUUID(),policy);
  return <><Intro eyebrow="Registration" title={event.title}><p>Review your place, pricing and booking policy.</p></Intro>
    <div className="wrap booking-form-wrap pb-24"><RegistrationForm options={options} currency={event.currency} policy={policy}
      card={Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET)} bank={Boolean(bank)} retreat={event.kind === "retreat"} submit={submit}/>
      <Link className="text-link" href={eventPath(event)}>Back to event details</Link></div></>;
}
