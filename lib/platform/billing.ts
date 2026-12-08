import "server-only";
import Stripe from "stripe";
import { serviceDb } from "./db";
import { siteUrl } from "@/lib/content";

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key, { maxNetworkRetries: 2, timeout: 10000 }) : null;
}

export async function createCheckout(bookingId: string, installmentId?: string, payFull = false) {
  const stripe = stripeClient();
  const db = serviceDb();
  if (!stripe || !db) throw new Error("Card checkout is currently unavailable.");
  const { data, error } = await db.rpc("reserve_checkout", { booking_key:bookingId,instalment_key:installmentId ?? null,pay_full:payFull });
  if (error) throw new Error(error.code === "P0001" ? error.message : "Checkout could not be started.");
  const attempt = data as { id:string; amount:number; currency:string; expires_at:string; checkout_url:string | null };
  if (attempt.checkout_url) return attempt.checkout_url;
  if (Date.parse(attempt.expires_at)-Date.now()<30*60000) throw new Error("Checkout is still being prepared. Contact the studio if this continues.");
  const result = await db.from("bookings").select("events(title),profiles(email)").eq("id",bookingId).single();
  if (result.error || !result.data) throw new Error("Booking unavailable.");
  const entry = result.data as unknown as { events:{title:string}; profiles:{email:string} };
  const session = await stripe.checkout.sessions.create({
    mode:"payment", customer_email:entry.profiles.email, client_reference_id:bookingId,
    expires_at:Math.floor(Date.parse(attempt.expires_at)/1000),
    line_items:[{ quantity:1,price_data:{ currency:attempt.currency.toLowerCase(),unit_amount:attempt.amount,product_data:{ name:entry.events.title } } }],
    metadata:{ booking_id:bookingId,attempt_id:attempt.id },
    payment_intent_data:{ metadata:{ booking_id:bookingId,attempt_id:attempt.id } },
    success_url:new URL("/book?state=return",siteUrl).href,
    cancel_url:new URL("/book?state=cancel",siteUrl).href,
  },{ idempotencyKey:`wellness-checkout-${attempt.id}` });
  if (!session.url) throw new Error("Stripe did not provide a checkout link.");
  const written = await db.from("checkout_attempts").update({ session_id:session.id,checkout_url:session.url }).eq("id",attempt.id);
  if (written.error) throw new Error("Checkout could not be saved.");
  return session.url;
}

export async function refundCard(paymentIntent: string, amount: number, key: string) {
  const stripe = stripeClient();
  if (!stripe || !/^[a-f\d-]{36}$/i.test(key)) throw new Error("Stripe refunds are unavailable.");
  try {
    await stripe.refunds.create({ payment_intent:paymentIntent,amount }, { idempotencyKey:`wellness-refund-${key}` });
  } catch { throw new Error("Stripe did not accept this refund. Check the available refundable amount."); }
}


