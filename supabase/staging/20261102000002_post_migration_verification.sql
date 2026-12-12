-- ============================================================================
-- ReadySphere · Read-Only Post-Migration Verification SQL (readysphere-staging)
-- Target File: supabase/staging/20261102000002_post_migration_verification.sql
--
-- PURPOSE:
--   Standalone, strictly read-only (SELECT / WITH ... SELECT only) catalog,
--   privilege, contract-source, profile-integrity, and seed-lineage verification
--   script to run AFTER applying:
--     supabase/staging/20261102000001_multi_institution_architecture_staging_execution.sql
--   on top of:
--     supabase/baselines/20261101000001_staging_baseline.sql
--
-- RESULT STATUS DEFINITIONS:
--   PASS   : Verified object matches the exact expected static catalog, ACL,
--            constraint, trigger, static definition, or seed-lineage expectation.
--   FAIL   : Blocking discrepancy (missing object, unexpected extra/duplicate
--            object, ACL leak, overload, invalid/unready index, wrong constraint
--            or FK action, wrong helper signature/contract, missing profile
--            prerequisite, or missing/conflicting seed row).
--   REVIEW : Informational/manual operator inspection required against live
--            staging state (e.g., pre-existing public schema ACLs, unexpected
--            non-leaking public sequence, unrelated pre-existing public
--            function, or inspecting Section 11 raw pg_get_constraintdef output).
--
-- STATIC vs. LIVE VERIFICATION BOUNDARY:
--   - All queries below are STRUCTURAL / STATIC CATALOG & SOURCE CHECKS ONLY.
--   - Supabase SQL Editor runs as `postgres` (BYPASSRLS = true, auth.uid() NULL).
--   - Passing Sections 1-11 does NOT prove live runtime RLS tenant/campus
--     isolation, PostgREST JWT enforcement, runtime trigger exceptions, or
--     supabase_auth_admin signup execution. Those require separate live runtime
--     tests using anon, authenticated, service_role, and Auth signup sessions.
--   - Contains ZERO DDL, DML, transaction-control, or migration statements.
-- ============================================================================


-- ============================================================================
-- SECTION 1: SCHEMA OWNERSHIP & ACL VERIFICATION (public & readysphere_private)
-- Classification : STRUCTURAL CHECK (`readysphere_private`) + MANUAL REVIEW (`public`)
-- Expected rows  : 2 (`readysphere_private` = PASS; `public` = REVIEW unless missing or leaking CREATE)
-- Notes          : Inspects direct PUBLIC privileges via aclexplode() grantee = 0::oid
--                  (never passes 'public' as a role name to has_schema_privilege).
-- ============================================================================
WITH expected_schemas AS (
  SELECT schema_name FROM (VALUES ('public'), ('readysphere_private')) AS v(schema_name)
),
actual_schemas AS (
  SELECT
    n.oid AS schema_oid,
    n.nspname::text AS schema_name,
    pg_catalog.pg_get_userbyid(n.nspowner)::text AS owner_name,
    COALESCE((
      SELECT pg_catalog.string_agg(
        CASE WHEN a.grantee = 0::oid THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END
        || '=' || a.privilege_type::text,
        ', ' ORDER BY a.grantee, a.privilege_type
      )
      FROM pg_catalog.aclexplode(COALESCE(n.nspacl, pg_catalog.acldefault('n', n.nspowner))) AS a
      WHERE a.grantee <> n.nspowner
    ), 'OWNER_ONLY') AS non_owner_acl,
    EXISTS (
      SELECT 1
      FROM pg_catalog.aclexplode(COALESCE(n.nspacl, pg_catalog.acldefault('n', n.nspowner))) AS a
      WHERE a.grantee = 0::oid
        AND a.privilege_type = 'CREATE'
    ) AS public_direct_has_create,
    (
      pg_catalog.has_schema_privilege('anon', n.oid, 'CREATE')
      OR pg_catalog.has_schema_privilege('authenticated', n.oid, 'CREATE')
    ) AS role_has_create,
    (
      pg_catalog.has_schema_privilege('anon', n.oid, 'USAGE')
      OR pg_catalog.has_schema_privilege('authenticated', n.oid, 'USAGE')
      OR pg_catalog.has_schema_privilege('service_role', n.oid, 'USAGE')
      OR pg_catalog.has_schema_privilege('anon', n.oid, 'CREATE')
      OR pg_catalog.has_schema_privilege('authenticated', n.oid, 'CREATE')
      OR pg_catalog.has_schema_privilege('service_role', n.oid, 'CREATE')
    ) AS role_has_private_access
  FROM pg_catalog.pg_namespace n
  WHERE n.nspname IN ('public', 'readysphere_private')
)
SELECT
  es.schema_name,
  CASE
    WHEN ac.schema_name IS NULL THEN 'FAIL'
    WHEN es.schema_name = 'readysphere_private'
      AND (ac.owner_name <> 'postgres' OR ac.non_owner_acl <> 'OWNER_ONLY' OR ac.role_has_private_access) THEN 'FAIL'
    WHEN es.schema_name = 'public'
      AND (ac.public_direct_has_create OR ac.role_has_create) THEN 'FAIL'
    WHEN es.schema_name = 'readysphere_private' THEN 'PASS'
    ELSE 'REVIEW'
  END AS result_status,
  CASE
    WHEN ac.schema_name IS NULL THEN 'MISSING_SCHEMA'
    WHEN es.schema_name = 'readysphere_private' AND ac.owner_name <> 'postgres' THEN 'UNEXPECTED_PRIVATE_SCHEMA_OWNER'
    WHEN es.schema_name = 'readysphere_private' AND (ac.non_owner_acl <> 'OWNER_ONLY' OR ac.role_has_private_access) THEN 'PRIVATE_SCHEMA_ACL_LEAK'
    WHEN es.schema_name = 'public' AND (ac.public_direct_has_create OR ac.role_has_create) THEN 'UNEXPECTED_CREATE_PRIVILEGE_ON_PUBLIC'
    WHEN es.schema_name = 'public' THEN 'INFO_MANUAL_REVIEW'
    ELSE 'OK'
  END AS finding,
  COALESCE(ac.owner_name, '<MISSING>') AS owner_name,
  COALESCE(ac.non_owner_acl, '<MISSING>') AS non_owner_acl
FROM expected_schemas es
LEFT JOIN actual_schemas ac ON ac.schema_name = es.schema_name
ORDER BY es.schema_name;


-- ============================================================================
-- SECTION 2: ENUM VERIFICATION (`public`)
-- Classification : STRUCTURAL CATALOG CHECK ONLY
-- Expected rows  : 5 rows, all PASS (0 unexpected enums in `public`)
-- ============================================================================
WITH expected_enums AS (
  SELECT enum_name, expected_labels FROM (VALUES
    ('institution_type', 'school, college, university, polytechnic, vocational, other_educational'),
    ('institution_role', 'student, teacher, institution_admin'),
    ('verification_status', 'pending, verified, rejected'),
    ('membership_status', 'active, invited, suspended'),
    ('room_type', 'classroom, laboratory, office, auditorium, library, cafeteria, utility, restroom, other')
  ) AS v(enum_name, expected_labels)
),
actual_enums AS (
  SELECT
    t.typname::text AS enum_name,
    COALESCE(pg_catalog.string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder)::text, '') AS actual_labels
  FROM pg_catalog.pg_type t
  JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
  LEFT JOIN pg_catalog.pg_enum e ON e.enumtypid = t.oid
  WHERE n.nspname = 'public' AND t.typtype = 'e'
  GROUP BY t.typname
)
SELECT
  COALESCE(ee.enum_name, ae.enum_name) AS enum_name,
  CASE
    WHEN ee.enum_name IS NULL OR ae.enum_name IS NULL THEN 'FAIL'
    WHEN ae.actual_labels <> ee.expected_labels THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN ee.enum_name IS NULL THEN 'UNEXPECTED_ENUM_IN_PUBLIC'
    WHEN ae.enum_name IS NULL THEN 'MISSING_ENUM'
    WHEN ae.actual_labels <> ee.expected_labels THEN 'LABEL_MISMATCH'
    ELSE 'OK'
  END AS finding,
  COALESCE(ee.expected_labels, '<NONE>') AS expected_labels,
  COALESCE(ae.actual_labels, '<MISSING>') AS actual_labels
FROM expected_enums ee
FULL OUTER JOIN actual_enums ae ON ae.enum_name = ee.enum_name
ORDER BY enum_name;


-- ============================================================================
-- SECTION 3: APPLICATION TABLES & RLS FLAGS (15 TABLES)
-- Classification : STRUCTURAL CATALOG CHECK ONLY (relrowsecurity flag != runtime RLS test)
-- Expected rows  : 15 rows, all PASS (any unexpected extra public table returns FAIL)
-- ============================================================================
WITH expected_tables AS (
  SELECT tbl FROM (VALUES
    ('profiles'), ('student_progress'), ('quiz_results'), ('simulation_results'),
    ('safety_checklists'), ('assignments'), ('emergency_events'), ('institutions'),
    ('campuses'), ('institution_memberships'), ('campus_buildings'), ('building_floors'),
    ('floor_rooms'), ('evacuation_routes'), ('emergency_exits')
  ) AS v(tbl)
),
actual_tables AS (
  SELECT
    c.relname::text AS tbl,
    pg_catalog.pg_get_userbyid(c.relowner)::text AS owner_name,
    c.relrowsecurity AS rls_enabled,
    c.relforcerowsecurity AS rls_forced
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
)
SELECT
  COALESCE(et.tbl, atbl.tbl) AS table_name,
  CASE
    WHEN et.tbl IS NULL OR atbl.tbl IS NULL THEN 'FAIL'
    WHEN atbl.owner_name <> 'postgres' OR NOT atbl.rls_enabled OR atbl.rls_forced THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN et.tbl IS NULL THEN 'UNEXPECTED_EXTRA_PUBLIC_TABLE'
    WHEN atbl.tbl IS NULL THEN 'MISSING_TABLE'
    WHEN atbl.owner_name <> 'postgres' THEN 'UNEXPECTED_OWNER'
    WHEN NOT atbl.rls_enabled THEN 'RLS_DISABLED'
    WHEN atbl.rls_forced THEN 'UNEXPECTED_FORCE_RLS'
    ELSE 'OK'
  END AS finding,
  atbl.owner_name,
  atbl.rls_enabled,
  atbl.rls_forced
FROM expected_tables et
FULL OUTER JOIN actual_tables atbl ON atbl.tbl = et.tbl
ORDER BY table_name;


-- ============================================================================
-- SECTION 4A: TENANT & HIERARCHY COLUMN INVENTORY (20 COLUMNS + NEGATIVE profiles CHECK)
-- Classification : STRUCTURAL CATALOG CHECK ONLY
-- Expected rows  : 21 rows, all PASS
-- ============================================================================
WITH expected_tenant_cols AS (
  SELECT tbl, col, expected_not_null FROM (VALUES
    ('assignments', 'institution_id', false),
    ('assignments', 'campus_id', false),
    ('emergency_events', 'institution_id', false),
    ('emergency_events', 'campus_id', false),
    ('student_progress', 'institution_id', false),
    ('student_progress', 'campus_id', false),
    ('quiz_results', 'institution_id', false),
    ('quiz_results', 'campus_id', false),
    ('simulation_results', 'institution_id', false),
    ('simulation_results', 'campus_id', false),
    ('safety_checklists', 'institution_id', false),
    ('safety_checklists', 'campus_id', false),
    ('campuses', 'institution_id', true),
    ('institution_memberships', 'institution_id', true),
    ('institution_memberships', 'campus_id', false),
    ('campus_buildings', 'campus_id', true),
    ('building_floors', 'building_id', true),
    ('floor_rooms', 'floor_id', true),
    ('evacuation_routes', 'floor_id', true),
    ('emergency_exits', 'floor_id', true)
  ) AS v(tbl, col, expected_not_null)
),
actual_cols AS (
  SELECT
    c.relname::text AS tbl,
    a.attname::text AS col,
    a.attnotnull AS is_not_null,
    pg_catalog.format_type(a.atttypid, a.atttypmod)::text AS data_type
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
    AND a.attname IN ('institution_id', 'campus_id', 'building_id', 'floor_id')
)
SELECT
  COALESCE(ec.tbl, ac.tbl) || '.' || COALESCE(ec.col, ac.col) AS column_ref,
  CASE
    WHEN ec.col IS NULL OR ac.col IS NULL THEN 'FAIL'
    WHEN ac.data_type <> 'uuid' OR ac.is_not_null IS DISTINCT FROM ec.expected_not_null THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN ec.col IS NULL THEN 'UNEXPECTED_TENANT_OR_HIERARCHY_COLUMN'
    WHEN ac.col IS NULL THEN 'MISSING_COLUMN'
    WHEN ac.data_type <> 'uuid' THEN 'TYPE_MISMATCH'
    WHEN ac.is_not_null IS DISTINCT FROM ec.expected_not_null THEN 'NULLABILITY_MISMATCH'
    ELSE 'OK'
  END AS finding,
  ac.data_type,
  ac.is_not_null
FROM expected_tenant_cols ec
FULL OUTER JOIN actual_cols ac ON ac.tbl = ec.tbl AND ac.col = ec.col

UNION ALL

SELECT
  'profiles.(institution_id,campus_id) [NEGATIVE_CHECK]'::text AS column_ref,
  CASE
    WHEN COUNT(DISTINCT c.oid) = 0 THEN 'FAIL'
    WHEN COUNT(a.attname) > 0 THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN COUNT(DISTINCT c.oid) = 0 THEN 'MISSING_PROFILES_TABLE'
    WHEN COUNT(a.attname) > 0 THEN 'UNEXPECTED_TENANT_COLUMN_ON_PROFILES'
    ELSE 'ABSENT_AS_EXPECTED'
  END AS finding,
  NULL::text AS data_type,
  NULL::boolean AS is_not_null
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_catalog.pg_attribute a
  ON a.attrelid = c.oid
 AND a.attnum > 0
 AND NOT a.attisdropped
 AND a.attname IN ('institution_id', 'campus_id')
WHERE n.nspname = 'public' AND c.relname = 'profiles' AND c.relkind IN ('r', 'p')

ORDER BY column_ref;


-- ============================================================================
-- SECTION 4B: CATALOG-NATIVE FOREIGN-KEY VERIFICATION (32 EXPECTED FKs)
-- Classification : STRUCTURAL CATALOG CHECK ONLY
-- Expected rows  : 32 rows (7 baseline FKs + 25 migration FKs), all PASS
-- ============================================================================
WITH expected_fks AS (
  SELECT src_tbl, src_col, expected_not_null, ref_schema, ref_tbl, ref_col, expected_deltype FROM (VALUES
    ('profiles', 'id', true, 'auth', 'users', 'id', 'c'),
    ('student_progress', 'student_id', true, 'public', 'profiles', 'id', 'c'),
    ('student_progress', 'institution_id', false, 'public', 'institutions', 'id', 'n'),
    ('student_progress', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('quiz_results', 'student_id', true, 'public', 'profiles', 'id', 'c'),
    ('quiz_results', 'institution_id', false, 'public', 'institutions', 'id', 'n'),
    ('quiz_results', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('simulation_results', 'student_id', true, 'public', 'profiles', 'id', 'c'),
    ('simulation_results', 'institution_id', false, 'public', 'institutions', 'id', 'n'),
    ('simulation_results', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('safety_checklists', 'student_id', true, 'public', 'profiles', 'id', 'c'),
    ('safety_checklists', 'institution_id', false, 'public', 'institutions', 'id', 'n'),
    ('safety_checklists', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('assignments', 'teacher_id', true, 'public', 'profiles', 'id', 'a'),
    ('assignments', 'institution_id', false, 'public', 'institutions', 'id', 'c'),
    ('assignments', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('emergency_events', 'created_by', false, 'public', 'profiles', 'id', 'a'),
    ('emergency_events', 'institution_id', false, 'public', 'institutions', 'id', 'c'),
    ('emergency_events', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('institutions', 'created_by', false, 'auth', 'users', 'id', 'n'),
    ('campuses', 'institution_id', true, 'public', 'institutions', 'id', 'c'),
    ('campuses', 'archived_by', false, 'auth', 'users', 'id', 'n'),
    ('campuses', 'created_by', false, 'auth', 'users', 'id', 'n'),
    ('institution_memberships', 'user_id', true, 'auth', 'users', 'id', 'c'),
    ('institution_memberships', 'institution_id', true, 'public', 'institutions', 'id', 'c'),
    ('institution_memberships', 'campus_id', false, 'public', 'campuses', 'id', 'r'),
    ('institution_memberships', 'created_by', false, 'auth', 'users', 'id', 'n'),
    ('campus_buildings', 'campus_id', true, 'public', 'campuses', 'id', 'c'),
    ('building_floors', 'building_id', true, 'public', 'campus_buildings', 'id', 'c'),
    ('floor_rooms', 'floor_id', true, 'public', 'building_floors', 'id', 'c'),
    ('evacuation_routes', 'floor_id', true, 'public', 'building_floors', 'id', 'c'),
    ('emergency_exits', 'floor_id', true, 'public', 'building_floors', 'id', 'c')
  ) AS v(src_tbl, src_col, expected_not_null, ref_schema, ref_tbl, ref_col, expected_deltype)
),
actual_fks_raw AS (
  SELECT
    con.conname::text AS conname,
    c.relname::text AS src_tbl,
    pg_catalog.string_agg(a.attname::text, ', ' ORDER BY lk.ord) AS src_col,
    bool_and(a.attnotnull) AS src_not_null,
    rn.nspname::text AS ref_schema,
    rc.relname::text AS ref_tbl,
    pg_catalog.string_agg(ra.attname::text, ', ' ORDER BY fk.ord) AS ref_col,
    con.confdeltype::text AS deltype,
    con.convalidated AS is_validated
  FROM pg_catalog.pg_constraint con
  JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_catalog.pg_class rc ON rc.oid = con.confrelid
  JOIN pg_catalog.pg_namespace rn ON rn.oid = rc.relnamespace
  JOIN LATERAL pg_catalog.unnest(con.conkey) WITH ORDINALITY AS lk(attnum, ord) ON true
  JOIN pg_catalog.pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = lk.attnum AND NOT a.attisdropped
  JOIN LATERAL pg_catalog.unnest(con.confkey) WITH ORDINALITY AS fk(attnum, ord) ON fk.ord = lk.ord
  JOIN pg_catalog.pg_attribute ra ON ra.attrelid = con.confrelid AND ra.attnum = fk.attnum AND NOT ra.attisdropped
  WHERE n.nspname = 'public' AND con.contype = 'f'
  GROUP BY con.oid, con.conname, c.relname, rn.nspname, rc.relname, con.confdeltype, con.convalidated
),
actual_fks AS (
  SELECT
    r.*,
    COUNT(*) OVER (PARTITION BY r.src_tbl, r.src_col, r.ref_schema, r.ref_tbl) AS fk_group_count
  FROM actual_fks_raw r
)
SELECT
  COALESCE(ef.src_tbl, af.src_tbl) || '.' || COALESCE(ef.src_col, af.src_col) AS fk_source,
  CASE
    WHEN ef.src_tbl IS NULL OR af.src_tbl IS NULL THEN 'FAIL'
    WHEN af.fk_group_count > 1 THEN 'FAIL'
    WHEN NOT af.is_validated THEN 'FAIL'
    WHEN af.src_not_null IS DISTINCT FROM ef.expected_not_null
      OR af.ref_schema <> ef.ref_schema
      OR af.ref_tbl <> ef.ref_tbl
      OR af.ref_col <> ef.ref_col
      OR af.deltype <> ef.expected_deltype THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  af.conname,
  af.ref_schema || '.' || af.ref_tbl || '(' || af.ref_col || ')' AS actual_target,
  af.src_not_null,
  CASE af.deltype
    WHEN 'a' THEN 'NO ACTION'
    WHEN 'r' THEN 'RESTRICT'
    WHEN 'c' THEN 'CASCADE'
    WHEN 'n' THEN 'SET NULL'
    WHEN 'd' THEN 'SET DEFAULT'
    ELSE af.deltype
  END AS actual_on_delete,
  af.is_validated
FROM expected_fks ef
FULL OUTER JOIN actual_fks af
  ON af.src_tbl = ef.src_tbl
 AND af.src_col = ef.src_col
 AND af.ref_schema = ef.ref_schema
 AND af.ref_tbl = ef.ref_tbl
ORDER BY fk_source, af.conname;


-- ============================================================================
-- SECTION 5A: EXACT STANDALONE MIGRATION INDEX VERIFICATION (26 ROWS)
-- Classification : STRUCTURAL CATALOG CHECK ONLY
-- Expected rows  : 26 rows (1 row per expected standalone index; 0 baseline
--                  standalone indexes exist — all 8 baseline indexes are
--                  constraint-backed and verified in Section 5B), all PASS.
-- ============================================================================
WITH expected_migration_indexes AS (
  SELECT tbl, idx_name, expected_unique, expected_key_cols, expected_include_cols, expected_predicate_norm FROM (VALUES
    ('institutions', 'idx_institutions_country_city', false, 'country, city', '<NONE>', NULL),
    ('institutions', 'idx_institutions_verification', false, 'verification_status', '<NONE>', NULL),
    ('institutions', 'uq_pending_institution_per_creator', true, 'created_by, lower(btrim(name))', '<NONE>', '((verification_status = ''pending''::verification_status) AND (created_by IS NOT NULL))'),
    ('campuses', 'idx_campuses_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('campuses', 'idx_campuses_archived_at', false, 'archived_at', '<NONE>', NULL),
    ('institution_memberships', 'idx_inst_memberships_user', false, 'user_id', '<NONE>', NULL),
    ('institution_memberships', 'idx_inst_memberships_inst', false, 'institution_id', '<NONE>', NULL),
    ('institution_memberships', 'idx_inst_memberships_campus', false, 'campus_id', '<NONE>', NULL),
    ('institution_memberships', 'idx_inst_memberships_role', false, 'role', '<NONE>', NULL),
    ('campus_buildings', 'idx_campus_buildings_campus', false, 'campus_id', '<NONE>', NULL),
    ('building_floors', 'idx_building_floors_building', false, 'building_id', '<NONE>', NULL),
    ('floor_rooms', 'idx_floor_rooms_floor', false, 'floor_id', '<NONE>', NULL),
    ('evacuation_routes', 'idx_evacuation_routes_floor', false, 'floor_id', '<NONE>', NULL),
    ('emergency_exits', 'idx_emergency_exits_floor', false, 'floor_id', '<NONE>', NULL),
    ('assignments', 'idx_assignments_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('assignments', 'idx_assignments_campus_id', false, 'campus_id', '<NONE>', NULL),
    ('emergency_events', 'idx_emergency_events_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('emergency_events', 'idx_emergency_events_campus_id', false, 'campus_id', '<NONE>', NULL),
    ('student_progress', 'idx_student_progress_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('student_progress', 'idx_student_progress_campus_id', false, 'campus_id', '<NONE>', NULL),
    ('quiz_results', 'idx_quiz_results_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('quiz_results', 'idx_quiz_results_campus_id', false, 'campus_id', '<NONE>', NULL),
    ('simulation_results', 'idx_simulation_results_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('simulation_results', 'idx_simulation_results_campus_id', false, 'campus_id', '<NONE>', NULL),
    ('safety_checklists', 'idx_safety_checklists_institution_id', false, 'institution_id', '<NONE>', NULL),
    ('safety_checklists', 'idx_safety_checklists_campus_id', false, 'campus_id', '<NONE>', NULL)
  ) AS v(tbl, idx_name, expected_unique, expected_key_cols, expected_include_cols, expected_predicate_norm)
),
actual_standalone_indexes AS (
  SELECT
    t.relname::text AS tbl,
    ic.relname::text AS idx_name,
    tn.nspname::text AS tbl_schema,
    i.indisunique AS is_unique,
    (i.indisvalid AND i.indisready) AS is_valid_ready,
    COALESCE((
      SELECT pg_catalog.string_agg(pg_catalog.pg_get_indexdef(ic.oid, gs.pos, true), ', ' ORDER BY gs.pos)
      FROM pg_catalog.generate_series(1, i.indnkeyatts) AS gs(pos)
    ), '<NONE>') AS actual_key_cols,
    COALESCE((
      SELECT pg_catalog.string_agg(pg_catalog.pg_get_indexdef(ic.oid, gs.pos, true), ', ' ORDER BY gs.pos)
      FROM pg_catalog.generate_series(i.indnkeyatts + 1, i.indnatts) AS gs(pos)
    ), '<NONE>') AS actual_include_cols,
    pg_catalog.replace(pg_catalog.pg_get_expr(i.indpred, i.indrelid), '::public.', '::') AS actual_predicate_norm,
    pg_catalog.pg_get_indexdef(ic.oid) AS indexdef
  FROM pg_catalog.pg_index i
  JOIN pg_catalog.pg_class ic ON ic.oid = i.indexrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = ic.relnamespace
  JOIN pg_catalog.pg_class t ON t.oid = i.indrelid
  JOIN pg_catalog.pg_namespace tn ON tn.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND ic.relkind IN ('i', 'I')
    AND NOT EXISTS (
      SELECT 1
      FROM pg_catalog.pg_constraint con
      WHERE con.conindid = i.indexrelid
    )
)
SELECT
  COALESCE(ei.tbl, ai.tbl) || ' :: ' || COALESCE(ei.idx_name, ai.idx_name) AS index_ref,
  CASE
    WHEN ei.idx_name IS NULL OR ai.idx_name IS NULL THEN 'FAIL'
    WHEN ai.tbl_schema <> 'public'
      OR NOT ai.is_valid_ready
      OR ai.is_unique IS DISTINCT FROM ei.expected_unique
      OR ai.actual_key_cols IS DISTINCT FROM ei.expected_key_cols
      OR ai.actual_include_cols IS DISTINCT FROM ei.expected_include_cols
      OR (ei.expected_predicate_norm IS NULL AND ai.actual_predicate_norm IS NOT NULL)
      OR (
        ei.expected_predicate_norm IS NOT NULL
        AND COALESCE(ai.actual_predicate_norm, '') NOT IN (
          ei.expected_predicate_norm,
          '(verification_status = ''pending''::verification_status) AND (created_by IS NOT NULL)'
        )
      )
      THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN ei.idx_name IS NULL THEN 'UNEXPECTED_STANDALONE_INDEX'
    WHEN ai.idx_name IS NULL THEN 'MISSING_INDEX'
    WHEN ai.tbl_schema <> 'public' THEN 'WRONG_TABLE_SCHEMA'
    WHEN NOT ai.is_valid_ready THEN 'INVALID_OR_NOT_READY_INDEX'
    WHEN ai.is_unique IS DISTINCT FROM ei.expected_unique THEN 'UNIQUENESS_MISMATCH'
    WHEN ai.actual_key_cols IS DISTINCT FROM ei.expected_key_cols THEN 'KEY_COLUMNS_OR_EXPRESSION_MISMATCH'
    WHEN ai.actual_include_cols IS DISTINCT FROM ei.expected_include_cols THEN 'INCLUDE_COLUMNS_MISMATCH'
    WHEN ei.expected_predicate_norm IS NULL AND ai.actual_predicate_norm IS NOT NULL THEN 'UNEXPECTED_PARTIAL_PREDICATE'
    WHEN ei.expected_predicate_norm IS NOT NULL
      AND COALESCE(ai.actual_predicate_norm, '') NOT IN (
        ei.expected_predicate_norm,
        '(verification_status = ''pending''::verification_status) AND (created_by IS NOT NULL)'
      )
      THEN 'PARTIAL_PREDICATE_MISMATCH'
    ELSE 'OK'
  END AS finding,
  ai.is_unique,
  ai.actual_key_cols,
  ai.actual_include_cols,
  ai.actual_predicate_norm,
  ai.is_valid_ready,
  ai.indexdef AS actual_indexdef
FROM expected_migration_indexes ei
FULL OUTER JOIN actual_standalone_indexes ai
  ON ai.tbl = ei.tbl AND ai.idx_name = ei.idx_name
ORDER BY index_ref;


-- ============================================================================
-- SECTION 5B: EXACT PER-TABLE & PER-CONSTRAINT INDEX VERIFICATION (21 ROWS)
-- Classification : STRUCTURAL CATALOG CHECK ONLY
-- Expected rows  : 21 rows (8 baseline constraint-backed + 13 migration constraint-backed), all PASS
-- ============================================================================
WITH expected_constraint_indexes AS (
  SELECT tbl, contype, expected_conname, expected_cols FROM (VALUES
    ('profiles', 'p', NULL, 'id'),
    ('student_progress', 'p', NULL, 'id'),
    ('student_progress', 'u', NULL, 'student_id, module_name, lesson_name'),
    ('quiz_results', 'p', NULL, 'id'),
    ('simulation_results', 'p', NULL, 'id'),
    ('safety_checklists', 'p', NULL, 'id'),
    ('assignments', 'p', NULL, 'id'),
    ('emergency_events', 'p', NULL, 'id'),
    ('institutions', 'p', NULL, 'id'),
    ('campuses', 'p', NULL, 'id'),
    ('institution_memberships', 'p', NULL, 'id'),
    ('institution_memberships', 'u', 'uq_institution_member', 'user_id, institution_id, role'),
    ('campus_buildings', 'p', NULL, 'id'),
    ('building_floors', 'p', NULL, 'id'),
    ('building_floors', 'u', 'uq_building_floor', 'building_id, floor_number'),
    ('floor_rooms', 'p', NULL, 'id'),
    ('floor_rooms', 'u', 'uq_floor_room_number', 'floor_id, room_number'),
    ('evacuation_routes', 'p', NULL, 'id'),
    ('evacuation_routes', 'u', 'uq_floor_route_name', 'floor_id, route_name'),
    ('emergency_exits', 'p', NULL, 'id'),
    ('emergency_exits', 'u', 'uq_floor_exit_label', 'floor_id, exit_label')
  ) AS v(tbl, contype, expected_conname, expected_cols)
),
actual_constraint_indexes_raw AS (
  SELECT
    c.relname::text AS tbl,
    con.contype::text AS contype,
    con.conname::text AS conname,
    con.convalidated AS is_validated,
    COALESCE(pg_catalog.string_agg(a.attname::text, ', ' ORDER BY k.ord), '') AS actual_cols,
    con.conindid AS index_oid,
    i.indexrelid AS matched_index_oid,
    i.indisunique AS index_is_unique,
    i.indisvalid AS index_is_valid,
    i.indisready AS index_is_ready,
    CASE
      WHEN i.indexrelid IS NOT NULL THEN pg_catalog.pg_get_indexdef(i.indexrelid)
      ELSE '<MISSING_BACKING_INDEX>'
    END AS indexdef
  FROM pg_catalog.pg_constraint con
  JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  LEFT JOIN LATERAL pg_catalog.unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
  LEFT JOIN pg_catalog.pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum AND NOT a.attisdropped
  LEFT JOIN pg_catalog.pg_index i ON i.indexrelid = con.conindid AND i.indrelid = c.oid
  WHERE n.nspname = 'public' AND con.contype IN ('p', 'u')
  GROUP BY con.oid, c.relname, con.contype, con.conname, con.convalidated, con.conindid, i.indexrelid, i.indisunique, i.indisvalid, i.indisready
),
actual_constraint_indexes AS (
  SELECT
    r.*,
    COUNT(*) OVER (PARTITION BY r.tbl, r.contype, r.actual_cols) AS sig_count
  FROM actual_constraint_indexes_raw r
)
SELECT
  COALESCE(ec.tbl, ac.tbl)
    || ' [' || CASE COALESCE(ec.contype, ac.contype) WHEN 'p' THEN 'PRIMARY KEY' WHEN 'u' THEN 'UNIQUE' ELSE COALESCE(ec.contype, ac.contype) END || ']'
    || ' (' || COALESCE(ec.expected_cols, ac.actual_cols) || ')' AS constraint_ref,
  CASE
    WHEN ec.tbl IS NULL OR ac.tbl IS NULL THEN 'FAIL'
    WHEN ac.sig_count > 1 THEN 'FAIL'
    WHEN ec.expected_conname IS NOT NULL AND ac.conname IS DISTINCT FROM ec.expected_conname THEN 'FAIL'
    WHEN NOT ac.is_validated
      OR ac.matched_index_oid IS NULL
      OR NOT COALESCE(ac.index_is_unique, false)
      OR NOT COALESCE(ac.index_is_valid, false)
      OR NOT COALESCE(ac.index_is_ready, false)
      THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN ec.tbl IS NULL THEN 'UNEXPECTED_CONSTRAINT_INDEX'
    WHEN ac.tbl IS NULL THEN 'MISSING_CONSTRAINT_INDEX'
    WHEN ac.sig_count > 1 THEN 'DUPLICATE_CONSTRAINT_SIGNATURE'
    WHEN ec.expected_conname IS NOT NULL AND ac.conname IS DISTINCT FROM ec.expected_conname THEN 'CONSTRAINT_NAME_MISMATCH'
    WHEN NOT ac.is_validated THEN 'CONSTRAINT_NOT_VALIDATED'
    WHEN ac.matched_index_oid IS NULL THEN 'MISSING_BACKING_INDEX'
    WHEN NOT COALESCE(ac.index_is_unique, false) THEN 'NON_UNIQUE_BACKING_INDEX'
    WHEN NOT (COALESCE(ac.index_is_valid, false) AND COALESCE(ac.index_is_ready, false)) THEN 'INVALID_OR_NOT_READY_BACKING_INDEX'
    ELSE 'OK'
  END AS finding,
  ac.conname,
  ec.expected_cols,
  ac.actual_cols,
  ac.indexdef
FROM expected_constraint_indexes ec
FULL OUTER JOIN actual_constraint_indexes ac
  ON ac.tbl = ec.tbl
 AND ac.contype = ec.contype
 AND ac.actual_cols = ec.expected_cols
ORDER BY constraint_ref, ac.conname;


-- ============================================================================
-- SECTION 6: RLS POLICY VERIFICATION (38 POLICIES — STRUCTURAL CATALOG CHECK ONLY)
-- Classification : STRUCTURAL CATALOG CHECK ONLY — DOES NOT PROVE TENANT ISOLATION
--                  OR RUNTIME RLS SECURITY.
-- Expected rows  : 38 rows, all PASS (0 missing or unexpected extra policies).
-- Notes          : Uses literal pg_catalog.strpos(...) = 0 checks (no LIKE wildcards)
--                  and normalizes expected policy names to PostgreSQL's
--                  current_setting('max_identifier_length')::integer (63 bytes).
-- ============================================================================
WITH expected_policies AS (
  SELECT tbl, pol_name, expected_cmd, expected_roles_sorted, expect_using, expect_check, using_fragments, check_fragments FROM (VALUES
    ('profiles', 'Users view own profile; Institutional faculty view members', 'SELECT', 'authenticated', true, false, ARRAY['can_view_profile(id)'], NULL::text[]),
    ('profiles', 'Users update own display name only', 'UPDATE', 'authenticated', true, true, ARRAY['auth.uid() = id'], ARRAY['auth.uid() = id', 'get_auth_role()']),
    ('institutions', 'View verified institutions or member institutions', 'SELECT', 'anon, authenticated', true, false, ARRAY['verification_status = ''verified''', 'auth.role()', 'created_by = auth.uid()', 'is_platform_admin()', 'institution_memberships'], NULL::text[]),
    ('institutions', 'Platform admins insert institutions', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['is_platform_admin()']),
    ('institutions', 'Institution admin updates institution details', 'UPDATE', 'authenticated', true, true, ARRAY['is_institution_admin(id)'], ARRAY['is_institution_admin(id)']),
    ('institution_memberships', 'Users view own memberships; Admins view institution members', 'SELECT', 'authenticated', true, false, ARRAY['user_id = auth.uid()', 'is_institution_admin(institution_id)', 'is_platform_admin()'], NULL::text[]),
    ('institution_memberships', 'Institution admin provisions memberships', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()']),
    ('institution_memberships', 'Institution admin modifies memberships', 'UPDATE', 'authenticated', true, true, ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()'], ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()']),
    ('institution_memberships', 'Institution admin deletes memberships', 'DELETE', 'authenticated', true, false, ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()'], NULL::text[]),
    ('campuses', 'Members view campus infrastructure', 'SELECT', 'authenticated', true, false, ARRAY['is_campus_member(institution_id, id)'], NULL::text[]),
    ('campuses', 'Institution admins manage campuses', 'ALL', 'authenticated', true, true, ARRAY['is_institution_admin(institution_id)'], ARRAY['is_institution_admin(institution_id)']),
    ('campus_buildings', 'Members view buildings', 'SELECT', 'authenticated', true, false, ARRAY['campuses', 'is_campus_member('], NULL::text[]),
    ('campus_buildings', 'Institution admins manage buildings', 'ALL', 'authenticated', true, true, ARRAY['campuses', 'is_institution_admin('], ARRAY['campuses', 'is_institution_admin(']),
    ('building_floors', 'Members view floors', 'SELECT', 'authenticated', true, false, ARRAY['campus_buildings', 'campuses', 'is_campus_member('], NULL::text[]),
    ('building_floors', 'Institution admins manage floors', 'ALL', 'authenticated', true, true, ARRAY['campus_buildings', 'campuses', 'is_institution_admin('], ARRAY['campus_buildings', 'campuses', 'is_institution_admin(']),
    ('floor_rooms', 'Members view rooms', 'SELECT', 'authenticated', true, false, ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_campus_member('], NULL::text[]),
    ('floor_rooms', 'Institution admins manage rooms', 'ALL', 'authenticated', true, true, ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_institution_admin('], ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_institution_admin(']),
    ('evacuation_routes', 'Members view evacuation routes', 'SELECT', 'authenticated', true, false, ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_campus_member('], NULL::text[]),
    ('evacuation_routes', 'Institution admins manage evacuation routes', 'ALL', 'authenticated', true, true, ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_institution_admin('], ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_institution_admin(']),
    ('emergency_exits', 'Members view emergency exits', 'SELECT', 'authenticated', true, false, ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_campus_member('], NULL::text[]),
    ('emergency_exits', 'Institution admins manage emergency exits', 'ALL', 'authenticated', true, true, ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_institution_admin('], ARRAY['building_floors', 'campus_buildings', 'campuses', 'is_institution_admin(']),
    ('assignments', 'Institution members view cohort assignments', 'SELECT', 'authenticated', true, false, ARRAY['institution_id IS NOT NULL', 'is_campus_member(institution_id, campus_id)', 'institution_id IS NULL', 'is_platform_admin()'], NULL::text[]),
    ('assignments', 'Institution teachers insert assignments', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['teacher_id = auth.uid()', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'institution_id IS NULL', 'campus_id IS NULL', 'is_platform_admin()']),
    ('assignments', 'Teachers and admins update assignments', 'UPDATE', 'authenticated', true, true, ARRAY['teacher_id = auth.uid()', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_institution_admin(institution_id)', 'is_platform_admin()'], ARRAY['teacher_id = auth.uid()', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_institution_admin(institution_id)', 'is_platform_admin()']),
    ('assignments', 'Teachers and admins delete assignments', 'DELETE', 'authenticated', true, false, ARRAY['teacher_id = auth.uid()', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_institution_admin(institution_id)', 'is_platform_admin()'], NULL::text[]),
    ('emergency_events', 'Institution members view emergency events', 'SELECT', 'authenticated', true, false, ARRAY['is_campus_member(institution_id, campus_id)', 'status = ''simulated''', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()', 'institution_id IS NULL'], NULL::text[]),
    ('emergency_events', 'Institution teachers trigger emergency events', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['created_by = auth.uid()', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'institution_id IS NULL', 'campus_id IS NULL', 'is_platform_admin()']),
    ('emergency_events', 'Institution faculty and admins update emergency events', 'UPDATE', 'authenticated', true, true, ARRAY['is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()'], ARRAY['is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()']),
    ('student_progress', 'Students view own progress; Teachers view institutional progress', 'SELECT', 'authenticated', true, false, ARRAY['auth.uid() = student_id', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()'], NULL::text[]),
    ('student_progress', 'Students insert own progress', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['auth.uid() = student_id', 'can_submit_student_record(institution_id, campus_id)']),
    ('student_progress', 'Students update own progress', 'UPDATE', 'authenticated', true, true, ARRAY['auth.uid() = student_id'], ARRAY['auth.uid() = student_id', 'can_submit_student_record(institution_id, campus_id)']),
    ('quiz_results', 'Students view own quizzes; Teachers view institutional quizzes', 'SELECT', 'authenticated', true, false, ARRAY['auth.uid() = student_id', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()'], NULL::text[]),
    ('quiz_results', 'Students insert own quiz results', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['auth.uid() = student_id', 'can_submit_student_record(institution_id, campus_id)']),
    ('simulation_results', 'Students view own simulations; Teachers view institutional simulations', 'SELECT', 'authenticated', true, false, ARRAY['auth.uid() = student_id', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()'], NULL::text[]),
    ('simulation_results', 'Students insert own simulation results', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['auth.uid() = student_id', 'can_submit_student_record(institution_id, campus_id)']),
    ('safety_checklists', 'Students view own checklists; Teachers view institutional checklists', 'SELECT', 'authenticated', true, false, ARRAY['auth.uid() = student_id', 'is_campus_teacher_or_admin(institution_id, campus_id)', 'is_platform_admin()'], NULL::text[]),
    ('safety_checklists', 'Students insert own checklist', 'INSERT', 'authenticated', false, true, NULL::text[], ARRAY['auth.uid() = student_id', 'can_submit_student_record(institution_id, campus_id)']),
    ('safety_checklists', 'Students update own checklist', 'UPDATE', 'authenticated', true, true, ARRAY['auth.uid() = student_id'], ARRAY['auth.uid() = student_id', 'can_submit_student_record(institution_id, campus_id)'])
  ) AS v(tbl, pol_name, expected_cmd, expected_roles_sorted, expect_using, expect_check, using_fragments, check_fragments)
),
expected_policies_normalized AS (
  SELECT
    ep.*,
    pg_catalog.left(
      ep.pol_name,
      pg_catalog.current_setting('max_identifier_length')::integer
    )::pg_catalog.name::text AS expected_catalog_pol_name
  FROM expected_policies ep
),
actual_policies AS (
  SELECT
    c.relname::text AS tbl,
    pol.polname::text AS pol_name,
    CASE pol.polcmd
      WHEN 'r' THEN 'SELECT'
      WHEN 'a' THEN 'INSERT'
      WHEN 'w' THEN 'UPDATE'
      WHEN 'd' THEN 'DELETE'
      WHEN '*' THEN 'ALL'
      ELSE pol.polcmd::text
    END AS actual_cmd,
    pg_catalog.array_to_string(ARRAY(
      SELECT
        CASE
          WHEN u.role_oid = 0::oid THEN 'PUBLIC'
          ELSE COALESCE(r.rolname::text, '<UNKNOWN_ROLE_' || u.role_oid::text || '>')
        END AS role_name
      FROM pg_catalog.unnest(pol.polroles) AS u(role_oid)
      LEFT JOIN pg_catalog.pg_roles r ON r.oid = u.role_oid
      ORDER BY role_name
    ), ', ')::text AS actual_roles_sorted,
    pol.polpermissive AS is_permissive,
    pg_catalog.pg_get_expr(pol.polqual, pol.polrelid)::text AS using_expr,
    pg_catalog.pg_get_expr(pol.polwithcheck, pol.polrelid)::text AS check_expr
  FROM pg_catalog.pg_policy pol
  JOIN pg_catalog.pg_class c ON c.oid = pol.polrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
)
SELECT
  COALESCE(ep.tbl, ap.tbl) || ' :: ' || COALESCE(ep.expected_catalog_pol_name, ap.pol_name) AS policy_ref,
  'STRUCTURAL_CATALOG_CHECK_ONLY'::text AS verification_scope,
  CASE
    WHEN ep.expected_catalog_pol_name IS NULL OR ap.pol_name IS NULL THEN 'FAIL'
    WHEN ap.actual_cmd <> ep.expected_cmd
      OR ap.actual_roles_sorted <> ep.expected_roles_sorted
      OR NOT ap.is_permissive
      OR (ep.expect_using AND (
        ap.using_expr IS NULL
        OR EXISTS (
          SELECT 1
          FROM pg_catalog.unnest(COALESCE(ep.using_fragments, ARRAY[]::text[])) AS uf(frag)
          WHERE pg_catalog.strpos(ap.using_expr, uf.frag) = 0
        )
      ))
      OR (NOT ep.expect_using AND ap.using_expr IS NOT NULL)
      OR (ep.expect_check AND (
        ap.check_expr IS NULL
        OR EXISTS (
          SELECT 1
          FROM pg_catalog.unnest(COALESCE(ep.check_fragments, ARRAY[]::text[])) AS cf(frag)
          WHERE pg_catalog.strpos(ap.check_expr, cf.frag) = 0
        )
      ))
      OR (NOT ep.expect_check AND ap.check_expr IS NOT NULL)
      THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  ap.actual_cmd,
  ap.actual_roles_sorted,
  ap.is_permissive,
  ap.using_expr,
  ap.check_expr
FROM expected_policies_normalized ep
FULL OUTER JOIN actual_policies ap ON ap.tbl = ep.tbl AND ap.pol_name = ep.expected_catalog_pol_name AND ap.actual_cmd = ep.expected_cmd
ORDER BY policy_ref;


-- ============================================================================
-- SECTION 7A: TABLE PRIVILEGE VERIFICATION ACROSS ALL 15 TABLES
-- Classification : STRUCTURAL CATALOG CHECK ONLY
-- Expected rows  : 15 rows, all PASS (0 unexpected public tables)
-- Notes          : Inspects direct PUBLIC ACL grants via grantee = 0::oid, plus
--                  explicit and effective privileges for anon, authenticated,
--                  and service_role (PG 17 8-privilege ALL set including MAINTAIN).
-- ============================================================================
WITH expected_table_acls AS (
  SELECT tbl, expected_auth_privs, expected_anon_privs FROM (VALUES
    ('profiles', 'SELECT, UPDATE', '<NONE>'),
    ('student_progress', 'INSERT, SELECT, UPDATE', '<NONE>'),
    ('quiz_results', 'INSERT, SELECT', '<NONE>'),
    ('simulation_results', 'INSERT, SELECT', '<NONE>'),
    ('safety_checklists', 'INSERT, SELECT, UPDATE', '<NONE>'),
    ('emergency_events', 'INSERT, SELECT, UPDATE', '<NONE>'),
    ('institutions', 'INSERT, SELECT, UPDATE', 'SELECT'),
    ('assignments', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('campuses', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('institution_memberships', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('campus_buildings', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('building_floors', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('floor_rooms', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('evacuation_routes', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>'),
    ('emergency_exits', 'DELETE, INSERT, SELECT, UPDATE', '<NONE>')
  ) AS v(tbl, expected_auth_privs, expected_anon_privs)
),
actual_table_acls AS (
  SELECT
    c.relname::text AS tbl,
    c.oid AS relid,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) a
      JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
      WHERE r.rolname = 'authenticated'
    ), '<NONE>') AS auth_privs,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) a
      JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
      WHERE r.rolname = 'anon'
    ), '<NONE>') AS anon_privs,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) a
      WHERE a.grantee = 0::oid
    ), '<NONE>') AS public_privs,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) a
      JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
      WHERE r.rolname = 'service_role'
    ), '<NONE>') AS service_role_privs
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
)
SELECT
  COALESCE(ea.tbl, aa.tbl) AS table_name,
  CASE
    WHEN ea.tbl IS NULL OR aa.relid IS NULL THEN 'FAIL'
    WHEN aa.auth_privs <> ea.expected_auth_privs
      OR aa.anon_privs <> ea.expected_anon_privs
      OR aa.public_privs <> '<NONE>'
      OR aa.service_role_privs <> 'DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE'
      OR NOT pg_catalog.has_table_privilege('authenticated', aa.relid, 'SELECT')
      OR (ea.expected_auth_privs LIKE '%INSERT%' AND NOT pg_catalog.has_table_privilege('authenticated', aa.relid, 'INSERT'))
      OR (ea.expected_auth_privs NOT LIKE '%INSERT%' AND pg_catalog.has_table_privilege('authenticated', aa.relid, 'INSERT'))
      OR (ea.expected_auth_privs LIKE '%UPDATE%' AND NOT pg_catalog.has_table_privilege('authenticated', aa.relid, 'UPDATE'))
      OR (ea.expected_auth_privs NOT LIKE '%UPDATE%' AND pg_catalog.has_table_privilege('authenticated', aa.relid, 'UPDATE'))
      OR (ea.expected_auth_privs LIKE '%DELETE%' AND NOT pg_catalog.has_table_privilege('authenticated', aa.relid, 'DELETE'))
      OR (ea.expected_auth_privs NOT LIKE '%DELETE%' AND pg_catalog.has_table_privilege('authenticated', aa.relid, 'DELETE'))
      OR pg_catalog.has_table_privilege('authenticated', aa.relid, 'TRUNCATE')
      OR pg_catalog.has_table_privilege('authenticated', aa.relid, 'MAINTAIN')
      OR pg_catalog.has_table_privilege('authenticated', aa.relid, 'TRIGGER')
      OR pg_catalog.has_table_privilege('authenticated', aa.relid, 'REFERENCES')
      OR (ea.expected_anon_privs = 'SELECT' AND NOT pg_catalog.has_table_privilege('anon', aa.relid, 'SELECT'))
      OR (ea.expected_anon_privs = '<NONE>' AND pg_catalog.has_table_privilege('anon', aa.relid, 'SELECT'))
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'INSERT')
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'UPDATE')
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'DELETE')
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'TRUNCATE')
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'MAINTAIN')
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'TRIGGER')
      OR pg_catalog.has_table_privilege('anon', aa.relid, 'REFERENCES')
      OR NOT (
        pg_catalog.has_table_privilege('service_role', aa.relid, 'SELECT')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'INSERT')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'UPDATE')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'DELETE')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'TRUNCATE')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'REFERENCES')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'TRIGGER')
        AND pg_catalog.has_table_privilege('service_role', aa.relid, 'MAINTAIN')
      )
      THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  aa.auth_privs,
  aa.anon_privs,
  aa.public_privs,
  aa.service_role_privs,
  (
    aa.relid IS NOT NULL
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'SELECT')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'INSERT')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'UPDATE')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'DELETE')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'TRUNCATE')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'REFERENCES')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'TRIGGER')
    AND pg_catalog.has_table_privilege('service_role', aa.relid, 'MAINTAIN')
  ) AS service_role_effective_all
FROM expected_table_acls ea
FULL OUTER JOIN actual_table_acls aa ON aa.tbl = ea.tbl
ORDER BY table_name;


-- ============================================================================
-- SECTION 7B: SEQUENCE ACL VERIFICATION (`public` SEQUENCES)
-- Classification : STRUCTURAL CHECK (`0_sequences_present` = PASS) / MANUAL REVIEW (any custom sequence)
-- Expected rows  : 1 sentinel row (`0_sequences_present` = PASS) when 0 sequences exist;
--                  otherwise 1 row per sequence (`FAIL` if PUBLIC/anon holds privileges, else `REVIEW`).
-- ============================================================================
WITH public_sequences AS (
  SELECT
    c.relname::text AS seq_name,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(c.relacl) a
      WHERE a.grantee = 0::oid
    ), '<NONE>') AS public_explicit,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(c.relacl) a
      JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
      WHERE r.rolname = 'anon'
    ), '<NONE>') AS anon_explicit,
    COALESCE(NULLIF(pg_catalog.array_to_string(ARRAY_REMOVE(ARRAY[
      CASE WHEN pg_catalog.has_sequence_privilege('anon', c.oid, 'USAGE') THEN 'USAGE' END,
      CASE WHEN pg_catalog.has_sequence_privilege('anon', c.oid, 'SELECT') THEN 'SELECT' END,
      CASE WHEN pg_catalog.has_sequence_privilege('anon', c.oid, 'UPDATE') THEN 'UPDATE' END
    ], NULL), ', '), ''), '<NONE>') AS anon_effective,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(c.relacl) a
      JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
      WHERE r.rolname = 'authenticated'
    ), '<NONE>') AS authenticated_explicit,
    COALESCE(NULLIF(pg_catalog.array_to_string(ARRAY_REMOVE(ARRAY[
      CASE WHEN pg_catalog.has_sequence_privilege('authenticated', c.oid, 'USAGE') THEN 'USAGE' END,
      CASE WHEN pg_catalog.has_sequence_privilege('authenticated', c.oid, 'SELECT') THEN 'SELECT' END,
      CASE WHEN pg_catalog.has_sequence_privilege('authenticated', c.oid, 'UPDATE') THEN 'UPDATE' END
    ], NULL), ', '), ''), '<NONE>') AS authenticated_effective,
    COALESCE((
      SELECT pg_catalog.string_agg(a.privilege_type::text, ', ' ORDER BY a.privilege_type::text)
      FROM pg_catalog.aclexplode(c.relacl) a
      JOIN pg_catalog.pg_roles r ON r.oid = a.grantee
      WHERE r.rolname = 'service_role'
    ), '<NONE>') AS service_role_explicit,
    COALESCE(NULLIF(pg_catalog.array_to_string(ARRAY_REMOVE(ARRAY[
      CASE WHEN pg_catalog.has_sequence_privilege('service_role', c.oid, 'USAGE') THEN 'USAGE' END,
      CASE WHEN pg_catalog.has_sequence_privilege('service_role', c.oid, 'SELECT') THEN 'SELECT' END,
      CASE WHEN pg_catalog.has_sequence_privilege('service_role', c.oid, 'UPDATE') THEN 'UPDATE' END
    ], NULL), ', '), ''), '<NONE>') AS service_role_effective
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'S'
)
SELECT
  ps.seq_name AS sequence_name,
  CASE
    WHEN ps.public_explicit <> '<NONE>'
      OR ps.anon_explicit <> '<NONE>'
      OR ps.anon_effective <> '<NONE>'
      THEN 'FAIL'
    ELSE 'REVIEW'
  END AS result_status,
  CASE
    WHEN ps.public_explicit <> '<NONE>'
      OR ps.anon_explicit <> '<NONE>'
      OR ps.anon_effective <> '<NONE>'
      THEN 'PUBLIC_OR_ANON_SEQUENCE_PRIVILEGE_LEAK'
    ELSE 'UNEXPECTED_PUBLIC_SEQUENCE'
  END AS finding,
  ps.public_explicit,
  ps.anon_explicit,
  ps.anon_effective,
  ps.authenticated_explicit,
  ps.authenticated_effective,
  ps.service_role_explicit,
  ps.service_role_effective
FROM public_sequences ps

UNION ALL

SELECT
  '0_sequences_present'::text AS sequence_name,
  'PASS'::text AS result_status,
  'NO_SEQUENCES_IN_PUBLIC_AS_EXPECTED'::text AS finding,
  '<NONE>'::text AS public_explicit,
  '<NONE>'::text AS anon_explicit,
  '<NONE>'::text AS anon_effective,
  '<NONE>'::text AS authenticated_explicit,
  '<NONE>'::text AS authenticated_effective,
  '<NONE>'::text AS service_role_explicit,
  '<NONE>'::text AS service_role_effective
WHERE NOT EXISTS (SELECT 1 FROM public_sequences)

ORDER BY sequence_name;


-- ============================================================================
-- SECTION 8: FUNCTION SIGNATURES, EMPTY search_path, OVERLOADS & EXECUTE ACLs (23 FUNCTIONS)
-- Classification : STRUCTURAL CATALOG CHECK ONLY (`REVIEW` if unrelated extra `public` fn)
-- Expected rows  : 23 rows, all PASS (overload_count = 1; direct PUBLIC EXECUTE = false)
-- Notes          : Uses literal pg_catalog.strpos(cfg, 'search_path=') = 1 and checks
--                  cfg IN ('search_path=""', 'search_path=') for PG 17 empty search_path.
-- ============================================================================
WITH expected_functions AS (
  SELECT schema_name, fn_name, expected_args, expected_secdef, expected_acl, expect_auth_exec, expect_svc_exec FROM (VALUES
    ('readysphere_private', 'is_service_role', '', false, '<OWNER_ONLY>', false, false),
    ('readysphere_private', 'is_trusted_db_admin', '', false, '<OWNER_ONLY>', false, false),
    ('readysphere_private', 'can_administer_protected_fields', '', false, '<OWNER_ONLY>', false, false),
    ('public', 'get_auth_role', '', true, 'authenticated, service_role', true, true),
    ('public', 'is_teacher_or_admin', '', true, 'authenticated, service_role', true, true),
    ('public', 'is_platform_admin', '', true, 'authenticated, service_role', true, true),
    ('public', 'is_institution_member', 'pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'is_institution_teacher_or_admin', 'pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'is_institution_admin', 'pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'is_campus_member', 'pg_catalog.uuid, pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'is_campus_teacher_or_admin', 'pg_catalog.uuid, pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'can_submit_student_record', 'pg_catalog.uuid, pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'can_view_profile', 'pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('public', 'register_institution', 'pg_catalog.text, public.institution_type, pg_catalog.text, pg_catalog.text, pg_catalog.text, pg_catalog.text, pg_catalog.text', true, 'authenticated', true, false),
    ('public', 'handle_new_user', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_profile_immutability', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_institution_verification_immutability', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_membership_integrity', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_student_record_immutability', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_assignment_immutability', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_emergency_event_immutability', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_campus_immutability', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_campus_hierarchy_integrity', '', true, '<OWNER_ONLY>', false, false)
  ) AS v(schema_name, fn_name, expected_args, expected_secdef, expected_acl, expect_auth_exec, expect_svc_exec)
),
actual_functions AS (
  SELECT
    p.oid,
    n.nspname::text AS schema_name,
    p.proname::text AS fn_name,
    COALESCE((
      SELECT pg_catalog.string_agg(tn.nspname::text || '.' || tt.typname::text, ', ' ORDER BY u.ord)
      FROM pg_catalog.unnest(p.proargtypes) WITH ORDINALITY AS u(type_oid, ord)
      JOIN pg_catalog.pg_type tt ON tt.oid = u.type_oid
      JOIN pg_catalog.pg_namespace tn ON tn.oid = tt.typnamespace
    ), '') AS arg_types,
    pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_args,
    COUNT(*) OVER (PARTITION BY n.nspname, p.proname) AS overload_count,
    p.prosecdef AS actual_secdef,
    p.proconfig::text AS raw_proconfig,
    (
      SELECT
        COUNT(*) FILTER (WHERE pg_catalog.strpos(cfg, 'search_path=') = 1) = 1
        AND COALESCE(
          bool_and(cfg IN ('search_path=""', 'search_path=')) FILTER (WHERE pg_catalog.strpos(cfg, 'search_path=') = 1),
          false
        )
      FROM pg_catalog.unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS cfg
    ) AS has_empty_search_path,
    EXISTS (
      SELECT 1
      FROM pg_catalog.aclexplode(COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
      WHERE a.grantee = 0::oid AND a.privilege_type = 'EXECUTE'
    ) AS has_direct_public_execute,
    COALESCE((
      SELECT pg_catalog.string_agg(
        CASE WHEN a.grantee = 0::oid THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END,
        ', ' ORDER BY CASE WHEN a.grantee = 0::oid THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(a.grantee)::text END
      )
      FROM pg_catalog.aclexplode(COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
      WHERE a.grantee <> p.proowner AND a.privilege_type = 'EXECUTE'
    ), '<OWNER_ONLY>') AS non_owner_execute_acl
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'readysphere_private') AND p.prokind = 'f'
)
SELECT
  COALESCE(ef.schema_name, af.schema_name) || '.' || COALESCE(ef.fn_name, af.fn_name)
    || '(' || COALESCE(af.identity_args, ef.expected_args) || ')' AS function_signature,
  CASE
    WHEN ef.fn_name IS NULL AND af.schema_name = 'readysphere_private' THEN 'FAIL'
    WHEN ef.fn_name IS NULL AND af.fn_name IN (SELECT fn_name FROM expected_functions) THEN 'FAIL'
    WHEN ef.fn_name IS NULL THEN 'REVIEW'
    WHEN af.oid IS NULL THEN 'FAIL'
    WHEN af.overload_count > 1 THEN 'FAIL'
    WHEN af.actual_secdef IS DISTINCT FROM ef.expected_secdef THEN 'FAIL'
    WHEN NOT af.has_empty_search_path THEN 'FAIL'
    WHEN af.has_direct_public_execute THEN 'FAIL'
    WHEN af.non_owner_execute_acl <> ef.expected_acl THEN 'FAIL'
    WHEN pg_catalog.has_function_privilege('anon', af.oid, 'EXECUTE') THEN 'FAIL'
    WHEN pg_catalog.has_function_privilege('authenticated', af.oid, 'EXECUTE') IS DISTINCT FROM ef.expect_auth_exec THEN 'FAIL'
    WHEN pg_catalog.has_function_privilege('service_role', af.oid, 'EXECUTE') IS DISTINCT FROM ef.expect_svc_exec THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  COALESCE(af.overload_count, 0) AS overload_count,
  af.actual_secdef,
  af.raw_proconfig,
  af.non_owner_execute_acl
FROM expected_functions ef
FULL OUTER JOIN actual_functions af
  ON af.schema_name = ef.schema_name AND af.fn_name = ef.fn_name AND af.arg_types = ef.expected_args
ORDER BY function_signature;


-- ============================================================================
-- SECTION 9: COMPLETE TRIGGER VERIFICATION (16 TRIGGERS)
-- Classification : STRUCTURAL CATALOG CHECK ONLY (runtime trigger firing tested separately)
-- Expected rows  : 16 rows (1 on auth.users + 15 on public tables), all PASS
-- ============================================================================
WITH expected_triggers AS (
  SELECT schema_name, tbl, trg_name, expected_timing, expected_event_mask, expected_fn FROM (VALUES
    ('auth', 'users', 'on_auth_user_created', 'AFTER', 4, 'public.handle_new_user'),
    ('public', 'profiles', 'trg_enforce_profile_immutability', 'BEFORE', 28, 'public.enforce_profile_immutability'),
    ('public', 'institutions', 'trg_enforce_institution_verification', 'BEFORE', 28, 'public.enforce_institution_verification_immutability'),
    ('public', 'institution_memberships', 'trg_enforce_membership_integrity', 'BEFORE', 28, 'public.enforce_membership_integrity'),
    ('public', 'student_progress', 'trg_enforce_student_progress_immutability', 'BEFORE', 28, 'public.enforce_student_record_immutability'),
    ('public', 'safety_checklists', 'trg_enforce_safety_checklists_immutability', 'BEFORE', 28, 'public.enforce_student_record_immutability'),
    ('public', 'quiz_results', 'trg_enforce_quiz_results_immutability', 'BEFORE', 28, 'public.enforce_student_record_immutability'),
    ('public', 'simulation_results', 'trg_enforce_simulation_results_immutability', 'BEFORE', 28, 'public.enforce_student_record_immutability'),
    ('public', 'assignments', 'trg_enforce_assignment_immutability', 'BEFORE', 28, 'public.enforce_assignment_immutability'),
    ('public', 'emergency_events', 'trg_enforce_emergency_event_immutability', 'BEFORE', 28, 'public.enforce_emergency_event_immutability'),
    ('public', 'campuses', 'trg_enforce_campuses_immutability', 'BEFORE', 28, 'public.enforce_campus_immutability'),
    ('public', 'campus_buildings', 'trg_enforce_campus_buildings_immutability', 'BEFORE', 28, 'public.enforce_campus_hierarchy_integrity'),
    ('public', 'building_floors', 'trg_enforce_building_floors_immutability', 'BEFORE', 28, 'public.enforce_campus_hierarchy_integrity'),
    ('public', 'floor_rooms', 'trg_enforce_floor_rooms_immutability', 'BEFORE', 28, 'public.enforce_campus_hierarchy_integrity'),
    ('public', 'evacuation_routes', 'trg_enforce_evacuation_routes_immutability', 'BEFORE', 28, 'public.enforce_campus_hierarchy_integrity'),
    ('public', 'emergency_exits', 'trg_enforce_emergency_exits_immutability', 'BEFORE', 28, 'public.enforce_campus_hierarchy_integrity')
  ) AS v(schema_name, tbl, trg_name, expected_timing, expected_event_mask, expected_fn)
),
actual_triggers AS (
  SELECT
    n.nspname::text AS schema_name,
    c.relname::text AS tbl,
    t.tgname::text AS trg_name,
    t.tgenabled::text AS enabled_state,
    CASE WHEN (t.tgtype & 2) <> 0 THEN 'BEFORE' WHEN (t.tgtype & 64) <> 0 THEN 'INSTEAD OF' ELSE 'AFTER' END AS actual_timing,
    (t.tgtype & 60) AS actual_event_mask,
    ((t.tgtype & 1) <> 0) AS is_row_level,
    (t.tgconstraint = 0::oid AND t.tgqual IS NULL AND NOT t.tgdeferrable AND NOT t.tginitdeferred) AS is_ordinary_unconditional,
    pn.nspname::text || '.' || p.proname::text AS actual_fn,
    p.pronargs AS fn_nargs,
    pg_catalog.pg_get_triggerdef(t.oid, true) AS trigger_def
  FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
  JOIN pg_catalog.pg_namespace pn ON pn.oid = p.pronamespace
  WHERE NOT t.tgisinternal
    AND ((n.nspname = 'auth' AND c.relname = 'users') OR n.nspname = 'public')
)
SELECT
  COALESCE(et.schema_name, atrg.schema_name) || '.' || COALESCE(et.tbl, atrg.tbl)
    || ' :: ' || COALESCE(et.trg_name, atrg.trg_name) AS trigger_ref,
  CASE
    WHEN et.trg_name IS NULL OR atrg.trg_name IS NULL THEN 'FAIL'
    WHEN atrg.enabled_state <> 'O'
      OR atrg.actual_timing <> et.expected_timing
      OR atrg.actual_event_mask <> et.expected_event_mask
      OR NOT atrg.is_row_level
      OR NOT atrg.is_ordinary_unconditional
      OR atrg.actual_fn <> et.expected_fn
      OR atrg.fn_nargs <> 0 THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  atrg.enabled_state,
  atrg.actual_fn,
  atrg.trigger_def
FROM expected_triggers et
FULL OUTER JOIN actual_triggers atrg
  ON atrg.schema_name = et.schema_name AND atrg.tbl = et.tbl AND atrg.trg_name = et.trg_name
ORDER BY trigger_ref;


-- ============================================================================
-- SECTION 10: HELPER SIGNATURES & STATIC DEFINITION CONTRACT INSPECTION (7 HELPERS)
-- Classification : STATIC DEFINITION INSPECTION ONLY — NOT PROOF OF RUNTIME AUTHORIZATION
-- Expected rows  : 7 rows, all PASS (overload_count = 1, finding = 'OK')
-- Notes          : Replaces LIKE/ILIKE with literal strpos/lower and bounds the
--                  p_campus_id IS NULL check inside its EXISTS (...) subquery.
-- ============================================================================
WITH expected_helpers AS (
  SELECT fn_name, expected_args, contract_summary FROM (VALUES
    ('can_submit_student_record', 'pg_catalog.uuid, pg_catalog.uuid', 'verified-inst + strict (NULL,NULL) guard + archived_at IS NULL conjunction before admin OR'),
    ('is_campus_member', 'pg_catalog.uuid, pg_catalog.uuid', 'verified-inst + strict p_campus_id IS NULL + archival-agnostic read helper'),
    ('is_campus_teacher_or_admin', 'pg_catalog.uuid, pg_catalog.uuid', 'verified-inst + strict p_campus_id IS NULL + archival-agnostic faculty helper'),
    ('is_institution_member', 'pg_catalog.uuid', 'verified-inst requirement (no archived_at restriction)'),
    ('is_institution_teacher_or_admin', 'pg_catalog.uuid', 'verified-inst requirement (no archived_at restriction)'),
    ('is_institution_admin', 'pg_catalog.uuid', 'verified-inst requirement (no archived_at restriction)'),
    ('can_view_profile', 'pg_catalog.uuid', 'verified-inst requirement (no archived_at restriction)')
  ) AS v(fn_name, expected_args, contract_summary)
),
actual_helpers AS (
  SELECT
    p.proname::text AS fn_name,
    COALESCE((
      SELECT pg_catalog.string_agg(tn.nspname::text || '.' || tt.typname::text, ', ' ORDER BY u.ord)
      FROM pg_catalog.unnest(p.proargtypes) WITH ORDINALITY AS u(type_oid, ord)
      JOIN pg_catalog.pg_type tt ON tt.oid = u.type_oid
      JOIN pg_catalog.pg_namespace tn ON tn.oid = tt.typnamespace
    ), '') AS arg_types,
    pg_catalog.pg_get_function_identity_arguments(p.oid) AS identity_args,
    pg_catalog.pg_get_functiondef(p.oid) AS def
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.prokind = 'f'
),
function_name_summary AS (
  SELECT
    ah.fn_name,
    COUNT(*) AS total_overloads_for_name,
    pg_catalog.string_agg(
      ah.fn_name || '(' || ah.identity_args || ') [' || CASE WHEN ah.arg_types = '' THEN '<NO_ARGS>' ELSE ah.arg_types END || ']',
      '; ' ORDER BY ah.arg_types, ah.identity_args
    ) AS observed_signatures
  FROM actual_helpers ah
  GROUP BY ah.fn_name
)
SELECT
  eh.fn_name AS function_name,
  'STATIC_DEFINITION_INSPECTION_ONLY'::text AS verification_scope,
  CASE
    WHEN ah.def IS NULL THEN 'FAIL'
    WHEN COALESCE(fns.total_overloads_for_name, 0) <> 1 THEN 'FAIL'
    WHEN pg_catalog.strpos(ah.def, 'verification_status = ''verified''::public.verification_status') = 0 THEN 'FAIL'
    WHEN eh.fn_name = 'can_submit_student_record' AND NOT (
      ah.def ~ 'p_institution_id IS NULL\s+AND p_campus_id IS NULL\s+AND\s*\(\s*public\.is_platform_admin\(\)\s+OR NOT EXISTS\s*\(\s*SELECT 1 FROM public\.institution_memberships m\s+WHERE m\.user_id = auth\.uid\(\)\s*\)\s*\)'
      AND ah.def ~ 'p_campus_id IS NOT NULL\s+AND EXISTS\s*\(\s*SELECT 1 FROM public\.campuses c\s+WHERE c\.id = p_campus_id\s+AND c\.institution_id = p_institution_id\s+AND c\.archived_at IS NULL\s*\)\s+AND\s*\(\s*public\.is_platform_admin\(\)\s+OR\s*\('
      AND pg_catalog.strpos(
            pg_catalog.substr(ah.def, pg_catalog.strpos(ah.def, 'p_campus_id IS NOT NULL')),
            'public.is_institution_admin(p_institution_id)'
          ) > pg_catalog.strpos(
            pg_catalog.substr(ah.def, pg_catalog.strpos(ah.def, 'p_campus_id IS NOT NULL')),
            'c.archived_at IS NULL'
          )
    ) THEN 'FAIL'
    WHEN eh.fn_name IN ('is_campus_member', 'is_campus_teacher_or_admin') AND NOT (
      ah.def ~ 'p_campus_id IS NULL\s+AND EXISTS\s*\(\s*SELECT 1 FROM public\.institution_memberships m\s+WHERE m\.user_id = auth\.uid\(\)(?:[^()]|\(''teacher'',\s*''institution_admin''\))*AND m\.campus_id IS NULL\s*\)'
      AND ah.def ~ 'p_campus_id IS NOT NULL\s+AND EXISTS\s*\(\s*SELECT 1 FROM public\.campuses c\s+WHERE c\.id = p_campus_id AND c\.institution_id = p_institution_id\s*\)'
      AND pg_catalog.strpos(pg_catalog.lower(ah.def), 'archived_at') = 0
    ) THEN 'FAIL'
    WHEN eh.fn_name IN ('is_institution_member', 'is_institution_teacher_or_admin', 'is_institution_admin', 'can_view_profile')
      AND pg_catalog.strpos(pg_catalog.lower(ah.def), 'archived_at') > 0 THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN ah.def IS NULL AND COALESCE(fns.total_overloads_for_name, 0) = 0 THEN 'MISSING_FUNCTION'
    WHEN ah.def IS NULL AND fns.total_overloads_for_name = 1 THEN 'INCORRECT_ARGUMENT_SIGNATURE'
    WHEN ah.def IS NULL AND fns.total_overloads_for_name > 1 THEN 'MISSING_EXPECTED_SIGNATURE_WITH_UNEXPECTED_OVERLOADS'
    WHEN fns.total_overloads_for_name > 1 THEN 'UNEXPECTED_OVERLOAD'
    WHEN pg_catalog.strpos(ah.def, 'verification_status = ''verified''::public.verification_status') = 0 THEN 'MISSING_VERIFIED_INSTITUTION_CHECK'
    WHEN eh.fn_name = 'can_submit_student_record'
      AND NOT (ah.def ~ 'p_institution_id IS NULL\s+AND p_campus_id IS NULL\s+AND\s*\(\s*public\.is_platform_admin\(\)\s+OR NOT EXISTS\s*\(\s*SELECT 1 FROM public\.institution_memberships m\s+WHERE m\.user_id = auth\.uid\(\)\s*\)\s*\)')
      THEN 'MISSING_STRICT_TENANTLESS_GUARD'
    WHEN eh.fn_name = 'can_submit_student_record'
      AND NOT (
        ah.def ~ 'p_campus_id IS NOT NULL\s+AND EXISTS\s*\(\s*SELECT 1 FROM public\.campuses c\s+WHERE c\.id = p_campus_id\s+AND c\.institution_id = p_institution_id\s+AND c\.archived_at IS NULL\s*\)\s+AND\s*\(\s*public\.is_platform_admin\(\)\s+OR\s*\('
        AND pg_catalog.strpos(
              pg_catalog.substr(ah.def, pg_catalog.strpos(ah.def, 'p_campus_id IS NOT NULL')),
              'public.is_institution_admin(p_institution_id)'
            ) > pg_catalog.strpos(
              pg_catalog.substr(ah.def, pg_catalog.strpos(ah.def, 'p_campus_id IS NOT NULL')),
              'c.archived_at IS NULL'
            )
      )
      THEN 'MISSING_OR_MISORDERED_ARCHIVED_CAMPUS_CHECK'
    WHEN eh.fn_name IN ('is_campus_member', 'is_campus_teacher_or_admin') THEN
      CASE
        WHEN NOT (
          ah.def ~ 'p_campus_id IS NULL\s+AND EXISTS\s*\(\s*SELECT 1 FROM public\.institution_memberships m\s+WHERE m\.user_id = auth\.uid\(\)(?:[^()]|\(''teacher'',\s*''institution_admin''\))*AND m\.campus_id IS NULL\s*\)'
          AND ah.def ~ 'p_campus_id IS NOT NULL\s+AND EXISTS\s*\(\s*SELECT 1 FROM public\.campuses c\s+WHERE c\.id = p_campus_id AND c\.institution_id = p_institution_id\s*\)'
        ) THEN 'MISSING_STRICT_NULL_CAMPUS_SCOPE'
        WHEN pg_catalog.strpos(pg_catalog.lower(ah.def), 'archived_at') > 0 THEN 'UNEXPECTED_ARCHIVED_AT_FILTER_ON_READ_HELPER'
        ELSE 'OK'
      END
    WHEN eh.fn_name IN ('is_institution_member', 'is_institution_teacher_or_admin', 'is_institution_admin', 'can_view_profile')
      AND pg_catalog.strpos(pg_catalog.lower(ah.def), 'archived_at') > 0 THEN 'UNEXPECTED_ARCHIVED_AT_FILTER'
    ELSE 'OK'
  END AS finding,
  eh.expected_args,
  COALESCE(fns.observed_signatures, '<NONE>') AS observed_signatures,
  COALESCE(fns.total_overloads_for_name, 0) AS overload_count,
  eh.contract_summary,
  ah.def AS compiled_definition
FROM expected_helpers eh
LEFT JOIN function_name_summary fns ON fns.fn_name = eh.fn_name
LEFT JOIN actual_helpers ah ON ah.fn_name = eh.fn_name AND ah.arg_types = eh.expected_args
ORDER BY eh.fn_name;


-- ============================================================================
-- SECTION 11: PROFILE ROLE CONSTRAINT, PROFILE PREREQUISITE, & SEED LINEAGE (7 ROWS)
-- Classification : STRUCTURAL + DATA INTEGRITY CHECK (`def=` in details requires
--                  live confirmation on PostgreSQL 17.12).
-- Prerequisite   : Expects >= 1 existing `public.profiles` row from the staging
--                  Auth baseline signup test (`COUNT(*) = 0` emits FAIL).
-- Expected rows  : 7 rows, all PASS.
-- ============================================================================
WITH role_col AS (
  SELECT c.oid AS relid, a.attnum, a.attnotnull, a.atttypid
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
  WHERE n.nspname = 'public'
    AND c.relname = 'profiles'
    AND c.relkind IN ('r', 'p')
    AND a.attname = 'role'
    AND NOT a.attisdropped
),
role_checks AS (
  SELECT
    con.oid,
    con.convalidated,
    con.conkey,
    rc.attnum AS role_attnum,
    pg_catalog.btrim(pg_catalog.pg_get_constraintdef(con.oid, true)) AS def
  FROM role_col rc
  JOIN pg_catalog.pg_constraint con
    ON con.conrelid = rc.relid
   AND con.contype = 'c'
   AND rc.attnum = ANY(con.conkey)
),
exact_role_check AS (
  SELECT
    rch.oid,
    rch.convalidated,
    (rch.conkey = ARRAY[rch.role_attnum]::smallint[]) AS single_col_only,
    CASE
      WHEN rch.def ~ '^CHECK \(+\(?role(?:::text)?\)?\s*=\s*ANY\s*\(ARRAY\[[^[\]]+\]\)\)+$' THEN (
        SELECT
          COUNT(*) = 3
          AND COUNT(*) FILTER (WHERE pg_catalog.btrim(elem) ~ '^''(student|teacher|admin)''(?:::text)?$') = 3
          AND COUNT(DISTINCT pg_catalog.regexp_replace(pg_catalog.btrim(elem), '^''([a-z]+)''(?:::text)?$', '\1')) = 3
        FROM pg_catalog.regexp_split_to_table(
          pg_catalog.regexp_replace(rch.def, '^CHECK \(+\(?role(?:::text)?\)?\s*=\s*ANY\s*\(ARRAY\[([^[\]]+)\]\)\)+$', '\1'),
          ',\s*'
        ) AS elem
      )
      WHEN rch.def ~ '^CHECK \(+\(?role(?:::text)?\)?\s*=\s*ANY\s*\(''\{[^{}]+\}''::text\[\]\)\)+$' THEN (
        SELECT
          COUNT(*) = 3
          AND COUNT(*) FILTER (WHERE pg_catalog.btrim(elem, ' "') ~ '^(student|teacher|admin)$') = 3
          AND COUNT(DISTINCT pg_catalog.btrim(elem, ' "')) = 3
        FROM pg_catalog.regexp_split_to_table(
          pg_catalog.regexp_replace(rch.def, '^CHECK \(+\(?role(?:::text)?\)?\s*=\s*ANY\s*\(''\{([^{}]+)\}''::text\[\]\)\)+$', '\1'),
          ','
        ) AS elem
      )
      WHEN rch.def ~ '^CHECK \(+\s*\(?role(?:::text)?\s*=\s*''[a-z]+''(?:::text)?\)?(?:\s+OR\s+\(?role(?:::text)?\s*=\s*''[a-z]+''(?:::text)?\)?)+\s*\)+$' THEN (
        SELECT
          COUNT(*) = 3
          AND COUNT(*) FILTER (WHERE elem ~ '^[\s\(]*role(?:::text)?\s*=\s*''(student|teacher|admin)''(?:::text)?[\s\)]*$') = 3
          AND COUNT(DISTINCT pg_catalog.regexp_replace(elem, '^[\s\(]*role(?:::text)?\s*=\s*''([a-z]+)''(?:::text)?[\s\)]*$', '\1')) = 3
        FROM pg_catalog.regexp_split_to_table(rch.def, '\s+OR\s+') AS elem
      )
      ELSE false
    END AS allows_exact_three_roles
  FROM role_checks rch
)
SELECT
  'profiles_integrity_and_role_check'::text AS check_item,
  CASE
    WHEN COUNT(*) = 0 THEN 'FAIL'
    WHEN COUNT(*) FILTER (WHERE u.id IS NULL) > 0 THEN 'FAIL'
    WHEN COUNT(*) FILTER (WHERE p.role IS NULL OR p.role NOT IN ('student', 'teacher', 'admin')) > 0 THEN 'FAIL'
    WHEN (SELECT COUNT(*) FROM role_col WHERE atttypid = 'pg_catalog.text'::regtype AND attnotnull) <> 1 THEN 'FAIL'
    WHEN (SELECT COUNT(*) FROM role_checks) <> 1 THEN 'FAIL'
    WHEN (SELECT COUNT(*) FROM exact_role_check WHERE convalidated AND single_col_only AND allows_exact_three_roles) <> 1 THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  ('profiles=' || COUNT(*)::text
    || '; orphaned=' || COUNT(*) FILTER (WHERE u.id IS NULL)::text
    || '; null_roles=' || COUNT(*) FILTER (WHERE p.role IS NULL)::text
    || '; invalid_or_null_roles=' || COUNT(*) FILTER (WHERE p.role IS NULL OR p.role NOT IN ('student', 'teacher', 'admin'))::text
    || '; exact_role_check=' || (
      (SELECT COUNT(*) FROM role_col WHERE atttypid = 'pg_catalog.text'::regtype AND attnotnull) = 1
      AND (SELECT COUNT(*) FROM role_checks) = 1
      AND (SELECT COUNT(*) FROM exact_role_check WHERE convalidated AND single_col_only AND allows_exact_three_roles) = 1
    )::text
    || '; def=' || COALESCE((SELECT pg_catalog.string_agg(def, ' | ') FROM role_checks), '<NONE>'))::text AS details
FROM public.profiles p
LEFT JOIN auth.users u ON u.id = p.id

UNION ALL

SELECT
  'seed_institution_alliance'::text AS check_item,
  CASE WHEN EXISTS (
    SELECT 1 FROM public.institutions i
    WHERE i.id = 'a0000000-0000-0000-0000-000000000001'
      AND i.name = 'Alliance University'
      AND i.institution_type = 'university'::public.institution_type
      AND i.country = 'India'
      AND i.state_region = 'Karnataka'
      AND i.city = 'Bengaluru'
      AND i.verification_status = 'verified'::public.verification_status
  ) AND (
    SELECT COUNT(*) FROM public.institutions i2
    WHERE pg_catalog.lower(pg_catalog.btrim(i2.name)) = 'alliance university'
      AND i2.country = 'India'
      AND i2.state_region = 'Karnataka'
      AND i2.city = 'Bengaluru'
  ) = 1 THEN 'PASS' ELSE 'FAIL' END AS result_status,
  'Alliance University UUID a0000000-0000-0000-0000-000000000001 present with verified attributes and zero duplicates'::text AS details

UNION ALL

SELECT
  'seed_campus_central_parent_link'::text AS check_item,
  CASE WHEN EXISTS (
    SELECT 1 FROM public.campuses c
    JOIN public.institutions i ON i.id = c.institution_id
    WHERE c.id = 'c0000000-0000-0000-0000-000000000001'
      AND i.id = 'a0000000-0000-0000-0000-000000000001'
      AND c.name = 'Central Campus'
      AND c.archived_at IS NULL
  ) AND (
    SELECT COUNT(*) FROM public.campuses c2
    WHERE c2.institution_id = 'a0000000-0000-0000-0000-000000000001'
      AND pg_catalog.lower(pg_catalog.btrim(c2.name)) = 'central campus'
  ) = 1 THEN 'PASS' ELSE 'FAIL' END AS result_status,
  'Central Campus linked to Alliance University, active, and zero duplicates'::text AS details

UNION ALL

SELECT
  'seed_building_eng01_parent_link'::text AS check_item,
  CASE WHEN EXISTS (
    SELECT 1 FROM public.campus_buildings b
    JOIN public.campuses c ON c.id = b.campus_id
    WHERE b.id = 'b0000000-0000-0000-0000-000000000001'
      AND c.id = 'c0000000-0000-0000-0000-000000000001'
      AND b.name = 'Engineering Block'
      AND b.code = 'ENG-01'
      AND b.floors_count = 4
  ) AND (
    SELECT COUNT(*) FROM public.campus_buildings b2
    WHERE b2.campus_id = 'c0000000-0000-0000-0000-000000000001'
      AND (pg_catalog.lower(pg_catalog.btrim(b2.name)) = 'engineering block' OR b2.code = 'ENG-01')
  ) = 1 THEN 'PASS' ELSE 'FAIL' END AS result_status,
  'Engineering Block (ENG-01, 4 floors) linked to Central Campus with zero duplicates'::text AS details

UNION ALL

SELECT
  'seed_floor_2_parent_link'::text AS check_item,
  CASE WHEN EXISTS (
    SELECT 1 FROM public.building_floors f
    JOIN public.campus_buildings b ON b.id = f.building_id
    WHERE f.id = 'f0000000-0000-0000-0000-000000000002'
      AND b.id = 'b0000000-0000-0000-0000-000000000001'
      AND f.floor_number = 2
      AND f.name = 'Floor 2 · Demonstration Blueprint'
  ) AND (
    SELECT COUNT(*) FROM public.building_floors f2
    WHERE f2.building_id = 'b0000000-0000-0000-0000-000000000001'
      AND f2.floor_number = 2
  ) = 1 THEN 'PASS' ELSE 'FAIL' END AS result_status,
  'Floor 2 linked to Engineering Block with unique (building_id, floor_number)'::text AS details

UNION ALL

SELECT
  'seed_floor_rooms_lineage'::text AS check_item,
  CASE WHEN (
    SELECT COUNT(*)
    FROM (VALUES
      ('304', 'Chemistry & Chemical Solvent Lab', 'laboratory'::public.room_type, 35),
      ('303', 'Advanced Computing Lab', 'laboratory'::public.room_type, 40),
      ('302', 'Lecture Hall B', 'classroom'::public.room_type, 60)
    ) AS exp(room_number, name, room_type, capacity)
    WHERE (
      SELECT COUNT(*) FROM public.floor_rooms r
      WHERE r.floor_id = 'f0000000-0000-0000-0000-000000000002'
        AND r.room_number = exp.room_number
    ) = 1
    AND (
      SELECT COUNT(*) FROM public.floor_rooms r
      WHERE r.floor_id = 'f0000000-0000-0000-0000-000000000002'
        AND r.room_number = exp.room_number
        AND r.name = exp.name
        AND r.room_type = exp.room_type
        AND r.capacity = exp.capacity
    ) = 1
  ) = 3 THEN 'PASS' ELSE 'FAIL' END AS result_status,
  'Seed rooms 302, 303, 304 present under Floor 2 with unique (floor_id, room_number)'::text AS details

UNION ALL

SELECT
  'seed_emergency_exits_lineage'::text AS check_item,
  CASE WHEN (
    SELECT COUNT(*)
    FROM (VALUES
      ('Door 1 - Main North Egress', true),
      ('Door 6 - West Stairwell Exit', true),
      ('Door 9 - East Courtyard Ramp', true),
      ('Door 15 - Emergency Exit (Hazard Simulation Zone)', false)
    ) AS exp(exit_label, is_accessible)
    WHERE (
      SELECT COUNT(*) FROM public.emergency_exits e
      WHERE e.floor_id = 'f0000000-0000-0000-0000-000000000002'
        AND e.exit_label = exp.exit_label
    ) = 1
    AND (
      SELECT COUNT(*) FROM public.emergency_exits e
      WHERE e.floor_id = 'f0000000-0000-0000-0000-000000000002'
        AND e.exit_label = exp.exit_label
        AND e.is_accessible = exp.is_accessible
    ) = 1
  ) = 4 THEN 'PASS' ELSE 'FAIL' END AS result_status,
  'Seed 4 emergency exits present under Floor 2 with unique (floor_id, exit_label)'::text AS details

ORDER BY check_item;


-- ============================================================================
-- SUPPLEMENTAL READ-ONLY PREREQUISITE CHECK (NON-MUTATING SIGNUP TEST USER)
-- Classification : READ-ONLY OPERATIONAL CHECK (creates/deletes zero users)
-- Purpose        : Verifies the pre-existing staging Auth signup test user's
--                  profile remains intact with matching UUID and student role.
-- ============================================================================
SELECT
  p.id AS profile_id,
  u.id AS auth_user_id,
  (p.id = u.id) AS uuid_matches_auth,
  u.created_at AS auth_created_at,
  p.created_at AS profile_created_at,
  p.role AS profile_role,
  p.full_name,
  (
    SELECT COUNT(*)
    FROM public.institution_memberships m
    WHERE m.user_id = p.id
  ) AS membership_count
FROM public.profiles p
JOIN auth.users u ON u.id = p.id
ORDER BY p.created_at ASC, p.id ASC;

