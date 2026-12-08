import { serviceDb } from "@/lib/platform/db";
import { publicEvent, publicContent } from "@/lib/platform/public";
import { EnquiryForm } from "@/components/enquiry-form";
import { Intro } from "@/components/sections";
import { contactEmail, emailReady, scheduler, whatsapp } from "@/lib/content";
import { topics, type Topic } from "@/lib/topics";
import { pageMeta } from "@/lib/metadata";
import Link from "next/link";

export const metadata = pageMeta("Contact & Booking", "Enquire about private wellness sessions, sound healing, Kundalini practices or an upcoming retreat.", "/contact");
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ interest?: string | string[]; retreat?: string | string[] }> };

export default async function Contact({ searchParams }: Props) {
  const query = await searchParams;
  const [copy] = await publicContent("page","contact");
  const interest = topics.find(topic => topic === query.interest) ?? "General enquiry";
  const retreat = interest === "Retreat" && typeof query.retreat === "string" ? await publicEvent(query.retreat) : undefined;
  return <>
    <Intro eyebrow="Contact & booking" title={copy?.title || "Let us talk."}><p>{retreat ? `Ask a question about ${retreat.title}.` : copy?.body || "Tell me a little about what brings you here. We can talk through the practice, the format and any questions you have."}</p></Intro>
    <div className="wrap contact-grid"><EnquiryForm key={`${interest}-${retreat?.slug ?? ""}`} interest={interest as Topic} retreat={retreat?.slug} available={emailReady() || Boolean(serviceDb())}/><aside className="contact-options"><h2>Private scheduling</h2>
      <p>{scheduler ? "Check available times on the booking calendar. Your time is confirmed once the scheduler sends confirmation." : "Share your time zone and preferred days in your enquiry. Session times and prices are agreed before booking."}</p>
      <Link className="text-link" href="/classes?type=private">Browse private session availability</Link>
      {scheduler && <a className="button" href={scheduler}>Open the booking calendar</a>}
      {whatsapp && <a className="text-link" href={whatsapp}>Message on WhatsApp</a>}
      {contactEmail && <a className="text-link" href={`mailto:${contactEmail}`}>Send an email</a>}
    </aside></div>
  </>;
}


