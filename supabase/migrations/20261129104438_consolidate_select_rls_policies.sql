-- Consolidate SELECT policies whose permissive behavior is an OR of access paths.
-- Preserve each existing predicate and keep the caller's access paths unchanged.
-- Profiles' self-read condition is limited to authenticated users; anon auth.uid() is NULL.

ALTER POLICY "Candidates can view own applications" ON public.applications TO authenticated USING ((((( SELECT auth.uid() AS uid) = candidate_id) AND ( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'candidate'::text) AS hirewise_has_role))) OR ((( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'company'::text) AS hirewise_has_role) AND (EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.id = applications.job_id) AND (j.company_id = ( SELECT auth.uid() AS uid))))))));
DROP POLICY "Companies can view applications for their jobs" ON public.applications;
ALTER POLICY "Candidates can view own profile" ON public.candidate_profiles TO authenticated USING ((((( SELECT auth.uid() AS uid) = id) AND ( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'candidate'::text) AS hirewise_has_role))) OR ((( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'company'::text) AS hirewise_has_role) AND (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = candidate_profiles.id) AND (j.company_id = ( SELECT auth.uid() AS uid))))))));
DROP POLICY "Companies can view candidate applicants only" ON public.candidate_profiles;
ALTER POLICY "Companies can view own profile" ON public.company_profiles TO authenticated USING ((((( SELECT auth.uid() AS uid) = id) AND ( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'company'::text) AS hirewise_has_role))) OR ((( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'candidate'::text) AS hirewise_has_role) AND ((EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.company_id = company_profiles.id) AND j.is_active))) OR (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = ( SELECT auth.uid() AS uid)) AND (j.company_id = company_profiles.id)))) OR (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.company_id = company_profiles.id) AND (c.candidate_id = ( SELECT auth.uid() AS uid)))))))));
DROP POLICY "Candidates can view hiring company profiles" ON public.company_profiles;
ALTER POLICY "Users can view own profile" ON public.profiles TO authenticated USING (((( SELECT auth.uid() AS uid) = id)) OR (((role = 'company'::text) AND ( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'candidate'::text) AS hirewise_has_role) AND ((EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.company_id = profiles.id) AND j.is_active))) OR (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = ( SELECT auth.uid() AS uid)) AND (j.company_id = profiles.id)))) OR (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.company_id = profiles.id) AND (c.candidate_id = ( SELECT auth.uid() AS uid)))))))) OR (((role = 'candidate'::text) AND ( SELECT hirewise_private.hirewise_has_role(( SELECT auth.uid() AS uid), 'company'::text) AS hirewise_has_role) AND (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = profiles.id) AND (j.company_id = ( SELECT auth.uid() AS uid))))))));
DROP POLICY "Candidates can view hiring companies" ON public.profiles;
DROP POLICY "Companies can view applicants" ON public.profiles;

