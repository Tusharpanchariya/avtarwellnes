import { publicContent } from "@/lib/platform/public";
import Link from "next/link";
import { Intro } from "@/components/sections";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Privacy", "How this website handles information submitted with an enquiry.", "/privacy");

export const dynamic = "force-dynamic";
export default async function Privacy() {
  const [approved] = await publicContent("page","privacy");
  if (approved) return <><Intro eyebrow="Website information" title={approved.title}/><div className="wrap prose pb-24 whitespace-pre-wrap">{approved.body}</div></>;
  return <><Intro eyebrow="Website information" title="Privacy"/><div className="wrap prose pb-24">
    <p>The studio uses enquiry and registration details to respond, organise attendance and manage payments. A retreat registration can also include optional dietary information and an emergency contact. Booking records are available to authorised studio administrators.</p>
    <p>Supabase stores studio records. Resend delivers transactional email when enabled. Stripe handles card details on its own checkout page and returns transaction references for the studio ledger.</p>
    <p>If you use an external calendar or messaging service, that provider handles the information you submit there.</p>
    <p>Use the <Link className="text-link" href="/contact">contact page</Link> to ask about your information or request its deletion.</p>
  </div></>;
}

