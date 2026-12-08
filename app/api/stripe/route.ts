import Stripe from "stripe";
import { serviceDb } from "@/lib/platform/db";
import { stripeClient } from "@/lib/platform/billing";
import { deliverNotifications } from "@/lib/platform/notifications";

export async function POST(request: Request) {
  const stripe = stripeClient();
  const db = serviceDb();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !db || !secret) return new Response("Webhook unavailable.",{ status:503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Signature required.",{ status:400 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(),signature,secret);
  } catch { return new Response("Invalid signature.",{ status:400 }); }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    if (session.payment_status === "paid" && session.metadata?.booking_id && session.metadata.attempt_id &&
      typeof session.payment_intent === "string" && session.currency && session.amount_total) {
      const { error } = await db.rpc("record_stripe_payment", {
        attempt_key:session.metadata.attempt_id, booking_key:session.metadata.booking_id, session_key:session.id,
        payment_key:session.payment_intent, paid:session.amount_total, paid_currency:session.currency,
      });
      if (error) return new Response("Payment could not be recorded.",{ status:500 });
      await deliverNotifications(session.metadata.booking_id);
    }
  }
  if (event.type === "refund.created" || event.type === "refund.updated") {
    const refund = event.data.object;
    if (refund.status === "succeeded" && typeof refund.payment_intent === "string") {
      const original = await db.from("payments").select("id").eq("provider","stripe").eq("reference",refund.payment_intent).maybeSingle();
      if (original.error) return new Response("Refund lookup failed.",{ status:500 });
      if (original.data) {
        const { error } = await db.rpc("record_stripe_refund", {
          payment_key:refund.payment_intent,refund_key:refund.id,refunded:refund.amount,refunded_currency:refund.currency,
        });
        if (error) return new Response("Refund could not be recorded.",{ status:500 });
      } else {
        try {
          const intent = await stripe.paymentIntents.retrieve(refund.payment_intent);
          if (intent.metadata.booking_id && intent.metadata.attempt_id) {
            return new Response("The original booking payment has not been processed yet.",{ status:503 });
          }
        } catch {
          return new Response("Refund reference could not be verified.",{ status:503 });
        }
      }
    }
  }
  return new Response(null,{ status:204 });
}
