-- ============================================================================
-- StudentHub — Row Level Security (RLS) & Least-Privilege Grants
-- Run AFTER schema.sql in the Supabase SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ENABLE ROW LEVEL SECURITY ON EVERY APPLICATION TABLE
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 2. DATABASE-BACKED ADMIN AUTHORIZATION HELPER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND role = 'admin'
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. LEAST-PRIVILEGE TABLE & COLUMN GRANTS
-- ----------------------------------------------------------------------------
-- Deny all access to anonymous (unauthenticated) callers
REVOKE ALL ON TABLE public.profiles FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.departments FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.students FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.activity_logs FROM anon, PUBLIC;

-- Authenticated role receives scoped privileges; RLS further restricts to admins
REVOKE ALL ON TABLE public.profiles FROM authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name) ON TABLE public.profiles TO authenticated;

REVOKE ALL ON TABLE public.departments FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departments TO authenticated;

REVOKE ALL ON TABLE public.students FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.students TO authenticated;

REVOKE ALL ON TABLE public.activity_logs FROM authenticated;
GRANT SELECT ON TABLE public.activity_logs TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. RLS POLICIES — PROFILES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_non_role" ON public.profiles;
CREATE POLICY "profiles_update_own_non_role"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (id = auth.uid() AND public.is_admin())
    WITH CHECK (
        id = auth.uid()
        AND public.is_admin()
        AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    );

-- Note: No INSERT or DELETE policies on public.profiles for authenticated/anon.
-- Profiles are created automatically via auth.users trigger and removed via ON DELETE CASCADE.

-- ----------------------------------------------------------------------------
-- 5. RLS POLICIES — DEPARTMENTS (Admin-only)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "departments_admin_select" ON public.departments;
CREATE POLICY "departments_admin_select"
    ON public.departments
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "departments_admin_insert" ON public.departments;
CREATE POLICY "departments_admin_insert"
    ON public.departments
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "departments_admin_update" ON public.departments;
CREATE POLICY "departments_admin_update"
    ON public.departments
    FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "departments_admin_delete" ON public.departments;
CREATE POLICY "departments_admin_delete"
    ON public.departments
    FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. RLS POLICIES — STUDENTS (Admin-only)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "students_admin_select" ON public.students;
CREATE POLICY "students_admin_select"
    ON public.students
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "students_admin_insert" ON public.students;
CREATE POLICY "students_admin_insert"
    ON public.students
    FOR INSERT
    TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "students_admin_update" ON public.students;
CREATE POLICY "students_admin_update"
    ON public.students
    FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "students_admin_delete" ON public.students;
CREATE POLICY "students_admin_delete"
    ON public.students
    FOR DELETE
    TO authenticated
    USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 7. RLS POLICIES — ACTIVITY LOGS (Admin read-only; trigger-populated)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "activity_logs_admin_select" ON public.activity_logs;
CREATE POLICY "activity_logs_admin_select"
    ON public.activity_logs
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

-- ============================================================================
-- FIRST ADMINISTRATOR SETUP (Run manually in Supabase SQL Editor AFTER
-- creating the admin user in Authentication -> Users)
-- ============================================================================
-- Replace 'admin@example.com' with the exact email of the user you created:
--
-- INSERT INTO public.profiles (id, full_name, role)
-- SELECT id, COALESCE(raw_user_meta_data ->> 'full_name', 'System Administrator'), 'admin'
-- FROM auth.users
-- WHERE email = 'admin@example.com'
-- ON CONFLICT (id) DO UPDATE
-- SET role = 'admin';
-- ============================================================================
