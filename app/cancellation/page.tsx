import Link from "next/link";
import { Intro } from "@/components/sections";
import { pageMeta } from "@/lib/metadata";
import { publicContent } from "@/lib/platform/public";

export const metadata = pageMeta("Cancellation and Refund Policy","Find the cancellation and refund terms for studio bookings.","/cancellation");
export const dynamic = "force-dynamic";
export default async function Cancellation() {
  const [policy] = await publicContent("page","cancellation");
  return <><Intro eyebrow="Website information" title={policy?.title ?? "Cancellation and refund policy"}/>
    <div className="wrap prose pb-24">{policy ? <p className="whitespace-pre-wrap">{policy.body}</p> :
      <p>Cancellation and refund terms are shown on the event and registration pages before booking. The studio-wide policy is awaiting approval.</p>}
      <p>For help with an existing booking, <Link className="text-link" href="/contact">contact the studio</Link> with your booking reference.</p></div></>;
}
