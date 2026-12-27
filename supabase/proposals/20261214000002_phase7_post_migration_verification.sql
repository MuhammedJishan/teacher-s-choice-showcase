-- ============================================================================
-- ReadySphere · Phase 7 Read-Only Post-Migration Verification SQL
-- Target File: supabase/proposals/20261214000002_phase7_post_migration_verification.sql
--
-- PURPOSE:
--   Strictly read-only (SELECT / WITH ... SELECT only) PostgreSQL catalog,
--   privilege, trigger-binding, and static function-contract verification script
--   to run AFTER applying in order:
--     1. supabase/migrations/20261102000001_multi_institution_architecture.sql
--     2. supabase/proposals/20261214000000_phase7_membership_status_enum.sql
--     3. supabase/proposals/20261214000001_phase7_membership_onboarding.sql
--
-- STATIC vs. LIVE BOUNDARY:
--   - All checks below inspect pg_catalog / pg_policies / pg_proc / pg_trigger
--     as read-only catalog queries (Supabase SQL Editor runs as postgres with
--     BYPASSRLS = true).
--   - Passing Sections 1-5 confirms catalog parity and static function guards;
--     live authenticated/anon/service_role runtime RLS and negative trigger
--     tests remain required separately via rls-runtime checks on staging.
--   - Contains ZERO DDL, DML, or transaction-control statements.
-- ============================================================================


-- ============================================================================
-- SECTION 1: MEMBERSHIP_STATUS ENUM VALUES (5 EXPECTED VALUES)
-- Verifies both additive Phase-7 enum labels ('pending', 'rejected') alongside
-- the three base values ('active', 'invited', 'suspended').
-- ============================================================================
WITH expected_labels AS (
  SELECT label, sort_order_hint FROM (VALUES
    ('active', 1),
    ('invited', 2),
    ('suspended', 3),
    ('pending', 4),
    ('rejected', 5)
  ) AS v(label, sort_order_hint)
),
actual_labels AS (
  SELECT
    e.enumlabel::text AS label,
    e.enumsortorder
  FROM pg_catalog.pg_enum e
  JOIN pg_catalog.pg_type t ON t.oid = e.enumtypid
  JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = 'public'
    AND t.typname = 'membership_status'
)
SELECT
  COALESCE(el.label, al.label) AS enum_label,
  CASE
    WHEN el.label IS NULL THEN 'REVIEW'
    WHEN al.label IS NULL THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN el.label IS NULL THEN 'UNEXPECTED_EXTRA_ENUM_LABEL'
    WHEN al.label IS NULL THEN 'MISSING_ENUM_LABEL'
    ELSE 'OK'
  END AS finding,
  al.enumsortorder AS catalog_sort_order
FROM expected_labels el
FULL OUTER JOIN actual_labels al ON al.label = el.label
ORDER BY COALESCE(el.sort_order_hint, 999), COALESCE(el.label, al.label);


-- ============================================================================
-- SECTION 2: PHASE-7 ADDITIVE RLS POLICIES & BASE MEMBERSHIP TABLE PROTECTION
-- Verifies the 2 additive Phase-7 policies plus confirms that direct client
-- writes to public.institution_memberships remain gated behind admin checks.
-- ============================================================================
WITH expected_policies AS (
  SELECT tbl, pol_name, expected_cmd, expected_roles, expected_permissive, has_qual, has_with_check, required_qual_terms, required_wc_terms FROM (VALUES
    (
      'institutions',
      'Platform admins update institution verification',
      'UPDATE',
      'authenticated',
      'PERMISSIVE',
      true,
      true,
      ARRAY['is_platform_admin()'],
      ARRAY['is_platform_admin()']
    ),
    (
      'campuses',
      'Authenticated users list verified institution campuses',
      'SELECT',
      'authenticated',
      'PERMISSIVE',
      true,
      false,
      ARRAY['archived_at IS NULL', 'verification_status = ''verified'''],
      NULL::text[]
    ),
    (
      'institution_memberships',
      'Institution admin provisions memberships',
      'INSERT',
      'authenticated',
      'PERMISSIVE',
      false,
      true,
      NULL::text[],
      ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()']
    ),
    (
      'institution_memberships',
      'Institution admin modifies memberships',
      'UPDATE',
      'authenticated',
      'PERMISSIVE',
      true,
      true,
      ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()'],
      ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()']
    ),
    (
      'institution_memberships',
      'Institution admin deletes memberships',
      'DELETE',
      'authenticated',
      'PERMISSIVE',
      true,
      false,
      ARRAY['is_institution_admin(institution_id)', 'is_platform_admin()'],
      NULL::text[]
    )
  ) AS v(tbl, pol_name, expected_cmd, expected_roles, expected_permissive, has_qual, has_with_check, required_qual_terms, required_wc_terms)
),
actual_policies AS (
  SELECT
    p.tablename::text AS tbl,
    p.policyname::text AS pol_name,
    p.cmd::text AS actual_cmd,
    pg_catalog.array_to_string(p.roles::text[], ', ') AS actual_roles,
    p.permissive::text AS actual_permissive,
    COALESCE(p.qual::text, '') AS actual_qual,
    COALESCE(p.with_check::text, '') AS actual_wc
  FROM pg_catalog.pg_policies p
  WHERE p.schemaname = 'public'
    AND (
      p.policyname IN (
        'Platform admins update institution verification',
        'Authenticated users list verified institution campuses',
        'Institution admin provisions memberships',
        'Institution admin modifies memberships',
        'Institution admin deletes memberships'
      )
      OR (p.tablename = 'institution_memberships' AND p.cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    )
)
SELECT
  COALESCE(ep.tbl, ap.tbl) AS table_name,
  COALESCE(ep.pol_name, ap.pol_name) AS policy_name,
  COALESCE(ap.actual_cmd, ep.expected_cmd) AS command,
  CASE
    WHEN ep.pol_name IS NULL THEN 'FAIL'
    WHEN ap.pol_name IS NULL THEN 'FAIL'
    WHEN ap.actual_cmd IS DISTINCT FROM ep.expected_cmd THEN 'FAIL'
    WHEN ap.actual_roles IS DISTINCT FROM ep.expected_roles THEN 'FAIL'
    WHEN ap.actual_permissive IS DISTINCT FROM ep.expected_permissive THEN 'FAIL'
    WHEN ep.has_qual AND ap.actual_qual = '' THEN 'FAIL'
    WHEN ep.has_with_check AND ap.actual_wc = '' THEN 'FAIL'
    WHEN ep.required_qual_terms IS NOT NULL AND EXISTS (
      SELECT 1 FROM pg_catalog.unnest(ep.required_qual_terms) AS req(term)
      WHERE pg_catalog.strpos(ap.actual_qual, req.term) = 0
    ) THEN 'FAIL'
    WHEN ep.required_wc_terms IS NOT NULL AND EXISTS (
      SELECT 1 FROM pg_catalog.unnest(ep.required_wc_terms) AS req(term)
      WHERE pg_catalog.strpos(ap.actual_wc, req.term) = 0
    ) THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  CASE
    WHEN ep.pol_name IS NULL THEN 'UNEXPECTED_WRITE_POLICY_ON_INSTITUTION_MEMBERSHIPS'
    WHEN ap.pol_name IS NULL THEN 'MISSING_POLICY'
    ELSE 'OK'
  END AS finding,
  ap.actual_roles,
  ap.actual_qual,
  ap.actual_wc
FROM expected_policies ep
FULL OUTER JOIN actual_policies ap
  ON ap.tbl = ep.tbl AND ap.pol_name = ep.pol_name AND ap.actual_cmd = ep.expected_cmd
ORDER BY table_name, policy_name;


-- ============================================================================
-- SECTION 3: PHASE-7 FUNCTIONS — SIGNATURES, SECURITY DEFINER, EMPTY search_path, ACLs (8 FUNCTIONS)
-- Verifies all 2 replaced and 6 newly added Phase-7 functions.
-- ============================================================================
WITH expected_functions AS (
  SELECT schema_name, fn_name, expected_args, expected_secdef, expected_acl, expect_auth_exec, expect_svc_exec FROM (VALUES
    ('public', 'can_view_profile', 'pg_catalog.uuid', true, 'authenticated, service_role', true, true),
    ('readysphere_private', 'is_student_membership_request_rpc', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'enforce_membership_integrity', '', true, '<OWNER_ONLY>', false, false),
    ('public', 'request_institution_membership', 'pg_catalog.uuid, pg_catalog.uuid', true, 'authenticated', true, false),
    ('public', 'list_institution_members', 'pg_catalog.uuid', true, 'authenticated', true, false),
    ('public', 'review_institution_membership', 'pg_catalog.uuid, public.membership_status, pg_catalog.uuid, public.institution_role', true, 'authenticated', true, false),
    ('public', 'invite_institution_member', 'pg_catalog.uuid, pg_catalog.text, public.institution_role, pg_catalog.uuid', true, 'authenticated', true, false),
    ('public', 'review_institution_registration', 'pg_catalog.uuid, public.verification_status', true, 'authenticated', true, false)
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
  WHERE (
    (n.nspname = 'public' AND p.proname IN (
      'can_view_profile',
      'enforce_membership_integrity',
      'request_institution_membership',
      'list_institution_members',
      'review_institution_membership',
      'invite_institution_member',
      'review_institution_registration'
    ))
    OR (n.nspname = 'readysphere_private' AND p.proname = 'is_student_membership_request_rpc')
  )
    AND p.prokind = 'f'
)
SELECT
  COALESCE(ef.schema_name, af.schema_name) || '.' || COALESCE(ef.fn_name, af.fn_name)
    || '(' || COALESCE(af.identity_args, ef.expected_args) || ')' AS function_signature,
  CASE
    WHEN ef.fn_name IS NULL THEN 'FAIL'
    WHEN af.oid IS NULL THEN 'FAIL'
    WHEN af.overload_count <> 1 THEN 'FAIL'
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
  af.has_empty_search_path,
  af.non_owner_execute_acl
FROM expected_functions ef
FULL OUTER JOIN actual_functions af
  ON af.schema_name = ef.schema_name AND af.fn_name = ef.fn_name AND af.arg_types = ef.expected_args
ORDER BY function_signature;


-- ============================================================================
-- SECTION 4: EXISTING MEMBERSHIP TRIGGER BINDING ON public.institution_memberships
-- Verifies trg_enforce_membership_integrity remains active, BEFORE, and bound
-- for INSERT + UPDATE + DELETE to public.enforce_membership_integrity().
-- ============================================================================
SELECT
  t.tgname::text AS trigger_name,
  t.tgenabled::text AS trigger_enabled_flag,
  (t.tgtype::int & 2) = 2 AS is_before_trigger,
  (t.tgtype::int & 28) = 28 AS fires_on_insert_update_delete,
  pn.nspname::text || '.' || pp.proname::text AS bound_function,
  CASE
    WHEN t.tgname = 'trg_enforce_membership_integrity'
      AND t.tgenabled = 'O'
      AND (t.tgtype::int & 2) = 2
      AND (t.tgtype::int & 28) = 28
      AND pn.nspname = 'public'
      AND pp.proname = 'enforce_membership_integrity'
    THEN 'PASS'
    ELSE 'FAIL'
  END AS result_status
FROM pg_catalog.pg_trigger t
JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
JOIN pg_catalog.pg_namespace cn ON cn.oid = c.relnamespace
JOIN pg_catalog.pg_proc pp ON pp.oid = t.tgfoid
JOIN pg_catalog.pg_namespace pn ON pn.oid = pp.pronamespace
WHERE cn.nspname = 'public'
  AND c.relname = 'institution_memberships'
  AND NOT t.tgisinternal;


-- ============================================================================
-- SECTION 5: STATIC SECURITY CONTRACT CHECKS (TENANT ISOLATION & ESCALATION)
-- Inspects compiled pg_get_functiondef() bodies to confirm Stage 1C-G / 1C-L
-- security guards remain present verbatim in database definitions.
-- ============================================================================
WITH expected_contracts AS (
  SELECT schema_name, fn_name, required_terms, summary FROM (VALUES
    (
      'public',
      'can_view_profile',
      ARRAY[
        'verification_status = ''verified''::public.verification_status',
        'pending',
        'rejected',
        'm_viewer.campus_id = m_target.campus_id'
      ],
      'Admin views same-institution applicant names; teachers stay scoped to active same-campus members'
    ),
    (
      'public',
      'enforce_membership_integrity',
      ARRAY[
        'is_trusted_db_admin()',
        'is_service_role()',
        'is_student_membership_request_rpc()',
        'Only platform administrators can delete institution_admin memberships',
        'Only platform administrators can modify existing institution_admin memberships',
        'Only platform administrators can provision institution_admin memberships',
        'Only platform administrators can elevate a membership to institution_admin',
        'Cannot resubmit membership request onto an archived campus',
        'Cannot approve or activate membership assigned to an archived campus',
        'Initial founder membership already exists'
      ],
      'Trigger blocks non-platform-admin institution_admin elevation, modification, or deletion; preserves founder exception; blocks archived campus resubmission/activation'
    ),
    (
      'public',
      'request_institution_membership',
      ARRAY[
        'v_effective_campus_id := COALESCE(p_campus_id, v_existing.campus_id)',
        'Previously assigned campus is archived',
        'Membership requests can only be submitted to verified educational institutions'
      ],
      'Student requests target verified institutions and validate effective campus on rejected resubmission'
    ),
    (
      'public',
      'review_institution_membership',
      ARRAY[
        'is_institution_admin(v_mem.institution_id)',
        'Only platform administrators can modify existing institution_admin memberships',
        'Only platform administrators can elevate a membership to institution_admin',
        'Primary institution administrator cannot suspend or deactivate themselves',
        'Cannot approve or activate membership for an archived campus'
      ],
      'Admin review enforces tenant scoping, protects existing institution_admin rows, blocks escalation, self-suspend, and archived-campus approval'
    ),
    (
      'public',
      'invite_institution_member',
      ARRAY[
        'is_institution_admin(p_institution_id)',
        'Only verified platform administrators can elevate an account to institution_admin via invitation'
      ],
      'Admin invites scoped to verified institution and blocked from creating institution_admin'
    ),
    (
      'public',
      'list_institution_members',
      ARRAY[
        'is_institution_admin(p_institution_id)',
        'WHERE m.institution_id = p_institution_id'
      ],
      'Member roster strictly restricted to caller administered institution'
    ),
    (
      'public',
      'review_institution_registration',
      ARRAY[
        'is_platform_admin()',
        'Invalid verification decision'
      ],
      'Institution verification decisions restricted strictly to platform_admin'
    )
  ) AS v(schema_name, fn_name, required_terms, summary)
)
SELECT
  ec.schema_name || '.' || ec.fn_name AS function_name,
  'STATIC_DEFINITION_INSPECTION_ONLY'::text AS verification_scope,
  CASE
    WHEN def_tbl.def IS NULL THEN 'FAIL'
    WHEN EXISTS (
      SELECT 1 FROM pg_catalog.unnest(ec.required_terms) AS req(term)
      WHERE pg_catalog.strpos(def_tbl.def, req.term) = 0
    ) THEN 'FAIL'
    ELSE 'PASS'
  END AS result_status,
  COALESCE((
    SELECT pg_catalog.string_agg(req.term, '; ')
    FROM pg_catalog.unnest(ec.required_terms) AS req(term)
    WHERE def_tbl.def IS NULL OR pg_catalog.strpos(def_tbl.def, req.term) = 0
  ), 'OK') AS missing_contract_terms,
  ec.summary
FROM expected_contracts ec
LEFT JOIN LATERAL (
  SELECT pg_catalog.pg_get_functiondef(p.oid) AS def
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = ec.schema_name AND p.proname = ec.fn_name AND p.prokind = 'f'
  LIMIT 1
) AS def_tbl ON true
ORDER BY function_name;
