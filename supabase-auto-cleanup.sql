-- XYZ GOVT JOBS PORTAL | 02. Requires 01. This is the only automated permanent delete.
-- Back up first. Run only the first transaction if you want button/CMD cleanup without scheduling.
begin;
create or replace function public.xyz_cleanup_expired() returns integer
language plpgsql security invoker set search_path='' as $$
declare removed integer; begin
 if current_user not in ('postgres','service_role','supabase_admin') and not public.xyz_is_admin() then
   raise exception 'Admin permission required' using errcode='42501';
 end if;
 delete from public.listings l where l.type='job'
   and coalesce(l.data->>'type','job')='job' and public.xyz_job_expired(l.data->>'lastDate');
 get diagnostics removed=row_count; return removed;
end $$;
revoke all on function public.xyz_cleanup_expired() from public,anon;
grant execute on function public.xyz_cleanup_expired() to authenticated,service_role;
notify pgrst, 'reload schema';
commit;
-- Preview of the next eligible set. No deletion occurs during installation.
select count(*) as would_delete from public.listings l where l.type='job' and coalesce(l.data->>'type','job')='job' and public.xyz_job_expired(l.data->>'lastDate');
-- OPTIONAL: installing the remaining lines enables nightly deletion (18:35 UTC = 00:05 IST).
create extension if not exists pg_cron;
select cron.schedule('xyz-expired-jobs-ist','35 18 * * *',$cron$select public.xyz_cleanup_expired();$cron$);
-- To pause scheduling: select cron.unschedule('xyz-expired-jobs-ist');
