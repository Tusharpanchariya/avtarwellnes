import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export function databaseSettings() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && key ? { url, key } : null;
}

export function publicDb() {
  const config = databaseSettings();
  return config && createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function serviceDb() {
  const config = databaseSettings();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return config && key ? createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

export async function sessionDb() {
  const config = databaseSettings();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: values => {
        try {
          for (const { name, value, options } of values) store.set(name, value, options);
        } catch {
          // The request proxy handles cookie rotation when rendering Server Components.
        }
      },
    },
  });
}

export async function adminDb() {
  const db = await sessionDb();
  if (!db) redirect("/admin/login?state=setup");
  const { data } = await db.auth.getClaims();
  if (!data?.claims.sub) redirect("/admin/login");
  const { data: authorized } = await db.rpc("is_admin");
  if (!authorized) redirect("/admin/login?state=denied");
  return db;
}
