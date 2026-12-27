/**
 * ReadySphere Phase 7 — Supabase Institutional Membership & Platform Approval Repository
 *
 * Strictly uses the authenticated Supabase client (anon/publishable key + user JWT) so all reads
 * and writes remain governed by PostgreSQL RLS and SECURITY DEFINER database triggers/RPCs.
 * Zero service-role keys, zero auto-verification bypasses, and zero local fake persistence.
 */

import {
  supabase,
  getSupabaseDiagnostics,
  type Campus,
  type Institution,
  type InstitutionRole,
  type MembershipStatus,
  type VerificationStatus,
} from "@/lib/supabase";
import {
  canAdministerTenantInstitution,
  isAssignableTenantId,
  type TenantAuthContext,
} from "./building-repository";

export interface RepoResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface DirectoryInstitutionWithCampuses {
  institution: Institution;
  campuses: Campus[];
}

export interface InstitutionalMemberRecord {
  membershipId: string;
  userId: string;
  institutionId: string;
  campusId: string | null;
  campusName: string | null;
  fullName: string;
  email: string;
  role: InstitutionRole;
  status: MembershipStatus;
  createdAt?: string;
  updatedAt?: string;
}

function isRpcMissingError(msg: string | undefined): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes("does not exist") ||
    lower.includes("could not find the function") ||
    lower.includes("42883") ||
    lower.includes("pgrst202")
  );
}

/**
 * Loads verified public institutions and their active non-archived campuses so an
 * authenticated student can select their college/university and campus before requesting access.
 */
export async function listVerifiedInstitutionsDirectory(): Promise<
  RepoResult<DirectoryInstitutionWithCampuses[]>
> {
  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    const { data: instRows, error: instErr } = await supabase
      .from("institutions")
      .select("id, name, institution_type, country, state_region, city, address, verification_status, created_at")
      .eq("verification_status", "verified")
      .order("name", { ascending: true });

    if (instErr) {
      return { ok: false, error: instErr.message || "Failed to load verified institutions." };
    }

    const institutions = ((instRows ?? []) as Institution[]).filter((i) =>
      isAssignableTenantId(i.id),
    );
    if (institutions.length === 0) {
      return { ok: true, data: [] };
    }

    const instIds = institutions.map((i) => i.id);
    const { data: campusRows } = await supabase
      .from("campuses")
      .select("id, institution_id, name, address, archived_at")
      .in("institution_id", instIds)
      .is("archived_at", null)
      .order("name", { ascending: true });

    const campusesByInst = new Map<string, Campus[]>();
    for (const c of (campusRows ?? []) as Campus[]) {
      if (c.archived_at) continue;
      const list = campusesByInst.get(c.institution_id) ?? [];
      list.push(c);
      campusesByInst.set(c.institution_id, list);
    }

    return {
      ok: true,
      data: institutions.map((inst) => ({
        institution: inst,
        campuses: campusesByInst.get(inst.id) ?? [],
      })),
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unexpected error loading institution directory.",
    };
  }
}

/**
 * Submits a student membership request in 'pending' status via the verified PostgreSQL RPC.
 * Students cannot self-approve ('active') or self-assign teacher/admin roles.
 */
export async function requestStudentInstitutionMembership(params: {
  userId: string | null | undefined;
  institutionId: string;
  campusId?: string | null;
}): Promise<RepoResult<{ membershipId: string }>> {
  if (!params.userId) {
    return {
      ok: false,
      error: "Authentication required: Sign in before requesting institutional membership.",
    };
  }
  if (!isAssignableTenantId(params.institutionId)) {
    return { ok: false, error: "Please select a valid verified institution." };
  }

  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    if (typeof supabase.rpc !== "function") {
      return {
        ok: false,
        error:
          "Supabase RPC client unavailable. Apply migration 20261214000001_phase7_membership_onboarding.sql to enable student membership requests.",
      };
    }

    const { data, error } = await supabase.rpc("request_institution_membership", {
      p_institution_id: params.institutionId,
      p_campus_id: params.campusId?.trim() || null,
    });

    if (error) {
      if (isRpcMissingError(error.message)) {
        return {
          ok: false,
          error:
            "Student membership request RPC is not installed yet. Apply migration 20261214000001_phase7_membership_onboarding.sql in Supabase first.",
        };
      }
      return { ok: false, error: error.message || "Unable to submit membership request." };
    }

    if (!data) {
      return { ok: false, error: "Database did not return a membership request identifier." };
    }

    return { ok: true, data: { membershipId: String(data) } };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to submit membership request.",
    };
  }
}

/**
 * Lists institutional members strictly scoped to the administrator's authorized institution.
 * Uses RPC when installed, or safe scoped table queries if migration RPC is not yet present.
 */
export async function listInstitutionMembersForAdmin(
  authCtx: TenantAuthContext,
  institutionId: string,
): Promise<RepoResult<InstitutionalMemberRecord[]>> {
  const perm = canAdministerTenantInstitution(authCtx, institutionId);
  if (!perm.allowed) {
    return { ok: false, error: perm.reason ?? "Institution administrator authorization required." };
  }

  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    if (typeof supabase.rpc === "function") {
      const { data: rpcRows, error: rpcErr } = await supabase.rpc("list_institution_members", {
        p_institution_id: institutionId,
      });

      if (!rpcErr && Array.isArray(rpcRows)) {
        return {
          ok: true,
          data: rpcRows.map((row: Record<string, unknown>) => ({
            membershipId: String(row["membership_id"] ?? row["id"] ?? ""),
            userId: String(row["user_id"] ?? ""),
            institutionId: String(row["institution_id"] ?? institutionId),
            campusId: row["campus_id"] ? String(row["campus_id"]) : null,
            campusName: row["campus_name"] ? String(row["campus_name"]) : null,
            fullName: String(row["full_name"] ?? "Registered Member"),
            email: String(row["email"] ?? ""),
            role: (row["role"] as InstitutionRole) ?? "student",
            status: (row["status"] as MembershipStatus) ?? "pending",
            ...(row["created_at"] ? { createdAt: String(row["created_at"]) } : {}),
            ...(row["updated_at"] ? { updatedAt: String(row["updated_at"]) } : {}),
          })),
        };
      }

      if (rpcErr && !isRpcMissingError(rpcErr.message)) {
        return { ok: false, error: rpcErr.message };
      }
    }

    // Scoped fallback query protected by institution_memberships SELECT RLS
    const { data: rows, error: rowsErr } = await supabase
      .from("institution_memberships")
      .select("id, user_id, institution_id, campus_id, role, status, created_at, updated_at")
      .eq("institution_id", institutionId)
      .order("created_at", { ascending: false });

    if (rowsErr) {
      return { ok: false, error: rowsErr.message || "Unable to fetch institutional members." };
    }

    const memberships = (rows ?? []) as Array<{
      id: string;
      user_id: string;
      institution_id: string;
      campus_id: string | null;
      role: InstitutionRole;
      status: MembershipStatus;
      created_at?: string;
      updated_at?: string;
    }>;

    if (memberships.length === 0) {
      return { ok: true, data: [] };
    }

    const userIds = Array.from(new Set(memberships.map((m) => m.user_id)));
    const campusIds = Array.from(
      new Set(memberships.map((m) => m.campus_id).filter((c): c is string => Boolean(c))),
    );

    const [profilesRes, campusesRes] = await Promise.all([
      supabase.from("profiles").select("id, full_name").in("id", userIds),
      campusIds.length > 0
        ? supabase.from("campuses").select("id, name").eq("institution_id", institutionId).in("id", campusIds)
        : Promise.resolve({ data: [] as Array<{ id: string; name: string }>, error: null }),
    ]);

    const nameMap = new Map<string, string>();
    for (const p of (profilesRes.data ?? []) as Array<{ id: string; full_name: string }>) {
      nameMap.set(p.id, p.full_name);
    }
    const campusMap = new Map<string, string>();
    for (const c of (campusesRes.data ?? []) as Array<{ id: string; name: string }>) {
      campusMap.set(c.id, c.name);
    }

    return {
      ok: true,
      data: memberships.map((m) => ({
        membershipId: m.id,
        userId: m.user_id,
        institutionId: m.institution_id,
        campusId: m.campus_id,
        campusName: m.campus_id ? (campusMap.get(m.campus_id) ?? null) : null,
        fullName: nameMap.get(m.user_id) ?? "Registered Member",
        email: "",
        role: m.role,
        status: m.status,
        ...(m.created_at ? { createdAt: m.created_at } : {}),
        ...(m.updated_at ? { updatedAt: m.updated_at } : {}),
      })),
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to load institution members.",
    };
  }
}

/**
 * Updates a membership status (approve -> active, reject -> rejected, suspend -> suspended)
 * strictly within the caller's administered institution.
 */
export async function reviewInstitutionMembership(
  authCtx: TenantAuthContext,
  params: {
    membershipId: string;
    institutionId: string;
    nextStatus: MembershipStatus;
    campusId?: string | null;
    role?: InstitutionRole | null;
  },
): Promise<RepoResult<{ membershipId: string }>> {
  const perm = canAdministerTenantInstitution(authCtx, params.institutionId);
  if (!perm.allowed) {
    return { ok: false, error: perm.reason ?? "Institution administrator authorization required." };
  }

  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    if (typeof supabase.rpc === "function") {
      const { data, error } = await supabase.rpc("review_institution_membership", {
        p_membership_id: params.membershipId,
        p_status: params.nextStatus,
        p_campus_id: params.campusId ?? null,
        p_role: params.role ?? null,
      });

      if (!error) {
        return { ok: true, data: { membershipId: String(data ?? params.membershipId) } };
      }
      if (!isRpcMissingError(error.message)) {
        return { ok: false, error: error.message || "Membership update rejected by database." };
      }
    }

    // Scoped fallback update (enforces exact institution_id match via filter + RLS)
    const patch: Record<string, unknown> = { status: params.nextStatus };
    if (params.campusId !== undefined) patch["campus_id"] = params.campusId;
    if (params.role !== undefined && params.role !== null) patch["role"] = params.role;

    const { data: updated, error: updErr } = await supabase
      .from("institution_memberships")
      .update(patch)
      .eq("id", params.membershipId)
      .eq("institution_id", params.institutionId)
      .select("id")
      .maybeSingle();

    if (updErr) {
      return { ok: false, error: updErr.message || "Unable to update membership record." };
    }
    if (!updated) {
      return {
        ok: false,
        error: "Membership record not found in your active institution or write denied by RLS.",
      };
    }
    return { ok: true, data: { membershipId: String(updated.id) } };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to review institutional membership.",
    };
  }
}

/**
 * Provisions an existing signed-up ReadySphere user into the admin's institution by email.
 */
export async function inviteInstitutionMemberByEmail(
  authCtx: TenantAuthContext,
  params: {
    institutionId: string;
    email: string;
    role: "teacher" | "student";
    campusId?: string | null;
  },
): Promise<RepoResult<{ membershipId: string }>> {
  const perm = canAdministerTenantInstitution(authCtx, params.institutionId);
  if (!perm.allowed) {
    return { ok: false, error: perm.reason ?? "Institution administrator authorization required." };
  }
  if (!params.email.trim() || !params.email.includes("@")) {
    return { ok: false, error: "Please enter a valid registered email address." };
  }

  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    if (typeof supabase.rpc !== "function") {
      return {
        ok: false,
        error:
          "Supabase RPC client unavailable. Apply migration 20261214000001_phase7_membership_onboarding.sql to provision members by email.",
      };
    }

    const { data, error } = await supabase.rpc("invite_institution_member", {
      p_institution_id: params.institutionId,
      p_email: params.email.trim().toLowerCase(),
      p_role: params.role,
      p_campus_id: params.campusId ?? null,
    });

    if (error) {
      if (isRpcMissingError(error.message)) {
        return {
          ok: false,
          error:
            "invite_institution_member RPC is not installed yet. Apply migration 20261214000001_phase7_membership_onboarding.sql or approve pending student requests once submitted.",
        };
      }
      return { ok: false, error: error.message || "Failed to provision institutional member." };
    }

    return { ok: true, data: { membershipId: String(data ?? "provisioned") } };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unexpected error provisioning member.",
    };
  }
}

/**
 * Lists all educational institutions across pending, verified, and rejected states strictly
 * for global ReadySphere platform administrators.
 */
export async function listInstitutionsForPlatformAdmin(
  isPlatformAdmin: boolean,
): Promise<RepoResult<Institution[]>> {
  if (!isPlatformAdmin) {
    return {
      ok: false,
      error:
        "Forbidden: Global Platform Administrator privileges required to inspect pending institution registrations.",
    };
  }

  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    const { data, error } = await supabase
      .from("institutions")
      .select(
        "id, name, institution_type, country, state_region, city, address, verification_status, created_at, created_by",
      )
      .order("created_at", { ascending: false });

    if (error) {
      return { ok: false, error: error.message || "Failed to load institution registrations." };
    }

    return { ok: true, data: (data ?? []) as Institution[] };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unexpected error listing institutions.",
    };
  }
}

/**
 * Approves ('verified') or rejects ('rejected') an institution registration strictly as Platform Admin.
 */
export async function reviewInstitutionByPlatformAdmin(
  isPlatformAdmin: boolean,
  params: {
    institutionId: string;
    decision: Extract<VerificationStatus, "verified" | "rejected">;
  },
): Promise<RepoResult<{ institutionId: string; status: VerificationStatus }>> {
  if (!isPlatformAdmin) {
    return {
      ok: false,
      error:
        "Forbidden: Only global ReadySphere platform administrators may verify or reject institution registrations.",
    };
  }

  const diag = getSupabaseDiagnostics();
  if (!diag.isConfigured) {
    return { ok: false, error: "Supabase database connection is not configured." };
  }

  try {
    if (typeof supabase.rpc === "function") {
      const { data, error } = await supabase.rpc("review_institution_registration", {
        p_institution_id: params.institutionId,
        p_decision: params.decision,
      });

      if (!error) {
        return {
          ok: true,
          data: {
            institutionId: String(data ?? params.institutionId),
            status: params.decision,
          },
        };
      }
      if (!isRpcMissingError(error.message)) {
        return { ok: false, error: error.message || "Verification update denied by database." };
      }
    }

    const { data: updated, error: updErr } = await supabase
      .from("institutions")
      .update({ verification_status: params.decision })
      .eq("id", params.institutionId)
      .select("id, verification_status")
      .maybeSingle();

    if (updErr) {
      return { ok: false, error: updErr.message || "Unable to update institution status." };
    }
    if (!updated) {
      return {
        ok: false,
        error: "Institution update blocked by RLS policy. Ensure Phase 7 platform admin migration is applied.",
      };
    }

    return {
      ok: true,
      data: {
        institutionId: String(updated.id),
        status: updated.verification_status as VerificationStatus,
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to review institution registration.",
    };
  }
}
