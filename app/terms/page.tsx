import { publicContent } from "@/lib/platform/public";
import Link from "next/link";
import { Intro } from "@/components/sections";
import { pageMeta } from "@/lib/metadata";

export const metadata = pageMeta("Terms", "Website information about wellness enquiries, bookings and confirmed arrangements.", "/terms");

export const dynamic = "force-dynamic";
export default async function Terms() {
  const [approved] = await publicContent("page","terms");
  if (approved) return <><Intro eyebrow="Website information" title={approved.title}/><div className="wrap prose pb-24 whitespace-pre-wrap">{approved.body}</div></>;
  return <><Intro eyebrow="Website information" title="Terms"/><div className="wrap prose pb-24"><p>Submitting a form sends an enquiry. A session or retreat booking requires confirmation with the applicable price, schedule, cancellation and refund terms.</p><p>The practices are offered for personal wellness and education. Participation is optional, and you can adapt or stop a practice at any time.</p><p>Please use the <Link className="text-link" href="/contact">contact page</Link> for questions about a specific booking.</p></div></>;
}

