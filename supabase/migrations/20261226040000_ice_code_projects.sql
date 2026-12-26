CREATE TABLE public.ice_code_projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    name text NOT NULL DEFAULT 'Mi sitio',
    files jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ice_code_projects_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
    CONSTRAINT ice_code_projects_files_object CHECK (jsonb_typeof(files) = 'object'),
    CONSTRAINT ice_code_projects_files_size CHECK (octet_length(files::text) <= 2097152)
);

CREATE INDEX ice_code_projects_owner_updated_idx
    ON public.ice_code_projects (owner_id, updated_at DESC);

ALTER TABLE public.ice_code_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY ice_code_projects_select_own
    ON public.ice_code_projects FOR SELECT TO authenticated
    USING (auth.uid() = owner_id);

CREATE POLICY ice_code_projects_insert_own
    ON public.ice_code_projects FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = owner_id);

CREATE POLICY ice_code_projects_update_own
    ON public.ice_code_projects FOR UPDATE TO authenticated
    USING (auth.uid() = owner_id)
    WITH CHECK (auth.uid() = owner_id);

CREATE POLICY ice_code_projects_delete_own
    ON public.ice_code_projects FOR DELETE TO authenticated
    USING (auth.uid() = owner_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ice_code_projects TO authenticated;

