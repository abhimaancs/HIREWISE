create table public.applications (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  status text not null default 'applied'
    check (status in ('applied', 'shortlisted', 'rejected')),
  applied_at timestamptz not null default now(),
  unique (candidate_id, job_id)
);

