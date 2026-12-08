"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { reset:() => void }) {
  return <section className="wrap page-intro">
    <p className="eyebrow">Service unavailable</p>
    <h1>This page could not load.</h1>
    <p>Please retry in a moment or return to the homepage.</p>
    <div className="actions">
      <button className="button" onClick={reset}>Try again</button>
      <Link className="text-link self-center" href="/">Return home</Link>
    </div>
  </section>;
}
