-- Cache request-constant authentication context in RLS predicates.
-- Policy names, roles, and access conditions remain unchanged.
-- Row-dependent role checks remain row-dependent.

ALTER POLICY "AI limiter function can insert counters" ON hirewise_private.ai_rate_limits WITH CHECK (((user_id = (select auth.uid())) AND ((select current_setting('hirewise.ai_rate_limit_call'::text, true)) = 'on'::text)));
ALTER POLICY "AI limiter function can read counters" ON hirewise_private.ai_rate_limits USING (((user_id = (select auth.uid())) AND ((select current_setting('hirewise.ai_rate_limit_call'::text, true)) = 'on'::text)));
ALTER POLICY "AI limiter function can update counters" ON hirewise_private.ai_rate_limits USING (((user_id = (select auth.uid())) AND ((select current_setting('hirewise.ai_rate_limit_call'::text, true)) = 'on'::text))) WITH CHECK (((user_id = (select auth.uid())) AND ((select current_setting('hirewise.ai_rate_limit_call'::text, true)) = 'on'::text)));
ALTER POLICY "Candidates can apply to jobs" ON public.applications WITH CHECK ((((select auth.uid()) = candidate_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text)) AND (EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.id = applications.job_id) AND j.is_active)))));
ALTER POLICY "Candidates can view own applications" ON public.applications USING ((((select auth.uid()) = candidate_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text))));
ALTER POLICY "Candidates can withdraw their own pending applications" ON public.applications USING ((((select auth.uid()) = candidate_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text)) AND (status = 'applied'::text)));
ALTER POLICY "Companies can update status for their job applications" ON public.applications USING (((select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)) AND (EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.id = applications.job_id) AND (j.company_id = (select auth.uid()))))))) WITH CHECK (((select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)) AND (EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.id = applications.job_id) AND (j.company_id = (select auth.uid())))))));
ALTER POLICY "Companies can view applications for their jobs" ON public.applications USING (((select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)) AND (EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.id = applications.job_id) AND (j.company_id = (select auth.uid())))))));
ALTER POLICY "Candidates can insert own profile" ON public.candidate_profiles WITH CHECK ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text))));
ALTER POLICY "Candidates can update own profile" ON public.candidate_profiles USING ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text)))) WITH CHECK ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text))));
ALTER POLICY "Candidates can view own profile" ON public.candidate_profiles USING ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text))));
ALTER POLICY "Companies can view candidate applicants only" ON public.candidate_profiles USING (((select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)) AND (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = candidate_profiles.id) AND (j.company_id = (select auth.uid())))))));
ALTER POLICY "Candidates can view hiring company profiles" ON public.company_profiles USING (((select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text)) AND ((EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.company_id = company_profiles.id) AND j.is_active))) OR (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = (select auth.uid())) AND (j.company_id = company_profiles.id)))) OR (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.company_id = company_profiles.id) AND (c.candidate_id = (select auth.uid()))))))));
ALTER POLICY "Companies can insert own profile" ON public.company_profiles WITH CHECK ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text))));
ALTER POLICY "Companies can update own profile" ON public.company_profiles USING ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)))) WITH CHECK ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text))));
ALTER POLICY "Companies can view own profile" ON public.company_profiles USING ((((select auth.uid()) = id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text))));
ALTER POLICY "Applicants can start conversations with hiring companies" ON public.conversations WITH CHECK ((((((select auth.uid()) = candidate_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text)) AND hirewise_private.hirewise_has_role(company_id, 'company'::text)) OR (((select auth.uid()) = company_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)) AND hirewise_private.hirewise_has_role(candidate_id, 'candidate'::text))) AND (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = conversations.candidate_id) AND (j.company_id = conversations.company_id) AND ((conversations.job_id IS NULL) OR (conversations.job_id = j.id)))))));
ALTER POLICY "Conversation participants can view conversations" ON public.conversations USING ((((select auth.uid()) = candidate_id) OR ((select auth.uid()) = company_id)));
ALTER POLICY "Authenticated users can view relevant jobs" ON public.jobs USING ((is_active OR ((select auth.uid()) = company_id) OR hirewise_private.hirewise_is_applicant(id, (select auth.uid()))));
ALTER POLICY "Companies can delete their own jobs" ON public.jobs USING ((((select auth.uid()) = company_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text))));
ALTER POLICY "Companies can insert their own jobs" ON public.jobs WITH CHECK ((((select auth.uid()) = company_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text))));
ALTER POLICY "Companies can update their own jobs" ON public.jobs USING ((((select auth.uid()) = company_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)))) WITH CHECK ((((select auth.uid()) = company_id) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text))));
ALTER POLICY "Public can view active jobs" ON public.jobs USING (is_active);
ALTER POLICY "Conversation participants can send messages" ON public.messages WITH CHECK ((((select auth.uid()) = sender_id) AND (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = messages.conversation_id) AND ((c.candidate_id = (select auth.uid())) OR (c.company_id = (select auth.uid()))))))));
ALTER POLICY "Conversation participants can view messages" ON public.messages USING ((EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.id = messages.conversation_id) AND ((c.candidate_id = (select auth.uid())) OR (c.company_id = (select auth.uid())))))));
ALTER POLICY "Candidates can view hiring companies" ON public.profiles USING (((role = 'company'::text) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'candidate'::text)) AND ((EXISTS ( SELECT 1
   FROM jobs j
  WHERE ((j.company_id = profiles.id) AND j.is_active))) OR (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = (select auth.uid())) AND (j.company_id = profiles.id)))) OR (EXISTS ( SELECT 1
   FROM conversations c
  WHERE ((c.company_id = profiles.id) AND (c.candidate_id = (select auth.uid()))))))));
ALTER POLICY "Companies can view applicants" ON public.profiles USING (((role = 'candidate'::text) AND (select hirewise_private.hirewise_has_role((select auth.uid()), 'company'::text)) AND (EXISTS ( SELECT 1
   FROM (applications a
     JOIN jobs j ON ((j.id = a.job_id)))
  WHERE ((a.candidate_id = profiles.id) AND (j.company_id = (select auth.uid())))))));
ALTER POLICY "Users can insert own profile" ON public.profiles WITH CHECK (((select auth.uid()) = id));
ALTER POLICY "Users can update own profile" ON public.profiles USING (((select auth.uid()) = id)) WITH CHECK (((select auth.uid()) = id));
ALTER POLICY "Users can view own profile" ON public.profiles USING (((select auth.uid()) = id));

