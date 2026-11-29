-- Initial HireWise schema for a fresh local or new Supabase project.
-- Existing hosted projects must not replay this bootstrap migration.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('candidate', 'company')),
  name text not null,
  email text not null,
  avatar_url text,
  created_at timestamptz default now()
);

create table public.candidate_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  college text,
  skills text[] default '{}'::text[],
  experience_years integer default 0,
  resume_url text,
  resume_text text,
  bio text,
  location text
);

create table public.company_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  company_name text not null,
  website text,
  description text,
  location text
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  required_skills text[] default '{}'::text[],
  location text not null,
  salary_range text,
  job_type text default 'full-time'
    check (job_type in ('full-time', 'part-time', 'internship', 'remote')),
  is_active boolean default true,
  created_at timestamptz default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  company_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null,
  created_at timestamptz default now(),
  unique (candidate_id, company_id, job_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 10485760, array['application/pdf']::text[]);

alter publication supabase_realtime add table public.messages;

