/**
 * ReadySphere — Live Staging Runtime RLS & Phase 7 Authorization Test Suite
 *
 * Target: readysphere-staging ONLY (never run against production).
 *
 * Required Environment Variables for Live Execution:
 *   - RUN_LIVE_STAGING_RLS=1
 *   - STAGING_SUPABASE_URL (or VITE_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL)
 *   - STAGING_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY)
 *   - SUPABASE_SERVICE_ROLE_KEY (used strictly for auth.admin user create/delete in staging)
 *   - STAGING_PLATFORM_ADMIN_EMAIL
 *   - STAGING_PLATFORM_ADMIN_PASSWORD
 *
 * NOTE: Offline unit tests mock Supabase elsewhere. When live staging env vars are absent
 * (or RUN_LIVE_STAGING_RLS !== "1"), the live suite is skipped so offline runs remain safe,
 * while helper/assertion contract checks still execute offline.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

export interface LiveStagingConfig {
  url: string;
  publishableKey: string;
  serviceRoleKey: string;
  platformAdminEmail: string;
  platformAdminPassword: string;
}

export function resolveLiveStagingConfig(
  env: Record<string, string | undefined> = process.env,
): LiveStagingConfig | null {
  if (env["RUN_LIVE_STAGING_RLS"] !== "1") {
    return null;
  }

  const url =
    env["STAGING_SUPABASE_URL"] ??
    env["VITE_SUPABASE_URL"] ??
    env["NEXT_PUBLIC_SUPABASE_URL"] ??
    "";
  const publishableKey =
    env["STAGING_SUPABASE_PUBLISHABLE_KEY"] ??
    env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
    env["NEXT_PUBLIC_SUPABASE_ANON_KEY"] ??
    "";
  const serviceRoleKey = env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
  const platformAdminEmail = env["STAGING_PLATFORM_ADMIN_EMAIL"] ?? "";
  const platformAdminPassword = env["STAGING_PLATFORM_ADMIN_PASSWORD"] ?? "";

  if (!url || !publishableKey || !serviceRoleKey || !platformAdminEmail || !platformAdminPassword) {
    return null;
  }

  // Optional production URL guard if caller supplies KNOWN_PRODUCTION_SUPABASE_URL
  const prodUrl = env["KNOWN_PRODUCTION_SUPABASE_URL"];
  if (prodUrl && url.replace(/\/+$/, "") === prodUrl.replace(/\/+$/, "")) {
    throw new Error("Refusing to run live RLS suite against production URL.");
  }

  return {
    url,
    publishableKey,
    serviceRoleKey,
    platformAdminEmail,
    platformAdminPassword,
  };
}

/**
 * Builds an authenticated Supabase client using the project publishable key as API key
 * and the signed-in user's JWT as the Authorization Bearer token.
 */
export function createUserScopedClient(
  supabaseUrl: string,
  publishableKey: string,
  accessToken: string,
): SupabaseClient {
  return createClient(supabaseUrl, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export interface QueryOutcome<T = unknown> {
  data?: T | null;
  error: { code?: string | number; message?: string; status?: number } | null;
}

export function expectAuthorizedSuccess<T>(res: QueryOutcome<T>): T {
  expect(res.error).toBeNull();
  return res.data as T;
}

export function expectFilteredEmpty(res: QueryOutcome<unknown[]>): void {
  expect(res.error).toBeNull();
  expect(Array.isArray(res.data) ? res.data : []).toHaveLength(0);
}

export function isPermissionOrPolicyError(err: QueryOutcome["error"]): boolean {
  if (!err) return false;
  const code = String(err.code ?? "");
  const msg = String(err.message ?? "");
  if (code === "42501" || code === "P0001" || code === "403" || err.status === 403) {
    return true;
  }
  return /unauthorized|permission denied|row-level security|only platform administrators|only institution administrators|archived|pending|cannot/i.test(
    msg,
  );
}

export function expectPermissionError(res: QueryOutcome<unknown>): void {
  expect(res.error).not.toBeNull();
  expect(isPermissionOrPolicyError(res.error)).toBe(true);
}

// Offline contract checks so vitest run src/test/rls-runtime.test.ts validates harness logic safely
describe("RLS Runtime Harness Contract (Offline-Safe)", () => {
  it("stays disabled unless RUN_LIVE_STAGING_RLS=1 and all staging variables are explicitly provided", () => {
    expect(resolveLiveStagingConfig({})).toBeNull();
    expect(
      resolveLiveStagingConfig({
        RUN_LIVE_STAGING_RLS: "1",
        STAGING_SUPABASE_URL: "https://staging.supabase.co",
      }),
    ).toBeNull();
    expect(() =>
      resolveLiveStagingConfig({
        RUN_LIVE_STAGING_RLS: "1",
        STAGING_SUPABASE_URL: "https://prod.supabase.co",
        STAGING_SUPABASE_PUBLISHABLE_KEY: "pub",
        SUPABASE_SERVICE_ROLE_KEY: "srv",
        STAGING_PLATFORM_ADMIN_EMAIL: "a@b.c",
        STAGING_PLATFORM_ADMIN_PASSWORD: "pw",
        KNOWN_PRODUCTION_SUPABASE_URL: "https://prod.supabase.co/",
      }),
    ).toThrow(/production/i);
  });

  it("distinguishes empty filtered SELECTs, explicit RLS/trigger errors, and authorized successes", () => {
    expectAuthorizedSuccess({ data: [{ id: "uuid-1" }], error: null });
    expectFilteredEmpty({ data: [], error: null });
    expectPermissionError({
      data: null,
      error: { code: "42501", message: "new row violates row-level security policy" },
    });
    expectPermissionError({
      data: null,
      error: {
        code: "P0001",
        message: "Unauthorized: Only platform administrators can modify existing institution_admin memberships",
      },
    });
  });
});

const liveConfig = resolveLiveStagingConfig();

describe.runIf(Boolean(liveConfig))(
  "ReadySphere Live Staging Multi-Institution & Phase 7 RLS Suite",
  () => {
    const cfg = liveConfig;
    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let adminAuthClient!: SupabaseClient;

    interface TestIdentity {
      id: string;
      email: string;
      token: string;
      client: SupabaseClient;
    }

    const createdUserIds: string[] = [];
    const createdInstitutionIds: string[] = [];

    let platformAdmin!: TestIdentity;
    let founderA!: TestIdentity;
    let coAdminA!: TestIdentity;
    let teacherA!: TestIdentity;
    let studentA1!: TestIdentity;
    let studentA2!: TestIdentity;
    let studentUnaff!: TestIdentity;
    let founderB!: TestIdentity;
    let studentB!: TestIdentity;

    let instAId = "";
    let instBId = "";
    let campusA1Id = "";
    let campusA2Id = "";
    let campusAArchiveId = "";
    let campusB1Id = "";
    let coAdminAMemId = "";
    let teacherAMemId = "";
    let studentA1MemId = "";
    let studentA2MemId = "";

    async function createStagingUser(label: string): Promise<TestIdentity> {
      if (!cfg) throw new Error("Missing live staging configuration");
      const email = `rls-test-${runId}-${label}@example.com`;
      const password = `Rs!${runId}Pwd#9`;

      const { data: created, error: createErr } = await adminAuthClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: `RLS ${label}` },
      });
      if (createErr || !created.user) {
        throw createErr ?? new Error(`Failed creating test user ${email}`);
      }
      createdUserIds.push(created.user.id);

      const authRes = await createClient(cfg.url, cfg.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }).auth.signInWithPassword({ email, password });

      if (authRes.error || !authRes.data.session?.access_token) {
        throw authRes.error ?? new Error(`Failed signing in test user ${email}`);
      }

      const token = authRes.data.session.access_token;
      return {
        id: created.user.id,
        email,
        token,
        client: createUserScopedClient(cfg.url, cfg.publishableKey, token),
      };
    }

    beforeAll(async () => {
      if (!cfg) {
        throw new Error("Live staging environment configuration is missing");
      }
      adminAuthClient = createClient(cfg.url, cfg.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      // 1. Sign in pre-seeded staging Platform Admin (profiles.role = 'admin')
      const paSignIn = await createClient(cfg.url, cfg.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }).auth.signInWithPassword({
        email: cfg.platformAdminEmail,
        password: cfg.platformAdminPassword,
      });
      if (paSignIn.error || !paSignIn.data.user || !paSignIn.data.session?.access_token) {
        throw paSignIn.error ?? new Error("Platform Admin staging login failed");
      }
      platformAdmin = {
        id: paSignIn.data.user.id,
        email: cfg.platformAdminEmail,
        token: paSignIn.data.session.access_token,
        client: createUserScopedClient(
          cfg.url,
          cfg.publishableKey,
          paSignIn.data.session.access_token,
        ),
      };

      // 2. Create isolated run-scoped test identities via auth.admin (never mutates existing users)
      founderA = await createStagingUser("founder-a");
      coAdminA = await createStagingUser("coadmin-a");
      teacherA = await createStagingUser("teacher-a");
      studentA1 = await createStagingUser("student-a1");
      studentA2 = await createStagingUser("student-a2");
      studentUnaff = await createStagingUser("student-unaff");
      founderB = await createStagingUser("founder-b");
      studentB = await createStagingUser("student-b");

      // 3. Founder provisioning: create pending Institution A & Institution B cleanly via RPC
      const regA = await founderA.client.rpc("register_institution", {
        p_name: `RLS Staging Inst A ${runId}`,
        p_institution_type: "university",
        p_country: "India",
        p_state_region: "Karnataka",
        p_city: "Bengaluru",
        p_address: "Test Campus A",
        p_campus_name: "Campus A1",
      });
      instAId = expectAuthorizedSuccess<string>(regA);
      createdInstitutionIds.push(instAId);

      const regB = await founderB.client.rpc("register_institution", {
        p_name: `RLS Staging Inst B ${runId}`,
        p_institution_type: "university",
        p_country: "India",
        p_state_region: "Karnataka",
        p_city: "Mysuru",
        p_address: "Test Campus B",
        p_campus_name: "Campus B1",
      });
      instBId = expectAuthorizedSuccess<string>(regB);
      createdInstitutionIds.push(instBId);

      // 4. Platform Admin verifies both test institutions
      expectAuthorizedSuccess(
        await platformAdmin.client.rpc("review_institution_registration", {
          p_institution_id: instAId,
          p_decision: "verified",
        }),
      );
      expectAuthorizedSuccess(
        await platformAdmin.client.rpc("review_institution_registration", {
          p_institution_id: instBId,
          p_decision: "verified",
        }),
      );

      // 5. Look up initial campuses & provision additional active/archived campuses as authenticated founders
      const cA1 = await founderA.client
        .from("campuses")
        .select("id")
        .eq("institution_id", instAId)
        .single();
      campusA1Id = expectAuthorizedSuccess<{ id: string }>(cA1).id;

      const cB1 = await founderB.client
        .from("campuses")
        .select("id")
        .eq("institution_id", instBId)
        .single();
      campusB1Id = expectAuthorizedSuccess<{ id: string }>(cB1).id;

      const cA2 = await founderA.client
        .from("campuses")
        .insert({ institution_id: instAId, name: "Campus A2" })
        .select("id")
        .single();
      campusA2Id = expectAuthorizedSuccess<{ id: string }>(cA2).id;

      const cAArch = await founderA.client
        .from("campuses")
        .insert({ institution_id: instAId, name: "Campus A Archived Candidate" })
        .select("id")
        .single();
      campusAArchiveId = expectAuthorizedSuccess<{ id: string }>(cAArch).id;

      // 6. Provision Teacher A & Co-Admin A (Platform Admin required to grant institution_admin)
      teacherAMemId = expectAuthorizedSuccess<string>(
        await founderA.client.rpc("invite_institution_member", {
          p_institution_id: instAId,
          p_email: teacherA.email,
          p_role: "teacher",
          p_campus_id: campusA1Id,
        }),
      );

      coAdminAMemId = expectAuthorizedSuccess<string>(
        await platformAdmin.client.rpc("invite_institution_member", {
          p_institution_id: instAId,
          p_email: coAdminA.email,
          p_role: "institution_admin",
          p_campus_id: null,
        }),
      );
    }, 60_000);

    afterAll(async () => {
      // Mark test-created institutions rejected so they disappear from verified directories
      // (Note: enforce_institution_verification_immutability prevents service_role DELETE on institutions)
      for (const instId of createdInstitutionIds) {
        if (platformAdmin?.client) {
          await platformAdmin.client.rpc("review_institution_registration", {
            p_institution_id: instId,
            p_decision: "rejected",
          });
        }
      }

      // Delete only auth users created during this test run (cascades profiles, memberships & progress)
      for (const uid of createdUserIds) {
        await adminAuthClient.auth.admin.deleteUser(uid);
      }
    }, 60_000);

    it("enforces pending request lifecycle: student request starts pending, blocks institutional writes, and cannot self-approve", async () => {
      studentA1MemId = expectAuthorizedSuccess<string>(
        await studentA1.client.rpc("request_institution_membership", {
          p_institution_id: instAId,
          p_campus_id: campusA1Id,
        }),
      );

      // While pending, student_progress write scoped to Inst A must fail RLS
      expectPermissionError(
        await studentA1.client.from("student_progress").insert({
          student_id: studentA1.id,
          institution_id: instAId,
          campus_id: campusA1Id,
          module_name: "fire-safety",
          lesson_name: `lesson-${runId}`,
          completed: true,
        }),
      );

      // Student cannot directly self-approve via table UPDATE or RPC
      expectPermissionError(
        await studentA1.client
          .from("institution_memberships")
          .update({ status: "active" })
          .eq("id", studentA1MemId),
      );
      expectPermissionError(
        await studentA1.client.rpc("review_institution_membership", {
          p_membership_id: studentA1MemId,
          p_status: "active",
        }),
      );

      // Founder A approves Student A1 -> now institutional progress write succeeds
      expectAuthorizedSuccess(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: studentA1MemId,
          p_status: "active",
        }),
      );

      expectAuthorizedSuccess(
        await studentA1.client.from("student_progress").insert({
          student_id: studentA1.id,
          institution_id: instAId,
          campus_id: campusA1Id,
          module_name: "fire-safety",
          lesson_name: `lesson-${runId}`,
          completed: true,
        }),
      );
    });

    it("enforces cross-tenant & campus-scoped RLS on student_progress", async () => {
      // Student A1 can read own progress
      const ownRead = await studentA1.client
        .from("student_progress")
        .select("id")
        .eq("student_id", studentA1.id);
      expect(expectAuthorizedSuccess<Array<{ id: string }>>(ownRead).length).toBeGreaterThanOrEqual(1);

      // Unaffiliated student sees empty array (PostgREST filtered SELECT), never Student A1 rows
      expectFilteredEmpty(
        await studentUnaff.client
          .from("student_progress")
          .select("id")
          .eq("student_id", studentA1.id),
      );

      // Student B cannot insert into Institution A or read Student A1 progress
      expectFilteredEmpty(
        await studentB.client
          .from("student_progress")
          .select("id")
          .eq("student_id", studentA1.id),
      );
      expectPermissionError(
        await studentB.client.from("student_progress").insert({
          student_id: studentB.id,
          institution_id: instAId,
          campus_id: campusA1Id,
          module_name: "fire-safety",
          lesson_name: `cross-${runId}`,
          completed: true,
        }),
      );

      // Campus-scoped Teacher A (Campus A1) can read Student A1, but gets empty for Campus A2 / Inst B
      const teacherRead = await teacherA.client
        .from("student_progress")
        .select("id")
        .eq("student_id", studentA1.id);
      expect(expectAuthorizedSuccess<Array<{ id: string }>>(teacherRead).length).toBeGreaterThanOrEqual(
        1,
      );

      expectFilteredEmpty(
        await teacherA.client.from("student_progress").select("id").eq("campus_id", campusB1Id),
      );
    });

    it("blocks archived-campus resubmission and archived-campus approval, while preserving replacement & institution-wide flows", async () => {
      // Student A2 requests membership on active Campus AArchiveCandidate
      studentA2MemId = expectAuthorizedSuccess<string>(
        await studentA2.client.rpc("request_institution_membership", {
          p_institution_id: instAId,
          p_campus_id: campusAArchiveId,
        }),
      );

      // Founder A archives that campus AFTER submission
      expectAuthorizedSuccess(
        await founderA.client
          .from("campuses")
          .update({ archived_at: new Date().toISOString() })
          .eq("id", campusAArchiveId),
      );

      // Approving pending Student A2 onto now-archived campus MUST fail (RPC + direct UPDATE)
      expectPermissionError(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: studentA2MemId,
          p_status: "active",
        }),
      );
      expectPermissionError(
        await founderA.client
          .from("institution_memberships")
          .update({ status: "active" })
          .eq("id", studentA2MemId),
      );

      // Founder A rejects Student A2; Student A2 cannot resubmit with NULL (retaining archived campus)
      expectAuthorizedSuccess(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: studentA2MemId,
          p_status: "rejected",
        }),
      );
      expectPermissionError(
        await studentA2.client.rpc("request_institution_membership", {
          p_institution_id: instAId,
          p_campus_id: null,
        }),
      );

      // Re-submitting with active replacement Campus A2 succeeds, and Founder A approves cleanly
      expectAuthorizedSuccess(
        await studentA2.client.rpc("request_institution_membership", {
          p_institution_id: instAId,
          p_campus_id: campusA2Id,
        }),
      );
      expectAuthorizedSuccess(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: studentA2MemId,
          p_status: "active",
        }),
      );

      // Institution-wide (NULL campus) request & approval for Student B on Institution B succeeds
      const stuBMemId = expectAuthorizedSuccess<string>(
        await studentB.client.rpc("request_institution_membership", {
          p_institution_id: instBId,
          p_campus_id: null,
        }),
      );
      expectAuthorizedSuccess(
        await founderB.client.rpc("review_institution_membership", {
          p_membership_id: stuBMemId,
          p_status: "active",
        }),
      );
    });

    it("enforces Option B institution_admin governance across RPC, direct UPDATE, and direct DELETE", async () => {
      // Founder A (institution_admin) CANNOT suspend, demote, reject, or delete Co-Admin A
      expectPermissionError(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: coAdminAMemId,
          p_status: "suspended",
        }),
      );
      expectPermissionError(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: coAdminAMemId,
          p_status: "active",
          p_role: "teacher",
        }),
      );
      expectPermissionError(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: coAdminAMemId,
          p_status: "rejected",
        }),
      );
      expectPermissionError(
        await founderA.client
          .from("institution_memberships")
          .update({ role: "teacher", status: "suspended" })
          .eq("id", coAdminAMemId),
      );
      expectPermissionError(
        await founderA.client
          .from("institution_memberships")
          .delete()
          .eq("id", coAdminAMemId),
      );

      // Founder A still manages ordinary members (Teacher A) inside Inst A, NOT Inst B
      expectAuthorizedSuccess(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: teacherAMemId,
          p_status: "suspended",
        }),
      );
      expectAuthorizedSuccess(
        await founderA.client.rpc("review_institution_membership", {
          p_membership_id: teacherAMemId,
          p_status: "active",
        }),
      );
      expectPermissionError(
        await founderB.client.rpc("review_institution_membership", {
          p_membership_id: teacherAMemId,
          p_status: "suspended",
        }),
      );

      // Platform Admin CAN modify (suspend/demote) and delete Co-Admin A
      expectAuthorizedSuccess(
        await platformAdmin.client.rpc("review_institution_membership", {
          p_membership_id: coAdminAMemId,
          p_status: "suspended",
          p_role: "teacher",
        }),
      );
      expectAuthorizedSuccess(
        await platformAdmin.client
          .from("institution_memberships")
          .delete()
          .eq("id", coAdminAMemId),
      );
    });
  },
);
