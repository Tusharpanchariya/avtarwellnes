export const brand = process.env.TEACHER_NAME?.trim() || "Avtar Wellness";
export const teacherVerified = Boolean(process.env.TEACHER_NAME?.trim());
export const siteUrl = process.env.SITE_URL?.trim() || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export function hostedLink(value: string | undefined, allowed: string[]) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && !url.username && !url.password && allowed.includes(url.hostname) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export const scheduler = hostedLink(process.env.SCHEDULING_URL, ["cal.com", "calendly.com", "www.calendly.com"]);
export const instagram = hostedLink(process.env.INSTAGRAM_URL, ["instagram.com", "www.instagram.com"]);
const phone = process.env.WHATSAPP_NUMBER?.replace(/\D/g, "");
export const whatsapp = phone && /^[1-9]\d{7,14}$/.test(phone) ? `https://wa.me/${phone}` : undefined;
export const contactEmail = process.env.PUBLIC_CONTACT_EMAIL;
export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.ENQUIRY_FROM_EMAIL && process.env.ENQUIRY_TO_EMAIL);

export const experiences = [
  { slug: "sound-healing", title: "Sound Healing", image: "/media/bowls.webp", alt: "Bronze singing bowl resting on woven linen", line: "An invitation to listen more deeply.", intro: "Rest in a comfortable position as the resonant tones of singing bowls rise and fade. Sound becomes a simple point of attention, with space to notice the silence between tones.", details: ["Begin with a brief orientation and settle into a seated or reclining position.", "Listen to the bowls at a comfortable volume. You can change position, use ear protection or step out at any point.", "Take a quiet moment at the end before returning to your day."] },
  { slug: "kundalini", title: "Kundalini Practices", image: "/media/breath.webp", alt: "Open hands resting on knees during seated meditation", line: "Breath, movement and awareness.", intro: "Explore Kundalini-inspired practice through breath awareness, accessible movement and meditation. Sessions make room for questions, pauses and different levels of experience.", details: ["Start with natural breathing and movement you can comfortably adapt.", "Build gradually into guided meditation. Intensive techniques are always optional.", "Share any accessibility needs before the session and pause whenever something feels uncomfortable."] },
  { slug: "private-sessions", title: "Private Sessions", image: "/media/studio.webp", alt: "Quiet studio with cushions and soft window light", line: "Space for a practice that meets you where you are.", intro: "A one-to-one session shaped around your interests, comfort and experience. The enquiry is a chance to discuss sound, breathwork or meditation and find a format that suits you.", details: ["Tell me what brings you to practice and share your time zone or preferred days.", "We’ll discuss session format, availability and pricing before you commit.", "If you have access needs or preferences, we can discuss how to support them."] },
] as const;


