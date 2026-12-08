import { publicContent } from "@/lib/platform/public";
import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/cormorant-garamond/wght.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/dm-sans";
import { brand, siteUrl, instagram, contactEmail, whatsapp } from "@/lib/content";
import { Header, Mark } from "@/components/header";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: brand, template: `%s | ${brand}` },
  description: "Sound healing, Kundalini practices and private meditation sessions.",
  robots: process.env.SITE_INDEXABLE === "true" ? undefined : { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [teacher] = await publicContent("teacher","teacher").catch(() => []);
  const displayName = teacher?.title || brand;
  return <html lang="en"><body>
    <a className="skip" href="#main">Skip to content</a>
    <Header brand={displayName} />
    <main id="main">{children}</main>
    <footer className="footer">
      <div className="wrap footer-grid">
        <div><Link href="/" className="brand"><Mark /><span>{displayName}</span></Link><p>Sound, breath and practices for presence.</p></div>
        <div className="footer-links"><Link href="/about">About</Link><Link href="/experiences">Experiences</Link><Link href="/retreats">Retreats</Link><Link href="/past-experiences">Past experiences</Link></div>
        <div className="footer-links"><Link href="/contact">Contact</Link><Link href="/testimonials">Testimonials</Link><Link href="/journal">Journal</Link>{contactEmail && <a href={`mailto:${contactEmail}`}>Email</a>}{whatsapp && <a href={whatsapp}>WhatsApp</a>}{instagram && <a href={instagram}>Instagram</a>}</div>
      </div>
      <div className="wrap footer-bottom"><span>© {brand}</span><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cancellation">Cancellation and refunds</Link></div></div>
    </footer>
  </body></html>;
}

