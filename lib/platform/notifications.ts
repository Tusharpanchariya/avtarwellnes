import "server-only";
import { serviceDb } from "./db";
import { send } from "./email";
import { brand } from "@/lib/content";
import { dateLabel, money } from "./format";

type Notice = { id:string; kind:string; dedupe_key:string; bookings:{ id:string; event_id:string; state:string; events:{title:string;starts_at:string;timezone:string}; profiles:{name:string;email:string} } };

export async function deliverNotifications(bookingId?: string) {
  const db = serviceDb();
  if (!db || !process.env.RESEND_API_KEY || !process.env.ENQUIRY_FROM_EMAIL) return;
  let lookup = db.from("notifications").select("id,kind,dedupe_key,bookings(id,event_id,state,events(title,starts_at,timezone),profiles(name,email))")
    .is("sent_at",null).order("created_at").limit(20);
  if (bookingId) lookup = lookup.eq("booking_id",bookingId);
  const { data } = await lookup;
  await Promise.all((data as unknown as Notice[] ?? []).map(async notice => {
    const { bookings: booking, kind } = notice;
    const activeFor: Record<string,string> = { confirmation:"confirmed",rescheduled:"confirmed",waitlisted:"waitlisted",waitlist:"pending",reservation:"pending",instalment_due:"confirmed" };
    if (activeFor[kind] && booking.state !== activeFor[kind]) {
      await db.from("notifications").update({ sent_at:new Date().toISOString() }).eq("id",notice.id);
      return;
    }
    const when = dateLabel(booking.events.starts_at,booking.events.timezone,true);
    const messages: Record<string,string> = {
      confirmation:`Your booking is confirmed for ${when} (${booking.events.timezone}).`,
      waitlisted:"You joined the waitlist. No payment is due.",
      waitlist:"A place opened and is being held for 48 hours. Contact the studio for payment instructions.",
      reservation:"Your bank transfer reservation was received. The place is held for 48 hours while the studio verifies payment.",
      instalment_due:"An instalment is due for your booking. Contact the studio if you need a payment link or transfer instructions.",
      payment:"Your payment was recorded. The booking status is confirmed separately.",
      cancellation:"Your booking was cancelled. Any refund is handled under the booking policy.",
      rescheduled:`The new start time is ${when} (${booking.events.timezone}).`,
      payment_review:"A payment arrived after the booking hold ended. Contact the studio to arrange next steps.",
    };
    let meeting = "";
    if (booking.state === "confirmed" && ["confirmation","rescheduled"].includes(kind)) {
      const result = await db.from("event_meeting_links").select("url").eq("event_id",booking.event_id).maybeSingle();
      if (result.data) meeting = `\n\nOnline meeting: ${result.data.url}`;
    }
    if (kind === "payment") {
      const [prefix] = notice.dedupe_key.split("/");
      const reference = notice.dedupe_key.slice(prefix.length+1);
      const { data: payment } = await db.from("payments").select("amount,currency").eq("booking_id",booking.id)
        .eq("provider",prefix === "bank" ? "bank" : "stripe").eq("reference",reference).maybeSingle();
      if (payment) messages.payment = `Payment received: ${money(payment.amount,payment.currency)}.\nTransaction reference: ${reference}\nBooking status is confirmed separately.`;
    }
    const to = kind === "payment_review" ? process.env.ENQUIRY_TO_EMAIL : booking.profiles.email;
    if (!to) return;
    const ok = await send(`notification/${notice.id}`,to,`${booking.events.title} · ${brand}`,
      `Hello ${booking.profiles.name},\n\n${messages[kind]}${meeting}\n\nBooking reference: ${booking.id}\n\n${brand}`,process.env.ENQUIRY_TO_EMAIL);
    if (ok) await db.from("notifications").update({ sent_at:new Date().toISOString() }).eq("id",notice.id);
  }));
}

