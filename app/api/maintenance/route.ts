import { serviceDb } from "@/lib/platform/db";
import { deliverNotifications } from "@/lib/platform/notifications";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response(null,{ status:401 });
  const db = serviceDb();
  if (!db) return new Response(null,{ status:503 });
  const maintenance = await db.rpc("maintain_bookings");
  if (maintenance.error) return new Response(null,{ status:500 });
  await deliverNotifications();
  return new Response(null,{ status:204 });
}
