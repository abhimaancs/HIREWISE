-- Persist per-user AI limits across serverless instances.
create schema if not exists hirewise_private;
revoke all on schema hirewise_private from public, anon;
grant usage on schema hirewise_private to authenticated;

create table if not exists hirewise_private.ai_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (endpoint in ('match-jobs', 'match-candidates', 'cover-letter', 'parse-resume')),
  window_bucket bigint not null,
  request_count integer not null check (request_count > 0),
  primary key (user_id, endpoint)
);

alter table hirewise_private.ai_rate_limits enable row level security;
revoke all on table hirewise_private.ai_rate_limits from public, anon, authenticated;
grant select, insert, update on table hirewise_private.ai_rate_limits to authenticated;

drop policy if exists "AI limiter function can read counters" on hirewise_private.ai_rate_limits;
create policy "AI limiter function can read counters"
  on hirewise_private.ai_rate_limits for select to authenticated
  using (
    user_id = auth.uid()
    and pg_catalog.current_setting('hirewise.ai_rate_limit_call', true) = 'on'
  );

drop policy if exists "AI limiter function can insert counters" on hirewise_private.ai_rate_limits;
create policy "AI limiter function can insert counters"
  on hirewise_private.ai_rate_limits for insert to authenticated
  with check (
    user_id = auth.uid()
    and pg_catalog.current_setting('hirewise.ai_rate_limit_call', true) = 'on'
  );

drop policy if exists "AI limiter function can update counters" on hirewise_private.ai_rate_limits;
create policy "AI limiter function can update counters"
  on hirewise_private.ai_rate_limits for update to authenticated
  using (
    user_id = auth.uid()
    and pg_catalog.current_setting('hirewise.ai_rate_limit_call', true) = 'on'
  )
  with check (
    user_id = auth.uid()
    and pg_catalog.current_setting('hirewise.ai_rate_limit_call', true) = 'on'
  );

create or replace function public.consume_ai_rate_limit(p_endpoint text)
returns boolean
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_limit integer;
  v_window_bucket bigint;
  v_request_count integer;
begin
  if v_user_id is null then
    return false;
  end if;

  v_limit := case p_endpoint
    when 'match-jobs' then 10
    when 'match-candidates' then 5
    when 'cover-letter' then 5
    when 'parse-resume' then 5
    else null
  end;

  if v_limit is null then
    return false;
  end if;

  perform pg_catalog.set_config('hirewise.ai_rate_limit_call', 'on', true);
  v_window_bucket := pg_catalog.floor(pg_catalog.date_part('epoch', pg_catalog.clock_timestamp()) / 60)::bigint;

  insert into hirewise_private.ai_rate_limits (user_id, endpoint, window_bucket, request_count)
  values (v_user_id, p_endpoint, v_window_bucket, 1)
  on conflict (user_id, endpoint) do update
    set window_bucket = excluded.window_bucket,
        request_count = case
          when hirewise_private.ai_rate_limits.window_bucket = excluded.window_bucket
            then case
              when hirewise_private.ai_rate_limits.request_count < v_limit
                then hirewise_private.ai_rate_limits.request_count + 1
              else v_limit + 1
            end
          else 1
        end
  returning request_count into v_request_count;

  return v_request_count <= v_limit;
end;
$$;

revoke all on function public.consume_ai_rate_limit(text) from public, anon;
grant execute on function public.consume_ai_rate_limit(text) to authenticated;


