import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("registration, inventory, permissions and the payment ledger", async () => {
  const db = new PGlite();
  const owner = randomUUID();
  const operator = randomUUID();
  const ordinary = randomUUID();
  async function role(name, uid = "") {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);
    if (name) await db.exec(`set role ${name}`);
  }
  async function scalar(query, params = []) {
    const { rows } = await db.query(query,params);
    return rows.length ? Object.values(rows[0])[0] : undefined;
  }
  const defaults = {
    kind:"retreat",state:"published",slug:"qa-retreat",title:"QA-only retreat",subtitle:"",
    description:"Test fixture, never published to a live site.",teacher:"",category:"",destination:"",venue:"",
    format:"online",timezone:"UTC",starts_at:"2099-05-01T10:00:00Z",ends_at:"2099-05-02T10:00:00Z",
    booking_deadline:"2099-05-01T09:00:00Z",capacity:2,currency:"USD",price:10000,deposit:3000,featured:false,
    cover_url:"",cover_alt:"",video_url:"",map_url:"",policy:"QA policy.",details:{},
  };
  async function save(data, id = null, repeat = []) {
    return scalar("select public.save_event($1,$2::jsonb,$3,$4,$5::jsonb)",[id,JSON.stringify(data),"https://example.test/meeting",1+repeat.length,JSON.stringify(repeat)]);
  }
  function register(eventId, packageId, email, method = "card", key = randomUUID(), cost = 10000) {
    return db.query("select * from public.register_event($1,$2,$3,$4,$5,'+10000000001','Private dietary note','Private emergency contact',$6,$7,$8,'USD')",
      [eventId,packageId,key,"Test Participant",email,method,defaults.policy,cost]).then(result => result.rows[0]);
  }
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;
      create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
      create table storage.objects(bucket_id text); alter table storage.objects enable row level security;`);
    await db.exec(await readFile(new URL("../supabase/migrations/202612080001_platform.sql",import.meta.url),"utf8"));
    await db.query("insert into auth.users values($1),($2),($3)",[owner,ordinary,operator]);
    await db.query("insert into admin_roles values($1,'owner'),($2,'operator')",[owner,operator]);
    await role("authenticated",ordinary);
    assert.equal(await scalar("select public.is_admin()"),false);
    await assert.rejects(save(defaults),/Access denied/);
    assert.equal(await scalar("select count(*)::int from profiles"),0);
    await role("authenticated",owner);
    assert.equal(await scalar("select public.is_admin()"),true);
    const retreat = await save(defaults);
    const archivedDraft = await save({ ...defaults,slug:"internal",state:"draft" });
    await save({ ...defaults,slug:"internal",state:"archived" },archivedDraft);
    const duplicate = await scalar("select public.duplicate_retreat($1,'qa-draft')",[retreat]);
    assert.equal(await scalar("select state from events where id=$1",[duplicate]),"draft");
    const room = await scalar("insert into retreat_packages(event_id,name,capacity,price,deposit) values($1,'Single room',1,10000,3000) returning id",[retreat]);
    await db.query("insert into retreat_days(event_id,day_number,title,activities) values($1,1,'Arrival','10:00 opening')",[retreat]);
    await save({ ...defaults,kind:"private",slug:"private-1",capacity:1,starts_at:"2099-06-01T10:00Z",ends_at:"2099-06-01T11:00Z",
      booking_deadline:"2099-06-01T09:00Z" },null,[{ number:2,start:"2099-06-08T10:00Z",end:"2099-06-08T11:00Z",deadline:"2099-06-08T09:00Z" }]);
    assert.equal(await scalar("select count(*)::int from events where slug like 'private-1%'"),2);
    await assert.rejects(save({ ...defaults,kind:"workshop",slug:"overlapping",starts_at:"2099-06-01T10:30Z",ends_at:"2099-06-01T11:30Z",
      booking_deadline:"2099-06-01T09:00Z" }),/overlaps/);
    await role("anon");
    assert.equal(await scalar("select count(*)::int from events where slug in ('qa-draft','internal')"),0);
    assert.equal(await scalar("select count(*)::int from retreat_days where event_id=$1",[retreat]),1);
    await assert.rejects(db.query("select * from booking_participants"),/permission denied/);
    await assert.rejects(db.query("select * from event_meeting_links"),/permission denied/);
    await assert.rejects(register(retreat,room,"blocked@example.test"),/permission denied/);
    await role("service_role");
    await assert.rejects(register(retreat,room,"changed@example.test","card",randomUUID(),9000),/Pricing changed/);
    const key = randomUUID();
    const [first,second] = await Promise.all([
      register(retreat,room,"first@example.test","card",key),
      register(retreat,room,"second@example.test","bank"),
    ]);
    assert.equal(first.state,"pending");
    assert.equal(second.state,"waitlisted");
    assert.equal((await register(retreat,room,"first@example.test","card",key)).id,first.id);
    assert.equal(await scalar("select event_seats($1,$2)",[retreat,room]),0);
    const { rows:[attempt] } = await db.query("select * from public.reserve_checkout($1)",[first.id]);
    assert.equal(attempt.amount,3000);
    await assert.rejects(db.query("select record_stripe_payment($1,$2,'cs_qa','pi_qa',1,'usd')",[attempt.id,first.id]),/mismatch/);
    for (let replay=0;replay<2;replay++) {
      await db.query("select record_stripe_payment($1,$2,'cs_qa','pi_qa',3000,'usd')",[attempt.id,first.id]);
    }
    assert.equal(await scalar("select count(*)::int from payments where booking_id=$1",[first.id]),1);
    assert.equal(await scalar("select state from bookings where id=$1",[first.id]),"confirmed");
    assert.equal(await scalar("select balance from booking_balances where id=$1",[first.id]),7000);
    await db.query("select record_stripe_refund('pi_qa','re_qa',500,'usd')");
    assert.equal(await scalar("select balance from booking_balances where id=$1",[first.id]),7500);
    await role("authenticated",operator);
    assert.equal(await scalar("select is_admin()"),true);
    assert.equal(await scalar("select is_owner()"),false);
    await assert.rejects(db.query("select record_manual($1,'unauthorized',100)",[first.id]),/Access denied/);
    await assert.rejects(db.query("insert into site_content(slug,kind,title,body) values('booking-settings','settings','Instructions','QA')"),/row-level security/);
    await role("authenticated",owner);
    await assert.rejects(db.query("insert into testimonials(booking_id,attribution,body,consent_at,published) values($1,'QA','Test only',now(),true)",[first.id]),/recorded attendance/);
    await db.query("select change_booking($1,'cancelled')",[first.id]);
    assert.equal(await scalar("select state from bookings where id=$1",[second.id]),"pending");
    await db.query("select record_manual($1,'bank_qa',3000)",[second.id]);
    await db.query("select change_booking($1,'confirmed')",[second.id]);
    await db.query("insert into payment_installments(booking_id,amount,due_at) values($1,2000,now()-interval '1 day')",[second.id]);
    await role("service_role");
    await db.query("select maintain_bookings()");
    await db.query("select maintain_bookings()");
    assert.equal(await scalar("select count(*)::int from notifications where booking_id=$1 and kind='instalment_due'",[second.id]),1);
    await role("authenticated",owner);
    await db.query("update booking_participants set attendance='attended' where booking_id=$1",[second.id]);
    await save({ ...defaults,starts_at:"2020-01-01T10:00Z",ends_at:"2020-01-02T10:00Z",booking_deadline:"2020-01-01T09:00Z",state:"archived" },retreat);
    await db.query("insert into testimonials(booking_id,attribution,body,consent_at,published) values($1,'QA','Test only',now(),true)",[second.id]);
    assert.ok(await scalar("select count(*)::int from audit_logs"));
    await role("anon");
    assert.equal(await scalar("select count(*)::int from public_testimonials($1)",[retreat]),1);
    await assert.rejects(db.query("select * from payments"),/permission denied/);
    await role("authenticated",ordinary);
    assert.equal(await scalar("select count(*)::int from booking_participants"),0);
    assert.equal(await scalar("select count(*)::int from payments"),0);
    assert.equal(await scalar("select count(*)::int from booking_balances"),0);
  } finally {
    await db.close();
  }
});
