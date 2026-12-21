-- XYZ GOVT JOBS PORTAL | 01. Run as project owner. Back up policies before replacing them.
-- No listing, subscriber or message content is rewritten. Existing admin records are preserved.
begin;
create table if not exists public.listings (
  id text primary key, type text not null, cat text default '', state text default '',
  title text not null, org text default '', updated date, data jsonb not null default '{}'::jsonb
);
create table if not exists public.site_settings (key text primary key, value jsonb not null default '{}'::jsonb);
create table if not exists public.site_admins (email text primary key);
create table if not exists public.subscribers (
  email text primary key, name text not null, state text default '', qual text default '', interests jsonb default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.messages (
  id text primary key, name text not null, email text not null, subject text, msg text not null,
  read boolean not null default false, created_at timestamptz not null default now()
);
-- This second, UUID-based allowlist works even if a legacy site_admins table uses different columns.
create table if not exists public.xyz_admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.xyz_bot_sources (id text primary key,enabled boolean not null default false);
insert into public.xyz_bot_sources(id) values ('freejobalert'),('indgovtjobs'),('sarkarinaukri'),('freshersnow'),('sarkariexam'),('govtjobguru'),('assamcareer'),('upsc'),('keralapsc'),('tnpsc') on conflict do nothing;
create table if not exists public.xyz_bot_runs (
 id bigint generated always as identity primary key, source_id text references public.xyz_bot_sources(id),
 created_at timestamptz not null default now(), day date not null default (now() at time zone 'Asia/Kolkata')::date,
 scanned integer not null default 0, published integer not null default 0, skipped integer not null default 0,
 status text not null default 'ok', detail text not null default '' check (length(detail)<=2000)
);
create table if not exists public.xyz_form_buckets (bucket text not null, period timestamptz not null, hits integer not null, primary key(bucket,period));
create index if not exists xyz_feed_idx on public.listings(updated desc,id);
create index if not exists xyz_job_idx on public.listings(type,state,cat);
create index if not exists xyz_bot_runs_day on public.xyz_bot_runs(day,source_id);
create index if not exists xyz_bot_runs_time on public.xyz_bot_runs(created_at desc);
create or replace function public.xyz_is_admin() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(
  select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null
    and (exists(select 1 from public.xyz_admins a where a.user_id=u.id)
      or exists(select 1 from public.site_admins a where lower(btrim(to_jsonb(a)->>'email'))=lower(u.email)
        or (to_jsonb(a)->>'user_id')=u.id::text))
 );
$$;
revoke all on function public.xyz_is_admin() from public,anon;
grant execute on function public.xyz_is_admin() to authenticated, service_role;
-- Remove legacy permissive policies on these tables only. RLS policies otherwise combine with OR.
do $$ declare t text; p record; begin
 foreach t in array array['listings','site_settings','site_admins','xyz_admins','subscribers','messages','xyz_bot_sources','xyz_bot_runs','xyz_form_buckets'] loop
   execute format('alter table public.%I enable row level security',t);
   for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
     execute format('drop policy %I on public.%I',p.policyname,t);
   end loop;
   execute format('revoke all on public.%I from public, anon, authenticated',t);
   execute format('grant all on public.%I to service_role',t);
 end loop;
 foreach t in array array['listings','site_settings','subscribers','messages','xyz_bot_sources','xyz_bot_runs'] loop
   execute format('grant select, insert, update, delete on public.%I to authenticated',t);
   execute format('create policy xyz_admin_manage on public.%I for all to authenticated using ((select public.xyz_is_admin())) with check ((select public.xyz_is_admin()))',t);
 end loop;
end $$;
grant usage,select on sequence public.xyz_bot_runs_id_seq to authenticated,service_role;
grant select on public.listings,public.site_settings to anon;
create policy xyz_public_list on public.listings for select to anon,authenticated using(true);
create policy xyz_main_settings on public.site_settings for select to anon,authenticated using(key='main');
grant insert (name,email,state,qual,interests) on public.subscribers to anon;
grant insert (id,name,email,subject,msg,read) on public.messages to anon;
create policy xyz_subscribe on public.subscribers for insert to anon with check (length(btrim(name)) between 1 and 100 and length(email)<=200);
create policy xyz_contact on public.messages for insert to anon with check (coalesce(read,false)=false and length(msg) between 1 and 4000);
-- Forbid accidental credential fields in public settings, including nested values.
create or replace function public.xyz_guard_settings() returns trigger language plpgsql set search_path='' as $$
begin
 if new.key='main' and new.value::text ~* '"[^" ]*(token|secret|password|api[_-]?key|authorization)[^" ]*"[[:space:]]*:' then
   raise exception 'Store private keys on the server, not in public settings';
 end if;
 return new;
end $$;
drop trigger if exists xyz_guard_settings on public.site_settings;
create trigger xyz_guard_settings before insert or update on public.site_settings for each row execute function public.xyz_guard_settings();
-- Only short-lived hashes of an address and source IP are retained in these counters.
create or replace function public.xyz_limit_form() returns trigger language plpgsql security definer set search_path='' as $$
declare h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 ip text:=coalesce(nullif(h->>'cf-connecting-ip',''),nullif(split_part(h->>'x-forwarded-for',',',1),''),nullif(h->>'x-real-ip',''));
 period_start timestamptz:=date_trunc('hour',clock_timestamp()); n integer; k text;
begin
 new.name:=btrim(new.name); new.email:=lower(btrim(new.email));
 if length(new.name) not between 1 and 100 or length(new.email)>200 or new.email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'Invalid contact details'; end if;
 if tg_table_name='messages' then
  if length(btrim(new.msg)) not between 1 and 4000 or length(coalesce(new.subject,''))>180 or length(new.id::text)>100 then raise exception 'Invalid message'; end if;
 else
  if length(coalesce(new.state,''))>80 or length(coalesce(new.qual,''))>100 or length(coalesce(new.interests::text,''))>1000 then raise exception 'Invalid interests'; end if;
 end if;
 foreach k in array array['mail:'||new.email,case when ip is not null then 'ip:'||left(ip,100) end] loop
  if k is null then continue; end if;
  insert into public.xyz_form_buckets(bucket,period,hits) values(md5(tg_table_name||k||period_start::text),period_start,1)
   on conflict(bucket,period) do update set hits=public.xyz_form_buckets.hits+1 returning hits into n;
  if n>(case when left(k,3)='ip:' then 25 else 5 end) then raise exception 'Too many requests'; end if;
 end loop;
 delete from public.xyz_form_buckets where period<period_start-interval '2 hours';
 return new;
end $$;
revoke all on function public.xyz_limit_form(), public.xyz_guard_settings() from public,anon,authenticated;
drop trigger if exists xyz_contact_guard on public.messages;
create trigger xyz_contact_guard before insert on public.messages for each row execute function public.xyz_limit_form();
drop trigger if exists xyz_sub_guard on public.subscribers;
create trigger xyz_sub_guard before insert on public.subscribers for each row execute function public.xyz_limit_form();
-- Invalid or missing deadlines are never classified as expired.
create or replace function public.xyz_job_expired(s text) returns boolean language plpgsql stable set search_path='' as $$
declare d date; begin
 if s is null or s !~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' then return false; end if;
 d:=make_date(substring(s,1,4)::int,substring(s,6,2)::int,substring(s,9,2)::int);
 return d<(now() at time zone 'Asia/Kolkata')::date;
exception when datetime_field_overflow or invalid_datetime_format then return false;
end $$;
revoke all on function public.xyz_job_expired(text) from public,anon;
grant execute on function public.xyz_job_expired(text) to authenticated,service_role;
notify pgrst, 'reload schema';
commit;
