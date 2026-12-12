-- ============================================================================
-- ReadySphere · Multi-Institution Global Architecture Rollback (Down Migration)
-- Migration Reversal: 20261102000001_multi_institution_architecture_down.sql
--
-- !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
-- CRITICAL WARNING: NON-LOSSLESS ROLLBACK & POST-LAUNCH DATA DESTRUCTION HAZARD
-- !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
-- 1. Executing this rollback script after multi-tenant launch WILL IRREVERSIBLY
--    DESTROY all institutional tenant rows, campuses (including archived_at /
--    archived_by audit state), buildings, floor plans, routes, exits,
--    memberships, and tenant/campus links on legacy data tables.
-- 2. Switching operational/membership campus FKs to ON DELETE RESTRICT is undone
--    when those columns/tables are dropped here; pre-existing campus scope links
--    on student/faculty rows are permanently lost upon rollback.
-- 3. This script is NOT a verbatim restoration of pre-migration state:
--    - It creates baseline single-tenant fallback policies (aligned to live
--      emergency_events.status = 'simulated'), NOT exact original Q4 predicates.
--    - It CANNOT restore pre-migration handle_new_user() definitions/ACLs or
--      any pre-existing table grants revoked by the up-migration.
-- 4. Take a full Supabase snapshot/PITR point, pg_dump schema+data backup, and
--    archived Q4 policy definitions BEFORE executing the up-migration.
-- DO NOT EXECUTE IN LIVE PRODUCTION WITHOUT FULL BACKUP AND AUTHORIZATION.
-- ============================================================================

-- 1. RESTORE BASELINE SINGLE-TENANT FALLBACK POLICIES ON CORE TABLES
--    (These do not guarantee verbatim restoration of archived pre-migration Q4 policies.)
DROP POLICY IF EXISTS "Users view own profile; Institutional faculty view members" ON public.profiles;
DROP POLICY IF EXISTS "Users view own profile; Teachers and Admins view all" ON public.profiles;
CREATE POLICY "Users view own profile; Teachers and Admins view all"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Institution members view cohort assignments" ON public.assignments;
DROP POLICY IF EXISTS "Institution teachers insert assignments" ON public.assignments;
DROP POLICY IF EXISTS "Teachers and admins update assignments" ON public.assignments;
DROP POLICY IF EXISTS "Teachers and admins delete assignments" ON public.assignments;
DROP POLICY IF EXISTS "Teachers update own assignments" ON public.assignments;
DROP POLICY IF EXISTS "Teachers delete own assignments" ON public.assignments;

CREATE POLICY "Authenticated users view assignments"
  ON public.assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Teachers and admins insert assignments"
  ON public.assignments FOR INSERT TO authenticated
  WITH CHECK (teacher_id = auth.uid() AND public.is_teacher_or_admin());
CREATE POLICY "Teachers update own assignments"
  ON public.assignments FOR UPDATE TO authenticated
  USING (teacher_id = auth.uid() AND public.is_teacher_or_admin())
  WITH CHECK (teacher_id = auth.uid() AND public.is_teacher_or_admin());
CREATE POLICY "Teachers delete own assignments"
  ON public.assignments FOR DELETE TO authenticated
  USING (teacher_id = auth.uid() AND public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Institution members view emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution teachers trigger emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Institution faculty and admins update emergency events" ON public.emergency_events;
DROP POLICY IF EXISTS "Teachers and admins update emergency events" ON public.emergency_events;

CREATE POLICY "Students view active events; Teachers view all"
  ON public.emergency_events FOR SELECT TO authenticated
  USING (status = 'simulated' OR public.is_teacher_or_admin());
CREATE POLICY "Teachers and admins trigger emergency events"
  ON public.emergency_events FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND public.is_teacher_or_admin());
CREATE POLICY "Teachers and admins resolve emergency events"
  ON public.emergency_events FOR UPDATE TO authenticated
  USING (public.is_teacher_or_admin()) WITH CHECK (public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Students view own progress; Teachers view institutional progress" ON public.student_progress;
DROP POLICY IF EXISTS "Students insert own progress" ON public.student_progress;
DROP POLICY IF EXISTS "Students update own progress" ON public.student_progress;

CREATE POLICY "Students view own progress; Teachers view all"
  ON public.student_progress FOR SELECT TO authenticated
  USING (auth.uid() = student_id OR public.is_teacher_or_admin());
CREATE POLICY "Students insert own progress"
  ON public.student_progress FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Students update own progress"
  ON public.student_progress FOR UPDATE TO authenticated
  USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students view own quizzes; Teachers view institutional quizzes" ON public.quiz_results;
DROP POLICY IF EXISTS "Students insert own quiz results" ON public.quiz_results;

CREATE POLICY "Students view own quizzes; Teachers view all"
  ON public.quiz_results FOR SELECT TO authenticated
  USING (auth.uid() = student_id OR public.is_teacher_or_admin());
CREATE POLICY "Students insert own quiz results"
  ON public.quiz_results FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students view own simulations; Teachers view institutional simulations" ON public.simulation_results;
DROP POLICY IF EXISTS "Students insert own simulation results" ON public.simulation_results;

CREATE POLICY "Students view own simulations; Teachers view all"
  ON public.simulation_results FOR SELECT TO authenticated
  USING (auth.uid() = student_id OR public.is_teacher_or_admin());
CREATE POLICY "Students insert own simulation results"
  ON public.simulation_results FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students view own checklists; Teachers view institutional checklists" ON public.safety_checklists;
DROP POLICY IF EXISTS "Students insert own checklist" ON public.safety_checklists;
DROP POLICY IF EXISTS "Students update own checklist" ON public.safety_checklists;

CREATE POLICY "Students view own checklists; Teachers view all"
  ON public.safety_checklists FOR SELECT TO authenticated
  USING (auth.uid() = student_id OR public.is_teacher_or_admin());
CREATE POLICY "Students insert own checklist"
  ON public.safety_checklists FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Students update own checklist"
  ON public.safety_checklists FOR UPDATE TO authenticated
  USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);

-- 2. DROP ADDED COLUMNS AND INDEXES FROM EXISTING TABLES
DROP INDEX IF EXISTS public.idx_assignments_campus_id;
DROP INDEX IF EXISTS public.idx_assignments_institution_id;
ALTER TABLE public.assignments DROP COLUMN IF EXISTS campus_id, DROP COLUMN IF EXISTS institution_id;

DROP INDEX IF EXISTS public.idx_emergency_events_campus_id;
DROP INDEX IF EXISTS public.idx_emergency_events_institution_id;
ALTER TABLE public.emergency_events DROP COLUMN IF EXISTS campus_id, DROP COLUMN IF EXISTS institution_id;

DROP INDEX IF EXISTS public.idx_student_progress_campus_id;
DROP INDEX IF EXISTS public.idx_student_progress_institution_id;
ALTER TABLE public.student_progress DROP COLUMN IF EXISTS campus_id, DROP COLUMN IF EXISTS institution_id;

DROP INDEX IF EXISTS public.idx_quiz_results_campus_id;
DROP INDEX IF EXISTS public.idx_quiz_results_institution_id;
ALTER TABLE public.quiz_results DROP COLUMN IF EXISTS campus_id, DROP COLUMN IF EXISTS institution_id;

DROP INDEX IF EXISTS public.idx_simulation_results_campus_id;
DROP INDEX IF EXISTS public.idx_simulation_results_institution_id;
ALTER TABLE public.simulation_results DROP COLUMN IF EXISTS campus_id, DROP COLUMN IF EXISTS institution_id;

DROP INDEX IF EXISTS public.idx_safety_checklists_campus_id;
DROP INDEX IF EXISTS public.idx_safety_checklists_institution_id;
ALTER TABLE public.safety_checklists DROP COLUMN IF EXISTS campus_id, DROP COLUMN IF EXISTS institution_id;

-- 3. DROP MULTI-INSTITUTION TRIGGERS, FUNCTIONS & PROCEDURES
DROP TRIGGER IF EXISTS trg_enforce_profile_immutability ON public.profiles;
DROP FUNCTION IF EXISTS public.enforce_profile_immutability();

DROP TRIGGER IF EXISTS trg_enforce_student_progress_immutability ON public.student_progress;
DROP TRIGGER IF EXISTS trg_enforce_safety_checklists_immutability ON public.safety_checklists;
DROP TRIGGER IF EXISTS trg_enforce_quiz_results_immutability ON public.quiz_results;
DROP TRIGGER IF EXISTS trg_enforce_simulation_results_immutability ON public.simulation_results;
DROP FUNCTION IF EXISTS public.enforce_student_record_immutability();

DROP TRIGGER IF EXISTS trg_enforce_assignment_immutability ON public.assignments;
DROP FUNCTION IF EXISTS public.enforce_assignment_immutability();

DROP TRIGGER IF EXISTS trg_enforce_emergency_event_immutability ON public.emergency_events;
DROP FUNCTION IF EXISTS public.enforce_emergency_event_immutability();

DROP TRIGGER IF EXISTS trg_enforce_campus_buildings_immutability ON public.campus_buildings;
DROP TRIGGER IF EXISTS trg_enforce_building_floors_immutability ON public.building_floors;
DROP TRIGGER IF EXISTS trg_enforce_floor_rooms_immutability ON public.floor_rooms;
DROP TRIGGER IF EXISTS trg_enforce_evacuation_routes_immutability ON public.evacuation_routes;
DROP TRIGGER IF EXISTS trg_enforce_emergency_exits_immutability ON public.emergency_exits;
DROP FUNCTION IF EXISTS public.enforce_campus_hierarchy_integrity();

DROP TRIGGER IF EXISTS trg_enforce_campuses_immutability ON public.campuses;
DROP FUNCTION IF EXISTS public.enforce_campus_immutability();

DROP TRIGGER IF EXISTS trg_enforce_membership_integrity ON public.institution_memberships;
DROP FUNCTION IF EXISTS public.enforce_membership_integrity();

DROP TRIGGER IF EXISTS trg_enforce_institution_verification ON public.institutions;
DROP FUNCTION IF EXISTS public.enforce_institution_verification_immutability();

DROP POLICY IF EXISTS "Users view own memberships; Admins view institution members" ON public.institution_memberships;
DROP POLICY IF EXISTS "Users view own memberships or same institution members" ON public.institution_memberships;

-- Drop only the three migration-owned helper functions in dependency-safe order,
-- then drop the migration-owned schema without CASCADE (fails if foreign objects exist).
DROP FUNCTION IF EXISTS readysphere_private.can_administer_protected_fields();
DROP FUNCTION IF EXISTS readysphere_private.is_trusted_db_admin();
DROP FUNCTION IF EXISTS readysphere_private.is_service_role();
DROP SCHEMA IF EXISTS readysphere_private;

DROP FUNCTION IF EXISTS public.can_view_profile(UUID);
DROP FUNCTION IF EXISTS public.can_submit_student_record(UUID, UUID);
DROP FUNCTION IF EXISTS public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.is_campus_teacher_or_admin(UUID, UUID);
DROP FUNCTION IF EXISTS public.is_campus_member(UUID, UUID);
DROP FUNCTION IF EXISTS public.is_institution_admin(UUID);
DROP FUNCTION IF EXISTS public.is_institution_teacher_or_admin(UUID);
DROP FUNCTION IF EXISTS public.is_institution_member(UUID);
DROP FUNCTION IF EXISTS public.is_platform_admin();

DROP POLICY IF EXISTS "Platform admins insert institutions" ON public.institutions;
DROP INDEX IF EXISTS public.uq_pending_institution_per_creator;
DROP INDEX IF EXISTS public.idx_campuses_archived_at;

-- 4. DROP MULTI-INSTITUTION TABLES IN REVERSE FOREIGN-KEY ORDER
DROP TABLE IF EXISTS public.emergency_exits CASCADE;
DROP TABLE IF EXISTS public.evacuation_routes CASCADE;
DROP TABLE IF EXISTS public.floor_rooms CASCADE;
DROP TABLE IF EXISTS public.building_floors CASCADE;
DROP TABLE IF EXISTS public.campus_buildings CASCADE;
DROP TABLE IF EXISTS public.institution_memberships CASCADE;
DROP TABLE IF EXISTS public.campuses CASCADE;
DROP TABLE IF EXISTS public.institutions CASCADE;

-- 5. DROP MULTI-INSTITUTION ENUMS (Live public.profiles.role uses TEXT + CHECK)
DROP TYPE IF EXISTS public.room_type CASCADE;
DROP TYPE IF EXISTS public.membership_status CASCADE;
DROP TYPE IF EXISTS public.verification_status CASCADE;
DROP TYPE IF EXISTS public.institution_role CASCADE;
DROP TYPE IF EXISTS public.institution_type CASCADE;
