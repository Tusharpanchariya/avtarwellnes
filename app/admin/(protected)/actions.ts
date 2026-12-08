"use server";

import { deliverNotifications } from "@/lib/platform/notifications";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { adminDb } from "@/lib/platform/db";
import { adminSections } from "@/lib/platform/admin-nav";
import { eventForm, field, integer, urlField } from "@/lib/platform/forms";
import { amountInMinorUnits } from "@/lib/platform/format";
import { createCheckout, refundCard } from "@/lib/platform/billing";

type Result = { error: { message: string; code?: string } | null };
function checked(result: Result) {
  if (!result.error) return;
  if (result.error.code === "23505") throw new Error("That reference or slug already exists.");
  if (result.error.code === "23P01") throw new Error("That private session overlaps another published slot.");
  if (result.error.code === "P0001") throw new Error(result.error.message);
  throw new Error("The change could not be saved. Check the supplied details.");
}

export async function operate(form: FormData) {
  const db = await adminDb();
  const section = String(form.get("section") ?? "");
  if (!adminSections.some(([key]) => key === section)) redirect("/admin");
  const path = `/admin${section ? `/${section}` : ""}`;
  let id = String(form.get("id") ?? "");
  const operationName = String(form.get("op") ?? "");
  let message = "Saved.";
  let checkoutUrl = "";

  try {
    const operation = field(form, "op");
    if (section === "settings" || operation === "manual" || operation === "stripe-refund") {
      const { data:owner } = await db.rpc("is_owner");
      if (!owner) throw new Error("Owner access is required for this change.");
    }
    if (operation === "event") {
      const { input, meeting, repeat, recurring } = eventForm(form);
      if ((section === "retreats") !== (input.kind === "retreat")) throw new Error("Select the correct event type.");
      const result = await db.rpc("save_event", {
        event_key: id || null, input, meeting_url: meeting, repeat_count: repeat, repeat_settings: recurring,
      });
      checked(result);
      id = result.data as string;
    } else if (operation === "duplicate") {
      const slug = field(form,"slug",100);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error("Enter a lowercase URL slug.");
      const result = await db.rpc("duplicate_retreat", { event_key: id, new_slug: slug });
      checked(result);
      id = result.data as string;
      message = "Retreat duplicated as a draft.";
    } else if (operation === "day" || operation === "package" || operation === "remove-day" || operation === "remove-package") {
      const child = field(form,"child");
      const table = operation.endsWith("day") ? "retreat_days" : "retreat_packages";
      if (operation.startsWith("remove-")) {
        checked(await db.from(table).delete().eq("id", child).eq("event_id", id));
      } else {
        const event = await db.from("events").select("kind,currency").eq("id",id).single();
        checked(event);
        if (event.data?.kind !== "retreat") throw new Error("Select a retreat.");
        const currency = event.data.currency as string;
        const payload = operation === "day" ? {
          day_number: integer(form,"day_number",1,365), title: field(form,"title",150), activities: field(form,"activities"),
        } : {
          name: field(form,"name",150), description: field(form,"description"), room_image: urlField(form,"room_image"),
          price: amountInMinorUnits(field(form,"price"),currency), deposit: amountInMinorUnits(field(form,"deposit") || "0",currency),
          capacity: integer(form,"capacity",1,10000),
        };
        checked(child ? await db.from(table).update(payload).eq("id",child).eq("event_id",id)
          : await db.from(table).insert({ ...payload,event_id:id }));
      }
    } else if (operation === "booking") {
      checked(await db.rpc("change_booking", { booking_key: id, target: field(form,"target") }));
    } else if (operation === "manual" || operation === "instalment" || operation === "payment-link") {
      const result = await db.from("bookings").select("currency").eq("id",id).single();
      checked(result);
      if (!result.data) throw new Error("Booking unavailable.");
      if (operation === "payment-link") {
        checkoutUrl = await createCheckout(id, field(form,"instalment") || undefined);
        message = "Payment link created. Share it privately with the participant.";
      } else {
        const amount = amountInMinorUnits(field(form,"amount"),result.data.currency as string);
        if (amount <= 0) throw new Error("Enter an amount greater than zero.");
        if (operation === "instalment") {
          const due = field(form,"due");
          if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) throw new Error("Select a due date.");
          checked(await db.from("payment_installments").insert({ booking_id:id, amount, due_at:`${due}T23:59:59Z`, note:field(form,"note",250) }));
        } else {
          checked(await db.rpc("record_manual", { booking_key:id, payment_reference:field(form,"reference",160),
            delta:form.get("refund") === "on" ? -amount : amount,instalment_key:field(form,"instalment") || null }));
        }
      }
    } else if (operation === "stripe-refund") {
      const payment = await db.from("payments").select("amount,currency,reference,provider").eq("id",field(form,"payment")).eq("booking_id",id).single();
      checked(payment);
      if (!payment.data || payment.data.provider !== "stripe" || payment.data.amount <= 0 || !payment.data.reference.startsWith("pi_")) throw new Error("Select an original Stripe payment.");
      const amount = amountInMinorUnits(field(form,"amount"),payment.data.currency);
      if (!amount || amount > payment.data.amount) throw new Error("Enter an amount within the original payment.");
      await refundCard(payment.data.reference, amount, field(form,"refund_key",64));
      message = "Refund requested in Stripe. The ledger updates when Stripe verifies it.";
    } else if (operation === "attendance") {
      const attendance = field(form,"attendance");
      if (!["unmarked","attended","absent"].includes(attendance)) throw new Error("Select an attendance status.");
      checked(await db.from("booking_participants").update({ attendance }).eq("booking_id",id));
    } else if (operation === "participant") {
      checked(await db.from("profiles").update({ notes:field(form,"notes") }).eq("id",id));
    } else if (operation === "enquiry") {
      checked(await db.from("enquiries").update({ status:field(form,"status") }).eq("id",id));
    } else if (operation === "testimonial") {
      const body = field(form,"body",3000);
      const attribution = field(form,"attribution",120);
      if (!body || !attribution || form.get("consent") !== "on") throw new Error("Participant permission and an approved quote are required.");
      checked(await db.from("testimonials").upsert({ booking_id:field(form,"booking_id"),body,attribution,
        consent_at:new Date().toISOString(),published:form.get("published") === "on" }, { onConflict:"booking_id" }));
    } else if (operation === "content") {
      const kind = section === "teacher" ? "teacher" : section === "settings" ? "settings" : field(form,"kind");
      const slug = kind === "teacher" ? "teacher" : kind === "settings" ? "booking-settings" : field(form,"slug",120);
      if (!["teacher","settings","page","journal"].includes(kind) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error("Enter a valid content slug and type.");
      checked(await db.from("site_content").upsert({
        slug,kind,title:field(form,"title",180),body:field(form,"body",20000),photo_url:urlField(form,"photo_url"),
        video_url:kind === "teacher" ? urlField(form,"video_url") : "",social_url:kind === "teacher" ? urlField(form,"social_url") : "",
        published:kind !== "settings" && form.get("published") === "on",updated_at:new Date().toISOString(),
      }));
      id = slug;
    } else if (operation === "media") {
      const descriptions = field(form,"alt",5000).split(/\r?\n/).map(value => value.trim());
      const files = form.getAll("file").filter((file):file is File => file instanceof File && file.size>0);
      const types = ["image/jpeg","image/png","image/webp","image/avif"];
      if (!files.length || files.length>12 || files.length !== descriptions.length || descriptions.some(value => !value || value.length>250) ||
        files.some(file => !types.includes(file.type)) || files.reduce((size,file) => size+file.size,0)>4_000_000) {
        throw new Error("Choose up to 12 supported images under 4 MB total and enter alt text for each one.");
      }
      const sharp = (await import("sharp")).default;
      const bucket = db.storage.from("wellness-media");
      const assets:{path:string;url:string;alt:string}[] = [];
      try {
        for (const [index,file] of files.entries()) {
          const image = await sharp(Buffer.from(await file.arrayBuffer()),{ limitInputPixels:40_000_000 })
            .rotate().resize({ width:1800,withoutEnlargement:true }).webp({ quality:84 }).toBuffer();
          const key = `${randomUUID()}.webp`;
          checked(await bucket.upload(key,image,{ contentType:"image/webp",cacheControl:"31536000" }));
          assets.push({ path:key,url:bucket.getPublicUrl(key).data.publicUrl,alt:descriptions[index] });
        }
        checked(await db.from("media_assets").insert(assets));
      } catch {
        if (assets.length) await bucket.remove(assets.map(asset => asset.path));
        throw new Error("The photos could not be saved. Check the file types and try again.");
      }
    } else throw new Error("Unknown operation.");
    if (["event","booking","manual"].includes(operation)) await deliverNotifications(operation === "manual" ? id : undefined);
  } catch (error) {
    const query = new URLSearchParams({ error: error instanceof Error ? error.message : "The change could not be saved." });
    if (id) query.set("id",id);
    else if (operationName === "event" || operationName === "content") query.set("id","new");
    redirect(`${path}?${query}`);
  }
  if (operationName === "content") updateTag("website-content");
  revalidatePath("/", "layout");
  const query = new URLSearchParams({ notice:message });
  if (id) query.set("id",id);
  if (checkoutUrl) query.set("checkout",checkoutUrl);
  redirect(`${path}?${query}`);
}

