-- ============================================================================
-- ReadySphere Phase 7 — Additive Institutional Membership & Onboarding Support
-- Migration: 20261214000001_phase7_membership_onboarding.sql
--
-- Prerequisite (committed in prior transaction):
--   20261214000000_phase7_membership_status_enum.sql
--     Adds 'pending' and 'rejected' to public.membership_status.
--
-- Scope (strictly minimal & additive on top of 20261102000001 & 20261214000000):
--   1. Allow authenticated users to list verified institutions' active campuses
--      during onboarding membership selection (without exposing building details).
--   2. Allow active institution_admins to view profiles.full_name of pending/invited/
--      suspended/rejected membership applicants for their OWN verified institution.
--   3. Add safe RLS update policy for is_platform_admin() on public.institutions.
--   4. Provide least-privilege SECURITY DEFINER RPCs:
--        - public.request_institution_membership(institution_id, campus_id)
--        - public.review_institution_membership(membership_id, status, campus_id, role)
--        - public.list_institution_members(institution_id)
--        - public.invite_institution_member(institution_id, email, role, campus_id)
--        - public.review_institution_registration(institution_id, decision)
--   Note: Existing RLS + immutability triggers remain intact; never auto-verifies
--   students or grants role/institution self-escalation.
-- ============================================================================

-- 1. Allow authenticated platform administrators to update institution verification status
DROP POLICY IF EXISTS "Platform admins update institution verification" ON public.institutions;
CREATE POLICY "Platform admins update institution verification"
  ON public.institutions
  FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- 3. Allow authenticated learners selecting a verified institution to read its active campuses
--    (Building floors, rooms, exits, and routes remain restricted to active verified members)
DROP POLICY IF EXISTS "Authenticated users list verified institution campuses" ON public.campuses;
CREATE POLICY "Authenticated users list verified institution campuses"
  ON public.campuses
  FOR SELECT
  TO authenticated
  USING (
    archived_at IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.institutions i
      WHERE i.id = campuses.institution_id
        AND i.verification_status = 'verified'::public.verification_status
    )
  );

-- 4. Update can_view_profile so institution_admins can inspect applicant names within
--    their own verified institution regardless of pending/invited/suspended/rejected status,
--    while keeping teachers strictly limited to active members of their campus/institution.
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
        AND m_viewer.status = 'active'::public.membership_status
        AND i.verification_status = 'verified'::public.verification_status
        AND m_viewer.role IN ('teacher'::public.institution_role, 'institution_admin'::public.institution_role)
        AND m_target.user_id = p_target_id
        AND (
          (
            m_viewer.role = 'institution_admin'::public.institution_role
            AND (
              m_target.status::text IN ('active', 'pending', 'invited', 'suspended', 'rejected')
            )
          )
          OR (
            m_viewer.role = 'teacher'::public.institution_role
            AND m_target.status = 'active'::public.membership_status
            AND (
              m_viewer.campus_id IS NULL
              OR (m_target.campus_id IS NOT NULL AND m_viewer.campus_id = m_target.campus_id)
            )
          )
        )
    )
  );
$$;

REVOKE ALL ON FUNCTION public.can_view_profile(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_profile(UUID) TO authenticated, service_role;

-- 5. Narrow RPC-only session authorization helper in readysphere_private
--    Allows request_institution_membership() to submit/resubmit a student 'pending' request
--    without opening raw table INSERT/UPDATE RLS to students.
CREATE OR REPLACE FUNCTION readysphere_private.is_student_membership_request_rpc()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pg_catalog.current_setting('readysphere.student_membership_rpc', true) = '1';
$$;

REVOKE ALL ON FUNCTION readysphere_private.is_student_membership_request_rpc() FROM PUBLIC, anon, authenticated, service_role;

-- Update enforce_membership_integrity to permit the scoped student self-request path strictly
-- when invoked via request_institution_membership() AND targeting 'student' + 'pending' on a
-- verified institution.
CREATE OR REPLACE FUNCTION public.enforce_membership_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
  v_inst_status public.verification_status;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    IF (readysphere_private.is_trusted_db_admin()) THEN
      RETURN OLD;
    END IF;
    IF (readysphere_private.is_service_role() OR auth.uid() IS NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Authenticated administrator required to delete membership';
    END IF;
    IF (OLD.role = 'institution_admin'::public.institution_role AND NOT public.is_platform_admin()) THEN
      RAISE EXCEPTION 'Unauthorized: Only platform administrators can delete institution_admin memberships';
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

    IF (public.is_institution_admin(NEW.institution_id) OR public.is_platform_admin()) THEN
      IF (NEW.role = 'institution_admin'::public.institution_role AND NOT public.is_platform_admin()) THEN
        RAISE EXCEPTION 'Unauthorized: Only platform administrators can provision institution_admin memberships';
      END IF;

      NEW.created_by := auth.uid();
      NEW.created_at := pg_catalog.now();
      NEW.updated_at := pg_catalog.now();
      RETURN NEW;
    END IF;

    -- Narrow student self-request exception strictly via SECURITY DEFINER RPC
    IF (
      readysphere_private.is_student_membership_request_rpc()
      AND NEW.user_id = auth.uid()
      AND NEW.role = 'student'::public.institution_role
      AND NEW.status::text = 'pending'
    ) THEN
      SELECT i.verification_status INTO v_inst_status
      FROM public.institutions i
      WHERE i.id = NEW.institution_id;

      IF (v_inst_status IS DISTINCT FROM 'verified'::public.verification_status) THEN
        RAISE EXCEPTION 'Unauthorized: Cannot request membership in an unverified institution';
      END IF;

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

  -- Allow rejected student to re-request via request_institution_membership() strictly back to pending
  IF (
    readysphere_private.is_student_membership_request_rpc()
    AND OLD.user_id = auth.uid()
    AND OLD.role = 'student'::public.institution_role
    AND OLD.status::text = 'rejected'
    AND NEW.user_id = OLD.user_id
    AND NEW.institution_id = OLD.institution_id
    AND NEW.role = 'student'::public.institution_role
    AND NEW.status::text = 'pending'
    AND NEW.created_at = OLD.created_at
    AND NEW.created_by IS NOT DISTINCT FROM OLD.created_by
  ) THEN
    IF (NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Unauthorized: Cannot resubmit membership request onto an archived campus';
    END IF;

    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
  END IF;

  IF (NOT public.is_institution_admin(OLD.institution_id) AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Only institution administrators can alter memberships';
  END IF;

  IF (
    OLD.role = 'institution_admin'::public.institution_role
    AND NOT public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can modify existing institution_admin memberships';
  END IF;

  IF (
    NEW.role = 'institution_admin'::public.institution_role
    AND NEW.role IS DISTINCT FROM OLD.role
    AND NOT public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can elevate a membership to institution_admin';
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

  IF (
    NEW.status = 'active'::public.membership_status
    AND OLD.status::text IS DISTINCT FROM 'active'
    AND NEW.campus_id IS NOT NULL
    AND v_campus_archived IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Cannot approve or activate membership assigned to an archived campus';
  END IF;

  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_membership_integrity() FROM PUBLIC, anon, authenticated, service_role;

-- 6. Student Membership Request RPC
CREATE OR REPLACE FUNCTION public.request_institution_membership(
  p_institution_id UUID,
  p_campus_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inst_status public.verification_status;
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
  v_existing public.institution_memberships%ROWTYPE;
  v_membership_id UUID;
  v_effective_campus_id UUID;
BEGIN
  IF (auth.uid() IS NULL OR readysphere_private.is_service_role()) THEN
    RAISE EXCEPTION 'Authentication required to request institutional membership';
  END IF;

  SELECT i.verification_status
  INTO v_inst_status
  FROM public.institutions i
  WHERE i.id = p_institution_id;

  IF (v_inst_status IS NULL) THEN
    RAISE EXCEPTION 'Selected educational institution does not exist';
  END IF;

  IF (v_inst_status IS DISTINCT FROM 'verified'::public.verification_status) THEN
    RAISE EXCEPTION 'Membership requests can only be submitted to verified educational institutions';
  END IF;

  IF (p_campus_id IS NOT NULL) THEN
    SELECT c.institution_id, c.archived_at
    INTO v_campus_inst, v_campus_archived
    FROM public.campuses c
    WHERE c.id = p_campus_id;

    IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM p_institution_id) THEN
      RAISE EXCEPTION 'Selected campus does not belong to the chosen institution';
    END IF;
    IF (v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Selected campus is archived and no longer accepts new requests';
    END IF;
  END IF;

  SELECT *
  INTO v_existing
  FROM public.institution_memberships m
  WHERE m.user_id = auth.uid()
    AND m.institution_id = p_institution_id
    AND m.role = 'student'::public.institution_role
  FOR UPDATE;

  IF FOUND THEN
    IF (v_existing.status::text = 'active') THEN
      RAISE EXCEPTION 'You already hold an active student membership in this institution';
    END IF;
    IF (v_existing.status::text = 'suspended') THEN
      RAISE EXCEPTION 'Your membership in this institution is suspended. Contact your institution administrator.';
    END IF;
    IF (v_existing.status::text IN ('pending', 'invited')) THEN
      RETURN v_existing.id;
    END IF;

    -- Re-submit a previously rejected student request
    v_effective_campus_id := COALESCE(p_campus_id, v_existing.campus_id);
    IF (v_effective_campus_id IS NOT NULL AND p_campus_id IS NULL) THEN
      SELECT c.institution_id, c.archived_at
      INTO v_campus_inst, v_campus_archived
      FROM public.campuses c
      WHERE c.id = v_effective_campus_id;

      IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM p_institution_id) THEN
        RAISE EXCEPTION 'Previously assigned campus no longer belongs to the chosen institution';
      END IF;
      IF (v_campus_archived IS NOT NULL) THEN
        RAISE EXCEPTION 'Previously assigned campus is archived. Please select an active campus before re-submitting.';
      END IF;
    END IF;

    PERFORM pg_catalog.set_config('readysphere.student_membership_rpc', '1', true);
    UPDATE public.institution_memberships
    SET status = 'pending'::public.membership_status,
        campus_id = v_effective_campus_id,
        updated_at = pg_catalog.now()
    WHERE id = v_existing.id
    RETURNING id INTO v_membership_id;
    RETURN v_membership_id;
  END IF;

  PERFORM pg_catalog.set_config('readysphere.student_membership_rpc', '1', true);
  INSERT INTO public.institution_memberships (
    user_id, institution_id, campus_id, role, status, created_by
  ) VALUES (
    auth.uid(), p_institution_id, p_campus_id, 'student'::public.institution_role, 'pending'::public.membership_status, auth.uid()
  )
  RETURNING id INTO v_membership_id;

  RETURN v_membership_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_institution_membership(UUID, UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.request_institution_membership(UUID, UUID) TO authenticated;

-- 7. Institution Admin Roster Listing RPC (Scoped strictly to caller's administered institution)
CREATE OR REPLACE FUNCTION public.list_institution_members(p_institution_id UUID)
RETURNS TABLE (
  membership_id UUID,
  user_id UUID,
  institution_id UUID,
  campus_id UUID,
  campus_name TEXT,
  full_name TEXT,
  email TEXT,
  role public.institution_role,
  status public.membership_status,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (auth.uid() IS NULL OR readysphere_private.is_service_role()) THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF (NOT public.is_institution_admin(p_institution_id) AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Institution administrator privileges required to view institutional roster';
  END IF;

  RETURN QUERY
  SELECT
    m.id AS membership_id,
    m.user_id,
    m.institution_id,
    m.campus_id,
    c.name AS campus_name,
    COALESCE(p.full_name, 'Registered Member') AS full_name,
    COALESCE(u.email::text, '') AS email,
    m.role,
    m.status,
    m.created_at,
    m.updated_at
  FROM public.institution_memberships m
  LEFT JOIN public.profiles p ON p.id = m.user_id
  LEFT JOIN auth.users u ON u.id = m.user_id
  LEFT JOIN public.campuses c ON c.id = m.campus_id
  WHERE m.institution_id = p_institution_id
  ORDER BY
    CASE m.status::text
      WHEN 'pending' THEN 0
      WHEN 'invited' THEN 1
      WHEN 'active' THEN 2
      WHEN 'suspended' THEN 3
      ELSE 4
    END,
    m.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_institution_members(UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.list_institution_members(UUID) TO authenticated;

-- 8. Institution Admin Membership Review RPC (Approve / Reject / Suspend / Reactivate)
CREATE OR REPLACE FUNCTION public.review_institution_membership(
  p_membership_id UUID,
  p_status public.membership_status,
  p_campus_id UUID DEFAULT NULL,
  p_role public.institution_role DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_mem public.institution_memberships%ROWTYPE;
  v_effective_campus_id UUID;
  v_campus_inst UUID;
  v_campus_archived TIMESTAMPTZ;
BEGIN
  IF (auth.uid() IS NULL OR readysphere_private.is_service_role()) THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
  INTO v_mem
  FROM public.institution_memberships m
  WHERE m.id = p_membership_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membership record not found';
  END IF;

  IF (NOT public.is_institution_admin(v_mem.institution_id) AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Cannot review memberships belonging to another institution';
  END IF;

  IF (v_mem.user_id = auth.uid() AND v_mem.role = 'institution_admin'::public.institution_role AND p_status IS DISTINCT FROM 'active'::public.membership_status) THEN
    RAISE EXCEPTION 'Primary institution administrator cannot suspend or deactivate themselves';
  END IF;

  IF (
    v_mem.role = 'institution_admin'::public.institution_role
    AND NOT public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can modify existing institution_admin memberships';
  END IF;

  IF (
    p_role = 'institution_admin'::public.institution_role
    AND v_mem.role IS DISTINCT FROM 'institution_admin'::public.institution_role
    AND NOT public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can elevate a membership to institution_admin';
  END IF;

  v_effective_campus_id := COALESCE(p_campus_id, v_mem.campus_id);
  IF (v_effective_campus_id IS NOT NULL) THEN
    SELECT c.institution_id, c.archived_at
    INTO v_campus_inst, v_campus_archived
    FROM public.campuses c
    WHERE c.id = v_effective_campus_id;

    IF (v_campus_inst IS NULL OR v_campus_inst IS DISTINCT FROM v_mem.institution_id) THEN
      RAISE EXCEPTION 'Unauthorized: Membership campus does not belong to the target institution';
    END IF;

    IF (p_status = 'active'::public.membership_status AND v_campus_archived IS NOT NULL) THEN
      RAISE EXCEPTION 'Cannot approve or activate membership for an archived campus. Assign an active campus first.';
    END IF;
  END IF;

  UPDATE public.institution_memberships
  SET status = p_status,
      campus_id = v_effective_campus_id,
      role = COALESCE(p_role, role),
      updated_at = pg_catalog.now()
  WHERE id = v_mem.id;

  RETURN v_mem.id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_institution_membership(UUID, public.membership_status, UUID, public.institution_role) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.review_institution_membership(UUID, public.membership_status, UUID, public.institution_role) TO authenticated;

-- 9. Institution Admin Direct Provisioning by Existing User Email
CREATE OR REPLACE FUNCTION public.invite_institution_member(
  p_institution_id UUID,
  p_email TEXT,
  p_role public.institution_role DEFAULT 'teacher'::public.institution_role,
  p_campus_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean_email TEXT;
  v_target_uid UUID;
  v_membership_id UUID;
BEGIN
  IF (auth.uid() IS NULL OR readysphere_private.is_service_role()) THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF (NOT public.is_institution_admin(p_institution_id) AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Institution administrator privileges required';
  END IF;

  IF (p_role = 'institution_admin'::public.institution_role AND NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Only verified platform administrators can elevate an account to institution_admin via invitation';
  END IF;

  v_clean_email := pg_catalog.lower(NULLIF(pg_catalog.btrim(p_email), ''));
  IF (v_clean_email IS NULL OR v_clean_email NOT LIKE '%@%') THEN
    RAISE EXCEPTION 'Please enter a valid registered institutional email address';
  END IF;

  SELECT u.id
  INTO v_target_uid
  FROM auth.users u
  WHERE pg_catalog.lower(u.email) = v_clean_email
  LIMIT 1;

  IF (v_target_uid IS NULL) THEN
    RAISE EXCEPTION 'No ReadySphere account exists for "%". Ask the user to register first before assigning membership.', v_clean_email;
  END IF;

  INSERT INTO public.institution_memberships (
    user_id, institution_id, campus_id, role, status, created_by
  ) VALUES (
    v_target_uid, p_institution_id, p_campus_id, p_role, 'active'::public.membership_status, auth.uid()
  )
  ON CONFLICT (user_id, institution_id, role)
  DO UPDATE SET
    status = 'active'::public.membership_status,
    campus_id = COALESCE(EXCLUDED.campus_id, public.institution_memberships.campus_id),
    updated_at = pg_catalog.now()
  RETURNING id INTO v_membership_id;

  RETURN v_membership_id;
END;
$$;

REVOKE ALL ON FUNCTION public.invite_institution_member(UUID, TEXT, public.institution_role, UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.invite_institution_member(UUID, TEXT, public.institution_role, UUID) TO authenticated;

-- 10. Platform Administrator Institution Approval / Rejection RPC
CREATE OR REPLACE FUNCTION public.review_institution_registration(
  p_institution_id UUID,
  p_decision public.verification_status
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (auth.uid() IS NULL OR readysphere_private.is_service_role()) THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF (NOT public.is_platform_admin()) THEN
    RAISE EXCEPTION 'Unauthorized: Platform administrator privileges required to verify or reject institutions';
  END IF;

  IF (p_decision NOT IN ('verified'::public.verification_status, 'rejected'::public.verification_status)) THEN
    RAISE EXCEPTION 'Invalid verification decision: must be verified or rejected';
  END IF;

  UPDATE public.institutions
  SET verification_status = p_decision
  WHERE id = p_institution_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Institution record not found';
  END IF;

  RETURN p_institution_id;
END;
$$;

REVOKE ALL ON FUNCTION public.review_institution_registration(UUID, public.verification_status) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.review_institution_registration(UUID, public.verification_status) TO authenticated;
