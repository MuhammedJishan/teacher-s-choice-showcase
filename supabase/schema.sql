-- ============================================================================
-- ReadySphere · Multi-Hazard Disaster Preparedness and Response Education System
-- Institutional Demonstration Site: Alliance University – Central Campus
-- PostgreSQL Row Level Security (RLS) & Canonical Schema Definition (Milestone 6.3)
-- Global Multi-Institution Architecture
-- Target Academic Evaluation Review: November 6, 2026
-- ============================================================================

-- 1. Create Role & Entity Enums
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('student', 'teacher', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.institution_type AS ENUM (
    'school',
    'college',
    'university',
    'polytechnic',
    'vocational',
    'other_educational'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.institution_role AS ENUM (
    'student',
    'teacher',
    'institution_admin'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_status AS ENUM (
    'pending',
    'verified',
    'rejected'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.membership_status AS ENUM (
    'active',
    'invited',
    'suspended'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.room_type AS ENUM (
    'classroom',
    'laboratory',
    'office',
    'auditorium',
    'library',
    'cafeteria',
    'utility',
    'restroom',
    'other'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- TABLE 1: profiles
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role public.user_role NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ============================================================================
-- SECURITY DEFINER HELPER FUNCTIONS (Platform-Level RLS Enforcement)
-- ============================================================================

-- Function 1: Get Authenticated User's Global Role without RLS Recursion
CREATE OR REPLACE FUNCTION public.get_auth_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Function 2: Check if Authenticated User is Teacher or Admin
CREATE OR REPLACE FUNCTION public.is_teacher_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('teacher', 'admin')
  );
$$;

-- Function 3: Check if Authenticated User has Global Platform Admin privilege
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.get_auth_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_auth_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_teacher_or_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_teacher_or_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated, service_role;

-- ============================================================================
-- PROFILES ROW LEVEL SECURITY & POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own profile; Teachers and Admins view all" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users view own profile; Teachers and Admins view all"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id OR public.is_teacher_or_admin()
  );

DROP POLICY IF EXISTS "Users update own display name only" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own display name only" ON public.profiles;
CREATE POLICY "Users update own display name only"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id AND
    role = public.get_auth_role()
  );

-- BEFORE UPDATE Trigger: Enforce Role and Primary Key Immutability for Non-Admins
CREATE OR REPLACE FUNCTION public.enforce_profile_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF (public.get_auth_role() NOT IN ('admin')) THEN
    IF (NEW.role <> OLD.role) THEN
      RAISE EXCEPTION 'Unauthorized: Only platform administrators can modify user roles';
    END IF;
    NEW.role := OLD.role;
    NEW.id := OLD.id;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_immutability ON public.profiles;
CREATE TRIGGER trg_enforce_profile_immutability
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_immutability();

-- Self-Registration Trigger: New auth.users always default to 'student' role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Student User'),
    'student'::public.user_role
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- TABLE 8: institutions (Global Directory)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.institutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  institution_type public.institution_type NOT NULL DEFAULT 'university',
  country TEXT NOT NULL,
  state_region TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_institutions_country_city ON public.institutions(country, city);
CREATE INDEX IF NOT EXISTS idx_institutions_verification ON public.institutions(verification_status);

-- ============================================================================
-- TABLE 9: campuses (Multi-Campus Infrastructure)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_campuses_institution_id ON public.campuses(institution_id);

-- ============================================================================
-- TABLE 10: institution_memberships (Tenant-Scoped RBAC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.institution_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  role public.institution_role NOT NULL DEFAULT 'student',
  status public.membership_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_institution_member UNIQUE (user_id, institution_id, role)
);

CREATE INDEX IF NOT EXISTS idx_inst_memberships_user ON public.institution_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_inst_memberships_inst ON public.institution_memberships(institution_id);
CREATE INDEX IF NOT EXISTS idx_inst_memberships_role ON public.institution_memberships(role);

-- ============================================================================
-- TABLE 11: campus_buildings
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campus_buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  floors_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campus_buildings_campus ON public.campus_buildings(campus_id);

-- ============================================================================
-- TABLE 12: building_floors
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.building_floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id UUID NOT NULL REFERENCES public.campus_buildings(id) ON DELETE CASCADE,
  floor_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  floor_plan_svg_data TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_building_floor UNIQUE (building_id, floor_number)
);

CREATE INDEX IF NOT EXISTS idx_building_floors_building ON public.building_floors(building_id);

-- ============================================================================
-- TABLE 13: floor_rooms
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.floor_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES public.building_floors(id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  name TEXT NOT NULL,
  room_type public.room_type NOT NULL DEFAULT 'classroom',
  capacity INTEGER DEFAULT 30,
  coordinates JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_floor_rooms_floor ON public.floor_rooms(floor_id);

-- ============================================================================
-- TABLE 14: evacuation_routes
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.evacuation_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES public.building_floors(id) ON DELETE CASCADE,
  route_name TEXT NOT NULL,
  description TEXT,
  primary_exit_path JSONB,
  secondary_exit_path JSONB,
  assembly_point_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_evacuation_routes_floor ON public.evacuation_routes(floor_id);

-- ============================================================================
-- TABLE 15: emergency_exits
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.emergency_exits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES public.building_floors(id) ON DELETE CASCADE,
  exit_label TEXT NOT NULL,
  is_accessible BOOLEAN NOT NULL DEFAULT true,
  coordinates JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emergency_exits_floor ON public.emergency_exits(floor_id);

-- ============================================================================
-- TABLE 2: student_progress
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_name TEXT NOT NULL,
  lesson_name TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_module_lesson UNIQUE (student_id, module_name, lesson_name)
);

CREATE INDEX IF NOT EXISTS idx_student_progress_student_id ON public.student_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_student_progress_institution_id ON public.student_progress(institution_id);

ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own progress; Teachers view all" ON public.student_progress;
DROP POLICY IF EXISTS "Students view own progress; Teachers view institutional progress" ON public.student_progress;
CREATE POLICY "Students view own progress; Teachers view institutional progress"
  ON public.student_progress
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = student_id
    OR (
      institution_id IS NOT NULL
      AND public.is_institution_teacher_or_admin(institution_id)
    )
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "Students insert own progress" ON public.student_progress;
CREATE POLICY "Students insert own progress"
  ON public.student_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      institution_id IS NULL
      OR public.is_institution_member(institution_id)
      OR public.is_platform_admin()
    )
  );

DROP POLICY IF EXISTS "Students update own progress" ON public.student_progress;
CREATE POLICY "Students update own progress"
  ON public.student_progress
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND (
      institution_id IS NULL
      OR public.is_institution_member(institution_id)
      OR public.is_platform_admin()
    )
  );

-- ============================================================================
-- TABLE 3: quiz_results (Immutable Audit Logs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_results_student_id ON public.quiz_results(student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_results_attempted_at ON public.quiz_results(attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_results_institution_id ON public.quiz_results(institution_id);

ALTER TABLE public.quiz_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own quizzes; Teachers view all" ON public.quiz_results;
DROP POLICY IF EXISTS "Students view own quizzes; Teachers view institutional quizzes" ON public.quiz_results;
CREATE POLICY "Students view own quizzes; Teachers view institutional quizzes"
  ON public.quiz_results
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = student_id
    OR (
      institution_id IS NOT NULL
      AND public.is_institution_teacher_or_admin(institution_id)
    )
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "Students insert own quiz results" ON public.quiz_results;
CREATE POLICY "Students insert own quiz results"
  ON public.quiz_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      institution_id IS NULL
      OR public.is_institution_member(institution_id)
      OR public.is_platform_admin()
    )
  );

-- ============================================================================
-- TABLE 4: simulation_results (Immutable Drill Logs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.simulation_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scenario_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_simulation_results_student_id ON public.simulation_results(student_id);
CREATE INDEX IF NOT EXISTS idx_simulation_results_completed_at ON public.simulation_results(completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_simulation_results_institution_id ON public.simulation_results(institution_id);

ALTER TABLE public.simulation_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own simulations; Teachers view all" ON public.simulation_results;
DROP POLICY IF EXISTS "Students view own simulations; Teachers view institutional simulations" ON public.simulation_results;
CREATE POLICY "Students view own simulations; Teachers view institutional simulations"
  ON public.simulation_results
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = student_id
    OR (
      institution_id IS NOT NULL
      AND public.is_institution_teacher_or_admin(institution_id)
    )
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "Students insert own simulation results" ON public.simulation_results;
CREATE POLICY "Students insert own simulation results"
  ON public.simulation_results
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      institution_id IS NULL
      OR public.is_institution_member(institution_id)
      OR public.is_platform_admin()
    )
  );

-- ============================================================================
-- TABLE 5: safety_checklists
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.safety_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checklist_name TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_checklist UNIQUE (student_id, checklist_name)
);

CREATE INDEX IF NOT EXISTS idx_safety_checklists_student_id ON public.safety_checklists(student_id);
CREATE INDEX IF NOT EXISTS idx_safety_checklists_institution_id ON public.safety_checklists(institution_id);

ALTER TABLE public.safety_checklists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own checklists; Teachers view all" ON public.safety_checklists;
DROP POLICY IF EXISTS "Students view own checklists; Teachers view institutional checklists" ON public.safety_checklists;
CREATE POLICY "Students view own checklists; Teachers view institutional checklists"
  ON public.safety_checklists
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = student_id
    OR (
      institution_id IS NOT NULL
      AND public.is_institution_teacher_or_admin(institution_id)
    )
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "Students insert own checklist" ON public.safety_checklists;
CREATE POLICY "Students insert own checklist"
  ON public.safety_checklists
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND (
      institution_id IS NULL
      OR public.is_institution_member(institution_id)
      OR public.is_platform_admin()
    )
  );

DROP POLICY IF EXISTS "Students update own checklist" ON public.safety_checklists;
CREATE POLICY "Students update own checklist"
  ON public.safety_checklists
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND (
      institution_id IS NULL
      OR public.is_institution_member(institution_id)
      OR public.is_platform_admin()
    )
  );

-- BEFORE UPDATE Trigger: Prevent transferring student record ownership or institution affiliation
CREATE OR REPLACE FUNCTION public.enforce_student_record_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Record ID cannot be altered';
  END IF;

  IF (NEW.student_id IS DISTINCT FROM OLD.student_id AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Record ownership cannot be transferred to another student';
  END IF;

  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Record institution affiliation cannot be changed';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_student_progress_immutability ON public.student_progress;
CREATE TRIGGER trg_enforce_student_progress_immutability
  BEFORE UPDATE ON public.student_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_safety_checklists_immutability ON public.safety_checklists;
CREATE TRIGGER trg_enforce_safety_checklists_immutability
  BEFORE UPDATE ON public.safety_checklists
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_quiz_results_immutability ON public.quiz_results;
CREATE TRIGGER trg_enforce_quiz_results_immutability
  BEFORE UPDATE ON public.quiz_results
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_simulation_results_immutability ON public.simulation_results;
CREATE TRIGGER trg_enforce_simulation_results_immutability
  BEFORE UPDATE ON public.simulation_results
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

-- ============================================================================
-- TABLE 6: assignments (Institution & Campus Scoped)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_teacher_id ON public.assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_assignments_institution_id ON public.assignments(institution_id);
CREATE INDEX IF NOT EXISTS idx_assignments_campus_id ON public.assignments(campus_id);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON public.assignments(due_date);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users view assignments" ON public.assignments;
DROP POLICY IF EXISTS "Institution members view cohort assignments" ON public.assignments;
CREATE POLICY "Institution members view cohort assignments"
  ON public.assignments
  FOR SELECT
  TO authenticated
  USING (
    (institution_id IS NOT NULL AND public.is_institution_member(institution_id))
    OR (institution_id IS NULL AND (teacher_id = auth.uid() OR public.is_platform_admin()))
  );

DROP POLICY IF EXISTS "Teachers and admins insert assignments" ON public.assignments;
DROP POLICY IF EXISTS "Institution teachers insert assignments" ON public.assignments;
CREATE POLICY "Institution teachers insert assignments"
  ON public.assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    teacher_id = auth.uid() AND
    (
      (institution_id IS NOT NULL AND public.is_institution_teacher_or_admin(institution_id))
      OR (institution_id IS NULL AND public.is_teacher_or_admin())
    )
  );

-- ASSIGNMENTS: Institution-scoped UPDATE (Authoring Teachers, Institution Admins, Platform Admins)
DROP POLICY IF EXISTS "Teachers update own assignments" ON public.assignments;
DROP POLICY IF EXISTS "Teachers and admins update assignments" ON public.assignments;
CREATE POLICY "Teachers and admins update assignments"
  ON public.assignments
  FOR UPDATE
  TO authenticated
  USING (
    (
      institution_id IS NOT NULL
      AND (
        (teacher_id = auth.uid() AND public.is_institution_teacher_or_admin(institution_id))
        OR public.is_institution_admin(institution_id)
      )
    )
    OR (
      institution_id IS NULL
      AND (teacher_id = auth.uid() OR public.is_platform_admin())
    )
    OR public.is_platform_admin()
  )
  WITH CHECK (
    (
      institution_id IS NOT NULL
      AND (
        (teacher_id = auth.uid() AND public.is_institution_teacher_or_admin(institution_id))
        OR public.is_institution_admin(institution_id)
      )
    )
    OR (
      institution_id IS NULL
      AND (teacher_id = auth.uid() OR public.is_platform_admin())
    )
    OR public.is_platform_admin()
  );

-- ASSIGNMENTS: Institution-scoped DELETE (Authoring Teachers, Institution Admins, Platform Admins)
DROP POLICY IF EXISTS "Teachers delete own assignments" ON public.assignments;
DROP POLICY IF EXISTS "Teachers and admins delete assignments" ON public.assignments;
CREATE POLICY "Teachers and admins delete assignments"
  ON public.assignments
  FOR DELETE
  TO authenticated
  USING (
    (
      institution_id IS NOT NULL
      AND (
        (teacher_id = auth.uid() AND public.is_institution_teacher_or_admin(institution_id))
        OR public.is_institution_admin(institution_id)
      )
    )
    OR (
      institution_id IS NULL
      AND (teacher_id = auth.uid() OR public.is_platform_admin())
    )
    OR public.is_platform_admin()
  );

-- BEFORE UPDATE Trigger: Prevent unauthorized assignment transfer or authorship mutation
CREATE OR REPLACE FUNCTION public.enforce_assignment_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  -- 1. Prevent altering assignment primary key
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Assignment ID cannot be altered';
  END IF;

  -- 2. Prevent altering institution_id unless platform_admin
  -- Institution admins and teachers CANNOT move assignments to another institution
  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Assignment cannot be transferred to another institution';
  END IF;

  -- 3. Handle teacher_id (authorship) reassignment:
  -- Allowed if: platform_admin OR institution_admin within the assignment's institution
  -- Ordinary teachers CANNOT change teacher_id
  IF (NEW.teacher_id IS DISTINCT FROM OLD.teacher_id) THEN
    IF NOT (
      public.is_platform_admin()
      OR (OLD.institution_id IS NOT NULL AND public.is_institution_admin(OLD.institution_id))
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Assignment authorship cannot be transferred by ordinary teachers';
    END IF;

    -- Ensure target assignee has an active faculty/admin membership in this institution
    IF (NEW.institution_id IS NOT NULL) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.institution_memberships
        WHERE user_id = NEW.teacher_id
          AND institution_id = NEW.institution_id
          AND status = 'active'
          AND role IN ('teacher', 'institution_admin')
      ) THEN
        RAISE EXCEPTION 'Unauthorized: Assigned user is not an active faculty or administrator in this institution';
      END IF;
    END IF;
  END IF;

  -- 4. Validate campus association (enforced for ALL users including platform_admin):
  -- Legacy NULL-institution assignments cannot be attached to a campus.
  -- The campus MUST belong to the assignment's institution.
  IF (NEW.campus_id IS NOT NULL) THEN
    IF (NEW.institution_id IS NULL) THEN
      RAISE EXCEPTION 'Invalid association: Campus cannot be assigned to an assignment with NULL institution';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.campuses
      WHERE id = NEW.campus_id AND institution_id = NEW.institution_id
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Assigned campus does not belong to this institution';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_assignment_immutability ON public.assignments;
CREATE TRIGGER trg_enforce_assignment_immutability
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_assignment_immutability();

-- ============================================================================
-- TABLE 7: emergency_events (Institution & Campus Scoped)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.emergency_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'active',
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emergency_events_status ON public.emergency_events(status);
CREATE INDEX IF NOT EXISTS idx_emergency_events_institution_id ON public.emergency_events(institution_id);
CREATE INDEX IF NOT EXISTS idx_emergency_events_campus_id ON public.emergency_events(campus_id);
CREATE INDEX IF NOT EXISTS idx_emergency_events_created_at ON public.emergency_events(created_at DESC);

ALTER TABLE public.emergency_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view active events; Teachers view all" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution members view emergency events" ON public.emergency_events;
CREATE POLICY "Institution members view emergency events"
  ON public.emergency_events
  FOR SELECT
  TO authenticated
  USING (
    (
      institution_id IS NOT NULL
      AND public.is_institution_member(institution_id)
      AND (
        status = 'active'
        OR public.is_institution_teacher_or_admin(institution_id)
        OR public.is_platform_admin()
      )
    )
    OR (
      institution_id IS NULL
      AND (created_by = auth.uid() OR public.is_platform_admin())
    )
  );

DROP POLICY IF EXISTS "Teachers and admins trigger emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution teachers trigger emergency events" ON public.emergency_events;
CREATE POLICY "Institution teachers trigger emergency events"
  ON public.emergency_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    (
      (institution_id IS NOT NULL AND public.is_institution_teacher_or_admin(institution_id))
      OR (institution_id IS NULL AND public.is_teacher_or_admin())
    )
  );

-- EMERGENCY EVENTS: Institution-scoped UPDATE / RESOLVE
DROP POLICY IF EXISTS "Teachers and admins resolve emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Teachers and admins update emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution faculty and admins update emergency events" ON public.emergency_events;
CREATE POLICY "Institution faculty and admins update emergency events"
  ON public.emergency_events
  FOR UPDATE
  TO authenticated
  USING (
    (institution_id IS NOT NULL AND public.is_institution_teacher_or_admin(institution_id))
    OR (institution_id IS NULL AND (created_by = auth.uid() OR public.is_platform_admin()))
    OR public.is_platform_admin()
  )
  WITH CHECK (
    (institution_id IS NOT NULL AND public.is_institution_teacher_or_admin(institution_id))
    OR (institution_id IS NULL AND (created_by = auth.uid() OR public.is_platform_admin()))
    OR public.is_platform_admin()
  );

-- BEFORE UPDATE Trigger: Prevent transferring emergency event creator or institution
CREATE OR REPLACE FUNCTION public.enforce_emergency_event_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  -- 1. Prevent altering event primary key
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency event ID cannot be altered';
  END IF;

  -- 2. Prevent altering creation timestamp
  IF (NEW.created_at IS DISTINCT FROM OLD.created_at AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency incident timestamp cannot be altered';
  END IF;

  -- 3. Prevent altering creator authorship unless platform_admin
  IF (NEW.created_by IS DISTINCT FROM OLD.created_by AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency event authorship cannot be transferred';
  END IF;

  -- 4. Prevent altering institution unless platform_admin
  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency event cannot be transferred to another institution';
  END IF;

  -- 5. Validate campus association (enforced for ALL users including platform_admin):
  -- Legacy NULL-institution events cannot be attached to a campus.
  -- The campus MUST belong to the emergency event's institution.
  IF (NEW.campus_id IS NOT NULL) THEN
    IF (NEW.institution_id IS NULL) THEN
      RAISE EXCEPTION 'Invalid association: Campus cannot be assigned to an emergency event with NULL institution';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.campuses
      WHERE id = NEW.campus_id AND institution_id = NEW.institution_id
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Assigned campus does not belong to this institution';
    END IF;
  END IF;

  -- 6. Constrain status to documented allowed values and enforce resolution lifecycle
  IF (NEW.status NOT IN ('active', 'resolved')) THEN
    RAISE EXCEPTION 'Invalid status: Emergency event status must be ''active'' or ''resolved''';
  END IF;

  -- Documented lifecycle: active -> resolved. Reopening a resolved incident is prohibited.
  IF (OLD.status = 'resolved' AND NEW.status IS DISTINCT FROM 'resolved' AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Invalid status transition: A resolved emergency event cannot be reopened';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_emergency_event_immutability ON public.emergency_events;
CREATE TRIGGER trg_enforce_emergency_event_immutability
  BEFORE UPDATE ON public.emergency_events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_emergency_event_immutability();

-- ============================================================================
-- HELPER FUNCTIONS FOR MULTI-INSTITUTION RBAC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_institution_member(p_institution_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institution_memberships
    WHERE user_id = auth.uid()
      AND institution_id = p_institution_id
      AND status = 'active'
  ) OR public.is_platform_admin();
$$;

CREATE OR REPLACE FUNCTION public.is_institution_teacher_or_admin(p_institution_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institution_memberships
    WHERE user_id = auth.uid()
      AND institution_id = p_institution_id
      AND role IN ('teacher', 'institution_admin')
      AND status = 'active'
  ) OR public.is_platform_admin();
$$;

CREATE OR REPLACE FUNCTION public.is_institution_admin(p_institution_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institution_memberships
    WHERE user_id = auth.uid()
      AND institution_id = p_institution_id
      AND role = 'institution_admin'
      AND status = 'active'
  ) OR public.is_platform_admin();
$$;

-- Secure Self-Registration Transaction
CREATE OR REPLACE FUNCTION public.register_institution(
  p_name TEXT,
  p_institution_type public.institution_type,
  p_country TEXT,
  p_state_region TEXT,
  p_city TEXT,
  p_address TEXT DEFAULT NULL,
  p_campus_name TEXT DEFAULT 'Main Campus'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_new_inst_id UUID;
  v_new_campus_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to register an institution';
  END IF;

  INSERT INTO public.institutions (
    name, institution_type, country, state_region, city, address, verification_status, created_by
  ) VALUES (
    p_name, p_institution_type, p_country, p_state_region, p_city, p_address, 'pending', auth.uid()
  ) RETURNING id INTO v_new_inst_id;

  INSERT INTO public.institution_memberships (
    user_id, institution_id, role, status, created_by
  ) VALUES (
    auth.uid(), v_new_inst_id, 'institution_admin', 'active', auth.uid()
  );

  INSERT INTO public.campuses (
    institution_id, name, address, created_by
  ) VALUES (
    v_new_inst_id, p_campus_name, p_address, auth.uid()
  ) RETURNING id INTO v_new_campus_id;

  RETURN v_new_inst_id;
END;
$$;

REVOKE ALL ON FUNCTION public.is_institution_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_institution_member(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_institution_teacher_or_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_institution_teacher_or_admin(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_institution_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_institution_admin(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- Scoped Profile Visibility Function: Prevents cross-institution profile enumeration
CREATE OR REPLACE FUNCTION public.can_view_profile(p_target_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT (
    -- 1. Self profile access
    auth.uid() = p_target_id
    -- 2. Platform superadmin
    OR public.is_platform_admin()
    -- 3. Institutional faculty or admin viewing a member of the same institution
    OR EXISTS (
      SELECT 1 FROM public.institution_memberships m_viewer
      JOIN public.institution_memberships m_target
        ON m_target.institution_id = m_viewer.institution_id
      WHERE m_viewer.user_id = auth.uid()
        AND m_viewer.status = 'active'
        AND m_viewer.role IN ('teacher', 'institution_admin')
        AND m_target.user_id = p_target_id
        AND m_target.status = 'active'
    )
  );
$$;

REVOKE ALL ON FUNCTION public.can_view_profile(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_profile(UUID) TO authenticated, service_role;

-- Replace Profiles SELECT Policy to enforce tenant isolation
DROP POLICY IF EXISTS "Users view own profile; Teachers and Admins view all" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users view own profile; Institutional faculty view members" ON public.profiles;
CREATE POLICY "Users view own profile; Institutional faculty view members"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.can_view_profile(id));

-- ============================================================================
-- ROW LEVEL SECURITY: INSTITUTIONS, CAMPUSES & INFRASTRUCTURE
-- ============================================================================

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.building_floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.floor_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evacuation_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_exits ENABLE ROW LEVEL SECURITY;

-- 1. INSTITUTIONS POLICIES
DROP POLICY IF EXISTS "View verified institutions or member institutions" ON public.institutions;
CREATE POLICY "View verified institutions or member institutions"
  ON public.institutions
  FOR SELECT
  TO authenticated, anon
  USING (
    verification_status = 'verified'
    OR (auth.role() = 'authenticated' AND (public.is_institution_member(id) OR public.is_platform_admin()))
  );

DROP POLICY IF EXISTS "Authenticated users register institution" ON public.institutions;
CREATE POLICY "Authenticated users register institution"
  ON public.institutions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Institution admin updates institution details" ON public.institutions;
CREATE POLICY "Institution admin updates institution details"
  ON public.institutions
  FOR UPDATE
  TO authenticated
  USING (public.is_institution_admin(id))
  WITH CHECK (public.is_institution_admin(id));

-- BEFORE UPDATE Trigger: Prevent non-platform admins from self-verifying institutions
CREATE OR REPLACE FUNCTION public.enforce_institution_verification_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  -- Explicitly reject unauthorized changes to verification_status
  IF (NEW.verification_status <> OLD.verification_status AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can modify institution verification status';
  END IF;

  -- Enforce immutability of primary key, creation metadata, and ownership
  IF NOT public.is_platform_admin() THEN
    NEW.id := OLD.id;
    NEW.created_at := OLD.created_at;
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_institution_verification ON public.institutions;
CREATE TRIGGER trg_enforce_institution_verification
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_institution_verification_immutability();

-- 2. INSTITUTION MEMBERSHIPS POLICIES
CREATE POLICY "Users view own memberships or same institution members"
  ON public.institution_memberships
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

CREATE POLICY "Institution admin provisions memberships"
  ON public.institution_memberships
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

CREATE POLICY "Institution admin modifies memberships"
  ON public.institution_memberships
  FOR UPDATE
  TO authenticated
  USING (
    public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

CREATE POLICY "Institution admin deletes memberships"
  ON public.institution_memberships
  FOR DELETE
  TO authenticated
  USING (
    public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

-- 3. CAMPUSES & INFRASTRUCTURE
CREATE POLICY "Members view campus infrastructure"
  ON public.campuses
  FOR SELECT
  TO authenticated
  USING (public.is_institution_member(institution_id));

CREATE POLICY "Institution admins manage campuses"
  ON public.campuses
  FOR ALL
  TO authenticated
  USING (public.is_institution_admin(institution_id))
  WITH CHECK (public.is_institution_admin(institution_id));

CREATE POLICY "Members view buildings"
  ON public.campus_buildings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campuses c
      WHERE c.id = campus_buildings.campus_id
        AND public.is_institution_member(c.institution_id)
    )
  );

CREATE POLICY "Institution admins manage buildings"
  ON public.campus_buildings
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campuses c
      WHERE c.id = campus_buildings.campus_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

CREATE POLICY "Members view floors"
  ON public.building_floors
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campus_buildings b
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE b.id = building_floors.building_id
        AND public.is_institution_member(c.institution_id)
    )
  );

CREATE POLICY "Institution admins manage floors"
  ON public.building_floors
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campus_buildings b
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE b.id = building_floors.building_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

CREATE POLICY "Members view rooms"
  ON public.floor_rooms
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = floor_rooms.floor_id
        AND public.is_institution_member(c.institution_id)
    )
  );

CREATE POLICY "Institution admins manage rooms"
  ON public.floor_rooms
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = floor_rooms.floor_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

CREATE POLICY "Members view evacuation routes"
  ON public.evacuation_routes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = evacuation_routes.floor_id
        AND public.is_institution_member(c.institution_id)
    )
  );

CREATE POLICY "Institution admins manage evacuation routes"
  ON public.evacuation_routes
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = evacuation_routes.floor_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

CREATE POLICY "Members view emergency exits"
  ON public.emergency_exits
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = emergency_exits.floor_id
        AND public.is_institution_member(c.institution_id)
    )
  );

CREATE POLICY "Institution admins manage emergency exits"
  ON public.emergency_exits
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = emergency_exits.floor_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

-- ============================================================================
-- SEED DATA: ALLIANCE UNIVERSITY DEMONSTRATION TENANT
-- ============================================================================
INSERT INTO public.institutions (
  id, name, institution_type, country, state_region, city, address, verification_status
) VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'Alliance University',
  'university',
  'India',
  'Karnataka',
  'Bengaluru',
  'Chikkahagade Cross, Chandapura - Anekal Main Road, Anekal, Bengaluru, Karnataka 562106',
  'verified'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.campuses (
  id, institution_id, name, address, latitude, longitude
) VALUES (
  'c0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  'Central Campus',
  'Anekal, Bengaluru, Karnataka',
  12.7533,
  77.6976
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.campus_buildings (
  id, campus_id, name, code, floors_count
) VALUES (
  'b0000000-0000-0000-0000-000000000001',
  'c0000000-0000-0000-0000-000000000001',
  'Engineering Block',
  'ENG-01',
  4
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.building_floors (
  id, building_id, floor_number, name
) VALUES (
  'f0000000-0000-0000-0000-000000000002',
  'b0000000-0000-0000-0000-000000000001',
  2,
  'Floor 2 · Demonstration Blueprint'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.floor_rooms (
  floor_id, room_number, name, room_type, capacity
) VALUES
  ('f0000000-0000-0000-0000-000000000002', '304', 'Chemistry & Chemical Solvent Lab', 'laboratory', 35),
  ('f0000000-0000-0000-0000-000000000002', '303', 'Advanced Computing Lab', 'laboratory', 40),
  ('f0000000-0000-0000-0000-000000000002', '302', 'Lecture Hall B', 'classroom', 60)
ON CONFLICT DO NOTHING;

INSERT INTO public.emergency_exits (
  floor_id, exit_label, is_accessible
) VALUES
  ('f0000000-0000-0000-0000-000000000002', 'Door 1 - Main North Egress', true),
  ('f0000000-0000-0000-0000-000000000002', 'Door 6 - West Stairwell Exit', true),
  ('f0000000-0000-0000-0000-000000000002', 'Door 9 - East Courtyard Ramp', true),
  ('f0000000-0000-0000-0000-000000000002', 'Door 15 - Emergency Exit (Hazard Simulation Zone)', false)
ON CONFLICT DO NOTHING;
