"use server";
import { redirect } from "next/navigation";
import { sessionDb } from "@/lib/platform/db";

export async function signIn(form: FormData) {
  const db = await sessionDb();
  if (!db) redirect("/admin/login?state=setup");
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password || email.length > 254 || password.length > 200) redirect("/admin/login?state=invalid");
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) redirect("/admin/login?state=invalid");
  const { data } = await db.rpc("is_admin");
  if (!data) {
    await db.auth.signOut();
    redirect("/admin/login?state=denied");
  }
  redirect("/admin");
}

export async function signOut() {
  const db = await sessionDb();
  if (db) await db.auth.signOut();
  redirect("/admin/login");
}
