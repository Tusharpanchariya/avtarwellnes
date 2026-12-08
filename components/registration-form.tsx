"use client";
import { useActionState, useState } from "react";
import { money } from "@/lib/platform/format";
import type { RegisterResult } from "@/app/book/actions";

export function RegistrationForm({ options, currency, policy, card, bank, retreat, submit }: {
  options:{ id:string;name:string;price:number;deposit:number;seats:number }[];
  currency:string;policy:string;card:boolean;bank:boolean;retreat:boolean;
  submit:(state:RegisterResult,form:FormData)=>Promise<RegisterResult>;
}) {
  const [selection,setSelection] = useState(options[0].id);
  const chosen = options.find(row => row.id === selection) ?? options[0];
  const [state, action, pending] = useActionState(submit,{message:""});
  const pay = chosen.price>0 && chosen.seats>0;
  const [visitor,setVisitor] = useState({ name:"",email:"",phone:"",dietary:"",emergency:"" });
  const edit = (key:keyof typeof visitor) => ({ value:visitor[key],onChange:(event:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>) => setVisitor(previous => ({...previous,[key]:event.target.value})) });
  if (state.reference && !state.retry) return <section className="form" aria-live="polite"><p>{state.message}</p>
    <p>Reference <strong className="break-all">{state.reference}</strong></p>{state.bank && <p className="whitespace-pre-wrap">{state.bank}</p>}</section>;
  return <form className="form" action={action} aria-busy={pending}>
    {options[0].id && <label>Accommodation or package<select name="package" value={selection} onChange={event => setSelection(event.target.value)}>
      {options.map(row => <option key={row.id} value={row.id}>{row.name} · {money(row.price,currency)}{row.seats ? "" : " · Waitlist"}</option>)}
    </select></label>}
    <input type="hidden" name="price" value={chosen.price}/><input type="hidden" name="currency" value={currency}/>
    <p><strong>{money(chosen.price,currency)}</strong>{chosen.deposit>0 && ` · Deposit ${money(chosen.deposit,currency)}`}
      <br/>{chosen.seats ? `${chosen.seats} place${chosen.seats === 1 ? "" : "s"} available` : "Waitlist · No payment due"}</p>
    <label>Full name<input name="name" {...edit("name")} required maxLength={100} autoComplete="name"/></label>
    <label>Email<input name="email" {...edit("email")} type="email" required maxLength={254} autoComplete="email"/></label>
    <label>Phone, including country code<input type="tel" name="phone" {...edit("phone")} maxLength={60} autoComplete="tel"/></label>
    {retreat && <><label>Dietary requirements, if relevant<textarea name="dietary" {...edit("dietary")} rows={2} maxLength={1000}/></label>
      <label>Emergency contact name and number, if relevant<input name="emergency" {...edit("emergency")} maxLength={250}/></label></>}
    <div className="trap" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off"/></div>
    {pay ? <>
      <label>Payment method<select name="method" disabled={!card && !bank}>{card && <option value="card">Card via Stripe</option>}{bank && <option value="bank">Bank transfer</option>}</select></label>
      {card && chosen.deposit>0 && <label className="consent"><input type="checkbox" name="pay_full"/> Pay in full when using a card</label>}
    </> : <input type="hidden" name="method" value={chosen.seats ? "bank" : "waitlist"}/>}
    <details open><summary>Booking policy</summary><p className="whitespace-pre-wrap">{policy}</p></details>
    <label className="consent"><input name="consent" type="checkbox" required/> I accept the booking policy and agree to be contacted about this registration.</label>
    {(!pay || card || bank) ? <button className="button" disabled={pending}>{pending ? "Submitting…" : chosen.seats ? "Submit registration" : "Join the waitlist"}</button> :
      <p>Online payment is currently unavailable. Please contact the studio.</p>}
    <p role="status" className="status error">{state.message}</p>
  </form>;
}

