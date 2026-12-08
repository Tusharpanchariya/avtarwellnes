import Link from "next/link";

export default function NotFound() {
  return <section className="wrap page-intro"><p className="eyebrow">Page unavailable</p><h1>We couldn’t find that page.</h1><Link className="button" href="/">Return home</Link></section>;
}
