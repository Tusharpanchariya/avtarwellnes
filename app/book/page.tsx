import Link from "next/link";
import { Intro } from "@/components/sections";

export const metadata = { title:"Booking status",robots:{index:false,follow:false} };
export default async function Book({ searchParams }: { searchParams:Promise<{state?:string}> }) {
  const { state } = await searchParams;
  const emailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.ENQUIRY_FROM_EMAIL);
  return <><Intro eyebrow="Registration" title={state === "return" ? "Payment verification" : state === "cancel" ? "Checkout closed" : "Find an experience"}>
    <p>{state === "return" ? `A booking is updated after the payment provider verifies the transaction. ${emailConfigured ? "Check your email for confirmation." : "Contact the studio if you need to confirm your booking status."}` :
      state === "cancel" ? "Checkout was closed. A provisional reservation may remain until the hold expires. Contact the studio if you need to continue payment." :
      "Choose a class, private session or retreat to review its schedule and availability."}</p></Intro>
    <div className="wrap pb-24 actions"><Link className="button" href="/classes">Browse classes</Link><Link className="text-link self-center" href="/contact">Contact the studio</Link></div></>;
}
