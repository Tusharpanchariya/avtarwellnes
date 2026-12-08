import { adminDb } from "@/lib/platform/db";

function csv(value: unknown) {
  const cell = String(value ?? "");
  return `"${(/^[\s]*[=+\-@]/.test(cell) ? "'" : "") + cell.replaceAll('"','""')}"`;
}
export async function GET(request: Request) {
  const db = await adminDb();
  const event = new URL(request.url).searchParams.get("event");
  const rows: string[] = ["Name,Email,Phone,Event,State,Attendance"];
  for (let start=0; ; start+=500) {
    let query = db.from("bookings").select("state,events(title),profiles(name,email,phone),booking_participants(name,attendance)")
      .order("id").range(start,start+499);
    if (event) query = query.eq("event_id",event);
    const { data,error } = await query;
    if (error) return new Response("Export unavailable.",{ status:500 });
    const entries = data as unknown as { state:string; events?:{title:string}; profiles?:{name:string;email:string;phone:string}; booking_participants?:{name:string;attendance:string} }[];
    for (const row of entries) rows.push([row.booking_participants?.name ?? row.profiles?.name,row.profiles?.email,row.profiles?.phone,row.events?.title,row.state,row.booking_participants?.attendance].map(csv).join(","));
    if (entries.length<500) break;
  }
  return new Response(rows.join("\r\n"),{ headers:{ "Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="participants.csv"',"Cache-Control":"private, no-store" } });
}
