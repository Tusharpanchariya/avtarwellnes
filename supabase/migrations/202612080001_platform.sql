create table public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','operator'))
);

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.admin_roles where user_id = auth.uid())
$$;
create function public.is_owner() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.admin_roles where user_id = auth.uid() and role='owner')
$$;
revoke execute on function public.is_owner() from public,anon,authenticated;
grant execute on function public.is_owner() to authenticated;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('retreat','class','workshop','private')),
  state text not null default 'draft' check (state in ('draft','published','closed','archived')),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 2 and 150),
  subtitle text not null default '',
  description text not null,
  teacher text not null default '',
  category text not null default '',
  destination text not null default '',
  venue text not null default '',
  format text not null default 'in_person' check (format in ('in_person','online')),
  timezone text not null default 'Asia/Kolkata',
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  booking_deadline timestamptz not null check (booking_deadline <= starts_at),
  capacity integer not null check (capacity between 1 and 10000),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  price integer not null check (price >= 0),
  deposit integer not null default 0 check (deposit between 0 and price),
  featured boolean not null default false,
  cover_url text not null default '',
  cover_alt text not null default '',
  video_url text not null default '',
  map_url text not null default '',
  policy text not null default '',
  series_id uuid,
  published_at timestamptz,
  teacher_slot tstzrange generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  check (kind <> 'private' or capacity = 1)
);
alter table public.events add constraint no_overlap_private exclude using gist (teacher_slot with &&)
where (kind = 'private' and state in ('published','closed'));

create table public.event_meeting_links (
  event_id uuid primary key references public.events on delete cascade,
  url text not null
);

create table public.retreat_days (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  day_number integer not null check (day_number > 0),
  title text not null,
  activities text not null,
  unique(event_id,day_number)
);

create table public.retreat_packages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  name text not null,
  description text not null default '',
  room_image text not null default '',
  capacity integer not null check (capacity > 0),
  price integer not null check (price >= 0),
  deposit integer not null default 0 check (deposit between 0 and price),
  unique(event_id,name),
  unique(id,event_id)
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  phone text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  event_id uuid not null references public.events,
  package_id uuid,
  profile_id uuid not null references public.profiles,
  state text not null default 'pending' check (state in ('pending','confirmed','cancelled','expired','waitlisted')),
  total integer not null check (total >= 0),
  deposit integer not null check (deposit between 0 and total),
  currency text not null,
  method text not null check (method in ('card','bank','free')),
  policy_snapshot text not null,
  created_at timestamptz not null default now(),
  hold_until timestamptz,
  foreign key (package_id,event_id) references public.retreat_packages(id,event_id)
);
create unique index one_active_booking on public.bookings(event_id,profile_id)
where state in ('pending','confirmed','waitlisted');
create index bookings_inventory on public.bookings(event_id,state,hold_until);
create index bookings_profile on public.bookings(profile_id);

create table public.booking_participants (
  booking_id uuid primary key references public.bookings,
  name text not null,
  dietary text not null default '',
  emergency_contact text not null default '',
  attendance text not null default 'unmarked' check (attendance in ('unmarked','attended','absent'))
);

create table public.payment_installments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings,
  amount integer not null check (amount > 0),
  due_at timestamptz not null,
  note text not null default ''
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings,
  amount integer not null check (amount <> 0),
  currency text not null,
  provider text not null check (provider in ('stripe','bank')),
  reference text not null,
  installment_id uuid references public.payment_installments,
  created_at timestamptz not null default now(),
  unique(provider,reference)
);
create index payments_booking on public.payments(booking_id);

create table public.checkout_attempts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings,
  installment_id uuid references public.payment_installments,
  amount integer not null check (amount > 0),
  currency text not null,
  expires_at timestamptz not null,
  session_id text unique,
  checkout_url text,
  completed_at timestamptz
);
create index checkout_booking on public.checkout_attempts(booking_id);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings,
  attribution text not null,
  body text not null,
  consent_at timestamptz not null,
  published boolean not null default false
);

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  request_key text not null unique,
  name text not null,
  email text not null,
  interest text not null,
  message text not null,
  event_id uuid references public.events on delete set null,
  status text not null default 'new' check (status in ('new','read','resolved')),
  created_at timestamptz not null default now()
);

create table public.site_content (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind text not null check (kind in ('page','journal','teacher','settings')),
  title text not null,
  body text not null,
  photo_url text not null default '',
  video_url text not null default '',
  social_url text not null default '',
  published boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  url text not null,
  alt text not null,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  object_id text not null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings,
  kind text not null check (kind in ('confirmation','waitlist','waitlisted','reservation','instalment_due','payment','cancellation','rescheduled','payment_review')),
  dedupe_key text not null unique,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index events_public_list on public.events(kind,state,starts_at);
create index notifications_pending on public.notifications(created_at) where sent_at is null;

do $$
declare table_name text;
begin
  foreach table_name in array array['admin_roles','events','event_meeting_links','retreat_days','retreat_packages','profiles','bookings','booking_participants','payments','payment_installments','checkout_attempts','testimonials','enquiries','site_content','media_assets','audit_logs','notifications']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant all on public.%I to service_role', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select public.is_admin()))', table_name);
  end loop;
end $$;

grant select on public.events,public.retreat_days,public.retreat_packages,public.site_content to anon;
create policy public_events on public.events for select to anon,authenticated using (published_at is not null and state in ('published','closed','archived') and (kind <> 'private' or state = 'published'));
create policy public_days on public.retreat_days for select to anon,authenticated using (exists(select 1 from public.events e where e.id = event_id and e.state in ('published','closed','archived')));
create policy public_packages on public.retreat_packages for select to anon,authenticated using (exists(select 1 from public.events e where e.id = event_id and e.state in ('published','closed','archived')));
create policy public_content on public.site_content for select to anon,authenticated using (published and kind <> 'settings');

grant insert,update,delete on public.events,public.event_meeting_links,public.retreat_days,public.retreat_packages,public.testimonials,public.site_content,public.media_assets to authenticated;
grant insert on public.payment_installments to authenticated;
grant update(notes) on public.profiles to authenticated;
grant update(attendance) on public.booking_participants to authenticated;
grant update(status) on public.enquiries to authenticated;
create policy owner_settings on public.site_content as restrictive for all to authenticated
using (kind<>'settings' or (select public.is_owner()))
with check (kind<>'settings' or (select public.is_owner()));

do $$
declare table_name text;
begin
  foreach table_name in array array['events','event_meeting_links','retreat_days','retreat_packages','testimonials','site_content','media_assets','profiles','booking_participants','payment_installments','enquiries']
  loop
    execute format('create policy admin_write on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', table_name);
  end loop;
end $$;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('wellness-media','wellness-media',true,5242880,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create policy wellness_media_insert on storage.objects for insert to authenticated
with check (bucket_id = 'wellness-media' and (select public.is_admin()));
create policy wellness_media_read on storage.objects for select to authenticated
using (bucket_id = 'wellness-media' and (select public.is_admin()));
create policy wellness_media_delete on storage.objects for delete to authenticated
using (bucket_id = 'wellness-media' and (select public.is_admin()));

create function public.audit_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs(actor,action,object_id)
  values(auth.uid(),tg_table_name || '.' || lower(tg_op),coalesce(to_jsonb(new)->>'id',to_jsonb(new)->>'slug',to_jsonb(old)->>'id',to_jsonb(old)->>'slug',''));
  return coalesce(new,old);
end $$;

do $$
declare table_name text;
begin
  foreach table_name in array array['events','retreat_days','retreat_packages','bookings','payments','payment_installments','testimonials','site_content']
  loop
    execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function public.audit_change()',table_name);
  end loop;
end $$;

create function public.verify_testimonial() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists(select 1 from public.bookings b join public.events e on e.id=b.event_id
    join public.booking_participants p on p.booking_id=b.id
    where b.id=new.booking_id and b.state='confirmed' and e.ends_at < now() and p.attendance='attended') then
    raise exception 'Testimonials require a confirmed booking with recorded attendance for a completed event.';
  end if;
  return new;
end $$;
create trigger verify_testimonial before insert or update on public.testimonials
for each row execute function public.verify_testimonial();

create function public.public_testimonials(target uuid default null)
returns table(id uuid,attribution text,body text,event_title text,event_id uuid)
language sql stable security definer set search_path = '' as $$
  select t.id,t.attribution,t.body,e.title,e.id
  from public.testimonials t join public.bookings b on b.id=t.booking_id
  join public.events e on e.id=b.event_id join public.booking_participants p on p.booking_id=b.id
  where t.published and b.state='confirmed' and p.attendance='attended'
    and e.ends_at < now() and e.published_at is not null and e.state in ('published','closed','archived') and (target is null or e.id=target)
  order by t.consent_at desc limit 100
$$;

create function public.event_seats(event_key uuid, package_key uuid default null)
returns integer language sql stable security definer set search_path = '' as $$
  select greatest(0,least(
    e.capacity - (select count(*) from public.bookings b where b.event_id=e.id and
      (b.state='confirmed' or (b.state='pending' and b.hold_until>now()))),
    case when package_key is null then coalesce(
      (select sum(greatest(0,p.capacity-(select count(*) from public.bookings b where b.package_id=p.id
         and (b.state='confirmed' or (b.state='pending' and b.hold_until>now())))))
       from public.retreat_packages p where p.event_id=e.id),e.capacity) else coalesce(
      (select p.capacity - (select count(*) from public.bookings b where b.package_id=p.id and
       (b.state='confirmed' or (b.state='pending' and b.hold_until>now())))
      from public.retreat_packages p where p.id=package_key and p.event_id=e.id),0) end
  ))::integer from public.events e where e.id=event_key
    and (e.state='published' or public.is_admin())
$$;
create function public.promote_waitlist(event_key uuid) returns void language plpgsql security definer set search_path = '' as $$
declare entry public.bookings;
begin
  perform 1 from public.events where id=event_key and state='published' and booking_deadline>now() for update;
  if not found then return; end if;
  update public.bookings set state='expired' where event_id=event_key and state='pending' and hold_until<=now();
  for entry in select * from public.bookings where event_id=event_key and state='waitlisted' order by created_at,id loop
    if public.event_seats(event_key,entry.package_id)>0 then
      update public.bookings set state=case when total=0 then 'confirmed' else 'pending' end,
        hold_until=case when total>0 then now()+interval '48 hours' end,method=case when total>0 then 'bank' else 'free' end
      where id=entry.id;
      insert into public.notifications(booking_id,kind,dedupe_key) values(entry.id,
        case when entry.total=0 then 'confirmation' else 'waitlist' end,'promote/'||entry.id)
      on conflict(dedupe_key) do nothing;
    end if;
  end loop;
end $$;

create function public.register_event(
  event_key uuid, package_key uuid, key uuid, guest_name text, guest_email text, guest_phone text,
  guest_diet text, guest_emergency text, payment_method text, accepted_policy text, expected_total integer, expected_currency text
) returns public.bookings language plpgsql security definer set search_path = '' as $$
declare
  event public.events;
  package public.retreat_packages;
  person uuid;
  result public.bookings;
  cost integer;
  first_payment integer;
  booking_state text;
  current_policy text;
begin
  perform pg_advisory_xact_lock(hashtextextended(key::text,0));
  select * into result from public.bookings where request_key=key;
  if found then
    if result.event_id<>event_key or result.package_id is distinct from package_key or not exists(
      select 1 from public.profiles where id=result.profile_id and email=lower(trim(guest_email))
    ) then raise exception 'This request reference is already in use.'; end if;
    return result;
  end if;
  select * into event from public.events where id=event_key for update;
  if not found or event.state<>'published' or event.booking_deadline<=now() then
    raise exception 'Registration is closed.';
  end if;
  current_policy := event.policy ||
    case when coalesce(event.details->>'cancellation','')<>'' then E'\n\nCancellation policy\n' || (event.details->>'cancellation') else '' end ||
    case when coalesce(event.details->>'refunds','')<>'' then E'\n\nRefund policy\n' || (event.details->>'refunds') else '' end;
  if event.policy='' or current_policy<>accepted_policy then raise exception 'Policies changed. Reload the page and review them again.'; end if;
  if package_key is not null then
    select * into package from public.retreat_packages where id=package_key and event_id=event_key;
    if not found then raise exception 'This package is unavailable.'; end if;
  elsif exists(select 1 from public.retreat_packages where event_id=event_key) then
    raise exception 'Select an accommodation package.';
  end if;
  cost := coalesce(package.price,event.price);
  first_payment := coalesce(package.deposit,event.deposit);
  if cost<>expected_total or event.currency<>expected_currency then raise exception 'Pricing changed. Reload the page and review it again.'; end if;
  if payment_method not in ('card','bank','waitlist') then raise exception 'Select a payment method.'; end if;
  perform public.promote_waitlist(event_key);
  insert into public.profiles(email,name,phone) values(lower(trim(guest_email)),guest_name,guest_phone)
    on conflict(email) do nothing returning id into person;
  if person is null then select id into person from public.profiles where email=lower(trim(guest_email)); end if;
  if exists(select 1 from public.bookings where event_id=event_key and profile_id=person and state in ('pending','confirmed','waitlisted')) then
    raise exception 'There is already an active registration for this email.';
  end if;
  if payment_method='waitlist' and public.event_seats(event_key,package_key)>0 then raise exception 'A place is now available. Reload the page to register.'; end if;
  booking_state := case when public.event_seats(event_key,package_key)=0 then 'waitlisted' when cost=0 then 'confirmed' else 'pending' end;
  insert into public.bookings(request_key,event_id,package_id,profile_id,state,total,deposit,currency,method,policy_snapshot,hold_until)
  values(key,event_key,package_key,person,booking_state,cost,first_payment,event.currency,case when cost=0 then 'free' when payment_method='waitlist' then 'bank' else payment_method end,current_policy,
    case when booking_state='pending' then now()+case when payment_method='card' then interval '45 minutes' else interval '48 hours' end end)
  returning * into result;
  insert into public.booking_participants(booking_id,name,dietary,emergency_contact)
    values(result.id,guest_name,guest_diet,guest_emergency);
  if booking_state='confirmed' then
    insert into public.notifications(booking_id,kind,dedupe_key) values(result.id,'confirmation','confirm/'||result.id);
  elsif booking_state='waitlisted' then
    insert into public.notifications(booking_id,kind,dedupe_key) values(result.id,'waitlisted','waitlisted/'||result.id);
  elsif payment_method='bank' then
    insert into public.notifications(booking_id,kind,dedupe_key) values(result.id,'reservation','reservation/'||result.id);
  end if;
  return result;
end $$;

create function public.change_booking(booking_key uuid, target text)
returns void language plpgsql security definer set search_path = '' as $$
declare entry public.bookings;
begin
  if not public.is_admin() then raise exception 'Access denied'; end if;
  select * into entry from public.bookings where id=booking_key;
  if not found then raise exception 'Booking unavailable'; end if;
  perform 1 from public.events where id=entry.event_id for update;
  select * into entry from public.bookings where id=booking_key for update;
  if target='cancelled' and entry.state in ('pending','confirmed','waitlisted') then
    update public.bookings set state='cancelled',hold_until=null where id=booking_key;
    insert into public.notifications(booking_id,kind,dedupe_key) values(booking_key,'cancellation','cancel/'||booking_key)
      on conflict(dedupe_key) do nothing;
    perform public.promote_waitlist(entry.event_id);
  elsif target='confirmed' and entry.state='pending' and entry.hold_until>now() then
    update public.bookings set state='confirmed',hold_until=null where id=booking_key;
    insert into public.notifications(booking_id,kind,dedupe_key) values(booking_key,'confirmation','confirm/'||booking_key)
      on conflict(dedupe_key) do nothing;
  else
    raise exception 'This status change is unavailable.';
  end if;
end $$;

create function public.reserve_checkout(booking_key uuid, instalment_key uuid default null, pay_full boolean default false)
returns public.checkout_attempts language plpgsql security definer set search_path = '' as $$
declare entry public.bookings; attempt public.checkout_attempts; remaining integer; charge integer;
begin
  select * into entry from public.bookings where id=booking_key for update;
  if not found or (entry.state<>'confirmed' and (entry.state<>'pending' or entry.hold_until<=now())) then
    raise exception 'This reservation is unavailable.';
  end if;
  select * into attempt from public.checkout_attempts where booking_id=entry.id and completed_at is null and expires_at>now() order by expires_at desc limit 1;
  if found then
    if attempt.installment_id is distinct from instalment_key then raise exception 'Another checkout is already open.'; end if;
    return attempt;
  end if;
  select entry.total-coalesce(sum(amount),0) into remaining from public.payments where booking_id=entry.id;
  if instalment_key is not null then
    select i.amount-coalesce((select sum(p.amount) from public.payments p where p.installment_id=i.id),0)
      into charge from public.payment_installments i where i.id=instalment_key and i.booking_id=entry.id;
    if not found then raise exception 'Instalment unavailable.'; end if;
  else
    charge := case when not pay_full and remaining=entry.total and entry.deposit>0 then entry.deposit else remaining end;
  end if;
  if charge<=0 or charge>remaining then raise exception 'No payable amount is due.'; end if;
  insert into public.checkout_attempts(booking_id,installment_id,amount,currency,expires_at)
  values(entry.id,instalment_key,charge,entry.currency,date_trunc('second',now()+interval '32 minutes')) returning * into attempt;
  if entry.state='pending' then
    update public.bookings set hold_until=greatest(hold_until,attempt.expires_at+interval '5 minutes') where id=entry.id;
  end if;
  return attempt;
end $$;

create function public.record_stripe_payment(attempt_key uuid, booking_key uuid, session_key text, payment_key text, paid integer, paid_currency text)
returns void language plpgsql security definer set search_path = '' as $$
declare entry public.bookings; attempt public.checkout_attempts; inserted uuid;
begin
  select * into entry from public.bookings where id=booking_key;
  if not found then raise exception 'Booking missing'; end if;
  perform 1 from public.events where id=entry.event_id for update;
  select * into entry from public.bookings where id=booking_key for update;
  select * into attempt from public.checkout_attempts where id=attempt_key and booking_id=entry.id for update;
  if not found or attempt.amount<>paid or attempt.currency<>upper(paid_currency) or
    (attempt.session_id is not null and attempt.session_id<>session_key) then raise exception 'Payment mismatch'; end if;
  insert into public.payments(booking_id,amount,currency,provider,reference,installment_id)
    values(entry.id,paid,attempt.currency,'stripe',payment_key,attempt.installment_id)
    on conflict(provider,reference) do nothing returning id into inserted;
  if inserted is null then return; end if;
  update public.checkout_attempts set completed_at=now(),session_id=session_key where id=attempt_key;
  if entry.state='pending' and entry.hold_until>now() then
    update public.bookings set state='confirmed',hold_until=null where id=entry.id;
    insert into public.notifications(booking_id,kind,dedupe_key) values(entry.id,'confirmation','confirm/'||entry.id)
      on conflict(dedupe_key) do nothing;
  elsif entry.state<>'confirmed' then
    insert into public.notifications(booking_id,kind,dedupe_key) values(entry.id,'payment_review','review/'||payment_key);
  end if;
  insert into public.notifications(booking_id,kind,dedupe_key) values(entry.id,'payment','payment/'||payment_key);
end $$;

create function public.record_stripe_refund(payment_key text, refund_key text, refunded integer, refunded_currency text)
returns void language plpgsql security definer set search_path = '' as $$
declare original public.payments;
begin
  select * into original from public.payments where provider='stripe' and reference=payment_key and amount>0;
  if not found or refunded<=0 or original.currency<>upper(refunded_currency) then raise exception 'Original payment unavailable'; end if;
  insert into public.payments(booking_id,amount,currency,provider,reference,installment_id)
  values(original.booking_id,-refunded,original.currency,'stripe',refund_key,original.installment_id) on conflict(provider,reference) do nothing;
end $$;

create function public.record_manual(booking_key uuid, payment_reference text, delta integer, instalment_key uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare entry public.bookings; received integer; bank_received integer; expected integer; applied integer; bank_applied integer;
begin
  if not public.is_owner() then raise exception 'Access denied'; end if;
  select * into entry from public.bookings where id=booking_key for update;
  if not found or delta=0 or trim(payment_reference)='' then raise exception 'Valid booking, amount and reference are required.'; end if;
  if exists(select 1 from public.checkout_attempts where booking_id=entry.id and completed_at is null and expires_at>now()) then
    raise exception 'Wait for the open card checkout to expire before recording a bank transfer.';
  end if;
  select coalesce(sum(amount),0),coalesce(sum(amount) filter (where provider='bank'),0)
    into received,bank_received from public.payments where booking_id=entry.id;
  if received+delta>entry.total or (delta<0 and bank_received+delta<0) then raise exception 'Amount exceeds the available balance.'; end if;
  if instalment_key is not null then
    select amount into expected from public.payment_installments where id=instalment_key and booking_id=entry.id;
    if not found then raise exception 'Instalment unavailable.'; end if;
    select coalesce(sum(amount),0),coalesce(sum(amount) filter (where provider='bank'),0)
      into applied,bank_applied from public.payments where installment_id=instalment_key;
    if applied+delta>expected or (delta<0 and bank_applied+delta<0) then raise exception 'Amount exceeds the instalment balance.'; end if;
  end if;
  insert into public.payments(booking_id,amount,currency,provider,reference,installment_id)
    values(entry.id,delta,entry.currency,'bank',trim(payment_reference),instalment_key);
  if delta>0 then
    insert into public.notifications(booking_id,kind,dedupe_key) values(entry.id,'payment','bank/'||payment_reference);
  end if;
end $$;

create function public.maintain_bookings() returns void language plpgsql security definer set search_path = '' as $$
declare event_key uuid;
begin
  for event_key in select distinct event_id from public.bookings where
    (state='pending' and hold_until<=now()) or state='waitlisted'
  loop
    perform 1 from public.events where id=event_key for update;
    update public.bookings set state='expired' where event_id=event_key and state='pending' and hold_until<=now();
    perform public.promote_waitlist(event_key);
  end loop;
  insert into public.notifications(booking_id,kind,dedupe_key)
    select b.id,'instalment_due','instalment/'||i.id from public.payment_installments i
    join public.bookings b on b.id=i.booking_id where b.state='confirmed' and i.due_at<=now()
    and (select coalesce(sum(p.amount),0) from public.payments p where p.booking_id=b.id)<b.total
    and (select coalesce(sum(p.amount),0) from public.payments p where p.installment_id=i.id)<i.amount
    on conflict(dedupe_key) do nothing;
end $$;

create function public.update_capacity_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name='events' then
    if new.capacity < (select count(*) from public.bookings where event_id=new.id and
      (state='confirmed' or (state='pending' and hold_until>now()))) then raise exception 'Capacity is below active reservations.'; end if;
    if new.currency<>old.currency and exists(select 1 from public.bookings where event_id=new.id) then
      raise exception 'Currency cannot change after registration.';
    end if;
  else
    perform 1 from public.events where id=new.event_id for update;
    if new.capacity < (select count(*) from public.bookings where package_id=new.id and
      (state='confirmed' or (state='pending' and hold_until>now()))) then raise exception 'Package capacity is below active reservations.'; end if;
  end if;
  return new;
end $$;
create trigger event_capacity_guard before update on public.events for each row execute function public.update_capacity_guard();
create trigger package_capacity_guard before insert or update on public.retreat_packages for each row execute function public.update_capacity_guard();

revoke execute on function public.is_admin(),public.audit_change(),public.verify_testimonial(),public.public_testimonials(uuid),public.event_seats(uuid,uuid),
 public.promote_waitlist(uuid),public.register_event(uuid,uuid,uuid,text,text,text,text,text,text,text,integer,text),
 public.change_booking(uuid,text),public.reserve_checkout(uuid,uuid,boolean),public.record_stripe_payment(uuid,uuid,text,text,integer,text),
 public.record_stripe_refund(text,text,integer,text),public.record_manual(uuid,text,integer,uuid),public.maintain_bookings(),public.update_capacity_guard()
 from public,anon,authenticated;
grant execute on function public.is_admin(),public.public_testimonials(uuid),public.event_seats(uuid,uuid) to anon,authenticated,service_role;
create function public.events_availability(event_keys uuid[])
returns table(event_id uuid,seats integer) language sql stable security definer set search_path = '' as $$
  select e.id,public.event_seats(e.id) from public.events e
  where e.id=any(event_keys) and e.state='published' and e.published_at is not null
  limit 100
$$;
revoke execute on function public.events_availability(uuid[]) from public,anon,authenticated;
grant execute on function public.events_availability(uuid[]) to anon,authenticated;
grant execute on function public.change_booking(uuid,text),public.record_manual(uuid,text,integer,uuid) to authenticated;
grant execute on function public.register_event(uuid,uuid,uuid,text,text,text,text,text,text,text,integer,text),
 public.reserve_checkout(uuid,uuid,boolean),public.record_stripe_payment(uuid,uuid,text,text,integer,text),
 public.record_stripe_refund(text,text,integer,text),public.maintain_bookings() to service_role;
create function public.save_event(event_key uuid, input jsonb, meeting_url text, repeat_count integer default 1, repeat_settings jsonb default '[]')
returns uuid language plpgsql security invoker set search_path = '' as $$
declare value public.events; saved uuid; slot jsonb;
begin
  if not public.is_admin() then raise exception 'Access denied'; end if;
  if repeat_count<1 or repeat_count>26 or (event_key is not null and repeat_count<>1)
    or jsonb_array_length(repeat_settings)<>repeat_count-1 then raise exception 'Invalid recurrence'; end if;
  value := jsonb_populate_record(null::public.events,input);
  if event_key is null then
    insert into public.events(kind,state,slug,title,subtitle,description,teacher,category,destination,venue,format,timezone,
      starts_at,ends_at,booking_deadline,capacity,currency,price,deposit,featured,cover_url,cover_alt,video_url,map_url,policy,details,series_id)
    values (value.kind,value.state,value.slug,value.title,value.subtitle,value.description,value.teacher,value.category,value.destination,
      value.venue,value.format,value.timezone,value.starts_at,value.ends_at,value.booking_deadline,value.capacity,value.currency,value.price,
      value.deposit,value.featured,value.cover_url,value.cover_alt,value.video_url,value.map_url,value.policy,value.details,
      case when repeat_count>1 then gen_random_uuid() end)
    returning id,series_id into saved,value.series_id;
    for slot in select * from jsonb_array_elements(repeat_settings) loop
      insert into public.events(kind,state,slug,title,subtitle,description,teacher,category,destination,venue,format,timezone,
        starts_at,ends_at,booking_deadline,capacity,currency,price,deposit,featured,cover_url,cover_alt,video_url,map_url,policy,details,series_id)
      values(value.kind,value.state,value.slug||'-'||(slot->>'number'),value.title,value.subtitle,value.description,value.teacher,
        value.category,value.destination,value.venue,value.format,value.timezone,(slot->>'start')::timestamptz,(slot->>'end')::timestamptz,
        (slot->>'deadline')::timestamptz,value.capacity,value.currency,value.price,value.deposit,value.featured,value.cover_url,value.cover_alt,
        value.video_url,value.map_url,value.policy,value.details,value.series_id);
    end loop;
    if meeting_url<>'' and value.series_id is not null then
      insert into public.event_meeting_links(event_id,url) select id,meeting_url from public.events where series_id=value.series_id;
    end if;
  else
    update public.events set kind=value.kind,state=value.state,slug=value.slug,title=value.title,subtitle=value.subtitle,description=value.description,
      teacher=value.teacher,category=value.category,destination=value.destination,venue=value.venue,format=value.format,timezone=value.timezone,
      starts_at=value.starts_at,ends_at=value.ends_at,booking_deadline=value.booking_deadline,capacity=value.capacity,currency=value.currency,price=value.price,
      deposit=value.deposit,featured=value.featured,cover_url=value.cover_url,cover_alt=value.cover_alt,video_url=value.video_url,map_url=value.map_url,
      policy=value.policy,details=value.details where id=event_key returning id into saved;
    if saved is null then raise exception 'Event unavailable'; end if;
  end if;
  if meeting_url<>'' then
    insert into public.event_meeting_links(event_id,url) values(saved,meeting_url) on conflict(event_id) do update set url=excluded.url;
  else
    delete from public.event_meeting_links where event_id=saved;
  end if;
  return saved;
end $$;

create function public.notify_schedule_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (old.starts_at,old.ends_at) is distinct from (new.starts_at,new.ends_at) then
    insert into public.notifications(booking_id,kind,dedupe_key)
      select id,'rescheduled','reschedule/'||id||'/'||txid_current()
      from public.bookings where event_id=new.id and state='confirmed';
  end if;
  return new;
end $$;
create trigger notify_schedule_change after update on public.events for each row execute function public.notify_schedule_change();

create function public.duplicate_retreat(event_key uuid,new_slug text) returns uuid language plpgsql set search_path = '' as $$
declare item public.events; duplicate_id uuid;
begin
  if not public.is_admin() then raise exception 'Access denied'; end if;
  select * into item from public.events where id=event_key and kind='retreat';
  if not found then raise exception 'Retreat unavailable'; end if;
  duplicate_id := public.save_event(null,to_jsonb(item)||jsonb_build_object('slug',new_slug,'state','draft','featured',false),'');
  insert into public.retreat_days(event_id,day_number,title,activities)
    select duplicate_id,day_number,title,activities from public.retreat_days where event_id=event_key;
  insert into public.retreat_packages(event_id,name,description,room_image,capacity,price,deposit)
    select duplicate_id,name,description,room_image,capacity,price,deposit from public.retreat_packages where event_id=event_key;
  return duplicate_id;
end $$;

revoke execute on function public.save_event(uuid,jsonb,text,integer,jsonb),public.duplicate_retreat(uuid,text),public.notify_schedule_change() from public,anon,authenticated;
grant execute on function public.save_event(uuid,jsonb,text,integer,jsonb),public.duplicate_retreat(uuid,text) to authenticated;

create view public.booking_balances with (security_invoker=true) as
select b.id,b.state,b.total,b.currency,(b.total-coalesce(sum(p.amount),0))::integer as balance
from public.bookings b left join public.payments p on p.booking_id=b.id group by b.id;
revoke all on public.booking_balances from public,anon,authenticated;
grant select on public.booking_balances to authenticated,service_role;



create function public.enforce_event_publish() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.state='published' then
    if trim(new.policy)='' then raise exception 'Add a booking policy before publishing.'; end if;
    new.published_at := case when tg_op='UPDATE' then coalesce(old.published_at,now()) else now() end;
  elsif tg_op='UPDATE' then
    new.published_at := old.published_at;
  else
    new.published_at := null;
  end if;
  if new.state in ('published','closed') then
    perform pg_advisory_xact_lock(hashtextextended('wellness-teacher-schedule',0));
    if exists(select 1 from public.events e where e.id<>new.id and e.state in ('published','closed')
      and (new.kind='private' or e.kind='private') and e.starts_at<new.ends_at and e.ends_at>new.starts_at) then
      raise exception 'That time overlaps a private session.';
    end if;
  end if;
  return new;
end $$;
create trigger enforce_event_publish before insert or update on public.events
for each row execute function public.enforce_event_publish();
revoke execute on function public.enforce_event_publish() from public,anon,authenticated;
