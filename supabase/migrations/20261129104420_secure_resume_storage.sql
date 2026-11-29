-- Keep resumes private and scope all access to the owner or a hiring company
-- with an application from that candidate.
update storage.buckets
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf']::text[]
where id = 'resumes';

drop policy if exists "Public read resumes" on storage.objects;
drop policy if exists "Public can view resumes" on storage.objects;
drop policy if exists "Users can upload resumes" on storage.objects;
drop policy if exists "Users can update resumes" on storage.objects;
drop policy if exists "Candidates can upload own resume" on storage.objects;
drop policy if exists "Candidates can read own resume" on storage.objects;
drop policy if exists "Candidates can update own resume" on storage.objects;
drop policy if exists "Candidates can delete own resume" on storage.objects;
drop policy if exists "Hiring companies can read applicant resumes" on storage.objects;

create policy "Candidates can read own resume"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and auth.uid() is not null
    and auth.uid()::text = (storage.foldername(name))[1]
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
  );

create policy "Hiring companies can read applicant resumes"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and hirewise_private.hirewise_has_role(auth.uid(), 'company')
    and exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.candidate_id::text = (storage.foldername(name))[1]
        and j.company_id = auth.uid()
    )
  );

create policy "Candidates can upload own resume"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'resumes'
    and auth.uid() is not null
    and auth.uid()::text = (storage.foldername(name))[1]
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
  );

create policy "Candidates can update own resume"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'resumes'
    and auth.uid() is not null
    and auth.uid()::text = (storage.foldername(name))[1]
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
  )
  with check (
    bucket_id = 'resumes'
    and auth.uid() is not null
    and auth.uid()::text = (storage.foldername(name))[1]
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
  );

create policy "Candidates can delete own resume"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'resumes'
    and auth.uid() is not null
    and auth.uid()::text = (storage.foldername(name))[1]
    and hirewise_private.hirewise_has_role(auth.uid(), 'candidate')
  );

-- Convert previously stored public URLs to private object keys so the app can
-- mint short-lived signed URLs after the bucket is switched to private.
update public.candidate_profiles
set resume_url = regexp_replace(resume_url, '^.*?/storage/v1/object/public/resumes/', '')
where resume_url like '%/storage/v1/object/public/resumes/%';


