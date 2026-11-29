-- Tighten row-level access for profiles, jobs, applications, and conversations.
-- Run after the core schema and existing profile/application migrations.

-- Keep SECURITY DEFINER helpers outside the exposed public API schema.
create schema if not exists hirewise_private;
revoke all on schema hirewise_private from public, anon, authenticated;
grant usage on schema hirewise_private to authenticated;

-- The live HireWise project currently has RLS disabled on all application
-- tables. Enable it as part of the same migration that installs the policies.
alter table public.profiles enable row level security;
alter table public.candidate_profiles enable row level security;
alter table public.company_profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Policies use this SECURITY DEFINER helper so role checks do not recursively
-- invoke the profiles table's own RLS policies.
create or replace function hirewise_private.hirewise_has_role(check_user_id uuid, expected_role text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.profiles
    where id = check_user_id
      and role = expected_role
  );
$$;

revoke all on function hirewise_private.hirewise_has_role(uuid, text) from public, anon, authenticated;
grant execute on function hirewise_private.hirewise_has_role(uuid, text) to authenticated;

-- This SECURITY DEFINER lookup avoids recursive RLS when deciding whether a
-- candidate may still view an inactive job they applied to.
create or replace function hirewise_private.hirewise_is_applicant(check_job_id uuid, check_candidate_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
    and (
      auth.uid() = check_candidate_id
      or exists (
        select 1 from public.jobs
        where id = check_job_id and company_id = auth.uid()
      )
    )
    and exists (
    select 1 from public.applications
    where job_id = check_job_id and candidate_id = check_candidate_id
  );
$$;

revoke all on function hirewise_private.hirewise_is_applicant(uuid, uuid) from public, anon, authenticated;
grant execute on function hirewise_private.hirewise_is_applicant(uuid, uuid) to authenticated;

-- A user can choose a role at signup, but cannot promote their account later.
create or replace function hirewise_private.hirewise_prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.role is distinct from old.role then
    raise exception 'Profile role cannot be changed after signup';
  end if;
  return new;
end;
$$;

drop trigger if exists hirewise_profile_role_immutable on public.profiles;
create trigger hirewise_profile_role_immutable
before update of role on public.profiles
for each row execute function hirewise_private.hirewise_prevent_profile_role_change();

-- Profiles: users see themselves; companies see candidates who applied to
-- their jobs; candidates see companies with active jobs or an existing chat.
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Companies can view applicants" on public.profiles;
drop policy if exists "Candidates can view hiring companies" on public.profiles;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Companies can view applicants"
  on public.profiles for select to authenticated
  using (
    role = 'candidate'
    and hirewise_private.hirewise_has_role(auth.uid(), 'company')
    and exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.candidate_id = profiles.id
        and j.company_id = auth.uid()
    )
  );

create policy "Candidates can view hiring companies"
  on public.profiles for select to authenticated
  using (
    role = 'company'
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
    and (
      exists (select 1 from public.jobs j where j.company_id = profiles.id and j.is_active)
      or exists (
        select 1 from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.candidate_id = auth.uid() and j.company_id = profiles.id
      )
      or exists (
        select 1 from public.conversations c
        where c.company_id = profiles.id and c.candidate_id = auth.uid()
      )
    )
  );

-- Candidate details are visible to their owner and companies whose jobs they
-- applied to. This replaces the previous all-authenticated-users policy.
drop policy if exists "Companies can view candidate profiles" on public.candidate_profiles;
drop policy if exists "Authenticated users can view candidate profiles" on public.candidate_profiles;
drop policy if exists "Candidates can view own profile" on public.candidate_profiles;
drop policy if exists "Candidates can insert own profile" on public.candidate_profiles;
drop policy if exists "Candidates can update own profile" on public.candidate_profiles;
drop policy if exists "Companies can view candidate applicants only" on public.candidate_profiles;
create policy "Candidates can view own profile"
  on public.candidate_profiles for select to authenticated
  using (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'candidate'));

create policy "Candidates can insert own profile"
  on public.candidate_profiles for insert to authenticated
  with check (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'candidate'));

create policy "Candidates can update own profile"
  on public.candidate_profiles for update to authenticated
  using (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'candidate'))
  with check (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'candidate'));

create policy "Companies can view candidate applicants only"
  on public.candidate_profiles for select to authenticated
  using (
    hirewise_private.hirewise_has_role(auth.uid(), 'company')
    and exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.candidate_id = candidate_profiles.id
        and j.company_id = auth.uid()
    )
  );

-- Company details are visible to their owner and candidates evaluating an
-- active role or continuing an existing conversation.
drop policy if exists "Candidates can view company profiles" on public.company_profiles;
drop policy if exists "Authenticated users can view company profiles" on public.company_profiles;
drop policy if exists "Companies can view own profile" on public.company_profiles;
drop policy if exists "Companies can insert own profile" on public.company_profiles;
drop policy if exists "Companies can update own profile" on public.company_profiles;
drop policy if exists "Candidates can view hiring company profiles" on public.company_profiles;

create policy "Companies can view own profile"
  on public.company_profiles for select to authenticated
  using (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'company'));

create policy "Companies can insert own profile"
  on public.company_profiles for insert to authenticated
  with check (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'company'));

create policy "Companies can update own profile"
  on public.company_profiles for update to authenticated
  using (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'company'))
  with check (auth.uid() = id and hirewise_private.hirewise_has_role(auth.uid(), 'company'));
create policy "Candidates can view hiring company profiles"
  on public.company_profiles for select to authenticated
  using (
    hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
    and (
      exists (select 1 from public.jobs j where j.company_id = company_profiles.id and j.is_active)
      or exists (
        select 1 from public.applications a
        join public.jobs j on j.id = a.job_id
        where a.candidate_id = auth.uid() and j.company_id = company_profiles.id
      )
      or exists (
        select 1 from public.conversations c
        where c.company_id = company_profiles.id and c.candidate_id = auth.uid()
      )
    )
  );

-- Jobs remain publicly readable, but only company accounts can manage their
-- own listings. The old FOR ALL policy did not check the account role.
drop policy if exists "Companies can manage their jobs" on public.jobs;
drop policy if exists "Companies can insert their own jobs" on public.jobs;
drop policy if exists "Companies can update their own jobs" on public.jobs;
drop policy if exists "Companies can delete their own jobs" on public.jobs;
drop policy if exists "Jobs are viewable by everyone" on public.jobs;

create policy "Public can view active jobs"
  on public.jobs for select to anon
  using (is_active);

create policy "Authenticated users can view relevant jobs"
  on public.jobs for select to authenticated
  using (
    is_active
    or auth.uid() = company_id
    or hirewise_private.hirewise_is_applicant(id, auth.uid())
  );

create policy "Companies can insert their own jobs"
  on public.jobs for insert to authenticated
  with check (auth.uid() = company_id and hirewise_private.hirewise_has_role(auth.uid(), 'company'));

create policy "Companies can update their own jobs"
  on public.jobs for update to authenticated
  using (auth.uid() = company_id and hirewise_private.hirewise_has_role(auth.uid(), 'company'))
  with check (auth.uid() = company_id and hirewise_private.hirewise_has_role(auth.uid(), 'company'));

create policy "Companies can delete their own jobs"
  on public.jobs for delete to authenticated
  using (auth.uid() = company_id and hirewise_private.hirewise_has_role(auth.uid(), 'company'));

-- Applicants can apply only as candidates and only to active jobs.
drop policy if exists "Candidates can view own applications" on public.applications;
create policy "Candidates can view own applications"
  on public.applications for select to authenticated
  using (auth.uid() = candidate_id and hirewise_private.hirewise_has_role(auth.uid(), 'candidate'));

drop policy if exists "Companies can view applications for their jobs" on public.applications;
create policy "Companies can view applications for their jobs"
  on public.applications for select to authenticated
  using (
    hirewise_private.hirewise_has_role(auth.uid(), 'company')
    and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = auth.uid())
  );

drop policy if exists "Candidates can apply to jobs" on public.applications;
create policy "Candidates can apply to jobs"
  on public.applications for insert to authenticated
  with check (
    auth.uid() = candidate_id
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
    and exists (select 1 from public.jobs j where j.id = job_id and j.is_active)
  );

drop policy if exists "Candidates can withdraw their own pending applications" on public.applications;
create policy "Candidates can withdraw their own pending applications"
  on public.applications for delete to authenticated
  using (
    auth.uid() = candidate_id
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
    and status = 'applied'
  );

-- Hiring companies can only update status on applications for their own jobs.
drop policy if exists "Companies can update status for their job applications" on public.applications;
create policy "Companies can update status for their job applications"
  on public.applications for update to authenticated
  using (
    hirewise_private.hirewise_has_role(auth.uid(), 'company')
    and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = auth.uid())
  )
  with check (
    hirewise_private.hirewise_has_role(auth.uid(), 'company')
    and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = auth.uid())
  );

revoke update on table public.applications from anon, authenticated;
grant update (status) on table public.applications to authenticated;

-- Keep application identity and timestamps immutable even if another database
-- role is granted broader update rights in the future.
create or replace function hirewise_private.hirewise_prevent_application_identity_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.candidate_id is distinct from old.candidate_id
     or new.job_id is distinct from old.job_id
     or new.applied_at is distinct from old.applied_at then
    raise exception 'Application identity fields cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists hirewise_application_identity_immutable on public.applications;
create trigger hirewise_application_identity_immutable
before update on public.applications
for each row execute function hirewise_private.hirewise_prevent_application_identity_change();

-- Conversations are visible only to their participants. A new conversation
-- requires an application linking the candidate and hiring company.
drop policy if exists "Conversation participants can view conversations" on public.conversations;
drop policy if exists "Applicants can start conversations with hiring companies" on public.conversations;

create policy "Conversation participants can view conversations"
  on public.conversations for select to authenticated
  using (auth.uid() = candidate_id or auth.uid() = company_id);

drop policy if exists "Conversation participants can view messages" on public.messages;
drop policy if exists "Conversation participants can send messages" on public.messages;

create policy "Conversation participants can view messages"
  on public.messages for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.candidate_id = auth.uid() or c.company_id = auth.uid())
    )
  );

create policy "Conversation participants can send messages"
  on public.messages for insert to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.candidate_id = auth.uid() or c.company_id = auth.uid())
    )
  );

create policy "Applicants can start conversations with hiring companies"
  on public.conversations for insert to authenticated
  with check (
    (
      (
        auth.uid() = candidate_id
      and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
      and hirewise_private.hirewise_has_role(company_id, 'company')
      )
      or (
        auth.uid() = company_id
        and hirewise_private.hirewise_has_role(auth.uid(), 'company')
        and hirewise_private.hirewise_has_role(candidate_id, 'candidate')
      )
    )
    and exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.candidate_id = conversations.candidate_id
        and j.company_id = conversations.company_id
        and (conversations.job_id is null or conversations.job_id = j.id)
    )
  );


