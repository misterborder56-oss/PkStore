-- PkStore security hardening
-- Apply only after reviewing the notes in SECURITY-REMEDIATION.md.
-- This script is transactional. It does not delete user data.

BEGIN;

-- 1) Protected Storage: a download entitlement must belong to the owner of
--    the actual object path, not merely to any publication that references it.
DROP POLICY IF EXISTS "leer protegidos con acceso" ON storage.objects;
CREATE POLICY "leer protegidos con acceso"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'protegidos'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR EXISTS (
      SELECT 1
      FROM public.apks AS a
      JOIN public.accesos AS c ON c.apk_id = a.id
      WHERE a.archivo_path = objects.name
        AND a.tipo = 'archivo'
        AND a.acceso = 'codigo'
        AND a.autor_id::text = (storage.foldername(objects.name))[1]
        AND c.usuario_id = (SELECT auth.uid())
    )
  )
);

-- 2) Enforce ownership of every uploaded object path at the database boundary.
--    The normal client already uses <user-uuid>/<filename>.
DROP POLICY IF EXISTS "publicar" ON public.apks;
CREATE POLICY "publicar"
ON public.apks
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) = autor_id
  AND (
    archivo_path IS NULL
    OR (
      archivo_path LIKE autor_id::text || '/%'
      AND archivo_path !~ '(^|/)\.\.?(/|$)'
    )
  )
  AND (
    imagen_path IS NULL
    OR (
      imagen_path LIKE autor_id::text || '/%'
      AND imagen_path !~ '(^|/)\.\.?(/|$)'
    )
  )
  AND (
    video_path IS NULL
    OR (
      video_path LIKE autor_id::text || '/%'
      AND video_path !~ '(^|/)\.\.?(/|$)'
    )
  )
  AND NOT EXISTS (
    SELECT 1
    FROM unnest(COALESCE(capturas, ARRAY[]::text[])) AS captura(ruta)
    WHERE captura.ruta NOT LIKE autor_id::text || '/%'
       OR captura.ruta ~ '(^|/)\.\.?(/|$)'
  )
);

-- 3) Ratings: a user can read only their own individual vote.
--    Public averages remain available through apks_resumen, which exposes
--    aggregate values and public publication metadata, not individual voters.
DROP POLICY IF EXISTS "ver calificaciones" ON public.calificaciones;
CREATE POLICY "ver mi calificacion"
ON public.calificaciones
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = usuario_id);

ALTER VIEW public.apks_resumen SET (security_invoker = false);

-- 4) Remove schema/table privileges that bypass row-level security or are
--    unnecessary for public API clients.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE ON TABLE storage.objects FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE TRUNCATE ON TABLES FROM PUBLIC, anon, authenticated;

-- 5) Harden search_path for every SECURITY DEFINER function in public.
--    pg_temp is explicitly last so temporary objects cannot shadow public objects.
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.prokind = 'f'
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %s SET search_path = pg_catalog, public, auth, storage, pg_temp',
      f.signature
    );
  END LOOP;
END
$$;

-- 6) SECURITY DEFINER functions are not executable by PUBLIC by default.
--    Revoke broad access and then grant only the roles used by the client.
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc AS p
    JOIN pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.prokind = 'f'
  LOOP
    EXECUTE format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated',
      f.signature
    );
  END LOOP;
END
$$;

GRANT EXECUTE ON FUNCTION public.editar_publicacion(
  bigint, text, text, text, text, text, text[], text, text, text, text, text
) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.desbloquear_logro(bigint, text)
TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.contar_descarga(bigint)
TO anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.sumar_tiempo(text, integer)
TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.canjear_codigo(bigint, text)
TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.devolver_codigo(bigint)
TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.generar_codigos(bigint, integer)
TO authenticated, service_role;

-- crear_perfil() is a trigger function, not a client RPC. It deliberately
-- receives no EXECUTE grant for anon/authenticated.

-- 7) Enforce the existing frontend size limits at Storage itself.
UPDATE storage.buckets SET file_size_limit = 52428800 WHERE id = 'archivos';   -- 50 MiB
UPDATE storage.buckets SET file_size_limit = 52428800 WHERE id = 'protegidos'; -- 50 MiB
UPDATE storage.buckets SET file_size_limit = 3145728  WHERE id = 'imagenes';   -- 3 MiB
UPDATE storage.buckets SET file_size_limit = 41943040 WHERE id = 'videos';    -- 40 MiB

COMMIT;
