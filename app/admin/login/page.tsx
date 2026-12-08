import { Intro } from "@/components/sections";
import { databaseSettings } from "@/lib/platform/db";
import { signIn } from "./actions";

export const metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const { state } = await searchParams;
  const available = Boolean(databaseSettings());
  return <><Intro eyebrow="Avtar Wellness" title="Admin sign in"><p>Manage your schedule, retreats and registrations.</p></Intro>
    <div className="wrap pb-24">
      {!available ? <p role="status">Connect Supabase to enable administrator access.</p> :
        <form action={signIn} className="form max-w-xl">
          {state === "invalid" && <p role="alert">The email or password was incorrect.</p>}
          {state === "denied" && <p role="alert">Your account does not have admin access.</p>}
          <label>Email<input type="email" name="email" autoComplete="username" required/></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" required/></label>
          <button className="button">Sign in</button>
        </form>}
    </div></>;
}
