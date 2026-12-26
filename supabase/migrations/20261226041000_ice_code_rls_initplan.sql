DROP POLICY IF EXISTS ice_code_projects_select_own ON public.ice_code_projects;
DROP POLICY IF EXISTS ice_code_projects_insert_own ON public.ice_code_projects;
DROP POLICY IF EXISTS ice_code_projects_update_own ON public.ice_code_projects;
DROP POLICY IF EXISTS ice_code_projects_delete_own ON public.ice_code_projects;

CREATE POLICY ice_code_projects_select_own
    ON public.ice_code_projects FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = owner_id);

CREATE POLICY ice_code_projects_insert_own
    ON public.ice_code_projects FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = owner_id);

CREATE POLICY ice_code_projects_update_own
    ON public.ice_code_projects FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = owner_id)
    WITH CHECK ((SELECT auth.uid()) = owner_id);

CREATE POLICY ice_code_projects_delete_own
    ON public.ice_code_projects FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = owner_id);

