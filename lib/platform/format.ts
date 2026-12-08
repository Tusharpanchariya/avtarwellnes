const currencies = ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "CHF", "SGD", "AED", "JPY"];
export { currencies };
export function amountInMinorUnits(value: string, currency: string) {
  if (!(currency === "JPY" ? /^\d{1,8}$/ : /^\d{1,7}(\.\d{1,2})?$/).test(value)) throw new Error("Enter a valid price.");
  return Math.round(Number(value) * (currency === "JPY" ? 1 : 100));
}
export function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code" }).format(value / (currency === "JPY" ? 1 : 100));
}
export function dateLabel(value: string, timezone: string, time = false) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium", ...(time ? { timeStyle: "short" } : {}), timeZone: timezone,
  }).format(new Date(value));
}
export function eventPath(event: { kind: string; slug: string }) {
  return event.kind === "retreat" ? `/retreats/${event.slug}` : `/classes/${event.slug}`;
}
export function safeUrl(value?: string) {
  if (!value) return undefined;
  if (/^\/media\/[\w.-]+$/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}
