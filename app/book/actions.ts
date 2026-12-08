"use server";

import { redirect } from "next/navigation";
import { serviceDb } from "@/lib/platform/db";
import { stripeClient, createCheckout } from "@/lib/platform/billing";
import { field, integer } from "@/lib/platform/forms";
import { deliverNotifications } from "@/lib/platform/notifications";
import type { Booking } from "@/lib/platform/public";

export type RegisterResult = { message:string;reference?:string;bank?:string;retry?:boolean };

export async function bankInstructions() {
  const db = serviceDb();
  const result = db && await db.from("site_content").select("body").eq("slug","booking-settings").eq("kind","settings").maybeSingle();
  return result?.data?.body?.trim() ?? "";
}

export async function register(slug: string, requestKey: string, policy: string, _: RegisterResult, form: FormData): Promise<RegisterResult> {
  const db = serviceDb();
  if (!db) return { message:"Online registration is currently unavailable." };
  let checkout: string | undefined;
  let booking: Booking | undefined;
  try {
    const name = field(form,"name",100);
    const email = field(form,"email",254);
    const method = field(form,"method");
    const currency = field(form,"currency");
    const packageId = field(form,"package");
    const price = integer(form,"price",0,999999999);
    if (field(form,"website") || name.length<2 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
      !["card","bank","waitlist"].includes(method) || form.get("consent") !== "on") {
      return { message:"Check your name, email and policy acceptance." };
    }
    const [{ data:event,error }, bank] = await Promise.all([
      db.from("events").select("id").eq("slug",slug).eq("state","published").maybeSingle(),
      bankInstructions(),
    ]);
    if (error || !event) return { message:"Registration is unavailable." };
    if (price>0 && method === "card" && (!stripeClient() || !process.env.STRIPE_WEBHOOK_SECRET)) return { message:"Card checkout is currently unavailable." };
    if (price>0 && method === "bank" && !bank) return { message:"Bank transfer is currently unavailable." };
    const result = await db.rpc("register_event", {
      event_key:event.id,package_key:packageId || null,key:requestKey,guest_name:name,guest_email:email,guest_phone:field(form,"phone",60),
      guest_diet:field(form,"dietary",1000),guest_emergency:field(form,"emergency",250),payment_method:method,accepted_policy:policy,
      expected_total:price,expected_currency:currency,
    });
    if (result.error) return { message:result.error.code === "P0001" ? result.error.message : "The registration could not be saved. Check the details and try again." };
    booking = result.data as Booking;
    const reference = booking.id;
    if (booking.state === "waitlisted") {
      await deliverNotifications(reference);
      return { message:"You joined the waitlist. No payment is due. The studio will contact you if space opens.",reference };
    }
    if (booking.state === "confirmed") {
      await deliverNotifications(reference);
      return { message:"Your booking is confirmed.",reference };
    }
    if (booking.state !== "pending") return { message:"This registration is no longer active.",reference };
    if (booking.method === "bank") {
      await deliverNotifications(reference);
      return { message:"Your place is held for 48 hours while the transfer is verified. Include your booking reference with the transfer.",reference,bank };
    }
    checkout = await createCheckout(reference,undefined,form.get("pay_full") === "on");
  } catch (error) {
    return booking ? { message:"Your reservation was saved, but checkout is unavailable. Retry or contact the studio before the hold expires.",reference:booking.id,retry:true } :
      { message:error instanceof Error && error.message.startsWith("The ") ? error.message : "Registration could not be completed. Try again or contact the studio." };
  }
  if (checkout) redirect(checkout);
  return { message:"Your registration was received." };
}


