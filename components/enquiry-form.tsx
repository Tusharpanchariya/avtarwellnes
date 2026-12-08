"use client";

import { type FormEvent, useRef, useState } from "react";
import { topics, type Topic } from "@/lib/topics";

export function EnquiryForm({ interest, retreat, available }: { interest: Topic; retreat?: string; available: boolean }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ message: string; ok: boolean }>();
  const [topic, setTopic] = useState(interest);
  const previous = useRef<{ body: string; id: string } | null>(null);
  const inFlight = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !available) return;
    inFlight.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    const fields = { ...Object.fromEntries(data), consent: data.get("consent") === "on", retreat: topic === "Retreat" ? retreat : undefined };
    const body = JSON.stringify(fields);
    if (previous.current?.body !== body) previous.current = { body, id: crypto.randomUUID() };
    setPending(true);
    setResult(undefined);
    try {
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": previous.current.id },
        body,
      });
      const { message } = await response.json();
      setResult({ message, ok: response.ok });
      if (response.ok) {
        form.reset();
        previous.current = null;
      }
    } catch {
      setResult({ message: "The submission could not be verified. Please try again.", ok: false });
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return <form className="form" onSubmit={submit} aria-busy={pending}>
    <label>Name<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
    <label>I’m interested in<select name="interest" value={topic} onChange={event => setTopic(event.target.value as Topic)}>{topics.map(value => <option key={value}>{value}</option>)}</select></label>
    <label>Message<textarea name="message" required minLength={10} maxLength={2000} placeholder={topic === "Private session" ? "Tell me what you’re looking for and share your preferred days or time zone." : "Tell me a little about what you’re looking for."}/></label>
    <div className="trap" aria-hidden="true"><label>Leave this blank<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    <label className="consent"><input type="checkbox" name="consent" required/><span>I agree to be contacted about this enquiry. Please see the <a className="text-link" href="/privacy">privacy notice</a>.</span></label>
    {available ? <button className="button" disabled={pending} type="submit">{pending ? "Sending…" : "Send enquiry"}</button> : <p className="content-note">Online enquiries will open when the studio enables the booking inbox.</p>}
    <p role="status" className={`status${result && !result.ok ? " error" : ""}`}>{result?.message}</p>
  </form>;
}

