-- Run after 2026_11_28_rate_limit_ai_routes.sql and the messaging schema.
-- Enforce message limits in Postgres so browser clients cannot bypass them.

alter table hirewise_private.ai_rate_limits
  drop constraint if exists ai_rate_limits_endpoint_check;

alter table hirewise_private.ai_rate_limits
  add constraint ai_rate_limits_endpoint_check
  check (endpoint in ('match-jobs', 'match-candidates', 'cover-letter', 'parse-resume', 'send-message'));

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
    when 'send-message' then 30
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

-- The application uses the same endpoint for messages. A database trigger
-- enforces the quota for both the API route and direct authenticated inserts.
create or replace function hirewise_private.hirewise_enforce_message_rate_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Privileged maintenance clients may not have an end-user JWT.
  if auth.uid() is null then
    return new;
  end if;

  if new.sender_id is distinct from auth.uid() then
    raise exception 'Message sender must match the authenticated user'
      using errcode = '42501';
  end if;

  if not public.consume_ai_rate_limit('send-message') then
    raise exception 'Message rate limit exceeded'
      using errcode = 'P0001', detail = 'HIREWISE_RATE_LIMITED';
  end if;

  return new;
end;
$$;

revoke all on function hirewise_private.hirewise_enforce_message_rate_limit() from public, anon, authenticated;

drop trigger if exists hirewise_messages_rate_limit on public.messages;
create trigger hirewise_messages_rate_limit
  before insert on public.messages
  for each row execute function hirewise_private.hirewise_enforce_message_rate_limit();

alter table public.messages
  drop constraint if exists messages_content_length_check;

alter table public.messages
  add constraint messages_content_length_check
  check (char_length(content) between 1 and 4000) not valid;

