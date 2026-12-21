-- XYZ GOVT JOBS PORTAL | 03. Run 01 first. Service-only ciphertext, durable priority queue and UTC scheduler.
begin;
create table if not exists public.xyz_social_accounts(
 platform text primary key check(platform in ('telegram','x','facebook','instagram')),
 enabled boolean not null default false, daily_cap integer not null,
 sealed jsonb, updated_at timestamptz not null default now(),
 constraint xyz_cap_bounds check (case platform when 'telegram' then daily_cap between 80 and 120 when 'x' then daily_cap between 35 and 45 when 'facebook' then daily_cap between 20 and 25 when 'instagram' then daily_cap between 12 and 18 else false end)
);
insert into public.xyz_social_accounts(platform,daily_cap) values ('telegram',96),('x',40),('facebook',24),('instagram',16) on conflict do nothing;
create table if not exists public.xyz_social_queue(
 id bigint generated always as identity primary key, platform text references public.xyz_social_accounts(platform) not null,
 dedupe text not null, listing_id text, kind text not null default 'notice' check(kind in ('notice','bulletin')),
 status text not null default 'pending' check(status in ('pending','processing','sent','failed','skipped','uncertain')),
 priority integer not null default 1 check(priority between 1 and 100), immediate boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 claimed_at timestamptz, sent_at timestamptz, attempts integer not null default 0, next_at timestamptz not null default now(),
 last_error text, remote_id text, unique(platform,dedupe)
);
create index if not exists xyz_queue_pending on public.xyz_social_queue(platform,priority desc,created_at) where status='pending';
create index if not exists xyz_queue_claims on public.xyz_social_queue(platform,claimed_at);
alter table public.xyz_social_accounts enable row level security;
alter table public.xyz_social_queue enable row level security;
revoke all on public.xyz_social_accounts,public.xyz_social_queue from public, anon, authenticated;
grant all on public.xyz_social_accounts,public.xyz_social_queue to service_role;
grant usage,select on sequence public.xyz_social_queue_id_seq to service_role;
create or replace function public.xyz_social_score(t text,p jsonb) returns integer language plpgsql stable set search_path='' as $$
declare score integer:=12; n numeric; remain integer; begin
 if p->>'vacancies' ~ '^[0-9]{1,9}$' then n:=greatest(1,(p->>'vacancies')::numeric);score:=score+round(log(n)*10)::integer; end if;
 if p->>'lastDate' ~ '^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' then
   begin remain:=(p->>'lastDate')::date-(now() at time zone 'Asia/Kolkata')::date;
   exception when datetime_field_overflow or invalid_datetime_format then remain:=null; end;
   if remain between 0 and 3 then score:=score+22;end if;
 end if;
 if p->>'updated'=to_char(now() at time zone 'Asia/Kolkata','YYYY-MM-DD') then score:=score+10;end if;
 score:=score+(case t when 'result' then 26 when 'admit' then 24 when 'job' then 17 when 'answer' then 15 when 'admission' then 13 when 'syllabus' then 11 else 8 end);
 return greatest(1,least(100,score));
end $$;
create or replace function public.xyz_enqueue_social(p_id text,p_instant boolean default false) returns integer
 language plpgsql security definer set search_path='' as $$
declare it public.listings%rowtype; n integer; begin
 select * into it from public.listings where id=p_id;
 if not found or (it.type='job' and public.xyz_job_expired(it.data->>'lastDate')) then return 0;end if;
 insert into public.xyz_social_queue(platform,dedupe,listing_id,priority,immediate)
 select platform,'notice:'||it.id,it.id,public.xyz_social_score(it.type,it.data::jsonb),p_instant
 from public.xyz_social_accounts where enabled and sealed is not null
 on conflict(platform,dedupe) do update set immediate=true,priority=100,updated_at=now(),next_at=now()
 where p_instant and xyz_social_queue.status='pending';
 get diagnostics n=row_count;return n;
end $$;
create or replace function public.xyz_on_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  update public.xyz_social_queue set status='skipped',updated_at=now(),last_error='Notice removed' where listing_id=old.id and status='pending';return old;
 end if;
 perform public.xyz_enqueue_social(new.id,false);return new;
end $$;
drop trigger if exists xyz_notice_queue on public.listings;
create trigger xyz_notice_queue after insert or delete on public.listings for each row execute function public.xyz_on_notice();
-- Serialise each account, reserve one daily bulletin slot and limit normal posts to the quarter-hour allowance.
create or replace function public.xyz_claim_social(p_platform text,p_instant text default null) returns setof public.xyz_social_queue
 language plpgsql security definer set search_path='' as $$
declare a public.xyz_social_accounts%rowtype; ist timestamp:=now() at time zone 'Asia/Kolkata';
 start_at timestamptz:=date_trunc('day',ist) at time zone 'Asia/Kolkata';
 slot integer:=floor(extract(epoch from (ist-date_trunc('day',ist)))/900); total integer; recent integer; allowed integer;
 bulletin_key text:='bulletin:'||to_char(ist,'YYYY-MM-DD'); have_bulletin boolean; take_id bigint; begin
 select * into a from public.xyz_social_accounts where platform=p_platform and enabled and sealed is not null for update;
 if not found then return; end if;
 update public.xyz_social_queue set status='uncertain',updated_at=now(),last_error='Unknown delivery; review before resending' where platform=p_platform and status='processing' and claimed_at<now()-interval '14 minutes';
 update public.xyz_social_queue q set status='skipped',last_error='Expired or removed',updated_at=now()
  where q.platform=p_platform and q.status='pending' and (q.created_at < now()-interval '7 days' or
   (q.kind='bulletin' and q.dedupe<>bulletin_key) or (q.kind='notice' and not exists(select 1 from public.listings l where l.id=q.listing_id and not (l.type='job' and public.xyz_job_expired(l.data->>'lastDate')))));
 select count(*),count(*) filter(where claimed_at>=start_at+slot*interval '15 minutes') into total,recent from public.xyz_social_queue
  where platform=p_platform and claimed_at>=start_at and status in ('processing','sent','uncertain');
 if total>=a.daily_cap then return;end if;
 select exists(select 1 from public.xyz_social_queue where platform=p_platform and dedupe=bulletin_key and status in ('sent','processing','uncertain')) into have_bulletin;
 if p_instant is null and slot>=80 and not have_bulletin then
  insert into public.xyz_social_queue(platform,dedupe,kind,priority) values(p_platform,bulletin_key,'bulletin',100) on conflict do nothing;
  select id into take_id from public.xyz_social_queue where platform=p_platform and dedupe=bulletin_key and status='pending' and next_at<=now() for update skip locked;
 end if;
 if take_id is null then
  if not have_bulletin and total>=a.daily_cap-1 then return;end if;
  allowed:=floor((slot+1)*a.daily_cap/96.0)-floor(slot*a.daily_cap/96.0);
  if p_instant is null and recent>=allowed and not exists(select 1 from public.xyz_social_queue where platform=p_platform and immediate and status='pending' and next_at<=now()) then return;end if;
  select id into take_id from public.xyz_social_queue where platform=p_platform and status='pending' and kind='notice' and next_at<=now()
    and (p_instant is null or listing_id=p_instant) order by immediate desc,priority desc,created_at asc,id asc limit 1 for update skip locked;
 end if;
 if take_id is null then return;end if;
 return query update public.xyz_social_queue set status='processing',claimed_at=now(),attempts=attempts+1,updated_at=now() where id=take_id returning *;
end $$;
revoke all on function public.xyz_social_score(text,jsonb), public.xyz_enqueue_social(text,boolean), public.xyz_claim_social(text,text), public.xyz_on_notice() from public,anon,authenticated;
grant execute on function public.xyz_enqueue_social(text,boolean), public.xyz_claim_social(text,text) to service_role;
notify pgrst, 'reload schema';
commit;
-- Schedule block. Set the two Vault entries described in DEPLOY.md; no secrets in cron SQL or browser storage.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create or replace function public.xyz_run_worker() returns bigint language plpgsql security definer set search_path='' as $$
declare endpoint text; token text; request_id bigint; begin
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='xyz_worker_url' limit 1;
 select decrypted_secret into token from vault.decrypted_secrets where name='xyz_worker_token' limit 1;
 if endpoint is null or endpoint !~ '^https://[A-Za-z0-9.-]+/\.netlify/functions/social-background$' or coalesce(length(token),0)<32 then
  raise warning 'XYZ queue: worker URL or token missing in Vault';return null;
 end if;
 select net.http_post(url:=endpoint,headers:=jsonb_build_object('content-type','application/json','x-worker-key',token),body:='{}'::jsonb,timeout_milliseconds:=15000) into request_id;
 return request_id;
end $$;
revoke all on function public.xyz_run_worker() from public,anon,authenticated;
grant execute on function public.xyz_run_worker() to service_role;
select cron.schedule('xyz-social-quarter-hour','*/15 * * * *',$cron$select public.xyz_run_worker();$cron$);
-- To stop dispatch: select cron.unschedule('xyz-social-quarter-hour'); then disable the platform switches.
