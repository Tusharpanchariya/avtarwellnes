import Link from "next/link";
import { randomUUID } from "node:crypto";
import { adminDb } from "@/lib/platform/db";
import { dateLabel, eventPath, money, currencies, safeUrl } from "@/lib/platform/format";
import { detailFields, toWallTime } from "@/lib/platform/forms";
import type { EventDay, EventPackage, SiteContent, WellnessEvent } from "@/lib/platform/public";
import { operate } from "./actions";

type Db = Awaited<ReturnType<typeof adminDb>>;
type Payment = { id:string; amount:number; currency:string; provider:string; reference:string; created_at:string; installment_id:string | null };
type Installment = { id:string; amount:number; due_at:string; note:string };
type Person = { id:string; name:string; email:string; phone:string; notes:string };
type Registration = { id:string; total:number; deposit:number; currency:string; state:string; created_at:string; method:string;
  events:{ id:string; title:string }; profiles:Person;
  booking_participants:{ name:string; dietary:string; emergency_contact:string; attendance:string } | null;
  payments:Payment[]; payment_installments:Installment[] };

function required<T>(result: { data:T; error:unknown }): T {
  if (result.error) throw new Error("The studio record could not be loaded.");
  return result.data;
}
function RecordForm({ section, op, id, children, compact = false }: { section:string;op:string;id?:string;children:React.ReactNode;compact?:boolean }) {
  return <form className={compact ? "admin-form admin-compact" : "admin-form"} action={operate}>
    <input type="hidden" name="section" value={section}/><input type="hidden" name="op" value={op}/>{id && <input type="hidden" name="id" value={id}/>}
    {children}</form>;
}
function Input({ label, name, value = "", type = "text", needed = false }: { label:string;name:string;value?:string|number;type?:string;needed?:boolean }) {
  return <label>{label}<input type={type} name={name} defaultValue={value} required={needed}/></label>;
}
function Text({ label, name, value = "", needed = false }: { label:string;name:string;value?:string;needed?:boolean }) {
  return <label>{label}<textarea name={name} defaultValue={value} rows={3} required={needed}/></label>;
}
function Select({ label, name, options, value }: { label:string;name:string;options:readonly (string | readonly [string,string])[];value?:string }) {
  return <label>{label}<select name={name} defaultValue={value}>{options.map(item => typeof item === "string" ?
    <option key={item}>{item}</option> : <option key={item[0]} value={item[0]}>{item[1]}</option>)}</select></label>;
}
function Save({ children = "Save changes" }: { children?:React.ReactNode }) { return <button type="submit" className="button button-small">{children}</button>; }

const baseStates = [["draft","Draft"],["published","Published"],["closed","Registration closed"],["archived","Archived"]] as const;
const decimal = (amount:number|undefined,currency:string) => amount === undefined ? "" : amount / (currency === "JPY" ? 1 : 100);

export async function EventManager({ db, section, id, page, month }: { db:Db;section:string;id?:string;page:number;month?:string }) {
  const isRetreat = section === "retreats";
  const path = `/admin/${section}`;
  let list = db.from("events").select("id,slug,title,state,starts_at,timezone,kind").order("starts_at",{ ascending:false }).range(page*25,page*25+24);
  list = isRetreat ? list.eq("kind","retreat") : list.neq("kind","retreat");
  const events = required(await list) as Partial<WellnessEvent>[];
  const data = id && id !== "new" ? required(await db.from("events").select("*,retreat_days(*),retreat_packages(*),event_meeting_links(url)").eq("id",id).maybeSingle()) : null;
  const event = data as (WellnessEvent & { event_meeting_links?:{url:string} | null }) | null;
  const zone = event?.timezone ?? "Asia/Kolkata";
  const currency = event?.currency ?? "USD";
  return <>
    <section className="admin-panel"><div className="admin-heading"><h2>{isRetreat ? "Retreat catalogue" : "Schedule"}</h2><Link className="button button-small" href={`${path}?id=new`}>{isRetreat ? "New retreat" : "New session"}</Link></div>
      {events.length ? <ul className="admin-list">{events.map(item => <li key={item.id}><Link className="text-link" href={`${path}?id=${item.id}`}>{item.title}</Link>
        <span>{dateLabel(item.starts_at!,item.timezone!,!isRetreat)} · {item.state}</span></li>)}</ul> : <p>No records yet.</p>}
      <Pagination path={path} page={page} more={events.length === 25}/>
    </section>
    {!isRetreat && <ScheduleCalendar db={db} month={month}/>}
    {(event || id === "new") && <section className="admin-panel" key={id}>
      <div className="admin-heading"><h2>{event?.title ?? (isRetreat ? "New retreat" : "New session")}</h2>
        {event && <><Link className="text-link" href={`${path}?id=${event.id}&preview=1`}>Preview</Link>{event.published_at && event.state !== "draft" && (event.kind !== "private" || event.state === "published") &&
          <Link className="text-link" href={eventPath(event)}>Public page</Link>}</>}
      </div>
      <RecordForm section={section} op="event" id={event?.id}>
        <div className="admin-fields">
          {isRetreat ? <input type="hidden" name="kind" value="retreat"/> : <Select label="Session type" name="kind" options={[["class","Class"],["workshop","Workshop"],["private","Private slot"]]} value={event?.kind}/>}
          <Select label="Publication" name="state" options={baseStates} value={event?.state}/>
          <Input label="Title" name="title" value={event?.title} needed/><Input label="URL slug" name="slug" value={event?.slug} needed/>
          <Input label="Subtitle" name="subtitle" value={event?.subtitle}/><Input label="Teacher display name" name="teacher" value={event?.teacher}/>
          <Input label="Category" name="category" value={event?.category}/><Input label="Destination" name="destination" value={event?.destination}/>
          <Input label="Venue or location" name="venue" value={event?.venue}/>
          <Select label="Format" name="format" options={[["in_person","In person"],["online","Online"]]} value={event?.format}/>
          <Input label="Private meeting URL" name="meeting_url" value={event?.event_meeting_links?.url}/>
          <Input label="Time zone (IANA)" name="timezone" value={zone} needed/>
          <Input label="Starts" name="starts_at" type="datetime-local" value={toWallTime(event?.starts_at,zone)} needed/>
          <Input label="Ends" name="ends_at" type="datetime-local" value={toWallTime(event?.ends_at,zone)} needed/>
          <Input label="Registration deadline" name="booking_deadline" type="datetime-local" value={toWallTime(event?.booking_deadline,zone)} needed/>
          <Input label="Maximum capacity" name="capacity" type="number" value={event?.capacity ?? 1} needed/>
          <Select label="Currency" name="currency" options={currencies} value={currency}/>
          <Input label="Price in selected currency" name="price" value={decimal(event?.price,currency) || 0} needed/>
          <Input label="Deposit in selected currency" name="deposit" value={decimal(event?.deposit,currency) || 0}/>
          {!isRetreat && !event ? <Input label="Number of weekly occurrences" name="repeat" type="number" value={1} needed/> : <input type="hidden" name="repeat" value="1"/>}
          <Input label="Cover image URL" name="cover_url" value={event?.cover_url}/><Input label="Cover image alt text" name="cover_alt" value={event?.cover_alt}/>
          <Input label="Introductory video URL" name="video_url" value={event?.video_url}/><Input label="Map URL" name="map_url" value={event?.map_url}/>
        </div>
        <label className="admin-check"><input type="checkbox" name="featured" defaultChecked={event?.featured}/> Feature on the website</label>
        <Text label="Full description" name="description" value={event?.description} needed/>
        <Text label="Booking policy shown at registration" name="policy" value={event?.policy}/>
        <details><summary>Additional public details</summary><div className="admin-fields">
          {Object.entries(detailFields).map(([key,label]) => <Text key={key} label={label} name={key} value={event?.details[key as keyof typeof detailFields]}/>)}
        </div></details>
        <Save>{event ? "Save changes" : "Create event"}</Save>
      </RecordForm>
    </section>}
    {event && isRetreat && <>
      <section className="admin-panel"><h2>Daily itinerary</h2>{[...(event.retreat_days ?? []).sort((a,b) => a.day_number-b.day_number),null].map((day,i) => <DayForm key={day?.id ?? "new"} event={event.id} day={day} next={i+1}/>)}</section>
      <section className="admin-panel"><h2>Accommodation and pricing</h2>{[...(event.retreat_packages ?? []),null].map(pack => <PackageForm key={pack?.id ?? "new"} event={event.id} pack={pack} currency={currency}/>)}</section>
      <section className="admin-panel"><h2>Duplicate retreat</h2><RecordForm section={section} op="duplicate" id={event.id} compact><Input label="New URL slug" name="slug" needed/><Save>Duplicate as draft</Save></RecordForm></section>
    </>}
    {event && !isRetreat && <section className="admin-panel"><h2>Attendees</h2><Link href={`/admin/bookings?event=${event.id}`} className="text-link">View bookings and attendance</Link></section>}
  </>;
}
async function ScheduleCalendar({ db,month }: { db:Db;month?:string }) {
  const selected = month && /^(20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month) ? month : new Date().toISOString().slice(0,7);
  const start = new Date(`${selected}-01T00:00:00Z`);
  const offset = (delta:number) => new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+delta,1));
  const next = offset(1);
  const count = new Date(next.getTime()-86400000).getUTCDate();
  const entries = required(await db.from("events").select("id,title,starts_at,state").neq("kind","retreat")
    .gte("starts_at",start.toISOString()).lt("starts_at",next.toISOString()).order("starts_at").limit(500)) as {
      id:string;title:string;starts_at:string;state:string;
    }[];
  const leading = (start.getUTCDay()+6)%7;
  return <section className="admin-panel"><div className="admin-heading"><h2>{new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(start)}</h2>
    <div className="admin-pager"><Link className="text-link" href={`/admin/sessions?month=${offset(-1).toISOString().slice(0,7)}`}>Previous month</Link>
      <Link className="text-link" href={`/admin/sessions?month=${next.toISOString().slice(0,7)}`}>Next month</Link></div></div>
    <p>Calendar times in UTC. Select a session to view its local schedule.</p>
    {!entries.length && <p>No sessions this month.</p>}
    <div className="admin-calendar">
      {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => <span className="calendar-label" key={day}>{day}</span>)}
      {Array.from({length:leading},(_,index) => <span className="calendar-label" aria-hidden="true" key={index}/>)}
      {Array.from({length:count},(_,index) => index+1).map(day => {
        const sessions = entries.filter(event => new Date(event.starts_at).getUTCDate() === day);
        return <div key={day} className={sessions.length ? undefined : "calendar-empty"}><strong>{day}</strong>{sessions.map(event =>
          <Link key={event.id} href={`/admin/sessions?id=${event.id}`} className="text-link">{event.title} · {event.state}</Link>)}</div>;
      })}</div>
  </section>;
}
function DayForm({ event,day,next }: { event:string;day:EventDay|null;next:number }) {
  return <div className="admin-subpanel"><RecordForm section="retreats" op="day" id={event} compact>
    {day && <input type="hidden" name="child" value={day.id}/>}<Input label="Day number" name="day_number" type="number" value={day?.day_number ?? next} needed/>
    <Input label="Day title" name="title" value={day?.title} needed/><Text label="Activities and their timings" name="activities" value={day?.activities} needed/><Save>{day ? "Save day" : "Add day"}</Save>
  </RecordForm>{day && <RecordForm section="retreats" op="remove-day" id={event} compact><input type="hidden" name="child" value={day.id}/><button className="text-link">Remove day</button></RecordForm>}</div>;
}
function PackageForm({ event,pack,currency }: { event:string;pack:EventPackage|null;currency:string }) {
  return <div className="admin-subpanel"><RecordForm section="retreats" op="package" id={event} compact>
    {pack && <input type="hidden" name="child" value={pack.id}/>}<div className="admin-fields">
    <Input label="Package or room name" name="name" value={pack?.name} needed/><Input label="Room photo URL" name="room_image" value={pack?.room_image}/>
    <Input label="Package capacity" name="capacity" type="number" value={pack?.capacity ?? 1} needed/>
    <Input label={`Price (${currency})`} name="price" value={decimal(pack?.price,currency)} needed/>
    <Input label={`Deposit (${currency})`} name="deposit" value={decimal(pack?.deposit,currency)}/></div>
    <Text label="Room or package details" name="description" value={pack?.description}/><Save>{pack ? "Save package" : "Add package"}</Save>
  </RecordForm>{pack && <RecordForm section="retreats" op="remove-package" id={event} compact><input type="hidden" name="child" value={pack.id}/><button className="text-link">Remove unused package</button></RecordForm>}</div>;
}

function Pagination({ path,page,more }: { path:string;page:number;more:boolean }) {
  const href = (target:number) => `${path}${path.includes("?") ? "&" : "?"}page=${target+1}`;
  return <div className="admin-pager">{page>0 && <Link className="text-link" href={href(page-1)}>Previous page</Link>}
    {more && <Link className="text-link" href={href(page+1)}>Next page</Link>}</div>;
}

export async function BookingManager({ db,section,id,state,q,event,page }: { db:Db;section:string;id?:string;state?:string;q?:string;event?:string;page:number }) {
  const path = `/admin/${section}`;
  const search = (q ?? "").replace(/[%_,()]/g," ").trim().slice(0,100);
  let query = db.from("bookings").select("id,state,currency,total,created_at,events(title),profiles!inner(name,email)").order("created_at",{ ascending:false }).range(page*25,page*25+24);
  if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`,{ referencedTable:"profiles" });
  if (state && ["pending","confirmed","cancelled","expired","waitlisted"].includes(state)) query = query.eq("state",state);
  if (event) query = query.eq("event_id",event);
  const records = required(await query) as unknown as Registration[];
  const selected = id ? required(await db.from("bookings").select("*,events(id,title),profiles(*),booking_participants(*),payments(*),payment_installments(*)").eq("id",id).maybeSingle()) as unknown as Registration | null : null;
  const owner = selected ? Boolean((await db.rpc("is_owner")).data) : false;
  const activity = selected ? required(await db.from("audit_logs").select("id,action,created_at").eq("object_id",selected.id).order("created_at",{ascending:false}).limit(50)) : [];
  const params = new URLSearchParams();
  if (q) params.set("q",q);
  if (state) params.set("state",state);
  if (event) params.set("event",event);
  const filterPath = `${path}?${params}`;
  return <><section className="admin-panel">
    <div className="admin-heading"><h2>{section === "payments" ? "Payment accounts" : "Registrations"}</h2><a className="text-link" href={`/api/participants${event ? `?event=${encodeURIComponent(event)}` : ""}`}>Export participant CSV</a></div>
    <form className="admin-filter" action={path}><Input label="Search name or email" name="q" value={q}/><Select label="Booking status" name="state" options={[["","All"],"pending","confirmed","waitlisted","cancelled","expired"]} value={state}/>
      {event && <input type="hidden" name="event" value={event}/>}<Save>Filter</Save></form>
    {records.length ? <ul className="admin-list">{records.map(item => <li key={item.id}><Link className="text-link" href={`${filterPath}&id=${item.id}`}>{item.profiles.name} · {item.events.title}</Link><span>{item.state} · {money(item.total,item.currency)}</span></li>)}</ul> : <p>No bookings match.</p>}
    <Pagination path={filterPath} page={page} more={records.length === 25}/>
  </section>{selected && <><BookingDetail item={selected} section={section} owner={owner}/><section className="admin-panel"><h2>Booking history</h2>
    <ul className="admin-list">{(activity ?? []).map(row => <li key={row.id}>{row.action.replace("bookings.","Booking ")} · {dateLabel(row.created_at,"UTC",true)} UTC</li>)}</ul>
  </section></>}</>;
}

function BookingDetail({ item,section,owner }: { item:Registration;section:string;owner:boolean }) {
  const participant = item.booking_participants;
  const paid = item.payments.reduce((sum,payment) => sum+payment.amount,0);
  const stripe = Boolean(process.env.STRIPE_SECRET_KEY);
  const instalmentOptions = item.payment_installments.map(row => [row.id,`${money(row.amount,item.currency)} · ${dateLabel(row.due_at,"UTC")}`] as const);
  return <section className="admin-panel"><h2>{item.events.title}</h2>
    <p>{participant?.name ?? item.profiles.name} · {item.profiles.email} {item.profiles.phone && `· ${item.profiles.phone}`}</p>
    <p>Booking {item.id} · {item.state} · {item.method} · {dateLabel(item.created_at,"UTC",true)} UTC</p>
    {participant?.dietary && <p>Dietary requirements: {participant.dietary}</p>}{participant?.emergency_contact && <p>Emergency contact: {participant.emergency_contact}</p>}
    <p>Total {money(item.total,item.currency)} · Deposit {money(item.deposit,item.currency)} · Received {money(paid,item.currency)} · Balance {money(item.total-paid,item.currency)}</p>
    {participant && <RecordForm section={section} op="attendance" id={item.id} compact>
      <Select label="Attendance" name="attendance" options={["unmarked","attended","absent"]} value={participant.attendance}/><Save>Save attendance</Save>
    </RecordForm>}
    {["pending","confirmed","waitlisted"].includes(item.state) && <RecordForm section={section} op="booking" id={item.id} compact>
      <Select label="Change booking status" name="target" options={item.state === "pending" ? ["confirmed","cancelled"] : ["cancelled"]}/><Save>Update booking</Save>
    </RecordForm>}
    {owner && <details><summary>Manual bank payments and refunds</summary><RecordForm section={section} op="manual" id={item.id} compact>
      <Input label="Bank transfer or refund reference" name="reference" needed/><Input label={`Amount (${item.currency})`} name="amount" needed/>
      {instalmentOptions.length>0 && <Select label="Apply to instalment" name="instalment" options={[["","General balance"],...instalmentOptions]}/>}
      <label className="admin-check"><input type="checkbox" name="refund"/> Record a bank refund already issued</label><Save>Record transaction</Save>
    </RecordForm></details>}
    <details><summary>Instalment schedule</summary><ul className="admin-list">{item.payment_installments.map(row =>
      <li key={row.id}>{money(row.amount,item.currency)} · {dateLabel(row.due_at,"UTC")} · {money(item.payments.filter(payment => payment.installment_id===row.id).reduce((sum,payment)=>sum+payment.amount,0),item.currency)} received {row.note && `· ${row.note}`}</li>)}</ul>
      <RecordForm section={section} op="instalment" id={item.id} compact><Input label={`Amount (${item.currency})`} name="amount" needed/>
        <Input label="Due date (UTC)" name="due" type="date" needed/><Input label="Note" name="note"/><Save>Add instalment</Save>
      </RecordForm>
    </details>
    {stripe && item.total>paid && <details><summary>Generate Stripe payment link</summary><RecordForm section={section} op="payment-link" id={item.id} compact>
      <Select label="Payment amount" name="instalment" options={[["","Deposit or remaining balance"],...instalmentOptions]}/><Save>Create Stripe checkout</Save>
    </RecordForm></details>}
    <h3>Transaction history</h3>
    {item.payments.length ? <ul className="admin-list">{item.payments.map(payment => <li key={payment.id}><div><strong>{money(payment.amount,payment.currency)}</strong> · {payment.provider} · {dateLabel(payment.created_at,"UTC")}<p>{payment.reference}</p></div>
      {owner && stripe && payment.provider === "stripe" && payment.amount>0 && <details><summary>Request refund</summary><RecordForm section={section} op="stripe-refund" id={item.id} compact>
        <input type="hidden" name="payment" value={payment.id}/><input type="hidden" name="refund_key" value={randomUUID()}/>
        <Input label={`Refund amount (${payment.currency})`} name="amount" needed/><Save>Request Stripe refund</Save>
      </RecordForm></details>}</li>)}</ul> : <p>No payments recorded.</p>}
  </section>;
}

export async function OperationsBoard({ db,section,id,page }: { db:Db;section:string;id?:string;page:number }) {
  const path = `/admin/${section}`;
  if (section === "participants") {
    const entries = required(await db.from("profiles").select("id,name,email,phone,notes").order("name").range(page*25,page*25+24)) as Person[];
    const person = id ? required(await db.from("profiles").select("*").eq("id",id).maybeSingle()) as Person | null : null;
    const bookings = person ? required(await db.from("bookings").select("id,state,total,currency,events(title,starts_at),payments(amount)").eq("profile_id",person.id).order("created_at",{ ascending:false }).limit(100)) as unknown as {
      id:string;state:string;total:number;currency:string;events:{title:string;starts_at:string};payments:{amount:number}[];
    }[] : [];
    return <><section className="admin-panel"><h2>Participant directory</h2>{entries.length ? <ul className="admin-list">{entries.map(entry =>
      <li key={entry.id}><Link className="text-link" href={`${path}?id=${entry.id}`}>{entry.name}</Link><span>{entry.email}</span></li>)}</ul> : <p>No participants yet.</p>}
      <Pagination path={path} page={page} more={entries.length === 25}/></section>
      {person && <section className="admin-panel"><h2>{person.name}</h2><p>{person.email} {person.phone && `· ${person.phone}`}</p>
        <RecordForm section={section} op="participant" id={person.id}><Text label="Internal booking notes" name="notes" value={person.notes}/><Save/></RecordForm>
        <h3>Registration and payment history</h3><ul className="admin-list">{bookings.map(booking => <li key={booking.id}>
          <Link className="text-link" href={`/admin/bookings?id=${booking.id}`}>{booking.events.title}</Link>
          <span>{dateLabel(booking.events.starts_at,"UTC")} · {booking.state} · {money(booking.payments.reduce((sum,p) => sum+p.amount,0),booking.currency)} received</span>
        </li>)}</ul></section>}
    </>;
  }
  if (section === "enquiries") {
    const entries = required(await db.from("enquiries").select("*").order("created_at",{ ascending:false }).range(page*25,page*25+24)) as {
      id:string;name:string;email:string;interest:string;message:string;status:string;created_at:string;
    }[];
    return <section className="admin-panel"><h2>Enquiry inbox</h2>{entries.length ? entries.map(entry =>
      <article className="admin-subpanel" key={entry.id}><h3>{entry.interest} · {entry.name}</h3><p>{entry.email} · {dateLabel(entry.created_at,"UTC")}</p><p className="whitespace-pre-wrap">{entry.message}</p>
        <RecordForm section={section} op="enquiry" id={entry.id} compact><Select label="Status" name="status" options={["new","read","resolved"]} value={entry.status}/><Save>Update status</Save></RecordForm>
      </article>) : <p>No enquiries yet.</p>}<Pagination path={path} page={page} more={entries.length === 25}/></section>;
  }
  if (section === "testimonials") {
    const entries = required(await db.from("testimonials").select("*").order("consent_at",{ ascending:false }).range(page*25,page*25+24)) as {
      id:string;booking_id:string;attribution:string;body:string;published:boolean;
    }[];
    const candidates = required(await db.from("bookings").select("id,events!inner(title,ends_at),booking_participants!inner(name,attendance)")
      .eq("state","confirmed").eq("booking_participants.attendance","attended").lt("events.ends_at",new Date().toISOString()).limit(100)) as unknown as {
      id:string;events:{title:string};booking_participants:{name:string};
    }[];
    return <section className="admin-panel"><h2>Participant testimonials</h2><p>Use approved quotes from a participant who attended a completed event.</p>
      <div className="admin-list">{entries.map(entry => <details key={entry.id}><summary>{entry.attribution} · {entry.published ? "Published" : "Draft"}</summary>
        <RecordForm section={section} op="testimonial"><input type="hidden" name="booking_id" value={entry.booking_id}/>
          <Input label="Approved attribution" name="attribution" value={entry.attribution} needed/><Text label="Participant quote" name="body" value={entry.body} needed/>
          <label className="admin-check"><input name="consent" type="checkbox" required/> Permission reconfirmed</label>
          <label className="admin-check"><input name="published" type="checkbox" defaultChecked={entry.published}/> Publish quote</label><Save/>
        </RecordForm>
      </details>)}</div>
      {candidates.length>0 && <RecordForm section={section} op="testimonial"><Select label="Verified booking" name="booking_id" options={candidates.map(row => [row.id,`${row.booking_participants.name} · ${row.events.title}`])}/>
        <Input label="Approved attribution" name="attribution" needed/><Text label="Participant quote" name="body" needed/>
        <label className="admin-check"><input name="consent" type="checkbox" required/> Participant approved this quote and attribution</label>
        <label className="admin-check"><input name="published" type="checkbox"/> Publish quote</label><Save>Add testimonial</Save>
      </RecordForm>}<Pagination path={path} page={page} more={entries.length === 25}/></section>;
  }
  if (section === "media") {
    const assets = required(await db.from("media_assets").select("*").order("created_at",{ ascending:false }).range(page*25,page*25+24)) as { id:string;url:string;alt:string }[];
    return <section className="admin-panel"><h2>Media library</h2><p>Upload an approved photograph and copy its URL into a cover, room or gallery field. Images are resized and converted to WebP.</p>
      <RecordForm section={section} op="media"><label>Photos (up to 4 MB total)<input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple required/></label>
        <Text label="Alt text, one line per image in upload order" name="alt" needed/><Save>Upload photos</Save></RecordForm>
      <div className="admin-media">{assets.map(asset => <figure key={asset.id}>
        {/* Media is already resized and served by Supabase Storage. */}
        <img src={safeUrl(asset.url)} alt={asset.alt} loading="lazy" width={360} height={240}/><figcaption>{asset.alt}</figcaption>
        <label>Image URL<input readOnly value={asset.url}/></label>
      </figure>)}</div><Pagination path={path} page={page} more={assets.length === 25}/></section>;
  }

  const slug = section === "teacher" ? "teacher" : section === "settings" ? "booking-settings" : id;
  const entry = slug && slug !== "new" ? required(await db.from("site_content").select("*").eq("slug",slug).maybeSingle()) as SiteContent | null : null;
  const entries = section === "content" ? required(await db.from("site_content").select("*").in("kind",["page","journal"]).order("updated_at",{ ascending:false }).range(page*25,page*25+24)) as SiteContent[] : [];
  return <section className="admin-panel">
    <div className="admin-heading"><h2>{section === "teacher" ? "Teacher profile" : section === "settings" ? "Bank transfer instructions" : "Content library"}</h2>
      {section === "content" && <Link className="button button-small" href={`${path}?id=new`}>New content</Link>}</div>
    {section === "content" && <><p>Page slugs can override the corresponding public page copy. Use <code>home</code>, <code>about</code>, <code>privacy</code>, <code>terms</code>, <code>cancellation</code>, <code>sound-healing</code>, <code>kundalini</code> or <code>private-sessions</code>.</p>
      <ul className="admin-list">{entries.map(value => <li key={value.slug}><Link className="text-link" href={`${path}?id=${value.slug}`}>{value.title}</Link><span>{value.kind} · {value.published ? "Published" : "Draft"}</span></li>)}</ul>
      <Pagination path={path} page={page} more={entries.length === 25}/></>}
    {section === "teacher" && <p>Use verified biographical details, training, credentials and teaching history. Upload an approved portrait in the media library.</p>}
    {section === "settings" && <p>Saved bank instructions appear to registered visitors who select manual transfer. Leave the instructions empty to hide that option.</p>}
    {(section !== "content" || id) && <RecordForm section={section} op="content" id={slug}>
      {section === "content" && <><Select label="Content type" name="kind" options={["page","journal"]} value={entry?.kind}/><Input label="URL slug" name="slug" value={entry?.slug} needed/></>}
      <Input label="Title or teacher name" name="title" value={entry?.title} needed/>
      <Text label={section === "teacher" ? "Approved biography and qualifications" : "Body"} name="body" value={entry?.body}/>
      {section === "teacher" && <><Input label="Approved teacher introduction video URL" name="video_url" value={entry?.video_url}/>
        <Input label="Teacher social profile URL" name="social_url" value={entry?.social_url}/></>}
      {section !== "settings" && <><Input label="Approved photo URL" name="photo_url" value={entry?.photo_url}/>
        <label className="admin-check"><input name="published" type="checkbox" defaultChecked={entry?.published}/> Publish on the website</label></>}
      <Save/>
    </RecordForm>}
  </section>;
}
