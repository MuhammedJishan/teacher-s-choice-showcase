-- ============================================================================
-- ReadySphere · Staging Baseline Single-Tenant Schema Reconstruction
-- Target File: supabase/baselines/20261101000001_staging_baseline.sql
--
-- PURPOSE:
--   Reconstructs the verified pre-multi-institution single-tenant baseline on
--   the empty `readysphere-staging` project ONLY, prior to applying:
--     supabase/migrations/20261102000001_multi_institution_architecture.sql
--
-- SAFETY BOUNDARIES:
--   - Stored outside supabase/migrations/ so automated Supabase CLI migration
--     discovery cannot accidentally replay it against production.
--   - Do NOT execute this file against production (the 7 tables already exist).
--   - Do NOT create or drop triggers on auth.users inside this script; create
--     on_auth_user_created separately in staging (only if absent) under a
--     privileged Auth/Dashboard role.
-- ============================================================================

-- ============================================================================
-- 1. CORE SINGLE-TENANT APPLICATION TABLES (7 TABLES)
-- ============================================================================

-- 1.1 public.profiles (role uses TEXT + CHECK, not user_role enum)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 public.student_progress (preserves verified unique constraint without inventing a name)
CREATE TABLE IF NOT EXISTS public.student_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module_name TEXT NOT NULL,
  lesson_name TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, module_name, lesson_name)
);

-- 1.3 public.quiz_results (preserves all three production CHECK constraints)
CREATE TABLE IF NOT EXISTS public.quiz_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quiz_name TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (score <= total_questions)
);

-- 1.4 public.simulation_results
CREATE TABLE IF NOT EXISTS public.simulation_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scenario_name TEXT NOT NULL,
  score INTEGER,
  completion_time_seconds INTEGER,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.5 public.safety_checklists (no unique constraint reported by production audit)
CREATE TABLE IF NOT EXISTS public.safety_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checklist_name TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.6 public.assignments (due_date TIMESTAMPTZ NULL; teacher_id references profiles with no cascade)
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  due_date TIMESTAMPTZ,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.7 public.emergency_events (created_by NULL referencing profiles with no cascade)
CREATE TABLE IF NOT EXISTS public.emergency_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'simulated' CHECK (status IN ('simulated', 'resolved', 'cancelled')),
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. ROW LEVEL SECURITY ENABLEMENT (NO FORCE ROW LEVEL SECURITY)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulation_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_events ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2B. TABLE ACL PARITY (EXPLICIT PER-ROLE GRANTS, GRANTABLE = FALSE)
--     - postgres is the object owner and retains inherent owner privileges.
--     - Explicit GRANTs below match production 5a/5b ACLs deterministically.
--     - PUBLIC and supabase_auth_admin receive NO explicit table ACL entries.
--     - authenticated intentionally has NO UPDATE privilege on public.profiles.
-- ============================================================================

REVOKE ALL ON TABLE
  public.profiles,
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events
FROM PUBLIC, anon, authenticated, service_role;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE
  public.profiles,
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events
TO postgres;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE
  public.profiles,
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events
TO anon;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE
  public.profiles,
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events
TO authenticated;

GRANT UPDATE ON TABLE
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events
TO authenticated;

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE
  public.profiles,
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events
TO service_role;

-- ============================================================================
-- 3. ORIGINAL EIGHT Q4 RLS POLICIES (EXACT PRODUCTION PREDICATES)
-- ============================================================================

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Students manage own progress" ON public.student_progress;
CREATE POLICY "Students manage own progress"
  ON public.student_progress
  FOR ALL
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Students manage own quiz results" ON public.quiz_results;
CREATE POLICY "Students manage own quiz results"
  ON public.quiz_results
  FOR ALL
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Students manage own simulation results" ON public.simulation_results;
CREATE POLICY "Students manage own simulation results"
  ON public.simulation_results
  FOR ALL
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Students manage own checklists" ON public.safety_checklists;
CREATE POLICY "Students manage own checklists"
  ON public.safety_checklists
  FOR ALL
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Teachers manage own assignments" ON public.assignments;
CREATE POLICY "Teachers manage own assignments"
  ON public.assignments
  FOR ALL
  TO authenticated
  USING (
    teacher_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'teacher'
    )
  )
  WITH CHECK (
    teacher_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'teacher'
    )
  );

DROP POLICY IF EXISTS "Teachers manage demonstration events" ON public.emergency_events;
CREATE POLICY "Teachers manage demonstration events"
  ON public.emergency_events
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'teacher'
    )
  )
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'teacher'
    )
  );

-- ============================================================================
-- 4. ORIGINAL SIGNUP PROFILE FUNCTION (SECURITY DEFINER, search_path = '')
--    NOTE: Do NOT put DROP TRIGGER / CREATE TRIGGER against auth.users here.
--    In staging, run the separate privileged trigger creation step ONLY if
--    on_auth_user_created does not already exist.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'student'
  );
  RETURN NEW;
END;
$$;

-- Function ACL parity: explicit EXECUTE for PUBLIC, anon, authenticated, postgres, service_role
-- (no explicit supabase_auth_admin grant; postgres retains owner privileges).
REVOKE ALL ON FUNCTION public.handle_new_user()
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.handle_new_user()
TO PUBLIC, anon, authenticated, postgres, service_role;

