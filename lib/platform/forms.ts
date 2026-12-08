import { currencies, safeUrl } from "./format";
import { amountInMinorUnits } from "./format";

export function field(form: FormData, name: string, max = 10000) {
  const value = String(form.get(name) ?? "").trim();
  if (value.length > max) throw new Error(`The ${name.replaceAll("_", " ")} field is too long.`);
  return value;
}

export function integer(form: FormData, name: string, min: number, max: number) {
  const value = field(form, name);
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) throw new Error(`Enter a valid ${name.replaceAll("_", " ")}.`);
  return Number(value);
}

export function urlField(form: FormData, name: string) {
  const value = field(form, name, 2048);
  if (value && !safeUrl(value)) throw new Error(`Enter a valid HTTPS URL for ${name.replaceAll("_", " ")}.`);
  return value;
}

export const detailFields = {
  philosophy: "Philosophy and objectives", accommodation: "Accommodation", meals: "Meals and dietary options",
  included: "Included services", excluded: "Excluded expenses", travel: "Travel and transport",
  cancellation: "Cancellation policy", refunds: "Refund policy", preparation: "Preparation",
  suitability: "Who it is suitable for", safety: "Safety considerations", outcomes: "What to expect and limitations",
  instalments: "Instalment options", faq: "Frequently asked questions", gallery: "Gallery image URLs, one per line",
} as const;

function wallTime(value: string, timezone: string, weeks = 0) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Enter a complete local date and time.");
  const raw = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(raw) || new Date(raw).toISOString().slice(0,16) !== value) throw new Error("Enter a valid date.");
  const target = raw + weeks * 7 * 86400000;
  const fmt = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  let utc = target;
  for (let step = 0; step < 4; step++) {
    const local = Date.parse(fmt.format(new Date(utc)).replace(" ", "T") + ":00Z");
    if (local === target) return new Date(utc).toISOString();
    utc += target - local;
  }
  throw new Error("That local time falls in a daylight saving transition. Choose another time.");
}

export function toWallTime(value?: string, timezone = "Asia/Kolkata") {
  if (!value) return "";
  return new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)).replace(" ", "T");
}

export function eventForm(form: FormData) {
  const kind = field(form, "kind");
  const state = field(form, "state");
  const title = field(form, "title", 150);
  const slug = field(form, "slug", 100);
  const currency = field(form, "currency");
  const timezone = field(form, "timezone", 90);
  const format = field(form, "format");
  const description = field(form, "description");
  const policy = field(form, "policy");
  if (!["retreat","class","workshop","private"].includes(kind) || !["draft","published","closed","archived"].includes(state) ||
    !["in_person","online"].includes(format) || !currencies.includes(currency) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ||
    title.length < 2 || !description || (state === "published" && !policy)) throw new Error("Complete the event details and provide a policy before publishing.");
  const price = amountInMinorUnits(field(form, "price"), currency);
  const deposit = amountInMinorUnits(field(form, "deposit") || "0", currency);
  if (deposit > price) throw new Error("Deposit must be less than or equal to the price.");
  const startsAt = field(form, "starts_at");
  const endsAt = field(form, "ends_at");
  const closesAt = field(form, "booking_deadline");
  const starts = wallTime(startsAt, timezone);
  const ends = wallTime(endsAt, timezone);
  const deadline = wallTime(closesAt, timezone);
  if (starts >= ends || deadline > starts) throw new Error("Check start, end and registration deadline.");
  const repeat = integer(form, "repeat", 1, kind === "retreat" ? 1 : 26);
  const recurring = Array.from({ length: repeat - 1 }, (_, i) => ({
    number: i + 2, start: wallTime(startsAt, timezone, i + 1),
    end: wallTime(endsAt, timezone, i + 1), deadline: wallTime(closesAt, timezone, i + 1),
  }));
  const details = Object.fromEntries(Object.keys(detailFields).map(key => [key, field(form, key)]));
  if (details.gallery.split(/\r?\n/).some(value => value.trim() && !safeUrl(value.trim()))) throw new Error("Gallery images must use HTTPS URLs.");
  return { repeat, recurring, meeting: format === "online" ? urlField(form, "meeting_url") : "", input: {
    kind,state,title,slug,currency,timezone,format,description,policy,price,deposit,details,
    starts_at: starts, ends_at: ends, booking_deadline: deadline,
    capacity: kind === "private" ? 1 : integer(form, "capacity", 1, 10000),
    featured: form.get("featured") === "on",
    subtitle: field(form,"subtitle",250), teacher: field(form,"teacher",150), category: field(form,"category",100),
    destination: field(form,"destination",120), venue: field(form,"venue",200),
    cover_url: urlField(form,"cover_url"), cover_alt: field(form,"cover_alt",200),
    video_url: urlField(form,"video_url"), map_url: urlField(form,"map_url"),
  } };
}
