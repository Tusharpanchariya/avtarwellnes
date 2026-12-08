import Link from "next/link";
import { adminDb } from "@/lib/platform/db";
import { adminSections } from "@/lib/platform/admin-nav";
import { signOut } from "../login/actions";

export const metadata = { title: "Operations", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const db = await adminDb();
  const { data:owner } = await db.rpc("is_owner");
  return <div className="admin-shell wrap">
    <aside className="admin-nav"><h2>Studio admin</h2><nav aria-label="Administration">{adminSections.filter(([slug]) => slug !== "settings" || owner).map(([slug,label]) =>
      <Link key={slug} href={slug ? `/admin/${slug}` : "/admin"}>{label}</Link>)}</nav>
      <form action={signOut}><button className="text-link" type="submit">Sign out</button></form>
    </aside>
    <div className="admin-main">{children}</div>
  </div>;
}
