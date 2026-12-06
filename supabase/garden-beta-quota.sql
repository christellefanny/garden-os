-- Apply before enabling Contact Us or Ask Sage. Existing garden, email and reminder tables are untouched.
begin;
create table if not exists public.garden_beta_daily_quota (
  day_utc date not null,
  feature text not null check (feature in ('sage', 'contact')),
  subject text not null check (subject = '*' or subject ~ '^[a-f0-9]{64}$'),
  used integer not null check (used >= 0 and used <= 100),
  primary key (day_utc, feature, subject)
);
alter table public.garden_beta_daily_quota enable row level security;
revoke all on public.garden_beta_daily_quota from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.garden_beta_daily_quota to service_role;
drop policy if exists garden_beta_backend_only on public.garden_beta_daily_quota;
create policy garden_beta_backend_only on public.garden_beta_daily_quota for all to service_role
  using (true) with check (true);

create or replace function public.garden_beta_reserve(
  p_feature text, p_identity text, p_limit integer, p_global_limit integer
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  feature_count integer;
  subject_count integer;
begin
  if p_feature is null or p_feature not in ('sage', 'contact') or
     p_identity is null or p_identity !~ '^[a-f0-9]{64}$' or
     p_limit is null or p_limit < 1 or
     p_global_limit is null or p_global_limit < p_limit or
     (p_feature = 'sage' and (p_limit > 10 or p_global_limit > 100)) or
     (p_feature = 'contact' and (p_limit > 3 or p_global_limit > 40)) then
    return false;
  end if;
  -- Both counters are checked and written together under the same feature/day lock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('garden-beta:' || p_feature || ':' || today::text, 0));
  select used into feature_count from public.garden_beta_daily_quota
    where day_utc = today and feature = p_feature and subject = '*';
  select used into subject_count from public.garden_beta_daily_quota
    where day_utc = today and feature = p_feature and subject = p_identity;
  if coalesce(feature_count, 0) >= p_global_limit or coalesce(subject_count, 0) >= p_limit then
    return false;
  end if;
  delete from public.garden_beta_daily_quota where day_utc < today - 7 and feature = p_feature;
  insert into public.garden_beta_daily_quota(day_utc, feature, subject, used)
    values (today, p_feature, '*', 1), (today, p_feature, p_identity, 1)
    on conflict (day_utc, feature, subject) do update
    set used = public.garden_beta_daily_quota.used + 1;
  return true;
end;
$$;
revoke all on function public.garden_beta_reserve(text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.garden_beta_reserve(text,text,integer,integer) to service_role;
commit;
