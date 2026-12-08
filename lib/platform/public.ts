import { publicDb } from "./db";
import { cache } from "react";
import { unstable_cache } from "next/cache";

export type EventKind = "retreat" | "class" | "workshop" | "private";
export type EventState = "draft" | "published" | "closed" | "archived";
export type EventPackage = { id: string; name: string; description: string; room_image: string; capacity: number; price: number; deposit: number };
export type EventDay = { id: string; day_number: number; title: string; activities: string };
export type EventDetails = {
  philosophy?: string; accommodation?: string; meals?: string; included?: string; excluded?: string;
  travel?: string; cancellation?: string; refunds?: string; preparation?: string; suitability?: string;
  safety?: string; outcomes?: string; instalments?: string; faq?: string; gallery?: string;
};
export type WellnessEvent = {
  id: string; kind: EventKind; state: EventState; slug: string; title: string; subtitle: string; description: string;
  published_at?:string | null;
  teacher: string; category: string; destination: string; venue: string; format: "in_person" | "online";
  timezone: string; starts_at: string; ends_at: string; booking_deadline: string; capacity: number;
  currency: string; price: number; deposit: number; featured: boolean; cover_url: string; cover_alt: string;
  video_url: string; map_url: string; policy: string; details: EventDetails;
  retreat_days?: EventDay[]; retreat_packages?: EventPackage[]; seats?:number;
};
export type SiteContent = { slug: string; kind: "page" | "journal" | "teacher" | "settings"; title: string; body: string; photo_url: string; video_url?:string; social_url?:string; published: boolean };
export type Testimonial = { id: string; attribution: string; body: string; event_title: string };
export type Booking = { id: string; event_id: string; profile_id: string; state: string; total: number; deposit: number; currency: string; method: "bank"|"card"|"free"; hold_until: string | null };

export async function publicEvents(group: "retreat" | "session" | "past", page = 0, filters?: { destination?: string; category?: string }, type?: string) {
  const db = publicDb();
  if (!db) return [];
  let query = db.from("events").select("*,retreat_packages(*)").in("state", ["published", "closed", "archived"]);
  const now = new Date().toISOString();
  if (group === "past") query = query.neq("kind", "private").lt("ends_at",now);
  else query = query.in("kind", group === "retreat" ? ["retreat"] : ["class", "workshop", "private"]).in("state", ["published", "closed"]).gte("ends_at", now);
  if (group === "session" && type && ["class","workshop","private"].includes(type)) query = query.eq("kind",type);
  if (filters?.destination) query = query.eq("destination", filters.destination);
  if (filters?.category) query = query.eq("category", filters.category);
  const { data, error } = await query.order("featured", { ascending: false }).order("starts_at", { ascending: group !== "past" }).range(page * 24, page * 24 + 23);
  if (error) throw new Error("Schedule could not be loaded.");
  const events = data as WellnessEvent[];
  if (group === "past" || !events.length) return events;
  const result = await db.rpc("events_availability",{ event_keys:events.map(event => event.id) });
  if (result.error) throw new Error("Availability could not be loaded.");
  const seats = new Map((result.data as {event_id:string;seats:number}[]).map(row => [row.event_id,row.seats]));
  return events.map(event => ({ ...event,seats:seats.get(event.id) }));
}

export async function publicEvent(slug: string) {
  const db = publicDb();
  if (!db) return null;
  const { data, error } = await db.from("events").select("*,retreat_days(*),retreat_packages(*)").eq("slug", slug)
    .in("state", ["published", "closed", "archived"]).maybeSingle();
  if (error) throw new Error("Event could not be loaded.");
  return data as WellnessEvent | null;
}

export async function availability(event: string, packageId?: string) {
  const db = publicDb();
  if (!db) return 0;
  const { data, error } = await db.rpc("event_seats", { event_key: event, package_key: packageId });
  if (error) throw new Error("Availability could not be loaded.");
  return Number(data ?? 0);
}

const readContent = unstable_cache(async function readContent(_project: string,kind: SiteContent["kind"], slug?: string) {
  const db = publicDb();
  if (!db) return [];
  let query = db.from("site_content").select("*").eq("kind", kind).eq("published", true);
  if (slug) query = query.eq("slug", slug);
  const { data, error } = await query.order("updated_at", { ascending: false }).limit(50);
  if (error) throw new Error("Website content could not be loaded.");
  return data as SiteContent[];
},["website-content"],{ tags:["website-content"],revalidate:180 });

export const publicContent = cache(async function cachedContent(kind:SiteContent["kind"],slug?:string) {
  const project = process.env.SUPABASE_URL?.trim();
  return project ? readContent(project,kind,slug) : [];
});

export async function publicTestimonials(eventId?: string) {
  const db = publicDb();
  if (!db) return [];
  const { data, error } = await db.rpc("public_testimonials", { target: eventId ?? null });
  if (error) throw new Error("Testimonials could not be loaded.");
  return data as Testimonial[];
}

