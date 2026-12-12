-- ============================================================================
-- STAGING-ONLY TRANSACTION-CONTROLLED EXECUTION COPY
-- Target Environment : readysphere-staging ONLY
-- Source Migration   : supabase/migrations/20261102000001_multi_institution_architecture.sql
--
-- !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
-- WARNING: FOR readysphere-staging ONLY — DO NOT EXECUTE AGAINST PRODUCTION!
-- !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
-- - Do NOT move this file into supabase/migrations/ (would create a competing
--   migration and alter migration history).
-- - Ensure you have verified read-only preflight checks and taken a staging
--   database backup before running.
-- - When using psql, run with: psql -v ON_ERROR_STOP=1 -f <this-file>
--   (An error inside BEGIN ... COMMIT aborts the transaction block and rolls
--    back automatically; ON_ERROR_STOP=1 halts client execution immediately.)
-- - When using Supabase Dashboard SQL Editor, execute the entire file at once
--   as role postgres.
-- ============================================================================

BEGIN;
-- ============================================================================
-- ReadySphere · Multi-Institution Global Architecture Migration (Repaired)
-- Migration: 20261102000001_multi_institution_architecture.sql
-- Phase 3B.1 – Verified, Deduplicated, Idempotent, Multi-Tenant & Campus-Scoped
--
-- STATUS: PHASE 3B.1.16B SECURITY HARDENING — REPOSITORY ONLY (NOT YET APPLIED LIVE)
-- Migration activation remains BLOCKED until:
--   1. Staging verification validates private/public schemas, JWT GUCs, CLI role, and handle_new_user() ACLs.
--   2. Explicit human provenance audit (supabase/backfills/) is reviewed & approved before any backfill.
--   3. Deferred Phase 3B.2 client alignment updates src/lib/auth-context.tsx and
--      src/lib/student-progress-context.tsx to load and submit real campus_id UUIDs
--      (campus-restricted student writes will fail F1 RLS checks until wired).
--
-- Deployment note (W2): Kept without top-level BEGIN/COMMIT so Supabase CLI
-- transaction wrapping does not nest; when executing manually via Supabase
-- Dashboard SQL Editor, wrap execution in BEGIN; ... COMMIT; and stop to
-- inspect if any statement errors rather than rerunning partially.
--
-- Safety properties:
-- - Preserves live profiles.role TEXT + CHECK constraint and emergency_events.status CHECK.
-- - Additive and non-destructive: preserves existing single-tenant records.
-- - Keeps institution_id / campus_id nullable on legacy core tables until an
--   explicit verified-ownership backfill is reviewed (see supabase/backfills/).
-- - Zero duplicate CREATE POLICY blocks; drops all 8 confirmed live Q4 policies.
-- - All SECURITY DEFINER functions enforce empty search_path = '' and least-privilege ACLs.
-- - Enforces strict NULL campus_id & campus-scoped authorization (F1, F2, W1, W3).
-- ============================================================================

-- 1. Create New Multi-Institution Custom Enums Idempotently
--    (Live public.profiles.role remains TEXT with its existing CHECK constraint.)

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
-- 2. CREATE NEW MULTI-INSTITUTION TABLES (8 TABLES)
-- ============================================================================

-- TABLE 8: institutions (Global Directory of Universities, Colleges & Schools)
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
CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_institution_per_creator
  ON public.institutions (created_by, lower(btrim(name)))
  WHERE verification_status = 'pending' AND created_by IS NOT NULL;

-- TABLE 9: campuses (Multi-Campus Support per Institution)
CREATE TABLE IF NOT EXISTS public.campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  archived_at TIMESTAMPTZ,
  archived_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.campuses
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_campuses_institution_id ON public.campuses(institution_id);
CREATE INDEX IF NOT EXISTS idx_campuses_archived_at ON public.campuses(archived_at);

-- TABLE 10: institution_memberships (User-to-Institution & Optional Campus RBAC Binding)
CREATE TABLE IF NOT EXISTS public.institution_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT,
  role public.institution_role NOT NULL DEFAULT 'student',
  status public.membership_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_institution_member UNIQUE (user_id, institution_id, role)
);

-- Ensure campus_id column exists even if table was pre-created without it
ALTER TABLE public.institution_memberships
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_inst_memberships_user ON public.institution_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_inst_memberships_inst ON public.institution_memberships(institution_id);
CREATE INDEX IF NOT EXISTS idx_inst_memberships_campus ON public.institution_memberships(campus_id);
CREATE INDEX IF NOT EXISTS idx_inst_memberships_role ON public.institution_memberships(role);

-- TABLE 11: campus_buildings (Infrastructure Level 1)
CREATE TABLE IF NOT EXISTS public.campus_buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  floors_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campus_buildings_campus ON public.campus_buildings(campus_id);

-- TABLE 12: building_floors (Infrastructure Level 2)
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

-- TABLE 13: floor_rooms (Infrastructure Level 3)
CREATE TABLE IF NOT EXISTS public.floor_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES public.building_floors(id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  name TEXT NOT NULL,
  room_type public.room_type NOT NULL DEFAULT 'classroom',
  capacity INTEGER DEFAULT 30,
  coordinates JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_floor_room_number UNIQUE (floor_id, room_number)
);

CREATE INDEX IF NOT EXISTS idx_floor_rooms_floor ON public.floor_rooms(floor_id);

-- TABLE 14: evacuation_routes (Floor Plan Routing & Egress Pathways)
CREATE TABLE IF NOT EXISTS public.evacuation_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES public.building_floors(id) ON DELETE CASCADE,
  route_name TEXT NOT NULL,
  description TEXT,
  primary_exit_path JSONB,
  secondary_exit_path JSONB,
  assembly_point_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_floor_route_name UNIQUE (floor_id, route_name)
);

CREATE INDEX IF NOT EXISTS idx_evacuation_routes_floor ON public.evacuation_routes(floor_id);

-- TABLE 15: emergency_exits (Door & Gate Egress Points)
CREATE TABLE IF NOT EXISTS public.emergency_exits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id UUID NOT NULL REFERENCES public.building_floors(id) ON DELETE CASCADE,
  exit_label TEXT NOT NULL,
  is_accessible BOOLEAN NOT NULL DEFAULT true,
  coordinates JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_floor_exit_label UNIQUE (floor_id, exit_label)
);

CREATE INDEX IF NOT EXISTS idx_emergency_exits_floor ON public.emergency_exits(floor_id);

-- ============================================================================
-- 3. ADDITIVE NULLABLE TENANT COLUMNS ON EXISTING 6 DATA TABLES
--    (Preserves all pre-existing single-tenant rows without NOT NULL failures)
-- ============================================================================

ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_assignments_institution_id ON public.assignments(institution_id);
CREATE INDEX IF NOT EXISTS idx_assignments_campus_id ON public.assignments(campus_id);

ALTER TABLE public.emergency_events
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_emergency_events_institution_id ON public.emergency_events(institution_id);
CREATE INDEX IF NOT EXISTS idx_emergency_events_campus_id ON public.emergency_events(campus_id);

ALTER TABLE public.student_progress
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_student_progress_institution_id ON public.student_progress(institution_id);
CREATE INDEX IF NOT EXISTS idx_student_progress_campus_id ON public.student_progress(campus_id);

ALTER TABLE public.quiz_results
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_quiz_results_institution_id ON public.quiz_results(institution_id);
CREATE INDEX IF NOT EXISTS idx_quiz_results_campus_id ON public.quiz_results(campus_id);

ALTER TABLE public.simulation_results
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_simulation_results_institution_id ON public.simulation_results(institution_id);
CREATE INDEX IF NOT EXISTS idx_simulation_results_campus_id ON public.simulation_results(campus_id);

ALTER TABLE public.safety_checklists
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS campus_id UUID REFERENCES public.campuses(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_safety_checklists_institution_id ON public.safety_checklists(institution_id);
CREATE INDEX IF NOT EXISTS idx_safety_checklists_campus_id ON public.safety_checklists(campus_id);

-- ============================================================================
-- 4. EXPLICIT TABLE PRIVILEGES & RLS ENABLEMENT (ALL 15 TABLES)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.simulation_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.building_floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.floor_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evacuation_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_exits ENABLE ROW LEVEL SECURITY;

-- Revoke all pre-existing and default-ACL table privileges (including TRUNCATE, DELETE,
-- MAINTAIN, REFERENCES, TRIGGER from baseline/pg_default_acl) across all 15 tables before
-- re-granting explicit least-privilege permissions. postgres (owner) & service_role retain access.
REVOKE ALL ON TABLE
  public.profiles,
  public.student_progress,
  public.quiz_results,
  public.simulation_results,
  public.safety_checklists,
  public.assignments,
  public.emergency_events,
  public.institutions,
  public.campuses,
  public.institution_memberships,
  public.campus_buildings,
  public.building_floors,
  public.floor_rooms,
  public.evacuation_routes,
  public.emergency_exits
FROM PUBLIC, anon, authenticated;

-- Only public directory lookup of verified institutions is readable by anon
GRANT SELECT ON TABLE public.institutions TO anon;

-- Authenticated role privileges aligned strictly with least privilege per table
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.student_progress TO authenticated;
GRANT SELECT, INSERT ON TABLE public.quiz_results TO authenticated;
GRANT SELECT, INSERT ON TABLE public.simulation_results TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.safety_checklists TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.emergency_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.assignments,
  public.campuses,
  public.institution_memberships,
  public.campus_buildings,
  public.building_floors,
  public.floor_rooms,
  public.evacuation_routes,
  public.emergency_exits
TO authenticated;
-- Direct INSERT on public.institutions is denied to ordinary authenticated users;
-- use atomic register_institution() RPC instead (platform admins retain INSERT via policy).
GRANT SELECT, INSERT, UPDATE ON TABLE public.institutions TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ============================================================================
-- 4B. DEDICATED MIGRATION-OWNED SECURITY PREDICATES (Non-exposed schema, fail-closed)
--     Uses migration-exclusive schema readysphere_private so REVOKE statements
--     cannot alter privileges on any pre-existing shared private schema.
--     Idempotent schema creation verifies ownership and enforces clean ACLs.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS readysphere_private;

DO $$
DECLARE
  v_owner_oid OID;
  v_owner_name TEXT;
BEGIN
  SELECT n.nspowner, pg_catalog.pg_get_userbyid(n.nspowner)::text
  INTO v_owner_oid, v_owner_name
  FROM pg_catalog.pg_namespace n
  WHERE n.nspname = 'readysphere_private';

  IF v_owner_oid IS NULL THEN
    RAISE EXCEPTION 'Missing schema readysphere_private after creation';
  END IF;

  IF v_owner_name <> 'postgres' AND v_owner_name IS DISTINCT FROM current_user::text THEN
    RAISE EXCEPTION 'Unexpected owner "%" on schema readysphere_private (expected postgres or %)', v_owner_name, current_user;
  END IF;
END $$;

REVOKE ALL ON SCHEMA readysphere_private FROM PUBLIC, anon, authenticated, service_role;

DO $$
DECLARE
  v_unexpected_grantees TEXT;
BEGIN
  SELECT pg_catalog.string_agg(
    CASE WHEN a.grantee = 0::oid THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END,
    ', '
  )
  INTO v_unexpected_grantees
  FROM pg_catalog.pg_namespace n
  CROSS JOIN LATERAL pg_catalog.aclexplode(
    COALESCE(n.nspacl, pg_catalog.acldefault('n', n.nspowner))
  ) AS a
  WHERE n.nspname = 'readysphere_private'
    AND a.grantee <> n.nspowner;

  IF v_unexpected_grantees IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected ACL grantees (%) remain on schema readysphere_private', v_unexpected_grantees;
  END IF;
END $$;

-- Independently inspects CURRENT_USER, request.jwt.claim.role, and request.jwt.claims.
-- Fails closed (TRUE) on malformed JSON, non-object JSON, ambiguous non-empty claims
-- without a role, contradictory role sources, or any 'service_role' source.
CREATE OR REPLACE FUNCTION readysphere_private.is_service_role()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_claim_role  TEXT;
  v_raw_claims  TEXT;
  v_claims_json pg_catalog.jsonb;
  v_json_role   TEXT;
BEGIN
  IF CURRENT_USER = 'service_role' THEN
    RETURN TRUE;
  END IF;

  v_claim_role := NULLIF(pg_catalog.btrim(pg_catalog.current_setting('request.jwt.claim.role', true)), '');
  IF v_claim_role = 'service_role' THEN
    RETURN TRUE;
  END IF;

  v_raw_claims := NULLIF(pg_catalog.btrim(pg_catalog.current_setting('request.jwt.claims', true)), '');
  IF v_raw_claims IS NOT NULL THEN
    BEGIN
      v_claims_json := v_raw_claims::pg_catalog.jsonb;
    EXCEPTION
      WHEN OTHERS THEN
        RETURN TRUE;
    END;

    IF pg_catalog.jsonb_typeof(v_claims_json) <> 'object' THEN
      RETURN TRUE;
    END IF;

    v_json_role := NULLIF(pg_catalog.btrim(v_claims_json ->> 'role'), '');
    IF v_json_role = 'service_role' THEN
      RETURN TRUE;
    END IF;

    IF v_claim_role IS NOT NULL AND v_json_role IS NOT NULL AND v_claim_role IS DISTINCT FROM v_json_role THEN
      RETURN TRUE;
    END IF;

    IF v_claims_json <> '{}'::pg_catalog.jsonb AND v_claim_role IS NULL AND v_json_role IS NULL THEN
      RETURN TRUE;
    END IF;
  END IF;

  RETURN FALSE;
END;
$$;

-- Strict trusted DB maintenance identity predicate (direct postgres / SQL Editor Q1).
-- Intentionally preserves CURRENT_USER = SESSION_USER and empty JWT checks.
CREATE OR REPLACE FUNCTION readysphere_private.is_trusted_db_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_claim_role  TEXT;
  v_raw_claims  TEXT;
  v_claims_json pg_catalog.jsonb;
BEGIN
  IF SESSION_USER NOT IN ('postgres', 'supabase_admin') THEN
    RETURN FALSE;
  END IF;

  IF CURRENT_USER IS DISTINCT FROM SESSION_USER THEN
    RETURN FALSE;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    RETURN FALSE;
  END IF;

  IF readysphere_private.is_service_role() THEN
    RETURN FALSE;
  END IF;

  v_claim_role := NULLIF(pg_catalog.btrim(pg_catalog.current_setting('request.jwt.claim.role', true)), '');
  IF v_claim_role IS NOT NULL THEN
    RETURN FALSE;
  END IF;

  v_raw_claims := NULLIF(pg_catalog.btrim(pg_catalog.current_setting('request.jwt.claims', true)), '');
  IF v_raw_claims IS NOT NULL THEN
    BEGIN
      v_claims_json := v_raw_claims::pg_catalog.jsonb;
    EXCEPTION
      WHEN OTHERS THEN
        RETURN FALSE;
    END;

    IF pg_catalog.jsonb_typeof(v_claims_json) <> 'object' OR v_claims_json IS DISTINCT FROM '{}'::pg_catalog.jsonb THEN
      RETURN FALSE;
    END IF;
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION readysphere_private.is_service_role() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION readysphere_private.is_trusted_db_admin() FROM PUBLIC, anon, authenticated, service_role;

-- ============================================================================
-- 5. SECURITY DEFINER HELPER FUNCTIONS (Empty search_path = '', NO recursion)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_auth_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('teacher', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION readysphere_private.can_administer_protected_fields()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT (
    readysphere_private.is_trusted_db_admin()
    OR (
      NOT readysphere_private.is_service_role()
      AND auth.uid() IS NOT NULL
      AND public.is_platform_admin()
    )
  );
$$;

REVOKE ALL ON FUNCTION readysphere_private.can_administer_protected_fields() FROM PUBLIC, anon, authenticated, service_role;

-- Active verified institution membership check (ignores suspended/invited/unverified institutions)
CREATE OR REPLACE FUNCTION public.is_institution_member(p_institution_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.institution_memberships m
    JOIN public.institutions i ON i.id = m.institution_id
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.status = 'active'
      AND i.verification_status = 'verified'::public.verification_status
  ) OR public.is_platform_admin();
$$;

-- Active teacher or institution_admin check within a specific verified institution
CREATE OR REPLACE FUNCTION public.is_institution_teacher_or_admin(p_institution_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.institution_memberships m
    JOIN public.institutions i ON i.id = m.institution_id
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.role IN ('teacher', 'institution_admin')
      AND m.status = 'active'
      AND i.verification_status = 'verified'::public.verification_status
  ) OR public.is_platform_admin();
$$;

-- Active institution_admin check within a specific verified institution
CREATE OR REPLACE FUNCTION public.is_institution_admin(p_institution_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.institution_memberships m
    JOIN public.institutions i ON i.id = m.institution_id
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.role = 'institution_admin'
      AND m.status = 'active'
      AND i.verification_status = 'verified'::public.verification_status
  ) OR public.is_platform_admin();
$$;

-- Campus-aware active verified membership check (F1 strict NULL handling):
-- - p_institution_id IS NULL -> FALSE (unscoped legacy rows handled explicitly per table).
-- - Institution must have verification_status = 'verified' for non-platform-admins.
-- - p_campus_id IS NULL -> ONLY institution-wide members (m.campus_id IS NULL),
--   verified institution_admins, or platform_admins (never campus-restricted members!).
-- - p_campus_id IS NOT NULL -> campus must belong to p_institution_id AND caller holds
--   institution-wide membership (m.campus_id IS NULL), matching m.campus_id,
--   verified institution_admin, or platform_admin.
CREATE OR REPLACE FUNCTION public.is_campus_member(p_institution_id UUID, p_campus_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    public.is_platform_admin()
    OR (
      p_institution_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.institutions i
        WHERE i.id = p_institution_id
          AND i.verification_status = 'verified'::public.verification_status
      )
      AND (
        public.is_institution_admin(p_institution_id)
        OR (
          p_campus_id IS NULL
          AND EXISTS (
            SELECT 1 FROM public.institution_memberships m
            WHERE m.user_id = auth.uid()
              AND m.institution_id = p_institution_id
              AND m.status = 'active'
              AND m.campus_id IS NULL
          )
        )
        OR (
          p_campus_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.campuses c
            WHERE c.id = p_campus_id AND c.institution_id = p_institution_id
          )
          AND EXISTS (
            SELECT 1 FROM public.institution_memberships m
            WHERE m.user_id = auth.uid()
              AND m.institution_id = p_institution_id
              AND m.status = 'active'
              AND (m.campus_id IS NULL OR m.campus_id = p_campus_id)
          )
        )
      )
    )
  );
$$;

-- Campus-aware faculty/admin authorization check (F1 strict NULL handling + verified institution):
-- Campus-restricted teachers (m.campus_id IS NOT NULL) CANNOT access p_campus_id IS NULL rows.
CREATE OR REPLACE FUNCTION public.is_campus_teacher_or_admin(p_institution_id UUID, p_campus_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    public.is_platform_admin()
    OR (
      p_institution_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.institutions i
        WHERE i.id = p_institution_id
          AND i.verification_status = 'verified'::public.verification_status
      )
      AND (
        public.is_institution_admin(p_institution_id)
        OR (
          p_campus_id IS NULL
          AND EXISTS (
            SELECT 1 FROM public.institution_memberships m
            WHERE m.user_id = auth.uid()
              AND m.institution_id = p_institution_id
              AND m.status = 'active'
              AND m.role IN ('teacher', 'institution_admin')
              AND m.campus_id IS NULL
          )
        )
        OR (
          p_campus_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.campuses c
            WHERE c.id = p_campus_id AND c.institution_id = p_institution_id
          )
          AND EXISTS (
            SELECT 1 FROM public.institution_memberships m
            WHERE m.user_id = auth.uid()
              AND m.institution_id = p_institution_id
              AND m.status = 'active'
              AND m.role IN ('teacher', 'institution_admin')
              AND (m.campus_id IS NULL OR m.campus_id = p_campus_id)
          )
        )
      )
    )
  );
$$;

-- Student submission campus & tenant validator:
-- - Unassigned students (zero rows in institution_memberships) may submit (NULL, NULL).
-- - Affiliated users (including active/invited/suspended/pending-founder memberships) CANNOT bypass
--   tenant scoping via (NULL, NULL).
-- - Pending or rejected institutions cannot accept operational student records (non-platform-admin).
-- - Validates campus existence, institution match, and active (archived_at IS NULL) status
--   BEFORE evaluating platform-admin or institution-admin privileges.
CREATE OR REPLACE FUNCTION public.can_submit_student_record(p_institution_id UUID, p_campus_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    (
      p_institution_id IS NULL
      AND p_campus_id IS NULL
      AND (
        public.is_platform_admin()
        OR NOT EXISTS (
          SELECT 1 FROM public.institution_memberships m
          WHERE m.user_id = auth.uid()
        )
      )
    )
    OR (
      p_institution_id IS NOT NULL
      AND (
        (
          p_campus_id IS NULL
          AND (
            public.is_platform_admin()
            OR (
              EXISTS (
                SELECT 1 FROM public.institutions i
                WHERE i.id = p_institution_id
                  AND i.verification_status = 'verified'::public.verification_status
              )
              AND (
                public.is_institution_admin(p_institution_id)
                OR EXISTS (
                  SELECT 1 FROM public.institution_memberships m
                  WHERE m.user_id = auth.uid()
                    AND m.institution_id = p_institution_id
                    AND m.status = 'active'
                    AND m.campus_id IS NULL
                )
              )
            )
          )
        )
        OR (
          p_campus_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.campuses c
            WHERE c.id = p_campus_id
              AND c.institution_id = p_institution_id
              AND c.archived_at IS NULL
          )
          AND (
            public.is_platform_admin()
            OR (
              EXISTS (
                SELECT 1 FROM public.institutions i
                WHERE i.id = p_institution_id
                  AND i.verification_status = 'verified'::public.verification_status
              )
              AND (
                public.is_institution_admin(p_institution_id)
                OR EXISTS (
                  SELECT 1 FROM public.institution_memberships m
                  WHERE m.user_id = auth.uid()
                    AND m.institution_id = p_institution_id
                    AND m.status = 'active'
                    AND (m.campus_id IS NULL OR m.campus_id = p_campus_id)
                )
              )
            )
          )
        )
      )
    )
  );
$$;

-- Tenant- and campus-scoped profile visibility (W1 fixed + verified institution enforcement):
-- Campus-restricted teachers see ONLY active members assigned to their exact campus_id within
-- a verified institution; they cannot see other campuses OR institution-wide (campus_id IS NULL) profiles.
CREATE OR REPLACE FUNCTION public.can_view_profile(p_target_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (
    auth.uid() = p_target_id
    OR public.is_platform_admin()
    OR EXISTS (
      SELECT 1
      FROM public.institution_memberships m_viewer
      JOIN public.institutions i ON i.id = m_viewer.institution_id
      JOIN public.institution_memberships m_target
        ON m_target.institution_id = m_viewer.institution_id
      WHERE m_viewer.user_id = auth.uid()
        AND m_viewer.status = 'active'
        AND i.verification_status = 'verified'::public.verification_status
        AND m_viewer.role IN ('teacher', 'institution_admin')
        AND m_target.user_id = p_target_id
        AND m_target.status = 'active'
        AND (
          m_viewer.role = 'institution_admin'
          OR m_viewer.campus_id IS NULL
          OR (m_target.campus_id IS NOT NULL AND m_viewer.campus_id = m_target.campus_id)
        )
    )
  );
$$;

-- Atomic Self-Registration for a New Educational Institution (W3 duplicate pending check):
-- Always creates institution in 'pending' status, creates its initial campus,
-- and binds caller strictly as 'institution_admin' of that new tenant only.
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
SET search_path = ''
AS $$
DECLARE
  v_new_inst_id UUID;
  v_new_campus_id UUID;
  v_clean_name TEXT;
  v_clean_country TEXT;
  v_clean_state TEXT;
  v_clean_city TEXT;
  v_clean_campus TEXT;
BEGIN
  IF auth.uid() IS NULL OR readysphere_private.is_service_role() THEN
    RAISE EXCEPTION 'Authentication required to register an institution';
  END IF;

  v_clean_name := NULLIF(pg_catalog.btrim(p_name), '');
  v_clean_country := NULLIF(pg_catalog.btrim(p_country), '');
  v_clean_state := NULLIF(pg_catalog.btrim(p_state_region), '');
  v_clean_city := NULLIF(pg_catalog.btrim(p_city), '');
  v_clean_campus := COALESCE(NULLIF(pg_catalog.btrim(p_campus_name), ''), 'Main Campus');

  IF v_clean_name IS NULL OR v_clean_country IS NULL OR v_clean_state IS NULL OR v_clean_city IS NULL THEN
    RAISE EXCEPTION 'Invalid registration: institution name, country, state/region, and city are required';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.created_by = auth.uid()
      AND i.verification_status = 'pending'::public.verification_status
      AND pg_catalog.lower(pg_catalog.btrim(i.name)) = pg_catalog.lower(v_clean_name)
  ) THEN
    RAISE EXCEPTION 'Duplicate pending registration: You already have a pending verification request for "%"', v_clean_name;
  END IF;

  -- 1. Insert Institution record with pending verification
  BEGIN
    INSERT INTO public.institutions (
      name, institution_type, country, state_region, city, address, verification_status, created_by
    ) VALUES (
      v_clean_name, p_institution_type, v_clean_country, v_clean_state, v_clean_city, NULLIF(pg_catalog.btrim(p_address), ''), 'pending', auth.uid()
    ) RETURNING id INTO v_new_inst_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Duplicate pending registration: You already have a pending verification request for "%"', v_clean_name;
  END;

  -- 2. Create initial default campus
  INSERT INTO public.campuses (
    institution_id, name, address, created_by
  ) VALUES (
    v_new_inst_id, v_clean_campus, NULLIF(pg_catalog.btrim(p_address), ''), auth.uid()
  ) RETURNING id INTO v_new_campus_id;

  -- 3. Bind caller strictly as institution_admin of the newly created tenant (campus_id NULL = institution-wide admin)
  INSERT INTO public.institution_memberships (
    user_id, institution_id, campus_id, role, status, created_by
  ) VALUES (
    auth.uid(), v_new_inst_id, NULL, 'institution_admin', 'active', auth.uid()
  );

  RETURN v_new_inst_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_auth_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_auth_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_teacher_or_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_teacher_or_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_institution_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_institution_member(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_institution_teacher_or_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_institution_teacher_or_admin(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_institution_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_institution_admin(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_campus_member(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_campus_member(UUID, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_campus_teacher_or_admin(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_campus_teacher_or_admin(UUID, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_submit_student_record(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_submit_student_record(UUID, UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_view_profile(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_profile(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- 6. SECURITY & IMMUTABILITY TRIGGERS (Empty search_path, hardened ACLs)
-- ============================================================================

-- A. Enforce non-escalatable student default role on self-registration
-- Preserves live empty search_path = '' and existing auth.users trigger on_auth_user_created
-- (Q3A/Q6: auth.users is owned by supabase_auth_admin; postgres must NOT drop/recreate
-- triggers on auth.users directly. CREATE OR REPLACE FUNCTION updates the bound handler
-- in place while direct EXECUTE grants are revoked from PUBLIC, anon, authenticated, service_role.)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data->>'full_name'), ''), 'Student User'),
    'student'::text
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated, service_role;

-- B. Prevent non-maintenance profile role escalation, provenance tampering, and service-role writes
CREATE OR REPLACE FUNCTION public.enforce_profile_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;
    IF (readysphere_private.is_service_role()) THEN
      RAISE EXCEPTION 'Unauthorized: Service role cannot create profiles directly';
    END IF;
    IF (SESSION_USER = 'supabase_auth_admin' AND NEW.role = 'student'::text) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Unauthorized: Profiles can only be created via auth registration or trusted maintenance';
  END IF;

  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role()) THEN
      RAISE EXCEPTION 'Unauthorized: Service role cannot delete profiles';
    END IF;
    IF (SESSION_USER = 'supabase_auth_admin') THEN
      RETURN OLD; -- Auth user cascade cleanup
    END IF;
    RAISE EXCEPTION 'Unauthorized: Profiles cannot be deleted directly';
  END IF;

  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Profile ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Profile updates require authenticated caller identity';
  END IF;

  IF (NEW.role IS DISTINCT FROM OLD.role) THEN
    RAISE EXCEPTION 'Unauthorized: Profile roles can only be modified by trusted database maintenance';
  END IF;

  IF (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Unauthorized: Profile creation timestamp cannot be altered';
  END IF;

  NEW.role := OLD.role;
  NEW.id := OLD.id;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_profile_immutability() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_profile_immutability ON public.profiles;
CREATE TRIGGER trg_enforce_profile_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_profile_immutability();

-- C. Prevent self-verification, provenance rewriting, and service-role writes on institutions
CREATE OR REPLACE FUNCTION public.enforce_institution_verification_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Unauthorized: Institutions can only be deleted by trusted database maintenance';
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;

    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Institution creation requires authenticated identity';
    END IF;

    IF (NOT public.is_platform_admin()) THEN
      IF (NEW.verification_status IS DISTINCT FROM 'pending'::public.verification_status) THEN
        RAISE EXCEPTION 'Unauthorized: Newly registered institutions must start in pending verification status';
      END IF;
      NEW.verification_status := 'pending'::public.verification_status;
    END IF;

    NEW.created_by := auth.uid();
    NEW.created_at := pg_catalog.now();
    RETURN NEW;
  END IF;

  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Institution ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Institution modification requires authenticated identity';
  END IF;

  IF (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Unauthorized: Institution creation timestamp cannot be altered';
  END IF;

  IF (NEW.created_by IS DISTINCT FROM OLD.created_by) THEN
    RAISE EXCEPTION 'Unauthorized: Institution creator cannot be altered';
  END IF;

  IF (NEW.verification_status IS DISTINCT FROM OLD.verification_status AND NOT readysphere_private.can_administer_protected_fields()) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can modify institution verification status';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_institution_verification_immutability() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_institution_verification ON public.institutions;
CREATE TRIGGER trg_enforce_institution_verification
  BEFORE INSERT OR UPDATE OR DELETE ON public.institutions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_institution_verification_immutability();

-- D. Validate campus-to-institution match, archived-campus block, founder exception, and provenance on institution_memberships
CREATE OR REPLACE FUNCTION public.enforce_membership_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Authenticated administrator required to delete membership';
    END IF;
    IF (NOT public.is_institution_admin(OLD.institution_id)) THEN
      RAISE EXCEPTION 'Unauthorized: Only institution administrators can delete memberships';
    END IF;
    RETURN OLD;
  END IF;

  IF (NEW.campus_id IS NOT NULL) THEN
    SELECT c.institution_id, c.archived_at
    INTO v_campus_inst, v_campus_archived
    FROM public.campuses c
    WHERE c.id = NEW.campus_id;

    IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM NEW.institution_id) THEN
      RAISE EXCEPTION 'Unauthorized: Membership campus does not belong to the specified institution';
    END IF;
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;

    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated membership creation is prohibited';
    END IF;

    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot create membership assigned to an archived campus';
    END IF;

    IF (public.is_institution_admin(NEW.institution_id)) THEN
      NEW.created_by := auth.uid();
      NEW.created_at := pg_catalog.now();
      NEW.updated_at := pg_catalog.now();
      RETURN NEW;
    END IF;

    -- Narrow founder registration exception (strictly for register_institution() Step 3)
    IF (
      NEW.user_id = auth.uid()
      AND NEW.role = 'institution_admin'::public.institution_role
      AND NEW.status = 'active'::public.membership_status
    ) THEN
      PERFORM 1
      FROM public.institutions i
      WHERE i.id = NEW.institution_id
        AND i.created_by = auth.uid()
        AND i.verification_status = 'pending'::public.verification_status
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Unauthorized: Membership provisioning denied';
      END IF;

      IF EXISTS (
        SELECT 1 FROM public.institution_memberships m
        WHERE m.institution_id = NEW.institution_id
      ) THEN
        RAISE EXCEPTION 'Unauthorized: Initial founder membership already exists for this institution';
      END IF;

      NEW.created_by := auth.uid();
      NEW.created_at := pg_catalog.now();
      NEW.updated_at := pg_catalog.now();
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Unauthorized: Only institution administrators can provision memberships';
  END IF;

  -- UPDATE branch
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Membership ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated membership update is prohibited';
  END IF;

  IF (NOT public.is_institution_admin(OLD.institution_id)) THEN
    RAISE EXCEPTION 'Unauthorized: Only institution administrators can alter memberships';
  END IF;

  IF (NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    RAISE EXCEPTION 'Unauthorized: Membership user cannot be reassigned';
  END IF;

  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id) THEN
    RAISE EXCEPTION 'Unauthorized: Membership institution cannot be changed';
  END IF;

  IF (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Unauthorized: Membership creation timestamp cannot be altered';
  END IF;

  IF (NEW.created_by IS DISTINCT FROM OLD.created_by) THEN
    RAISE EXCEPTION 'Unauthorized: Membership creator cannot be altered';
  END IF;

  IF (NEW.campus_id IS DISTINCT FROM OLD.campus_id AND NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Cannot assign membership onto an archived campus';
  END IF;

  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_membership_integrity() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_membership_integrity ON public.institution_memberships;
CREATE TRIGGER trg_enforce_membership_integrity
  BEFORE INSERT OR UPDATE OR DELETE ON public.institution_memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_membership_integrity();

-- E. Student records immutability, archived-campus guard & service-role default-deny (INSERT + UPDATE + DELETE)
CREATE OR REPLACE FUNCTION public.enforce_student_record_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Unauthorized: Student records and audit logs cannot be deleted directly';
  END IF;

  IF (NEW.campus_id IS NOT NULL) THEN
    IF (NEW.institution_id IS NULL) THEN
      RAISE EXCEPTION 'Invalid association: Campus cannot be set on a record with NULL institution';
    END IF;

    SELECT c.institution_id, c.archived_at
    INTO v_campus_inst, v_campus_archived
    FROM public.campuses c
    WHERE c.id = NEW.campus_id;

    IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM NEW.institution_id) THEN
      RAISE EXCEPTION 'Unauthorized: Assigned campus does not belong to this institution';
    END IF;
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;

    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Student record submission requires authenticated student context';
    END IF;

    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot submit student records targeting an archived campus';
    END IF;

    IF (NEW.student_id IS DISTINCT FROM auth.uid()) THEN
      RAISE EXCEPTION 'Unauthorized: Student records can only be submitted by their owning student';
    END IF;

    IF (NOT public.can_submit_student_record(NEW.institution_id, NEW.campus_id)) THEN
      RAISE EXCEPTION 'Unauthorized: Student record institution or campus does not match active membership';
    END IF;

    RETURN NEW;
  END IF;

  -- UPDATE branch
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Record ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated updates on student records are prohibited';
  END IF;

  IF (pg_catalog.lower(TG_TABLE_NAME) IN ('quiz_results', 'simulation_results')) THEN
    RAISE EXCEPTION 'Unauthorized: Quiz and simulation audit logs are immutable';
  END IF;

  IF (NEW.student_id IS DISTINCT FROM OLD.student_id) THEN
    RAISE EXCEPTION 'Unauthorized: Record ownership cannot be transferred to another student';
  END IF;

  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id) THEN
    RAISE EXCEPTION 'Unauthorized: Record institution affiliation cannot be changed';
  END IF;

  IF (NEW.campus_id IS DISTINCT FROM OLD.campus_id) THEN
    RAISE EXCEPTION 'Unauthorized: Record campus affiliation cannot be changed';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_student_record_immutability() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_student_progress_immutability ON public.student_progress;
CREATE TRIGGER trg_enforce_student_progress_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.student_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_safety_checklists_immutability ON public.safety_checklists;
CREATE TRIGGER trg_enforce_safety_checklists_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.safety_checklists
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_quiz_results_immutability ON public.quiz_results;
CREATE TRIGGER trg_enforce_quiz_results_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.quiz_results
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_simulation_results_immutability ON public.simulation_results;
CREATE TRIGGER trg_enforce_simulation_results_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.simulation_results
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_student_record_immutability();

-- F. Assignments integrity, archived-campus guard & immutability (INSERT + UPDATE + DELETE)
CREATE OR REPLACE FUNCTION public.enforce_assignment_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Assignment deletion requires authenticated faculty or administrator context';
    END IF;
    RETURN OLD;
  END IF;

  -- Validate campus-to-institution association on BOTH INSERT and UPDATE
  IF (NEW.campus_id IS NOT NULL) THEN
    IF (NEW.institution_id IS NULL) THEN
      RAISE EXCEPTION 'Invalid association: Campus cannot be assigned to an assignment with NULL institution';
    END IF;
    SELECT c.institution_id, c.archived_at
    INTO v_campus_inst, v_campus_archived
    FROM public.campuses c
    WHERE c.id = NEW.campus_id;

    IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM NEW.institution_id) THEN
      RAISE EXCEPTION 'Unauthorized: Assigned campus does not belong to this institution';
    END IF;
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated assignment creation is prohibited';
    END IF;
    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot create assignments targeting an archived campus';
    END IF;
    IF (NEW.teacher_id IS DISTINCT FROM auth.uid()) THEN
      RAISE EXCEPTION 'Unauthorized: Assignments can only be created for the authenticated faculty caller';
    END IF;
    IF (NEW.institution_id IS NOT NULL AND NOT public.is_platform_admin()) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.institutions i
        WHERE i.id = NEW.institution_id
          AND i.verification_status = 'verified'::public.verification_status
      ) THEN
        RAISE EXCEPTION 'Unauthorized: Cannot create assignments for an unverified institution';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE branch
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Assignment ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated assignment update is prohibited';
  END IF;

  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id) THEN
    RAISE EXCEPTION 'Unauthorized: Assignment cannot be transferred to another institution';
  END IF;

  IF (NEW.campus_id IS DISTINCT FROM OLD.campus_id) THEN
    IF NOT (
      public.is_platform_admin()
      OR (OLD.institution_id IS NOT NULL AND public.is_institution_admin(OLD.institution_id))
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Assignment campus cannot be reassigned by ordinary teachers';
    END IF;
    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot move an assignment onto an archived campus';
    END IF;
  END IF;

  IF (NEW.teacher_id IS DISTINCT FROM OLD.teacher_id) THEN
    IF NOT (
      public.is_platform_admin()
      OR (OLD.institution_id IS NOT NULL AND public.is_institution_admin(OLD.institution_id))
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Assignment authorship cannot be transferred by ordinary teachers';
    END IF;

    IF (NEW.institution_id IS NOT NULL) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.institution_memberships m
        WHERE m.user_id = NEW.teacher_id
          AND m.institution_id = NEW.institution_id
          AND m.status = 'active'
          AND m.role IN ('teacher', 'institution_admin')
          AND (
            m.campus_id IS NULL
            OR (NEW.campus_id IS NOT NULL AND m.campus_id = NEW.campus_id)
          )
      ) THEN
        RAISE EXCEPTION 'Unauthorized: Assigned user is not an active faculty or administrator for this institution and campus';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_assignment_immutability() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_assignment_immutability ON public.assignments;
CREATE TRIGGER trg_enforce_assignment_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_assignment_immutability();

-- G. Emergency events integrity, archived-campus rules & lifecycle (INSERT + UPDATE + DELETE)
CREATE OR REPLACE FUNCTION public.enforce_emergency_event_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
  v_old_campus_archived TIMESTAMPTZ;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Emergency event deletion requires authenticated administrator context';
    END IF;
    IF NOT (
      public.is_platform_admin()
      OR (OLD.institution_id IS NOT NULL AND public.is_institution_admin(OLD.institution_id))
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Only institution or platform administrators can delete emergency events';
    END IF;
    RETURN OLD;
  END IF;

  IF (NEW.status NOT IN ('simulated', 'resolved', 'cancelled')) THEN
    RAISE EXCEPTION 'Invalid status: Emergency event status must be ''simulated'', ''resolved'', or ''cancelled''';
  END IF;

  -- Validate campus-to-institution association on BOTH INSERT and UPDATE
  IF (NEW.campus_id IS NOT NULL) THEN
    IF (NEW.institution_id IS NULL) THEN
      RAISE EXCEPTION 'Invalid association: Campus cannot be assigned to an emergency event with NULL institution';
    END IF;
    SELECT c.institution_id, c.archived_at
    INTO v_campus_inst, v_campus_archived
    FROM public.campuses c
    WHERE c.id = NEW.campus_id;

    IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM NEW.institution_id) THEN
      RAISE EXCEPTION 'Unauthorized: Assigned campus does not belong to this institution';
    END IF;
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated emergency event creation is prohibited';
    END IF;
    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot trigger new emergency events targeting an archived campus';
    END IF;
    IF (NEW.created_by IS DISTINCT FROM auth.uid()) THEN
      RAISE EXCEPTION 'Unauthorized: Emergency events must be attributed to the authenticated creator';
    END IF;
    IF (NEW.institution_id IS NOT NULL AND NOT public.is_platform_admin()) THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.institutions i
        WHERE i.id = NEW.institution_id
          AND i.verification_status = 'verified'::public.verification_status
      ) THEN
        RAISE EXCEPTION 'Unauthorized: Cannot trigger emergency events for an unverified institution';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE branch: look up archived status of OLD.campus_id
  IF (OLD.campus_id IS NOT NULL) THEN
    SELECT c.archived_at
    INTO v_old_campus_archived
    FROM public.campuses c
    WHERE c.id = OLD.campus_id;
  END IF;

  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency event ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated emergency event update is prohibited';
  END IF;

  IF (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency incident timestamp cannot be altered';
  END IF;

  IF (NEW.created_by IS DISTINCT FROM OLD.created_by) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency event authorship cannot be transferred';
  END IF;

  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id) THEN
    RAISE EXCEPTION 'Unauthorized: Emergency event cannot be transferred to another institution';
  END IF;

  -- Strict archived-campus event resolution rule:
  -- Only transitioning an active 'simulated' event to 'resolved' or 'cancelled' on the same campus is permitted.
  IF (OLD.campus_id IS NOT NULL AND v_old_campus_archived IS NOT NULL) THEN
    IF (NEW.campus_id IS DISTINCT FROM OLD.campus_id) THEN
      RAISE EXCEPTION 'Unauthorized: Emergency event campus cannot be changed on an archived campus';
    END IF;
    IF (OLD.status IS DISTINCT FROM 'simulated' OR NEW.status NOT IN ('resolved', 'cancelled')) THEN
      RAISE EXCEPTION 'Unauthorized: Archived campuses permit only resolving or cancelling simulated emergency events';
    END IF;
    RETURN NEW;
  END IF;

  IF (NEW.campus_id IS DISTINCT FROM OLD.campus_id) THEN
    IF NOT (
      public.is_platform_admin()
      OR (OLD.institution_id IS NOT NULL AND public.is_institution_admin(OLD.institution_id))
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Emergency event campus cannot be reassigned';
    END IF;
    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot move an emergency event onto an archived campus';
    END IF;
  END IF;

  IF (OLD.status IN ('resolved', 'cancelled') AND NEW.status IS DISTINCT FROM OLD.status AND NOT readysphere_private.can_administer_protected_fields()) THEN
    RAISE EXCEPTION 'Invalid status transition: A resolved or cancelled emergency event cannot be reopened or altered';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_emergency_event_immutability() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_emergency_event_immutability ON public.emergency_events;
CREATE TRIGGER trg_enforce_emergency_event_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.emergency_events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_emergency_event_immutability();

-- H. Campuses lifecycle, archival normalization, initial-campus founder exception & deletion guard
CREATE OR REPLACE FUNCTION public.enforce_campus_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Authenticated campus administrator required for campus deletion';
    END IF;
    IF (NOT public.is_institution_admin(OLD.institution_id)) THEN
      RAISE EXCEPTION 'Unauthorized: Only institution or platform administrators can delete campuses';
    END IF;
    -- Historical/membership children are protected by ON DELETE RESTRICT (23503);
    -- empty campuses with structural children only cascade cleanly.
    RETURN OLD;
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated campus creation is prohibited';
    END IF;

    NEW.archived_at := NULL;
    NEW.archived_by := NULL;
    NEW.created_at := pg_catalog.now();
    NEW.created_by := auth.uid();

    IF (public.is_institution_admin(NEW.institution_id)) THEN
      RETURN NEW;
    END IF;

    -- Narrow initial-campus founder exception strictly for register_institution() Step 2
    PERFORM 1
    FROM public.institutions i
    WHERE i.id = NEW.institution_id
      AND i.created_by = auth.uid()
      AND i.verification_status = 'pending'::public.verification_status
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Unauthorized: Campus creation denied';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.campuses c WHERE c.institution_id = NEW.institution_id
    ) OR EXISTS (
      SELECT 1 FROM public.institution_memberships m WHERE m.institution_id = NEW.institution_id
    ) THEN
      RAISE EXCEPTION 'Unauthorized: Initial campus founder exception already consumed';
    END IF;

    RETURN NEW;
  END IF;

  -- UPDATE branch
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Campus ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated campus update is prohibited';
  END IF;

  IF (NOT public.is_institution_admin(OLD.institution_id)) THEN
    RAISE EXCEPTION 'Unauthorized: Only institution or platform administrators can modify campuses';
  END IF;

  IF (NEW.institution_id IS DISTINCT FROM OLD.institution_id) THEN
    RAISE EXCEPTION 'Unauthorized: Campus cannot be reassigned to another institution';
  END IF;

  IF (NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.created_by IS DISTINCT FROM OLD.created_by) THEN
    RAISE EXCEPTION 'Unauthorized: Campus provenance fields cannot be altered';
  END IF;

  IF (OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL) THEN
    NEW.archived_at := pg_catalog.now();
    NEW.archived_by := auth.uid();
  ELSIF (OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL) THEN
    NEW.archived_at := NULL;
    NEW.archived_by := NULL;
  ELSIF (OLD.archived_at IS NOT NULL AND NEW.archived_at IS NOT NULL) THEN
    NEW.archived_at := OLD.archived_at;
    NEW.archived_by := OLD.archived_by;
  ELSIF (NEW.archived_by IS DISTINCT FROM OLD.archived_by) THEN
    RAISE EXCEPTION 'Unauthorized: Campus archive attribution cannot be altered independently';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_campus_immutability() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_campuses_immutability ON public.campuses;
CREATE TRIGGER trg_enforce_campuses_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.campuses
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_campus_immutability();

-- I. Structural campus infrastructure hierarchy integrity (buildings, floors, rooms, routes, exits)
CREATE OR REPLACE FUNCTION public.enforce_campus_hierarchy_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_table TEXT := pg_catalog.lower(TG_TABLE_NAME);
  v_old_inst UUID;
  v_new_inst UUID;
  v_new_archived TIMESTAMPTZ;
  v_parent_changed BOOLEAN := FALSE;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated infrastructure deletion is prohibited';
    END IF;
    -- Top-level DELETE is authorized by RLS; ON DELETE CASCADE deletes pass cleanly.
    RETURN OLD;
  END IF;

  -- Resolve new parent institution & archival state
  IF (v_table = 'campus_buildings') THEN
    SELECT c.institution_id, c.archived_at INTO v_new_inst, v_new_archived
    FROM public.campuses c WHERE c.id = NEW.campus_id;
  ELSIF (v_table = 'building_floors') THEN
    SELECT c.institution_id, c.archived_at INTO v_new_inst, v_new_archived
    FROM public.campus_buildings b
    JOIN public.campuses c ON c.id = b.campus_id
    WHERE b.id = NEW.building_id;
  ELSIF (v_table IN ('floor_rooms', 'evacuation_routes', 'emergency_exits')) THEN
    SELECT c.institution_id, c.archived_at INTO v_new_inst, v_new_archived
    FROM public.building_floors f
    JOIN public.campus_buildings b ON b.id = f.building_id
    JOIN public.campuses c ON c.id = b.campus_id
    WHERE f.id = NEW.floor_id;
  ELSE
    RAISE EXCEPTION 'Unsupported hierarchy table: %', TG_TABLE_NAME;
  END IF;

  IF (TG_OP = 'INSERT') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN NEW;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated infrastructure creation is prohibited';
    END IF;
    IF (v_new_inst IS NULL) THEN
      RAISE EXCEPTION 'Invalid association: Parent infrastructure record not found';
    END IF;
    IF (v_new_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot add infrastructure to an archived campus';
    END IF;
    IF (NOT public.is_institution_admin(v_new_inst)) THEN
      RAISE EXCEPTION 'Unauthorized: Only institution or platform administrators can create campus infrastructure';
    END IF;
    NEW.created_at := pg_catalog.now();
    RETURN NEW;
  END IF;

  -- UPDATE branch
  IF (NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Unauthorized: Infrastructure record ID cannot be altered';
  END IF;

  IF (readysphere_private.is_trusted_db_admin()) THEN
    RETURN NEW;
  END IF;

  IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Service role or unauthenticated infrastructure update is prohibited';
  END IF;

  IF (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Unauthorized: Infrastructure creation timestamp cannot be altered';
  END IF;

  IF (v_table = 'campus_buildings') THEN
    v_parent_changed := (NEW.campus_id IS DISTINCT FROM OLD.campus_id);
    SELECT c.institution_id INTO v_old_inst FROM public.campuses c WHERE c.id = OLD.campus_id;
  ELSIF (v_table = 'building_floors') THEN
    v_parent_changed := (NEW.building_id IS DISTINCT FROM OLD.building_id);
    SELECT c.institution_id INTO v_old_inst
    FROM public.campus_buildings b JOIN public.campuses c ON c.id = b.campus_id
    WHERE b.id = OLD.building_id;
  ELSE
    v_parent_changed := (NEW.floor_id IS DISTINCT FROM OLD.floor_id);
    SELECT c.institution_id INTO v_old_inst
    FROM public.building_floors f
    JOIN public.campus_buildings b ON b.id = f.building_id
    JOIN public.campuses c ON c.id = b.campus_id
    WHERE f.id = OLD.floor_id;
  END IF;

  IF (v_old_inst IS NULL OR NOT public.is_institution_admin(v_old_inst)) THEN
    RAISE EXCEPTION 'Unauthorized: Only institution or platform administrators can modify campus infrastructure';
  END IF;

  IF (v_new_inst IS NULL OR v_new_inst IS DISTINCT FROM v_old_inst) THEN
    RAISE EXCEPTION 'Unauthorized: Campus infrastructure cannot be moved across institutions';
  END IF;

  IF (v_parent_changed AND v_new_archived IS NOT NULL) THEN
    RAISE EXCEPTION 'Unauthorized: Cannot move infrastructure onto an archived campus';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_campus_hierarchy_integrity() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_campus_buildings_immutability ON public.campus_buildings;
CREATE TRIGGER trg_enforce_campus_buildings_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.campus_buildings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_campus_hierarchy_integrity();

DROP TRIGGER IF EXISTS trg_enforce_building_floors_immutability ON public.building_floors;
CREATE TRIGGER trg_enforce_building_floors_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.building_floors
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_campus_hierarchy_integrity();

DROP TRIGGER IF EXISTS trg_enforce_floor_rooms_immutability ON public.floor_rooms;
CREATE TRIGGER trg_enforce_floor_rooms_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.floor_rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_campus_hierarchy_integrity();

DROP TRIGGER IF EXISTS trg_enforce_evacuation_routes_immutability ON public.evacuation_routes;
CREATE TRIGGER trg_enforce_evacuation_routes_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.evacuation_routes
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_campus_hierarchy_integrity();

DROP TRIGGER IF EXISTS trg_enforce_emergency_exits_immutability ON public.emergency_exits;
CREATE TRIGGER trg_enforce_emergency_exits_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.emergency_exits
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_campus_hierarchy_integrity();

-- ============================================================================
-- 7. SINGLE CANONICAL RLS POLICIES (ZERO DUPLICATES, ALL DROP + CREATE)
-- ============================================================================

-- 7.1 PROFILES
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users view own profile; Teachers and Admins view all" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users view own profile; Institutional faculty view members" ON public.profiles;
CREATE POLICY "Users view own profile; Institutional faculty view members"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.can_view_profile(id));

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own display name only" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own display name only" ON public.profiles;
CREATE POLICY "Users update own display name only"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = public.get_auth_role()
  );

-- 7.2 INSTITUTIONS
DROP POLICY IF EXISTS "View verified institutions or member institutions" ON public.institutions;
CREATE POLICY "View verified institutions or member institutions"
  ON public.institutions
  FOR SELECT
  TO authenticated, anon
  USING (
    verification_status = 'verified'
    OR (
      auth.role() = 'authenticated'
      AND (
        created_by = auth.uid()
        OR public.is_platform_admin()
        OR EXISTS (
          SELECT 1 FROM public.institution_memberships m
          WHERE m.user_id = auth.uid()
            AND m.institution_id = institutions.id
            AND m.status = 'active'
        )
      )
    )
  );

DROP POLICY IF EXISTS "Authenticated users register institution" ON public.institutions;
DROP POLICY IF EXISTS "Platform admins insert institutions" ON public.institutions;
CREATE POLICY "Platform admins insert institutions"
  ON public.institutions
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Institution admin updates institution details" ON public.institutions;
CREATE POLICY "Institution admin updates institution details"
  ON public.institutions
  FOR UPDATE
  TO authenticated
  USING (public.is_institution_admin(id))
  WITH CHECK (public.is_institution_admin(id));

-- 7.3 INSTITUTION MEMBERSHIPS
DROP POLICY IF EXISTS "Users view own memberships or same institution members" ON public.institution_memberships;
DROP POLICY IF EXISTS "Users view own memberships; Admins view institution members" ON public.institution_memberships;
CREATE POLICY "Users view own memberships; Admins view institution members"
  ON public.institution_memberships
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "Institution admin provisions memberships" ON public.institution_memberships;
CREATE POLICY "Institution admin provisions memberships"
  ON public.institution_memberships
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS "Institution admin modifies memberships" ON public.institution_memberships;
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

DROP POLICY IF EXISTS "Institution admin deletes memberships" ON public.institution_memberships;
CREATE POLICY "Institution admin deletes memberships"
  ON public.institution_memberships
  FOR DELETE
  TO authenticated
  USING (
    public.is_institution_admin(institution_id)
    OR public.is_platform_admin()
  );

-- 7.4 CAMPUSES & CAMPUS INFRASTRUCTURE (Campus- and Institution-Scoped)
DROP POLICY IF EXISTS "Members view campus infrastructure" ON public.campuses;
CREATE POLICY "Members view campus infrastructure"
  ON public.campuses
  FOR SELECT
  TO authenticated
  USING (public.is_campus_member(institution_id, id));

DROP POLICY IF EXISTS "Institution admins manage campuses" ON public.campuses;
CREATE POLICY "Institution admins manage campuses"
  ON public.campuses
  FOR ALL
  TO authenticated
  USING (public.is_institution_admin(institution_id))
  WITH CHECK (public.is_institution_admin(institution_id));

DROP POLICY IF EXISTS "Members view buildings" ON public.campus_buildings;
CREATE POLICY "Members view buildings"
  ON public.campus_buildings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campuses c
      WHERE c.id = campus_buildings.campus_id
        AND public.is_campus_member(c.institution_id, c.id)
    )
  );

DROP POLICY IF EXISTS "Institution admins manage buildings" ON public.campus_buildings;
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
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campuses c
      WHERE c.id = campus_buildings.campus_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

DROP POLICY IF EXISTS "Members view floors" ON public.building_floors;
CREATE POLICY "Members view floors"
  ON public.building_floors
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campus_buildings b
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE b.id = building_floors.building_id
        AND public.is_campus_member(c.institution_id, c.id)
    )
  );

DROP POLICY IF EXISTS "Institution admins manage floors" ON public.building_floors;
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
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.campus_buildings b
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE b.id = building_floors.building_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

DROP POLICY IF EXISTS "Members view rooms" ON public.floor_rooms;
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
        AND public.is_campus_member(c.institution_id, c.id)
    )
  );

DROP POLICY IF EXISTS "Institution admins manage rooms" ON public.floor_rooms;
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
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = floor_rooms.floor_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

DROP POLICY IF EXISTS "Members view evacuation routes" ON public.evacuation_routes;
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
        AND public.is_campus_member(c.institution_id, c.id)
    )
  );

DROP POLICY IF EXISTS "Institution admins manage evacuation routes" ON public.evacuation_routes;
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
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = evacuation_routes.floor_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

DROP POLICY IF EXISTS "Members view emergency exits" ON public.emergency_exits;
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
        AND public.is_campus_member(c.institution_id, c.id)
    )
  );

DROP POLICY IF EXISTS "Institution admins manage emergency exits" ON public.emergency_exits;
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
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.building_floors f
      JOIN public.campus_buildings b ON b.id = f.building_id
      JOIN public.campuses c ON c.id = b.campus_id
      WHERE f.id = emergency_exits.floor_id
        AND public.is_institution_admin(c.institution_id)
    )
  );

-- 7.5 ASSIGNMENTS (Institution & Campus Scoped; unscoped inserts restricted to platform_admin)
DROP POLICY IF EXISTS "Teachers manage own assignments" ON public.assignments;
DROP POLICY IF EXISTS "Authenticated users view assignments" ON public.assignments;
DROP POLICY IF EXISTS "Institution members view cohort assignments" ON public.assignments;
CREATE POLICY "Institution members view cohort assignments"
  ON public.assignments
  FOR SELECT
  TO authenticated
  USING (
    (institution_id IS NOT NULL AND public.is_campus_member(institution_id, campus_id))
    OR (institution_id IS NULL AND public.is_platform_admin())
  );

DROP POLICY IF EXISTS "Teachers and admins insert assignments" ON public.assignments;
DROP POLICY IF EXISTS "Institution teachers insert assignments" ON public.assignments;
CREATE POLICY "Institution teachers insert assignments"
  ON public.assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    teacher_id = auth.uid()
    AND (
      (institution_id IS NOT NULL AND public.is_campus_teacher_or_admin(institution_id, campus_id))
      OR (institution_id IS NULL AND campus_id IS NULL AND public.is_platform_admin())
    )
  );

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
        (teacher_id = auth.uid() AND public.is_campus_teacher_or_admin(institution_id, campus_id))
        OR public.is_institution_admin(institution_id)
      )
    )
    OR public.is_platform_admin()
  )
  WITH CHECK (
    (
      institution_id IS NOT NULL
      AND (
        (teacher_id = auth.uid() AND public.is_campus_teacher_or_admin(institution_id, campus_id))
        OR public.is_institution_admin(institution_id)
      )
    )
    OR public.is_platform_admin()
  );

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
        (teacher_id = auth.uid() AND public.is_campus_teacher_or_admin(institution_id, campus_id))
        OR public.is_institution_admin(institution_id)
      )
    )
    OR public.is_platform_admin()
  );

-- 7.6 EMERGENCY EVENTS (unscoped inserts restricted to platform_admin; status IN ('simulated', 'resolved', 'cancelled'))
DROP POLICY IF EXISTS "Teachers manage demonstration events" ON public.emergency_events;
DROP POLICY IF EXISTS "Students view active events; Teachers view all" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution members view emergency events" ON public.emergency_events;
CREATE POLICY "Institution members view emergency events"
  ON public.emergency_events
  FOR SELECT
  TO authenticated
  USING (
    (
      institution_id IS NOT NULL
      AND public.is_campus_member(institution_id, campus_id)
      AND (
        status = 'simulated'
        OR public.is_campus_teacher_or_admin(institution_id, campus_id)
        OR public.is_platform_admin()
      )
    )
    OR (
      institution_id IS NULL
      AND public.is_platform_admin()
    )
  );

DROP POLICY IF EXISTS "Teachers and admins trigger emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution teachers trigger emergency events" ON public.emergency_events;
CREATE POLICY "Institution teachers trigger emergency events"
  ON public.emergency_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND (
      (institution_id IS NOT NULL AND public.is_campus_teacher_or_admin(institution_id, campus_id))
      OR (institution_id IS NULL AND campus_id IS NULL AND public.is_platform_admin())
    )
  );

DROP POLICY IF EXISTS "Teachers and admins resolve emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Teachers and admins update emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution faculty and admins update emergency events" ON public.emergency_events;
CREATE POLICY "Institution faculty and admins update emergency events"
  ON public.emergency_events
  FOR UPDATE
  TO authenticated
  USING (
    (institution_id IS NOT NULL AND public.is_campus_teacher_or_admin(institution_id, campus_id))
    OR public.is_platform_admin()
  )
  WITH CHECK (
    (institution_id IS NOT NULL AND public.is_campus_teacher_or_admin(institution_id, campus_id))
    OR public.is_platform_admin()
  );

-- 7.7 STUDENT PROGRESS
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_progress;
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
      AND public.is_campus_teacher_or_admin(institution_id, campus_id)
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
    AND public.can_submit_student_record(institution_id, campus_id)
  );

DROP POLICY IF EXISTS "Students update own progress" ON public.student_progress;
CREATE POLICY "Students update own progress"
  ON public.student_progress
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND public.can_submit_student_record(institution_id, campus_id)
  );

-- 7.8 QUIZ RESULTS (Immutable Student Audit Logs)
DROP POLICY IF EXISTS "Students manage own quiz results" ON public.quiz_results;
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
      AND public.is_campus_teacher_or_admin(institution_id, campus_id)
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
    AND public.can_submit_student_record(institution_id, campus_id)
  );

-- 7.9 SIMULATION RESULTS (Immutable Student Drill Logs)
DROP POLICY IF EXISTS "Students manage own simulation results" ON public.simulation_results;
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
      AND public.is_campus_teacher_or_admin(institution_id, campus_id)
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
    AND public.can_submit_student_record(institution_id, campus_id)
  );

-- 7.10 SAFETY CHECKLISTS
DROP POLICY IF EXISTS "Students manage own checklists" ON public.safety_checklists;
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
      AND public.is_campus_teacher_or_admin(institution_id, campus_id)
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
    AND public.can_submit_student_record(institution_id, campus_id)
  );

DROP POLICY IF EXISTS "Students update own checklist" ON public.safety_checklists;
CREATE POLICY "Students update own checklist"
  ON public.safety_checklists
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND public.can_submit_student_record(institution_id, campus_id)
  );

-- ============================================================================
-- 8. IDEMPOTENT SEED DATA FOR ALLIANCE UNIVERSITY DEMONSTRATION TENANT
--    (Inserts into newly added infrastructure tables only; zero mutations to
--     existing production student/teacher/assignment rows.)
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
ON CONFLICT (floor_id, room_number) DO NOTHING;

INSERT INTO public.emergency_exits (
  floor_id, exit_label, is_accessible
) VALUES
  ('f0000000-0000-0000-0000-000000000002', 'Door 1 - Main North Egress', true),
  ('f0000000-0000-0000-0000-000000000002', 'Door 6 - West Stairwell Exit', true),
  ('f0000000-0000-0000-0000-000000000002', 'Door 9 - East Courtyard Ramp', true),
  ('f0000000-0000-0000-0000-000000000002', 'Door 15 - Emergency Exit (Hazard Simulation Zone)', false)
ON CONFLICT (floor_id, exit_label) DO NOTHING;


COMMIT;
