-- ============================================================================
-- ReadySphere · Legacy Institution Ownership Audit (BACKFILL BLOCKED)
-- File: supabase/backfills/manual_backfill_legacy_institution.sql
--
-- DO NOT RUN AUTOMATICALLY INSIDE SCHEMA MIGRATIONS.
-- STATUS: EXECUTABLE BACKFILL REMOVED / EXPLICITLY BLOCKED (Phase 3B.1.15)
--
-- Why the prior single-tenant backfill draft was removed and remains blocked:
-- 1. Never assign every row with institution_id IS NULL to one tenant or campus
--    (e.g. Alliance University) or infer ownership solely from NULL state.
-- 2. Never auto-create institution_memberships for every profile or map global
--    profiles.role = 'admin' automatically to institution_admin.
-- 3. Any backfill requires verified per-user and per-record ownership mapping,
--    leaving unmapped or ambiguous records unscoped (NULL) for manual review.
-- 4. Protected-field triggers currently block auth.uid() IS NULL SQL Editor
--    updates, and frontend src/lib/auth-context.tsx + student-progress-context.tsx
--    must first be updated (Phase 3B.2) to load and submit real campus_id UUIDs.
-- ============================================================================

-- STEP 1 (READ-ONLY AUDIT ONLY):
-- Inspect existing NULL institution_id row counts across all 6 core tables
-- and existing global roles before designing any verified ownership mapping.
SELECT 'profiles' AS table_name, COUNT(*) AS total_rows, COUNT(*) FILTER (WHERE role <> 'student') AS non_student_rows FROM public.profiles
UNION ALL
SELECT 'student_progress', COUNT(*), COUNT(*) FILTER (WHERE institution_id IS NULL) FROM public.student_progress
UNION ALL
SELECT 'quiz_results', COUNT(*), COUNT(*) FILTER (WHERE institution_id IS NULL) FROM public.quiz_results
UNION ALL
SELECT 'simulation_results', COUNT(*), COUNT(*) FILTER (WHERE institution_id IS NULL) FROM public.simulation_results
UNION ALL
SELECT 'safety_checklists', COUNT(*), COUNT(*) FILTER (WHERE institution_id IS NULL) FROM public.safety_checklists
UNION ALL
SELECT 'assignments', COUNT(*), COUNT(*) FILTER (WHERE institution_id IS NULL) FROM public.assignments
UNION ALL
SELECT 'emergency_events', COUNT(*), COUNT(*) FILTER (WHERE institution_id IS NULL) FROM public.emergency_events;

-- STEP 2 (BLOCKED — PENDING VERIFIED OWNERSHIP MAPPING & STAGING REVIEW):
-- Do NOT author or run a blanket single-tenant backfill. A future reviewed
-- procedure must require explicit per-user/per-record verified mappings,
-- deterministic snapshot checks, and explicit DB-admin trigger validation.

