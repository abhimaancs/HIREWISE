-- Index foreign-key columns used by inbox, job, application, and message queries.
-- The Hirewise tables are currently small, so regular index creation avoids
-- the extra operational complexity of concurrent index builds.

create index if not exists idx_applications_job_id
  on public.applications (job_id);

create index if not exists idx_conversations_company_id
  on public.conversations (company_id);

create index if not exists idx_conversations_job_id
  on public.conversations (job_id);

create index if not exists idx_jobs_company_id
  on public.jobs (company_id);

create index if not exists idx_messages_conversation_created_at
  on public.messages (conversation_id, created_at);

create index if not exists idx_messages_sender_id
  on public.messages (sender_id);

-- Keep the candidate/job uniqueness guarantee while removing the duplicate
-- unique index that enforces the same pair twice.
alter table public.applications
  drop constraint if exists unique_candidate_job;


