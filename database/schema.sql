-- ============================================================================
-- StudentHub — PostgreSQL Database Schema
-- Compatible with Supabase Free Tier (PostgreSQL 15+)
-- Execution Order:
--   1. Run schema.sql
--   2. Run policies.sql
--   3. Create your first admin user in Supabase Auth, then promote them (see policies.sql)
--   4. Optionally run seed.sql for sample demonstration data
-- ============================================================================

-- Ensure pgcrypto is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES TABLE (links 1:1 with Supabase auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 120),
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Application user profiles and authorization roles linked to auth.users.';
COMMENT ON COLUMN public.profiles.role IS 'Authorization role: admin or user. Defaults to user (deny-by-default).';

-- ----------------------------------------------------------------------------
-- 2. DEPARTMENTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
    description TEXT CHECK (description IS NULL OR char_length(description) <= 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.departments IS 'Academic departments. Referenced by students with ON DELETE RESTRICT.';

-- ----------------------------------------------------------------------------
-- 3. STUDENTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT UNIQUE NOT NULL CHECK (student_id ~ '^[A-Za-z0-9_-]{3,30}$'),
    full_name TEXT NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
    email TEXT CHECK (
        email IS NULL
        OR email = ''
        OR email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
    ),
    phone TEXT CHECK (phone IS NULL OR char_length(phone) <= 30),
    gender TEXT CHECK (
        gender IS NULL
        OR gender = ''
        OR gender IN ('Male', 'Female', 'Other', 'Prefer not to say')
    ),
    date_of_birth DATE CHECK (
        date_of_birth IS NULL
        OR (date_of_birth >= DATE '1900-01-01' AND date_of_birth <= CURRENT_DATE)
    ),
    department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
    address TEXT CHECK (address IS NULL OR char_length(address) <= 300),
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.students IS 'Student records managed by authorized administrators.';

-- ----------------------------------------------------------------------------
-- 4. ACTIVITY LOGS TABLE (Database-trigger-backed audit trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL CHECK (
        action IN (
            'STUDENT_CREATED',
            'STUDENT_UPDATED',
            'STUDENT_DELETED',
            'DEPARTMENT_CREATED',
            'DEPARTMENT_UPDATED',
            'DEPARTMENT_DELETED'
        )
    ),
    entity_type TEXT NOT NULL CHECK (entity_type IN ('student', 'department')),
    entity_id UUID,
    summary TEXT NOT NULL CHECK (char_length(summary) <= 240),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.activity_logs IS 'Append-only audit trail populated automatically by database triggers.';

-- ----------------------------------------------------------------------------
-- 5. INDEXES FOR FREQUENTLY SEARCHED & FILTERED FIELDS
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role
    ON public.profiles (role);

CREATE INDEX IF NOT EXISTS idx_departments_name_lower
    ON public.departments (LOWER(name));

CREATE INDEX IF NOT EXISTS idx_students_student_id_lower
    ON public.students (LOWER(student_id));

CREATE INDEX IF NOT EXISTS idx_students_full_name_lower
    ON public.students (LOWER(full_name));

CREATE INDEX IF NOT EXISTS idx_students_department_id
    ON public.students (department_id);

CREATE INDEX IF NOT EXISTS idx_students_status
    ON public.students (status);

CREATE INDEX IF NOT EXISTS idx_students_created_at_desc
    ON public.students (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_students_enrollment_date_desc
    ON public.students (enrollment_date DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at_desc
    ON public.activity_logs (created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. TRIGGER FUNCTIONS (Hardened with explicit search_path)
-- ----------------------------------------------------------------------------

-- Automatically update updated_at timestamp on row modifications
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Automatically create a least-privilege 'user' profile when an auth user is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'User'), '@', 1)),
        'user'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

-- Prevent privilege escalation on profiles.role from PostgREST/client roles
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NEW.role IS DISTINCT FROM OLD.role
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
        RAISE EXCEPTION 'Unauthorized: role changes must be performed by a database administrator.'
            USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

-- Audit trigger for student mutations (stores minimal non-PII summary)
CREATE OR REPLACE FUNCTION public.log_student_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actor UUID := auth.uid();
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, summary)
        VALUES (
            v_actor,
            'STUDENT_CREATED',
            'student',
            NEW.id,
            left('New student ' || NEW.full_name || ' (' || NEW.student_id || ') added', 240)
        );
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, summary)
        VALUES (
            v_actor,
            'STUDENT_UPDATED',
            'student',
            NEW.id,
            left('Student ' || NEW.student_id || ' (' || NEW.full_name || ') updated', 240)
        );
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, summary)
        VALUES (
            v_actor,
            'STUDENT_DELETED',
            'student',
            OLD.id,
            left('Student ' || OLD.student_id || ' (' || OLD.full_name || ') deleted', 240)
        );
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$;

-- Audit trigger for department mutations
CREATE OR REPLACE FUNCTION public.log_department_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actor UUID := auth.uid();
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, summary)
        VALUES (
            v_actor,
            'DEPARTMENT_CREATED',
            'department',
            NEW.id,
            left('Department "' || NEW.name || '" created', 240)
        );
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, summary)
        VALUES (
            v_actor,
            'DEPARTMENT_UPDATED',
            'department',
            NEW.id,
            left('Department "' || NEW.name || '" updated', 240)
        );
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, summary)
        VALUES (
            v_actor,
            'DEPARTMENT_DELETED',
            'department',
            OLD.id,
            left('Department "' || OLD.name || '" deleted', 240)
        );
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. ATTACH TRIGGERS
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_profiles_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_role_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_role_escalation();

DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at
    BEFORE UPDATE ON public.departments
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_students_updated_at ON public.students;
CREATE TRIGGER trg_students_updated_at
    BEFORE UPDATE ON public.students
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_students_activity_log ON public.students;
CREATE TRIGGER trg_students_activity_log
    AFTER INSERT OR UPDATE OR DELETE ON public.students
    FOR EACH ROW
    EXECUTE FUNCTION public.log_student_activity();

DROP TRIGGER IF EXISTS trg_departments_activity_log ON public.departments;
CREATE TRIGGER trg_departments_activity_log
    AFTER INSERT OR UPDATE OR DELETE ON public.departments
    FOR EACH ROW
    EXECUTE FUNCTION public.log_department_activity();
