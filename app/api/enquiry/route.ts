import { send } from "@/lib/platform/email";
import { serviceDb } from "@/lib/platform/db";
import { publicEvent } from "@/lib/platform/public";
import { createHash } from "node:crypto";
import { emailReady, brand } from "@/lib/content";
import { topics, type Topic } from "@/lib/topics";

const limit = 12_000;
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function reply(message: string, status: number) {
  return Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin && origin !== process.env.SITE_URL?.replace(/\/$/, "")) {
    return reply("This enquiry must be sent from the website.", 403);
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply("Invalid enquiry format.", 415);
  }
  const token = request.headers.get("idempotency-key");
  if (!token || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)) {
    return reply("The enquiry is missing a valid submission reference.", 400);
  }

  const reader = request.body?.getReader();
  if (!reader) return reply("Invalid enquiry format.", 400);
  let fields: Record<string, unknown>;
  try {
    let size = 0;
    let body = "";
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return reply("The enquiry is too large.", 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    fields = JSON.parse(body + decoder.decode());
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) return reply("Invalid enquiry format.", 400);
  } catch {
    return reply("Invalid enquiry format.", 400);
  }

  const { interest, retreat, consent, website } = fields;
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  const email = typeof fields.email === "string" ? fields.email.trim() : "";
  const message = typeof fields.message === "string" ? fields.message.trim() : "";
  if (website || name.length < 2 || name.length > 100 || /[\r\n]/.test(name) || email.length > 254 || !emailPattern.test(email) || message.length < 10 || message.length > 2000 || !topics.includes(interest as Topic) || consent !== true) {
    return reply("Check your name, email, message and consent before submitting.", 400);
  }
  const selectedRetreat = retreat && interest === "Retreat" ? (typeof retreat === "string" ? await publicEvent(retreat) : undefined) : undefined;
  if (retreat && selectedRetreat?.kind !== "retreat") return reply("The selected retreat is unavailable.", 400);
  const db = serviceDb();
  if (!db && !emailReady()) return reply("Online enquiries are currently unavailable.", 503);

  const reference = createHash("sha256").update(JSON.stringify([token, name, email, interest, selectedRetreat?.slug, message])).digest("hex");
  const subject = selectedRetreat ? `Retreat enquiry: ${selectedRetreat.title}` : `${interest} · ${brand}`;
  if (db) {
    const saved = await db.from("enquiries").upsert({ request_key:reference,name,email,interest,message,event_id:selectedRetreat?.id }, { onConflict:"request_key",ignoreDuplicates:true });
    if (saved.error) return reply("We couldn’t save your enquiry. Please try again.",502);
    if (!emailReady()) return reply("Your enquiry was received. Your booking is still pending.",202);
  }
  const accepted = await send(`enquiry/${reference}`, process.env.ENQUIRY_TO_EMAIL!, subject, `From: ${name} <${email}>\n\n${message}`, email);
  if (!accepted && !db) return reply("We couldn’t verify that your enquiry was sent. Please try again.", 502);

  const acknowledged = await send(`receipt/${reference}`, email, `Enquiry received · ${brand}`, `Hello ${name},\n\nThank you for getting in touch. We received your enquiry and will follow up by email. Your booking is still pending.\n\n${brand}`, process.env.ENQUIRY_TO_EMAIL);
  return reply(acknowledged
    ? "Your enquiry was received. A receipt email is on its way. Your booking is still pending."
    : "Your enquiry was received. The receipt email could not be sent. Your booking is still pending.", 202);
}


