WITH expected_tables AS (
  SELECT table_name
  FROM (
    VALUES
      ('profiles'::text),
      ('student_progress'::text),
      ('quiz_results'::text),
      ('simulation_results'::text),
      ('safety_checklists'::text),
      ('assignments'::text),
      ('emergency_events'::text)
  ) AS v(table_name)
),
target_tables AS (
  SELECT
    c.oid AS relid,
    c.relname::text AS table_name,
    c.relkind::text AS relkind,
    c.relowner,
    c.relrowsecurity,
    c.relforcerowsecurity,
    c.relacl
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
    AND c.relname::text IN (SELECT et.table_name FROM expected_tables et)
),
-- Actual database roles only (pseudo-role PUBLIC excluded from has_*_privilege calls)
target_roles AS (
  SELECT r.rolname::text AS role_name, r.rolsuper AS is_super, r.rolbypassrls AS bypass_rls
  FROM pg_catalog.pg_roles r
  WHERE r.rolname IN ('anon', 'authenticated', 'service_role', 'supabase_auth_admin', 'postgres')
)

-- 0. TABLE INVENTORY (reports PRESENT or MISSING individually for all 7 expected tables)
SELECT
  '0_table_inventory'::text AS audit_section,
  et.table_name::text AS target_object,
  'table_presence'::text AS item_name,
  CASE WHEN tt.relid IS NOT NULL THEN 'PRESENT' ELSE 'MISSING' END::text AS detail_1,
  COALESCE('relid=' || tt.relid::text, 'relid=<NONE>')::text AS detail_2,
  COALESCE('owner=' || pg_catalog.pg_get_userbyid(tt.relowner)::text, 'owner=<NONE>')::text AS detail_3,
  CASE WHEN tt.relid IS NOT NULL THEN 'relkind=' || tt.relkind ELSE 'schema=public' END::text AS detail_4,
  CASE
    WHEN tt.relid IS NOT NULL THEN 'Verified public.' || et.table_name
    ELSE 'Expected table public.' || et.table_name || ' is missing'
  END::text AS definition
FROM expected_tables et
LEFT JOIN target_tables tt ON tt.table_name = et.table_name

UNION ALL

-- 1. FOREIGN KEYS (composite column pairing preserved via WITH ORDINALITY)
SELECT
  '1_foreign_keys'::text,
  tt.table_name,
  con.conname::text,
  pg_catalog.array_to_string(
    ARRAY(
      SELECT a.attname::text
      FROM pg_catalog.unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
      JOIN pg_catalog.pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum
      ORDER BY k.ord
    ),
    ', '
  )::text,
  (con.confrelid::regclass::text || '(' || pg_catalog.array_to_string(
    ARRAY(
      SELECT a.attname::text
      FROM pg_catalog.unnest(con.confkey) WITH ORDINALITY AS k(attnum, ord)
      JOIN pg_catalog.pg_attribute a ON a.attrelid = con.confrelid AND a.attnum = k.attnum
      ORDER BY k.ord
    ),
    ', '
  ) || ')')::text,
  ('ON DELETE ' || CASE con.confdeltype
    WHEN 'a' THEN 'NO ACTION'
    WHEN 'r' THEN 'RESTRICT'
    WHEN 'c' THEN 'CASCADE'
    WHEN 'n' THEN 'SET NULL'
    WHEN 'd' THEN 'SET DEFAULT'
    ELSE con.confdeltype::text
  END)::text,
  CASE WHEN con.convalidated THEN 'VALIDATED' ELSE 'NOT VALIDATED' END::text,
  pg_catalog.pg_get_constraintdef(con.oid, true)::text
FROM target_tables tt
JOIN pg_catalog.pg_constraint con ON con.conrelid = tt.relid
WHERE con.contype = 'f'

UNION ALL

-- 2. COLUMNS, TYPES, NULLABILITY & DEFAULTS
SELECT
  '2_columns_and_defaults'::text,
  tt.table_name,
  (pg_catalog.lpad(a.attnum::text, 2, '0') || '_' || a.attname::text)::text,
  pg_catalog.format_type(a.atttypid, a.atttypmod)::text,
  CASE WHEN a.attnotnull THEN 'NOT NULL' ELSE 'NULL' END::text,
  COALESCE(pg_catalog.pg_get_expr(d.adbin, d.adrelid), '<NO DEFAULT>')::text,
  CASE WHEN a.attidentity <> '' THEN 'IDENTITY:' || a.attidentity::text ELSE 'STANDARD' END::text,
  (tt.table_name || '.' || a.attname::text || ' ' || pg_catalog.format_type(a.atttypid, a.atttypmod)
    || CASE WHEN a.attnotnull THEN ' NOT NULL' ELSE ' NULL' END
    || COALESCE(' DEFAULT ' || pg_catalog.pg_get_expr(d.adbin, d.adrelid), ''))::text
FROM target_tables tt
JOIN pg_catalog.pg_attribute a ON a.attrelid = tt.relid
LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
WHERE a.attnum > 0
  AND NOT a.attisdropped

UNION ALL

-- 3. NON-INTERNAL TRIGGERS ON THE SEVEN TABLES (+ FUNCTION DEFINITIONS)
SELECT
  '3_triggers'::text,
  tt.table_name,
  t.tgname::text,
  (CASE
    WHEN (t.tgtype & 2) <> 0 THEN 'BEFORE'
    WHEN (t.tgtype & 64) <> 0 THEN 'INSTEAD OF'
    ELSE 'AFTER'
  END || ' ' || pg_catalog.concat_ws(
    ' OR ',
    CASE WHEN (t.tgtype & 4) <> 0 THEN 'INSERT' END,
    CASE WHEN (t.tgtype & 8) <> 0 THEN 'DELETE' END,
    CASE WHEN (t.tgtype & 16) <> 0 THEN 'UPDATE' END,
    CASE WHEN (t.tgtype & 32) <> 0 THEN 'TRUNCATE' END
  ))::text,
  CASE t.tgenabled
    WHEN 'O' THEN 'ENABLED (origin)'
    WHEN 'D' THEN 'DISABLED'
    WHEN 'R' THEN 'REPLICA'
    WHEN 'A' THEN 'ALWAYS'
    ELSE t.tgenabled::text
  END::text,
  (pn.nspname::text || '.' || p.proname::text || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')')::text,
  ('owner=' || pg_catalog.pg_get_userbyid(p.proowner)::text || '; secdef=' || p.prosecdef::text)::text,
  (pg_catalog.pg_get_triggerdef(t.oid, true) || E'\n---\n' || COALESCE(pg_catalog.pg_get_functiondef(p.oid), '<NO SQL DEF>'))::text
FROM target_tables tt
JOIN pg_catalog.pg_trigger t ON t.tgrelid = tt.relid
JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
JOIN pg_catalog.pg_namespace pn ON pn.oid = p.pronamespace
WHERE NOT t.tgisinternal

UNION ALL

-- 4A. TABLE-LEVEL RLS ENABLE / FORCE FLAGS
SELECT
  '4a_rls_table_flags'::text,
  tt.table_name,
  'rls_flags'::text,
  ('ENABLE_RLS=' || tt.relrowsecurity::text)::text,
  ('FORCE_RLS=' || tt.relforcerowsecurity::text)::text,
  ('owner=' || pg_catalog.pg_get_userbyid(tt.relowner)::text)::text,
  CASE
    WHEN tt.relacl IS NULL THEN 'relacl=NULL (PG_BUILTIN_ACLDEFAULT applies)'
    ELSE 'relacl=EXPLICIT_OBJECT_ACL'
  END::text,
  NULL::text
FROM target_tables tt

UNION ALL

-- 4B. RLS POLICIES (expands polroles via WITH ORDINALITY so OID 0 / PUBLIC is preserved even in multi-role policies)
SELECT
  '4b_rls_policies'::text,
  tt.table_name,
  pol.polname::text,
  CASE pol.polcmd
    WHEN 'r' THEN 'SELECT'
    WHEN 'a' THEN 'INSERT'
    WHEN 'w' THEN 'UPDATE'
    WHEN 'd' THEN 'DELETE'
    WHEN '*' THEN 'ALL'
    ELSE pol.polcmd::text
  END::text,
  pg_catalog.array_to_string(
    ARRAY(
      SELECT
        CASE
          WHEN u.role_oid = 0::oid THEN 'PUBLIC'
          ELSE COALESCE(r.rolname::text, 'oid:' || u.role_oid::text)
        END
      FROM pg_catalog.unnest(pol.polroles) WITH ORDINALITY AS u(role_oid, ord)
      LEFT JOIN pg_catalog.pg_roles r ON r.oid = u.role_oid
      ORDER BY u.ord
    ),
    ', '
  )::text,
  CASE WHEN pol.polpermissive THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END::text,
  ('USING: ' || COALESCE(pg_catalog.pg_get_expr(pol.polqual, pol.polrelid), '<NONE>'))::text,
  ('WITH CHECK: ' || COALESCE(pg_catalog.pg_get_expr(pol.polwithcheck, pol.polrelid), '<NONE>'))::text
FROM target_tables tt
JOIN pg_catalog.pg_policy pol ON pol.polrelid = tt.relid

UNION ALL

-- 5A. EFFECTIVE TABLE PRIVILEGES (actual database roles only; includes rolsuper / bypass_rls)
SELECT
  '5a_table_privs_effective'::text,
  tt.table_name,
  tr.role_name,
  CASE
    WHEN tt.relacl IS NULL THEN 'PG_BUILTIN_ACLDEFAULT (relacl IS NULL)'
    ELSE 'EXPLICIT_OBJECT_RELACL_PRESENT'
  END::text,
  ('bypass_rls=' || tr.bypass_rls::text || '; super=' || tr.is_super::text)::text,
  pg_catalog.concat_ws(
    ', ',
    CASE WHEN pg_catalog.has_table_privilege(tr.role_name, tt.relid, 'SELECT') THEN 'SELECT' END,
    CASE WHEN pg_catalog.has_table_privilege(tr.role_name, tt.relid, 'INSERT') THEN 'INSERT' END,
    CASE WHEN pg_catalog.has_table_privilege(tr.role_name, tt.relid, 'UPDATE') THEN 'UPDATE' END,
    CASE WHEN pg_catalog.has_table_privilege(tr.role_name, tt.relid, 'DELETE') THEN 'DELETE' END,
    CASE WHEN pg_catalog.has_table_privilege(tr.role_name, tt.relid, 'REFERENCES') THEN 'REFERENCES' END,
    CASE WHEN pg_catalog.has_table_privilege(tr.role_name, tt.relid, 'TRIGGER') THEN 'TRIGGER' END
  )::text,
  ('owner=' || pg_catalog.pg_get_userbyid(tt.relowner)::text)::text,
  NULL::text
FROM target_tables tt
CROSS JOIN target_roles tr

UNION ALL

-- 5B. CURRENT OBJECT ACL vs. BUILT-IN acldefault() FALLBACK (PUBLIC represented via grantee OID 0;
--     acldefault() shows PostgreSQL's built-in baseline when relacl IS NULL and is NOT historical grants)
SELECT
  '5b_table_privs_acl'::text,
  tt.table_name,
  CASE WHEN acl.grantee = 0::oid THEN 'PUBLIC (oid=0)' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END,
  acl.privilege_type::text,
  ('grantable=' || acl.is_grantable::text)::text,
  ('grantor=' || pg_catalog.pg_get_userbyid(acl.grantor)::text)::text,
  CASE
    WHEN tt.relacl IS NULL THEN 'PG_BUILTIN_ACLDEFAULT_FALLBACK (relacl IS NULL; not historical grants)'
    ELSE 'EXPLICIT_OBJECT_RELACL'
  END::text,
  ('grantee_oid=' || acl.grantee::text)::text
FROM target_tables tt
CROSS JOIN LATERAL pg_catalog.aclexplode(
  COALESCE(tt.relacl, pg_catalog.acldefault('r', tt.relowner))
) AS acl

UNION ALL

-- 5C. FUTURE-OBJECT DEFAULT PRIVILEGES (pg_default_acl governs newly created future objects only;
--     it is distinct from both EXPLICIT_OBJECT_RELACL and PG_BUILTIN_ACLDEFAULT_FALLBACK on existing tables)
SELECT
  '5c_future_default_privileges'::text,
  COALESCE(n.nspname::text, '<GLOBAL>'),
  CASE da.defaclobjtype WHEN 'r' THEN 'relations (future)' WHEN 'f' THEN 'functions (future)' ELSE da.defaclobjtype::text END,
  ('defaclrole=' || pg_catalog.pg_get_userbyid(da.defaclrole)::text)::text,
  ('grantee=' || CASE WHEN acl.grantee = 0::oid THEN 'PUBLIC (oid=0)' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END)::text,
  acl.privilege_type::text,
  ('grantable=' || acl.is_grantable::text)::text,
  ('future_objects_only=true; source=pg_default_acl; grantee_oid=' || acl.grantee::text)::text
FROM pg_catalog.pg_default_acl da
LEFT JOIN pg_catalog.pg_namespace n ON n.oid = da.defaclnamespace
CROSS JOIN LATERAL pg_catalog.aclexplode(da.defaclacl) AS acl
WHERE (da.defaclnamespace = 0 OR n.nspname = 'public')
  AND da.defaclobjtype IN ('r', 'f')

UNION ALL

-- 6A. SIGNUP FUNCTION PROPERTIES & EFFECTIVE EXECUTE PRIVILEGES (zero-arg ordinary function only)
SELECT
  '6a_handle_new_user_meta'::text,
  ('public.' || p.proname::text || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')')::text,
  tr.role_name,
  ('owner=' || pg_catalog.pg_get_userbyid(p.proowner)::text)::text,
  CASE WHEN p.prosecdef THEN 'SECURITY DEFINER' ELSE 'SECURITY INVOKER' END::text,
  ('config=' || COALESCE(pg_catalog.array_to_string(p.proconfig, ', '), '<UNSET>'))::text,
  ('can_execute=' || pg_catalog.has_function_privilege(tr.role_name, p.oid, 'EXECUTE')::text
    || ' (' || CASE WHEN p.proacl IS NULL THEN 'pg_builtin_acldefault_fallback' ELSE 'explicit_object_proacl' END || ')')::text,
  CASE WHEN tr.role_name = 'supabase_auth_admin' THEN pg_catalog.pg_get_functiondef(p.oid)::text ELSE NULL::text END
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN target_roles tr
WHERE n.nspname = 'public'
  AND p.proname = 'handle_new_user'
  AND p.pronargs = 0
  AND p.prokind = 'f'

UNION ALL

-- 6A (MISSING SENTINEL). Explicitly flags missing zero-arg ordinary public.handle_new_user()
SELECT
  '6a_handle_new_user_meta'::text,
  'public.handle_new_user()'::text,
  '<MISSING_FUNCTION>'::text,
  'MISSING'::text,
  '<NONE>'::text,
  '<NONE>'::text,
  'expected=public.handle_new_user() [pronargs=0, prokind=f]'::text,
  'Expected zero-argument ordinary function public.handle_new_user() was not found'::text
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'handle_new_user'
    AND p.pronargs = 0
    AND p.prokind = 'f'
)

UNION ALL

-- 6B. SIGNUP FUNCTION OBJECT ACL vs. BUILT-IN acldefault() FALLBACK (PUBLIC represented via grantee OID 0)
SELECT
  '6b_handle_new_user_acl'::text,
  ('public.' || p.proname::text || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')')::text,
  CASE WHEN acl.grantee = 0::oid THEN 'PUBLIC (oid=0)' ELSE pg_catalog.pg_get_userbyid(acl.grantee)::text END,
  acl.privilege_type::text,
  ('grantable=' || acl.is_grantable::text)::text,
  ('grantor=' || pg_catalog.pg_get_userbyid(acl.grantor)::text)::text,
  CASE
    WHEN p.proacl IS NULL THEN 'PG_BUILTIN_ACLDEFAULT_FALLBACK (proacl IS NULL; not historical grants)'
    ELSE 'EXPLICIT_OBJECT_PROACL'
  END::text,
  ('grantee_oid=' || acl.grantee::text)::text
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN LATERAL pg_catalog.aclexplode(
  COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))
) AS acl
WHERE n.nspname = 'public'
  AND p.proname = 'handle_new_user'
  AND p.pronargs = 0
  AND p.prokind = 'f'

UNION ALL

-- 6B (MISSING SENTINEL). Distinguishes missing function from an empty ACL (e.g. proacl='{}')
SELECT
  '6b_handle_new_user_acl'::text,
  'public.handle_new_user()'::text,
  '<MISSING_FUNCTION>'::text,
  'MISSING'::text,
  '<NONE>'::text,
  '<NONE>'::text,
  'FUNCTION_MISSING (distinct from empty proacl or PG_BUILTIN_ACLDEFAULT_FALLBACK)'::text,
  'Expected zero-argument ordinary function public.handle_new_user() was not found'::text
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'handle_new_user'
    AND p.pronargs = 0
    AND p.prokind = 'f'
)

UNION ALL

-- 6C. NON-INTERNAL TRIGGERS ON auth.users (strict ordinary unconditional parity validation:
--     on_auth_user_created AFTER INSERT FOR EACH ROW, tgconstraint=0, tgqual IS NULL,
--     tgdeferrable=false, tginitdeferred=false -> public.handle_new_user()[0-arg, f], tgenabled='O')
SELECT
  '6c_auth_signup_trigger'::text,
  'auth.users'::text,
  t.tgname::text,
  CASE
    WHEN t.tgname <> 'on_auth_user_created' THEN 'OTHER_TRIGGER'
    WHEN (t.tgtype & 1) = 0
      OR (t.tgtype & 2) <> 0
      OR (t.tgtype & 64) <> 0
      OR (t.tgtype & 60) <> 4
      OR t.tgconstraint <> 0::oid
      OR pg_catalog.pg_get_triggerdef(t.oid, true) LIKE 'CREATE CONSTRAINT TRIGGER%'
      OR t.tgqual IS NOT NULL
      OR t.tgdeferrable IS DISTINCT FROM FALSE
      OR t.tginitdeferred IS DISTINCT FROM FALSE
      OR pn.nspname <> 'public'
      OR p.proname <> 'handle_new_user'
      OR p.pronargs <> 0
      OR p.prokind <> 'f'
      THEN 'MISMATCH'
    WHEN t.tgenabled = 'D' THEN 'DISABLED'
    WHEN t.tgenabled <> 'O' THEN 'MISMATCH'
    ELSE 'MATCH'
  END::text,
  (CASE
    WHEN (t.tgtype & 2) <> 0 THEN 'BEFORE'
    WHEN (t.tgtype & 64) <> 0 THEN 'INSTEAD OF'
    ELSE 'AFTER'
  END || ' ' || pg_catalog.concat_ws(
    ' OR ',
    CASE WHEN (t.tgtype & 4) <> 0 THEN 'INSERT' END,
    CASE WHEN (t.tgtype & 8) <> 0 THEN 'DELETE' END,
    CASE WHEN (t.tgtype & 16) <> 0 THEN 'UPDATE' END,
    CASE WHEN (t.tgtype & 32) <> 0 THEN 'TRUNCATE' END
  ) || ' ' || CASE
    WHEN (t.tgtype & 1) <> 0 THEN 'FOR EACH ROW'
    ELSE 'FOR EACH STATEMENT'
  END || ' [tgenabled=' || t.tgenabled::text
    || '; tgconstraint=' || t.tgconstraint::text
    || '; tgdeferrable=' || t.tgdeferrable::text
    || '; tginitdeferred=' || t.tginitdeferred::text
    || '; has_when=' || (t.tgqual IS NOT NULL)::text || ']')::text,
  (pn.nspname::text || '.' || p.proname::text || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')'
    || ' [pronargs=' || p.pronargs::text || ', prokind=' || p.prokind::text || ']')::text,
  ('owner=' || pg_catalog.pg_get_userbyid(p.proowner)::text
    || '; secdef=' || p.prosecdef::text
    || '; config=' || COALESCE(pg_catalog.array_to_string(p.proconfig, ', '), '<UNSET>')
    || COALESCE(
      NULLIF('; checks=' || pg_catalog.concat_ws(', ',
        CASE WHEN t.tgname = 'on_auth_user_created' AND (t.tgtype & 1) = 0 THEN 'level!=ROW' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND ((t.tgtype & 2) <> 0 OR (t.tgtype & 64) <> 0) THEN 'timing!=AFTER' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND (t.tgtype & 60) <> 4 THEN 'event!=INSERT_ONLY' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND (t.tgconstraint <> 0::oid OR pg_catalog.pg_get_triggerdef(t.oid, true) LIKE 'CREATE CONSTRAINT TRIGGER%') THEN 'constraint_trigger_not_ordinary(tgconstraint=' || t.tgconstraint::text || ')' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND t.tgqual IS NOT NULL THEN 'conditional_when_present(tgqual IS NOT NULL)' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND t.tgdeferrable IS DISTINCT FROM FALSE THEN 'tgdeferrable=' || t.tgdeferrable::text || '!=false' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND t.tginitdeferred IS DISTINCT FROM FALSE THEN 'tginitdeferred=' || t.tginitdeferred::text || '!=false' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND (pn.nspname <> 'public' OR p.proname <> 'handle_new_user' OR p.pronargs <> 0 OR p.prokind <> 'f') THEN 'target_fn!=public.handle_new_user()[0-arg,f]' END,
        CASE WHEN t.tgname = 'on_auth_user_created' AND t.tgenabled <> 'O' THEN 'tgenabled=' || t.tgenabled::text || '!=O' END
      ), '; checks='),
      '; checks=ALL_EXPECTED_OK'
    ))::text,
  (pg_catalog.pg_get_triggerdef(t.oid, true) || E'\n---\n' || COALESCE(pg_catalog.pg_get_functiondef(p.oid), '<NO SQL DEF>'))::text
FROM pg_catalog.pg_trigger t
JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
JOIN pg_catalog.pg_proc p ON p.oid = t.tgfoid
JOIN pg_catalog.pg_namespace pn ON pn.oid = p.pronamespace
WHERE n.nspname = 'auth'
  AND c.relname = 'users'
  AND NOT t.tgisinternal

UNION ALL

-- 6C (MISSING SENTINEL). Explicitly flags if on_auth_user_created is absent on auth.users
SELECT
  '6c_auth_signup_trigger'::text,
  'auth.users'::text,
  'on_auth_user_created'::text,
  'MISSING'::text,
  '<NONE>'::text,
  '<NONE>'::text,
  'expected=AFTER INSERT FOR EACH ROW (ordinary, unconditional, non-deferrable) -> public.handle_new_user() [0-arg, f], tgenabled=O'::text,
  'Expected trigger on_auth_user_created on auth.users was not found'::text
WHERE NOT EXISTS (
  SELECT 1
  FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'auth'
    AND c.relname = 'users'
    AND NOT t.tgisinternal
    AND t.tgname = 'on_auth_user_created'
)

UNION ALL

-- 7A. ALL CONSTRAINTS (PRIMARY KEY, FOREIGN KEY, UNIQUE, CHECK)
SELECT
  '7a_constraints'::text,
  tt.table_name,
  con.conname::text,
  CASE con.contype
    WHEN 'p' THEN 'PRIMARY KEY'
    WHEN 'f' THEN 'FOREIGN KEY'
    WHEN 'u' THEN 'UNIQUE'
    WHEN 'c' THEN 'CHECK'
    ELSE con.contype::text
  END::text,
  CASE WHEN con.convalidated THEN 'VALIDATED' ELSE 'NOT VALIDATED' END::text,
  NULL::text,
  NULL::text,
  pg_catalog.pg_get_constraintdef(con.oid, true)::text
FROM target_tables tt
JOIN pg_catalog.pg_constraint con ON con.conrelid = tt.relid
WHERE con.contype IN ('p', 'f', 'u', 'c')

UNION ALL

-- 7B. ALL INDEXES ON THE SEVEN TABLES
SELECT
  '7b_indexes'::text,
  tt.table_name,
  ic.relname::text,
  ('is_unique=' || i.indisunique::text)::text,
  ('is_primary=' || i.indisprimary::text)::text,
  ('is_valid=' || i.indisvalid::text)::text,
  NULL::text,
  pg_catalog.pg_get_indexdef(ic.oid)::text
FROM target_tables tt
JOIN pg_catalog.pg_index i ON i.indrelid = tt.relid
JOIN pg_catalog.pg_class ic ON ic.oid = i.indexrelid

ORDER BY audit_section, target_object, item_name, detail_1;
