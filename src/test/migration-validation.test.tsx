import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const UP_SQL_PATH = path.join(
  ROOT,
  "supabase/migrations/20261102000001_multi_institution_architecture.sql",
);
const DOWN_SQL_PATH = path.join(
  ROOT,
  "supabase/rollbacks/20261102000001_multi_institution_architecture_down.sql",
);
const BACKFILL_SQL_PATH = path.join(
  ROOT,
  "supabase/backfills/manual_backfill_legacy_institution.sql",
);

const upSql = fs.readFileSync(UP_SQL_PATH, "utf8");
const downSql = fs.readFileSync(DOWN_SQL_PATH, "utf8");
const backfillSql = fs.readFileSync(BACKFILL_SQL_PATH, "utf8");

describe("Phase 3B.1 — Multi-Institution Migration Validation & Security Invariants", () => {
  it("contains zero duplicate CREATE POLICY pairs and pairs every CREATE POLICY with DROP POLICY IF EXISTS", () => {
    const policyRegex = /CREATE\s+POLICY\s+"([^"]+)"\s+ON\s+(public\.[a-z_]+)/gi;
    const seen = new Set<string>();
    const matches = Array.from(upSql.matchAll(policyRegex));

    expect(matches.length).toBeGreaterThanOrEqual(25);

    for (const m of matches) {
      const policyName = m[1]!;
      const tableName = m[2]!;
      const key = `${tableName}::${policyName}`;

      // Must never appear more than once in the migration
      expect(seen.has(key), `Duplicate policy definition found: ${key}`).toBe(false);
      seen.add(key);

      // Must be preceded by DROP POLICY IF EXISTS for the same policy & table
      const precedeWindow = upSql.slice(Math.max(0, (m.index ?? 0) - 600), m.index ?? 0);
      const escapedPolicy = policyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const escapedTable = tableName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const dropRegex = new RegExp(
        `DROP\\s+POLICY\\s+IF\\s+EXISTS\\s+"${escapedPolicy}"\\s+ON\\s+${escapedTable}`,
        "i",
      );
      expect(dropRegex.test(precedeWindow), `Missing DROP POLICY IF EXISTS before ${key}`).toBe(
        true,
      );
    }
  });

  it("[STATIC SQL] pairs every CREATE TRIGGER on public tables with DROP TRIGGER IF EXISTS, avoids auth.users trigger DDL, and defines zero duplicate triggers", () => {
    const trigRegex =
      /CREATE\s+TRIGGER\s+([a-z0-9_]+)\s+[\s\S]*?ON\s+(auth\.[a-z_]+|public\.[a-z_]+)/gi;
    const seen = new Set<string>();
    const matches = Array.from(upSql.matchAll(trigRegex));

    expect(matches.length).toBe(15);
    expect(upSql).not.toMatch(/\b(?:DROP|CREATE)\s+TRIGGER\b[\s\S]*?\bon\s+auth\.users\b/i);

    for (const m of matches) {
      const trigName = m[1]!;
      const tableName = m[2]!;
      const key = `${tableName}::${trigName}`;
      expect(seen.has(key), `Duplicate trigger: ${key}`).toBe(false);
      seen.add(key);

      const precedeWindow = upSql.slice(Math.max(0, (m.index ?? 0) - 250), m.index ?? 0);
      expect(
        precedeWindow
          .toLowerCase()
          .includes(
            `drop trigger if exists ${trigName.toLowerCase()} on ${tableName.toLowerCase()}`,
          ),
        `Missing DROP TRIGGER IF EXISTS before ${key}`,
      ).toBe(true);
    }
  });

  it("creates all 8 multi-institution tables, unique constraints, and nullable additive tenant columns on existing tables", () => {
    const newTables = [
      "public.institutions",
      "public.campuses",
      "public.institution_memberships",
      "public.campus_buildings",
      "public.building_floors",
      "public.floor_rooms",
      "public.evacuation_routes",
      "public.emergency_exits",
    ];
    for (const tbl of newTables) {
      expect(upSql).toContain(`CREATE TABLE IF NOT EXISTS ${tbl}`);
    }

    const legacyDataTables = [
      "public.assignments",
      "public.emergency_events",
      "public.student_progress",
      "public.quiz_results",
      "public.simulation_results",
      "public.safety_checklists",
    ];
    for (const tbl of legacyDataTables) {
      expect(upSql).toMatch(
        new RegExp(
          `ALTER TABLE ${tbl.replace(".", "\\.")}[\\s\\S]*?ADD COLUMN IF NOT EXISTS institution_id UUID`,
          "i",
        ),
      );
      expect(upSql).toMatch(
        new RegExp(
          `ALTER TABLE ${tbl.replace(".", "\\.")}[\\s\\S]*?ADD COLUMN IF NOT EXISTS campus_id UUID`,
          "i",
        ),
      );
      // Must NOT enforce NOT NULL on additive columns in this migration
      expect(upSql).not.toMatch(
        new RegExp(
          `ALTER TABLE ${tbl.replace(".", "\\.")}[\\s\\S]*?institution_id\\s+UUID\\s+NOT\\s+NULL`,
          "i",
        ),
      );
    }

    expect(upSql).toContain("CONSTRAINT uq_institution_member UNIQUE");
    expect(upSql).toContain("CONSTRAINT uq_building_floor UNIQUE");
    expect(upSql).toContain("CONSTRAINT uq_floor_room_number UNIQUE");
    expect(upSql).toContain("CONSTRAINT uq_floor_route_name UNIQUE");
    expect(upSql).toContain("CONSTRAINT uq_floor_exit_label UNIQUE");
  });

  it("enables RLS on all 15 tables and hardens all SECURITY DEFINER helpers with search_path and REVOKE FROM PUBLIC, anon", () => {
    const all15Tables = [
      "public.profiles",
      "public.student_progress",
      "public.quiz_results",
      "public.simulation_results",
      "public.safety_checklists",
      "public.assignments",
      "public.emergency_events",
      "public.institutions",
      "public.campuses",
      "public.institution_memberships",
      "public.campus_buildings",
      "public.building_floors",
      "public.floor_rooms",
      "public.evacuation_routes",
      "public.emergency_exits",
    ];
    for (const tbl of all15Tables) {
      expect(upSql).toContain(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY;`);
    }

    const secDefRegex =
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+(public\.[a-z0-9_]+|readysphere_private\.[a-z0-9_]+)\([^)]*\)[\s\S]*?LANGUAGE\s+(?:sql|plpgsql)[\s\S]*?\$\$/gi;
    const secDefBlocks = Array.from(upSql.matchAll(secDefRegex));
    expect(secDefBlocks.length).toBe(23);

    for (const block of secDefBlocks) {
      const fnName = block[1]!;
      const body = block[0]!;
      expect(body, `${fnName} must set empty search_path = ''`).toContain("SET search_path = ''");
    }

    const helperFns = [
      "public.get_auth_role()",
      "public.is_teacher_or_admin()",
      "public.is_platform_admin()",
      "public.is_institution_member(UUID)",
      "public.is_institution_teacher_or_admin(UUID)",
      "public.is_institution_admin(UUID)",
      "public.is_campus_member(UUID, UUID)",
      "public.is_campus_teacher_or_admin(UUID, UUID)",
      "public.can_submit_student_record(UUID, UUID)",
      "public.can_view_profile(UUID)",
    ];
    for (const sig of helperFns) {
      expect(upSql).toContain(`REVOKE ALL ON FUNCTION ${sig} FROM PUBLIC, anon;`);
      expect(upSql).toContain(`GRANT EXECUTE ON FUNCTION ${sig} TO authenticated, service_role;`);
    }

    expect(upSql).toContain(
      "REVOKE ALL ON FUNCTION public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, service_role;",
    );
    expect(upSql).toContain(
      "GRANT EXECUTE ON FUNCTION public.register_institution(TEXT, public.institution_type, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;",
    );
  });

  it("[STATIC SQL] preserves existing records without destructive SQL or silent backfills and provides an explicit backfill script", () => {
    // Strip SQL comments before scanning for UPDATE / DELETE / TRUNCATE
    const uncommentedUp = upSql.replace(/--.*$/gm, "");
    expect(uncommentedUp).not.toMatch(/\bTRUNCATE\b/i);
    expect(uncommentedUp).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(uncommentedUp).not.toMatch(/\bUPDATE\s+public\./i);

    // Non-escalating handle_new_user (TEXT role) & register_institution checks
    expect(upSql).toContain("'student'::text");
    expect(upSql).not.toContain("public.user_role");
    expect(upSql).toContain("IF auth.uid() IS NULL OR readysphere_private.is_service_role() THEN");
    expect(upSql).toContain("'institution_admin', 'active'");

    // Manual backfill script remains strictly audit-only (blocked from blanket execution)
    expect(backfillSql).toContain("institution_id IS NULL");
    expect(backfillSql).not.toContain("a0000000-0000-0000-0000-000000000001");
    expect(backfillSql).not.toMatch(/\b(?:UPDATE|INSERT)\s+public\./i);
  });

  it("ensures down-migration drops all core policies, new functions, triggers, and tables cleanly", () => {
    const replacedCorePolicies = [
      `"Users view own profile; Institutional faculty view members" ON public.profiles`,
      `"Institution members view cohort assignments" ON public.assignments`,
      `"Institution teachers insert assignments" ON public.assignments`,
      `"Teachers and admins update assignments" ON public.assignments`,
      `"Teachers and admins delete assignments" ON public.assignments`,
      `"Institution members view emergency events" ON public.emergency_events`,
      `"Institution teachers trigger emergency events" ON public.emergency_events`,
      `"Institution faculty and admins update emergency events" ON public.emergency_events`,
    ];
    for (const p of replacedCorePolicies) {
      expect(downSql).toContain(`DROP POLICY IF EXISTS ${p}`);
    }

    expect(downSql).toContain("DROP FUNCTION IF EXISTS public.is_campus_member(UUID, UUID);");
    expect(downSql).toContain(
      "DROP FUNCTION IF EXISTS public.is_campus_teacher_or_admin(UUID, UUID);",
    );
    expect(downSql).toContain(
      "DROP FUNCTION IF EXISTS public.can_submit_student_record(UUID, UUID);",
    );
    expect(downSql).toContain(
      `DROP POLICY IF EXISTS "Platform admins insert institutions" ON public.institutions;`,
    );
    expect(downSql).toContain("DROP INDEX IF EXISTS public.uq_pending_institution_per_creator;");
    expect(downSql).toContain("DROP FUNCTION IF EXISTS public.enforce_membership_integrity();");
    expect(downSql).toContain("DROP TABLE IF EXISTS public.institution_memberships CASCADE;");
    expect(downSql).toContain("DROP TABLE IF EXISTS public.institutions CASCADE;");
  });

  it("enforces campus-level authorization boundaries logically [MOCKED] (campus-scoped teacher vs institution-wide admin vs suspended member)", () => {
    type Membership = {
      institution_id: string;
      campus_id: string | null;
      role: "student" | "teacher" | "institution_admin";
      status: "active" | "invited" | "suspended";
    };

    const isCampusTeacherOrAdmin = (
      memberships: Membership[],
      instId: string,
      campusId: string | null,
      campusBelongsToInst: boolean,
    ) => {
      if (campusId === null) {
        return memberships.some(
          (m) =>
            m.institution_id === instId &&
            m.status === "active" &&
            (m.role === "institution_admin" || (m.role === "teacher" && m.campus_id === null)),
        );
      }
      if (!campusBelongsToInst) return false;
      return memberships.some(
        (m) =>
          m.institution_id === instId &&
          m.status === "active" &&
          (m.role === "institution_admin" ||
            (m.role === "teacher" && (m.campus_id === null || m.campus_id === campusId))),
      );
    };

    const campusATeacher: Membership[] = [
      { institution_id: "inst-1", campus_id: "campus-a", role: "teacher", status: "active" },
    ];
    const suspendedTeacher: Membership[] = [
      { institution_id: "inst-1", campus_id: "campus-a", role: "teacher", status: "suspended" },
    ];
    const instAdmin: Membership[] = [
      { institution_id: "inst-1", campus_id: null, role: "institution_admin", status: "active" },
    ];

    // Campus A teacher accesses Campus A, blocked from Campus B and NULL campus in same institution
    expect(isCampusTeacherOrAdmin(campusATeacher, "inst-1", "campus-a", true)).toBe(true);
    expect(isCampusTeacherOrAdmin(campusATeacher, "inst-1", "campus-b", true)).toBe(false);
    expect(isCampusTeacherOrAdmin(campusATeacher, "inst-1", null, true)).toBe(false);

    // Mismatched campus->institution rejected even for admin
    expect(isCampusTeacherOrAdmin(instAdmin, "inst-1", "campus-foreign", false)).toBe(false);

    // Suspended membership rejected everywhere
    expect(isCampusTeacherOrAdmin(suspendedTeacher, "inst-1", "campus-a", true)).toBe(false);
    expect(isCampusTeacherOrAdmin(suspendedTeacher, "inst-1", null, true)).toBe(false);
  });
});

describe("Phase 3B.1.2 — Security Corrections (Static SQL Inspection & Mocked RLS Simulation)", () => {
  it("[STATIC SQL] verifies F1, F2, W1, W2, and W3 constructs in the migration SQL", () => {
    // F1: NULL campus separation + student submission guard
    expect(upSql).toContain("CREATE OR REPLACE FUNCTION public.can_submit_student_record(");
    expect(upSql).toContain("public.can_submit_student_record(institution_id, campus_id)");
    expect(upSql).toContain(
      `DROP POLICY IF EXISTS "Authenticated users register institution" ON public.institutions`,
    );
    expect(upSql).not.toMatch(/CREATE\s+POLICY\s+"Authenticated users register institution"/i);

    // F2: Direct institution INSERT locked to platform_admin; unscoped assignments/events locked to platform_admin
    expect(upSql).toContain(`CREATE POLICY "Platform admins insert institutions"`);
    expect(upSql).toMatch(
      /CREATE POLICY "Platform admins insert institutions"\s+ON public\.institutions\s+FOR INSERT\s+TO authenticated\s+WITH CHECK \(public\.is_platform_admin\(\)\)/i,
    );

    // W1: Strict campus_id IS NOT NULL match for campus-restricted teachers in can_view_profile
    expect(upSql).toContain("m_target.campus_id IS NOT NULL");
    expect(upSql).toContain("m_viewer.campus_id = m_target.campus_id");

    // W2: No bare top-level BEGIN/COMMIT transaction statements outside SQL comments (safe CLI wrapping)
    const uncommentedUp = upSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
    expect(uncommentedUp).not.toMatch(/^\s*(?:BEGIN|COMMIT)\s*;/im);

    // W3: Partial unique index blocking duplicate pending institution registrations by creator
    expect(upSql).toContain("CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_institution_per_creator");
    expect(upSql).toContain("WHERE verification_status = 'pending' AND created_by IS NOT NULL");
  });

  it("[MOCKED] F1: blocks campus-restricted teacher from campus_id IS NULL records while allowing institution-wide teacher and admin", () => {
    type Membership = {
      user_id: string;
      institution_id: string;
      campus_id: string | null;
      role: "student" | "teacher" | "institution_admin";
      status: "active" | "invited" | "suspended";
    };

    const isCampusTeacherOrAdmin = (
      memberships: Membership[],
      instId: string,
      campusId: string | null,
      campusBelongsToInst: boolean,
    ) => {
      if (campusId === null) {
        return memberships.some(
          (m) =>
            m.institution_id === instId &&
            m.status === "active" &&
            (m.role === "institution_admin" || (m.role === "teacher" && m.campus_id === null)),
        );
      }
      if (!campusBelongsToInst) return false;
      return memberships.some(
        (m) =>
          m.institution_id === instId &&
          m.status === "active" &&
          (m.role === "institution_admin" ||
            (m.role === "teacher" && (m.campus_id === null || m.campus_id === campusId))),
      );
    };

    const campusTeacher: Membership[] = [
      {
        user_id: "u1",
        institution_id: "inst-1",
        campus_id: "campus-a",
        role: "teacher",
        status: "active",
      },
    ];
    const instWideTeacher: Membership[] = [
      {
        user_id: "u2",
        institution_id: "inst-1",
        campus_id: null,
        role: "teacher",
        status: "active",
      },
    ];
    const instAdmin: Membership[] = [
      {
        user_id: "u3",
        institution_id: "inst-1",
        campus_id: null,
        role: "institution_admin",
        status: "active",
      },
    ];

    // Scenario 1: Campus-restricted teacher vs NULL campus_id -> DENIED
    expect(isCampusTeacherOrAdmin(campusTeacher, "inst-1", null, true)).toBe(false);
    // Scenario 2: Institution-wide teacher vs NULL campus_id -> ALLOWED
    expect(isCampusTeacherOrAdmin(instWideTeacher, "inst-1", null, true)).toBe(true);
    // Scenario 3: Institution admin vs NULL campus_id -> ALLOWED
    expect(isCampusTeacherOrAdmin(instAdmin, "inst-1", null, true)).toBe(true);
  });

  it("[MOCKED] F1: enforces can_submit_student_record against NULL and mismatched campus_id for campus-restricted students", () => {
    type Membership = {
      institution_id: string;
      campus_id: string | null;
      role: "student" | "teacher" | "institution_admin";
      status: "active" | "invited" | "suspended";
    };

    const canSubmitStudentRecord = (
      memberships: Membership[],
      targetInstId: string | null,
      targetCampusId: string | null,
      campusInstMap: Record<string, string>,
      verifiedInsts: Set<string>,
      isPlatformAdmin = false,
    ) => {
      if (targetInstId === null) {
        if (targetCampusId !== null) return false;
        if (isPlatformAdmin) return true;
        return memberships.length === 0;
      }
      if (targetCampusId !== null && campusInstMap[targetCampusId] !== targetInstId) return false;
      if (isPlatformAdmin) return true;
      if (!verifiedInsts.has(targetInstId)) return false;
      if (targetCampusId === null) {
        return memberships.some(
          (m) =>
            m.institution_id === targetInstId &&
            m.status === "active" &&
            (m.role === "institution_admin" || m.campus_id === null),
        );
      }
      return memberships.some(
        (m) =>
          m.institution_id === targetInstId &&
          m.status === "active" &&
          (m.role === "institution_admin" ||
            m.campus_id === null ||
            m.campus_id === targetCampusId),
      );
    };

    const campusAStudent: Membership[] = [
      { institution_id: "inst-1", campus_id: "campus-a", role: "student", status: "active" },
    ];
    const campusInstMap = { "campus-a": "inst-1", "campus-b": "inst-1" };
    const verifiedInsts = new Set(["inst-1"]);

    // Scenario 4: Campus-restricted student submitting campus_id = NULL or tenantless (NULL, NULL) -> DENIED
    expect(
      canSubmitStudentRecord(campusAStudent, "inst-1", null, campusInstMap, verifiedInsts),
    ).toBe(false);
    expect(canSubmitStudentRecord(campusAStudent, null, null, campusInstMap, verifiedInsts)).toBe(
      false,
    );
    // Scenario 5: Campus-restricted student submitting mismatched campus_id -> DENIED
    expect(
      canSubmitStudentRecord(campusAStudent, "inst-1", "campus-b", campusInstMap, verifiedInsts),
    ).toBe(false);
    // Pending/rejected institution -> DENIED for student, ALLOWED for platform_admin
    expect(
      canSubmitStudentRecord(campusAStudent, "inst-1", "campus-a", campusInstMap, new Set()),
    ).toBe(false);
    expect(canSubmitStudentRecord([], null, null, campusInstMap, verifiedInsts)).toBe(true);
    expect(
      canSubmitStudentRecord(campusAStudent, "inst-1", "campus-a", campusInstMap, new Set(), true),
    ).toBe(true);
    // Valid matching campus on verified institution -> ALLOWED
    expect(
      canSubmitStudentRecord(campusAStudent, "inst-1", "campus-a", campusInstMap, verifiedInsts),
    ).toBe(true);
  });

  it("[MOCKED] F2 & W3: denies direct institution INSERT, allows register_institution RPC with pending status, and blocks duplicate pending registration", () => {
    const canDirectInsertInstitution = (isPlatformAdmin: boolean) => isPlatformAdmin;

    type PendingInst = {
      created_by: string;
      normalizedName: string;
      verification_status: "pending" | "verified";
    };
    const existing: PendingInst[] = [];

    const registerInstitutionRpc = (authUid: string | null, name: string) => {
      if (!authUid) throw new Error("Authentication required");
      const trimmed = name.trim();
      if (!trimmed) throw new Error("Institution name is required");
      const normalizedName = trimmed.toLowerCase();
      if (
        existing.some(
          (inst) =>
            inst.created_by === authUid &&
            inst.normalizedName === normalizedName &&
            inst.verification_status === "pending",
        )
      ) {
        throw new Error("A pending registration already exists for this institution name");
      }
      existing.push({ created_by: authUid, normalizedName, verification_status: "pending" });
      return {
        verification_status: "pending" as const,
        creatorRole: "institution_admin" as const,
        creatorStatus: "active" as const,
      };
    };

    // Scenario 6: Ordinary authenticated user cannot direct-INSERT into public.institutions
    expect(canDirectInsertInstitution(false)).toBe(false);
    expect(canDirectInsertInstitution(true)).toBe(true);

    // Scenario 7: register_institution RPC succeeds and enforces pending uniqueness per creator
    const res = registerInstitutionRpc("user-1", "  Lincoln High School ");
    expect(res).toEqual({
      verification_status: "pending",
      creatorRole: "institution_admin",
      creatorStatus: "active",
    });
    expect(() => registerInstitutionRpc("user-1", "lincoln high school")).toThrow(
      /pending registration already exists/i,
    );
    // Different creator with same name is not blocked by creator-scoped partial index
    expect(registerInstitutionRpc("user-2", "Lincoln High School").verification_status).toBe(
      "pending",
    );
  });

  it("[MOCKED] F2: blocks unassigned or suspended teachers from creating unscoped (institution_id IS NULL) assignments or emergency_events", () => {
    const canInsertScopedOrLegacy = (params: {
      institution_id: string | null;
      campus_id: string | null;
      isPlatformAdmin: boolean;
      isActiveCampusTeacherOrAdmin: boolean;
    }) => {
      if (params.institution_id !== null) {
        return params.isActiveCampusTeacherOrAdmin;
      }
      return params.campus_id === null && params.isPlatformAdmin;
    };

    // Scenario 8: Unassigned or suspended teacher trying institution_id = NULL -> DENIED
    expect(
      canInsertScopedOrLegacy({
        institution_id: null,
        campus_id: null,
        isPlatformAdmin: false,
        isActiveCampusTeacherOrAdmin: false,
      }),
    ).toBe(false);

    // Platform admin creating legacy NULL record -> ALLOWED
    expect(
      canInsertScopedOrLegacy({
        institution_id: null,
        campus_id: null,
        isPlatformAdmin: true,
        isActiveCampusTeacherOrAdmin: false,
      }),
    ).toBe(true);
  });

  it("[MOCKED] W1: restricts campus teacher profile visibility strictly to active members of the exact same non-NULL campus", () => {
    type Membership = {
      user_id: string;
      institution_id: string;
      campus_id: string | null;
      role: "student" | "teacher" | "institution_admin";
      status: "active" | "invited" | "suspended";
    };

    const canViewProfile = (viewerId: string, targetId: string, memberships: Membership[]) => {
      if (viewerId === targetId) return true;
      const viewerRows = memberships.filter(
        (m) =>
          m.user_id === viewerId &&
          m.status === "active" &&
          (m.role === "teacher" || m.role === "institution_admin"),
      );
      const targetRows = memberships.filter((m) => m.user_id === targetId && m.status === "active");

      return viewerRows.some((mv) =>
        targetRows.some(
          (mt) =>
            mv.institution_id === mt.institution_id &&
            (mv.role === "institution_admin" ||
              mv.campus_id === null ||
              (mt.campus_id !== null && mv.campus_id === mt.campus_id)),
        ),
      );
    };

    const memberships: Membership[] = [
      {
        user_id: "teacher-a",
        institution_id: "inst-1",
        campus_id: "campus-a",
        role: "teacher",
        status: "active",
      },
      {
        user_id: "student-a",
        institution_id: "inst-1",
        campus_id: "campus-a",
        role: "student",
        status: "active",
      },
      {
        user_id: "student-b",
        institution_id: "inst-1",
        campus_id: "campus-b",
        role: "student",
        status: "active",
      },
      {
        user_id: "admin-null",
        institution_id: "inst-1",
        campus_id: null,
        role: "institution_admin",
        status: "active",
      },
      {
        user_id: "student-susp",
        institution_id: "inst-1",
        campus_id: "campus-a",
        role: "student",
        status: "suspended",
      },
      {
        user_id: "student-inv",
        institution_id: "inst-1",
        campus_id: "campus-a",
        role: "student",
        status: "invited",
      },
    ];

    // Scenario 9:
    expect(canViewProfile("teacher-a", "student-a", memberships)).toBe(true); // same campus active -> ALLOWED
    expect(canViewProfile("teacher-a", "student-b", memberships)).toBe(false); // different campus -> DENIED
    expect(canViewProfile("teacher-a", "admin-null", memberships)).toBe(false); // NULL campus -> DENIED
    expect(canViewProfile("teacher-a", "student-susp", memberships)).toBe(false); // suspended -> DENIED
    expect(canViewProfile("teacher-a", "student-inv", memberships)).toBe(false); // invited -> DENIED
  });
});

describe("Phase 3B.1.15 — Compatibility Repairs & Live Q1–Q6 Reconciliation", () => {
  it("[STATIC SQL] removes public.user_role enum dependency and defines get_auth_role() RETURNS TEXT", () => {
    expect(upSql).not.toContain("public.user_role");
    expect(downSql).not.toMatch(/CREATE\s+TYPE\s+public\.user_role/i);
    expect(upSql).toMatch(
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.get_auth_role\(\)\s+RETURNS\s+TEXT/i,
    );
    expect(upSql).toContain("'student'::text");
  });

  it("[STATIC SQL] enforces SET search_path = '' across all SECURITY DEFINER functions and preserves on_auth_user_created", () => {
    expect(upSql).not.toContain("SET search_path = public, auth, pg_temp");
    expect(upSql).toMatch(
      /CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.handle_new_user\(\)[\s\S]*?SECURITY\s+DEFINER[\s\S]*?SET\s+search_path\s*=\s*''/i,
    );
    expect(upSql).not.toMatch(
      /DROP\s+TRIGGER\s+IF\s+EXISTS\s+on_auth_user_created\s+ON\s+auth\.users/i,
    );
    expect(upSql).not.toMatch(/CREATE\s+TRIGGER\s+on_auth_user_created\b/i);
  });

  it("[STATIC SQL] revokes direct execute ACLs on all 7 trigger functions from PUBLIC, anon, authenticated, service_role", () => {
    const triggerFns = [
      "public.handle_new_user()",
      "public.enforce_profile_immutability()",
      "public.enforce_institution_verification_immutability()",
      "public.enforce_membership_integrity()",
      "public.enforce_student_record_immutability()",
      "public.enforce_assignment_immutability()",
      "public.enforce_emergency_event_immutability()",
    ];
    for (const sig of triggerFns) {
      expect(upSql).toContain(
        `REVOKE ALL ON FUNCTION ${sig} FROM PUBLIC, anon, authenticated, service_role;`,
      );
    }
  });

  it("[STATIC SQL] drops all 8 exact legacy Q4 policies before replacement policies", () => {
    const liveQ4Policies: Array<{ policy: string; table: string; replacedPolicy: string }> = [
      {
        policy: "Users can view their own profile",
        table: "public.profiles",
        replacedPolicy: "Users view own profile; Institutional faculty view members",
      },
      {
        policy: "Users can update their own profile",
        table: "public.profiles",
        replacedPolicy: "Users update own display name only",
      },
      {
        policy: "Teachers manage own assignments",
        table: "public.assignments",
        replacedPolicy: "Institution members view cohort assignments",
      },
      {
        policy: "Teachers manage demonstration events",
        table: "public.emergency_events",
        replacedPolicy: "Institution members view emergency events",
      },
      {
        policy: "Students manage own progress",
        table: "public.student_progress",
        replacedPolicy: "Students view own progress; Teachers view institutional progress",
      },
      {
        policy: "Students manage own quiz results",
        table: "public.quiz_results",
        replacedPolicy: "Students view own quizzes; Teachers view institutional quizzes",
      },
      {
        policy: "Students manage own simulation results",
        table: "public.simulation_results",
        replacedPolicy: "Students view own simulations; Teachers view institutional simulations",
      },
      {
        policy: "Students manage own checklists",
        table: "public.safety_checklists",
        replacedPolicy: "Students view own checklists; Teachers view institutional checklists",
      },
    ];

    for (const { policy, table, replacedPolicy } of liveQ4Policies) {
      const dropStmt = `DROP POLICY IF EXISTS "${policy}" ON ${table};`;
      const dropIdx = upSql.indexOf(dropStmt);
      expect(dropIdx, `Missing drop for live policy: ${dropStmt}`).toBeGreaterThan(-1);

      const escapedTarget = replacedPolicy.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const escapedTable = table.replace(".", "\\.");
      const createIdx = upSql.search(
        new RegExp(`CREATE\\s+POLICY\\s+"${escapedTarget}"\\s+ON\\s+${escapedTable}`, "i"),
      );
      expect(createIdx, `Missing replacement policy ${replacedPolicy}`).toBeGreaterThan(dropIdx);
    }
  });

  it("[STATIC SQL] aligns emergency_events status constraint and up/down SELECT policies to simulated, resolved, cancelled", () => {
    expect(upSql).toContain("IF (NEW.status NOT IN ('simulated', 'resolved', 'cancelled')) THEN");
    expect(upSql).toContain("OLD.status IN ('resolved', 'cancelled')");

    const upEmergencySelect = upSql.match(
      /CREATE POLICY "Institution members view emergency events"[\s\S]*?;/i,
    )?.[0];
    expect(upEmergencySelect).toBeTruthy();
    expect(upEmergencySelect).toContain("status = 'simulated'");
    expect(upEmergencySelect).not.toContain("'active'");

    const upEmergencyTrigger = upSql.match(
      /CREATE OR REPLACE FUNCTION public\.enforce_emergency_event_immutability\(\)[\s\S]*?\$\$;/i,
    )?.[0];
    expect(upEmergencyTrigger).toBeTruthy();
    expect(upEmergencyTrigger).not.toContain("'active'");

    const downEmergencySelect = downSql.match(
      /CREATE POLICY "Students view active events; Teachers view all"[\s\S]*?;/i,
    )?.[0];
    expect(downEmergencySelect).toBeTruthy();
    expect(downEmergencySelect).toContain("status = 'simulated'");
    expect(downEmergencySelect).not.toContain("'active'");
  });

  it("[STATIC SQL] prevents any executable blanket tenant backfill in manual_backfill_legacy_institution.sql", () => {
    const uncommentedBackfill = backfillSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
    expect(uncommentedBackfill).not.toMatch(/\b(?:UPDATE|INSERT|DELETE|BEGIN|COMMIT)\b/i);
    expect(backfillSql).not.toContain("DO $$");
    expect(backfillSql).not.toContain("a0000000-0000-0000-0000-000000000001");
    expect(backfillSql).not.toContain("c0000000-0000-0000-0000-000000000001");
  });
});

describe("Phase 3B.1.16B — Campus Archival, Fail-Closed Service-Role JWTs & Infrastructure Hardening [STATIC SQL & MOCKED ONLY]", () => {
  it("[STATIC SQL] enforces ON DELETE RESTRICT on all 7 operational/membership campus FKs and ON DELETE CASCADE on structural infrastructure", () => {
    const restrictedTables = [
      "institution_memberships",
      "assignments",
      "emergency_events",
      "student_progress",
      "quiz_results",
      "simulation_results",
      "safety_checklists",
    ];
    for (const tbl of restrictedTables) {
      const tblRegex = new RegExp(
        `(?:CREATE TABLE IF NOT EXISTS|ALTER TABLE)\\s+public\\.${tbl}[\\s\\S]*?campus_id UUID REFERENCES public\\.campuses\\(id\\) ON DELETE RESTRICT`,
        "i",
      );
      expect(upSql, `Expected ON DELETE RESTRICT on public.${tbl}.campus_id`).toMatch(tblRegex);
    }

    // No operational or membership FK referencing campuses(id) may retain ON DELETE SET NULL
    expect(upSql).not.toMatch(/REFERENCES\s+public\.campuses\(id\)\s+ON\s+DELETE\s+SET\s+NULL/i);

    // Structural hierarchy must keep ON DELETE CASCADE
    expect(upSql).toMatch(
      /campus_id UUID NOT NULL REFERENCES public\.campuses\(id\) ON DELETE CASCADE/i,
    );
    expect(upSql).toMatch(
      /building_id UUID NOT NULL REFERENCES public\.campus_buildings\(id\) ON DELETE CASCADE/i,
    );
    expect(upSql).toMatch(
      /floor_id UUID NOT NULL REFERENCES public\.building_floors\(id\) ON DELETE CASCADE/i,
    );
  });

  it("[STATIC SQL] adds campus archival columns, preserves historical read visibility, and rejects INSERT/move onto archived campuses without pg_trigger_depth()", () => {
    expect(upSql).toContain("archived_at TIMESTAMPTZ");
    expect(upSql).toContain("archived_by UUID REFERENCES auth.users(id) ON DELETE SET NULL");
    expect(upSql).toContain(
      "CREATE INDEX IF NOT EXISTS idx_campuses_archived_at ON public.campuses(archived_at);",
    );

    // Must never use pg_trigger_depth() as an authorization bypass
    expect(upSql.toLowerCase()).not.toContain("pg_trigger_depth");

    // Read helpers remain archival-agnostic so historical records stay readable
    const campusMemberFn =
      upSql.match(/CREATE OR REPLACE FUNCTION public\.is_campus_member[\s\S]*?\$\$;/i)?.[0] ?? "";
    const campusFacultyFn =
      upSql.match(
        /CREATE OR REPLACE FUNCTION public\.is_campus_teacher_or_admin[\s\S]*?\$\$;/i,
      )?.[0] ?? "";
    expect(campusMemberFn).not.toContain("archived_at");
    expect(campusFacultyFn).not.toContain("archived_at");

    // Student submission helper must validate campus existence, institution match, and archived_at IS NULL BEFORE admin shortcuts
    const submitFn =
      upSql.match(
        /CREATE OR REPLACE FUNCTION public\.can_submit_student_record[\s\S]*?\$\$;/i,
      )?.[0] ?? "";
    expect(submitFn).toContain("p_campus_id IS NOT NULL");
    const submitNonNullCampusBranch = submitFn.slice(
      submitFn.lastIndexOf("p_campus_id IS NOT NULL"),
    );
    const submitArchivedIdx = submitNonNullCampusBranch.indexOf("c.archived_at IS NULL");
    expect(submitArchivedIdx).toBeGreaterThan(-1);
    expect(submitArchivedIdx).toBeLessThan(
      submitNonNullCampusBranch.indexOf("public.is_platform_admin()"),
    );
    expect(submitArchivedIdx).toBeLessThan(
      submitNonNullCampusBranch.indexOf("public.is_institution_admin(p_institution_id)"),
    );

    const extractFn = (name: string) =>
      (
        upSql.match(
          new RegExp(
            `CREATE OR REPLACE FUNCTION ${name.replace(".", "\\.")}\\([\\s\\S]*?\\$\\$;`,
            "i",
          ),
        )?.[0] ?? ""
      ).replace(/\r\n/g, "\n");

    // Archived-campus INSERT & UPDATE protections verified inside each applicable trigger function
    const membershipFn = extractFn("public.enforce_membership_integrity");
    expect(
      membershipFn.slice(
        membershipFn.indexOf("IF (TG_OP = 'INSERT')"),
        membershipFn.indexOf("-- UPDATE branch"),
      ),
    ).toContain("v_campus_archived IS NOT NULL");
    expect(membershipFn.slice(membershipFn.indexOf("-- UPDATE branch"))).toContain(
      "NEW.campus_id IS DISTINCT FROM OLD.campus_id AND NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL",
    );

    const studentFn = extractFn("public.enforce_student_record_immutability");
    expect(
      studentFn.slice(
        studentFn.indexOf("IF (TG_OP = 'INSERT')"),
        studentFn.indexOf("-- UPDATE branch"),
      ),
    ).toContain("v_campus_archived IS NOT NULL");
    expect(studentFn.slice(studentFn.indexOf("-- UPDATE branch"))).toContain(
      "NEW.campus_id IS DISTINCT FROM OLD.campus_id",
    );

    const assignmentFn = extractFn("public.enforce_assignment_immutability");
    expect(
      assignmentFn.slice(
        assignmentFn.indexOf("IF (TG_OP = 'INSERT')"),
        assignmentFn.indexOf("-- UPDATE branch"),
      ),
    ).toContain("v_campus_archived IS NOT NULL");
    expect(assignmentFn.slice(assignmentFn.indexOf("-- UPDATE branch"))).toContain(
      "NEW.campus_id IS NOT NULL AND v_campus_archived IS NOT NULL",
    );

    const hierarchyFn = extractFn("public.enforce_campus_hierarchy_integrity");
    expect(
      hierarchyFn.slice(
        hierarchyFn.indexOf("IF (TG_OP = 'INSERT')"),
        hierarchyFn.indexOf("-- UPDATE branch"),
      ),
    ).toContain("v_new_archived IS NOT NULL");
    expect(hierarchyFn.slice(hierarchyFn.indexOf("-- UPDATE branch"))).toContain(
      "v_parent_changed AND v_new_archived IS NOT NULL",
    );

    // Emergency events: block archived INSERT, lock archived UPDATE strictly to simulated -> resolved|cancelled, preserve non-archived reopening
    const emergencyFn = extractFn("public.enforce_emergency_event_immutability");
    expect(
      emergencyFn.slice(
        emergencyFn.indexOf("IF (TG_OP = 'INSERT')"),
        emergencyFn.indexOf("-- UPDATE branch"),
      ),
    ).toContain("v_campus_archived IS NOT NULL");
    const emergencyUpdate = emergencyFn.slice(emergencyFn.indexOf("-- UPDATE branch"));
    const oldLookupIdx = emergencyUpdate.indexOf("INTO v_old_campus_archived");
    const archivedGuardIdx = emergencyUpdate.indexOf(
      "OLD.status IS DISTINCT FROM 'simulated' OR NEW.status NOT IN ('resolved', 'cancelled')",
    );
    const nonArchivedReopenIdx = emergencyUpdate.indexOf("OLD.status IN ('resolved', 'cancelled')");
    expect(oldLookupIdx).toBeGreaterThan(-1);
    expect(archivedGuardIdx).toBeGreaterThan(oldLookupIdx);
    expect(nonArchivedReopenIdx).toBeGreaterThan(archivedGuardIdx);
    expect(emergencyUpdate.slice(oldLookupIdx, nonArchivedReopenIdx)).toContain(
      "NEW.campus_id IS DISTINCT FROM OLD.campus_id",
    );
  });

  it("[STATIC SQL] defines readysphere_private helpers, enforces positive-whitelist ordering, protects infrastructure/registration, and preserves shared private schema", () => {
    const extractFn = (name: string) =>
      (
        upSql.match(
          new RegExp(
            `CREATE OR REPLACE FUNCTION ${name.replace(".", "\\.")}\\([\\s\\S]*?\\$\\$;`,
            "i",
          ),
        )?.[0] ?? ""
      ).replace(/\r\n/g, "\n");

    // Must use idempotent migration-exclusive schema with ownership/ACL validation and never alter any shared private schema
    const uncommentedUp = upSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
    expect(upSql).toContain("CREATE SCHEMA IF NOT EXISTS readysphere_private;");
    expect(uncommentedUp).toContain("Unexpected owner");
    expect(uncommentedUp).toContain("Unexpected ACL grantees");
    expect(upSql).toContain(
      "REVOKE ALL ON SCHEMA readysphere_private FROM PUBLIC, anon, authenticated, service_role;",
    );
    expect(uncommentedUp).not.toMatch(
      /\b(?:CREATE|ALTER|DROP)\s+SCHEMA\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?private\b/i,
    );
    expect(uncommentedUp).not.toMatch(
      /\b(?:GRANT|REVOKE)\b[^;]*\bON\s+(?:SCHEMA|ALL\s+\w+\s+IN\s+SCHEMA)\s+private\b/i,
    );
    expect(uncommentedUp).not.toMatch(/\bprivate\.[a-z0-9_]+/i);

    // Reject invalid schema-qualified special keywords / SQL syntax
    expect(upSql).not.toMatch(/pg_catalog\.(?:session_user|current_user|coalesce|nullif)\b/i);

    for (const fn of [
      "readysphere_private.is_service_role()",
      "readysphere_private.is_trusted_db_admin()",
      "readysphere_private.can_administer_protected_fields()",
    ]) {
      expect(upSql).toContain(
        `REVOKE ALL ON FUNCTION ${fn} FROM PUBLIC, anon, authenticated, service_role;`,
      );
    }

    // Actual SQL body verification of readysphere_private.is_service_role()
    const svcFn = extractFn("readysphere_private.is_service_role");
    expect(svcFn).toContain("IF CURRENT_USER = 'service_role' THEN");
    expect(svcFn).toContain("request.jwt.claim.role");
    expect(svcFn).toContain("request.jwt.claims");
    expect(svcFn).toContain("EXCEPTION\n      WHEN OTHERS THEN\n        RETURN TRUE;");
    expect(svcFn).toContain("pg_catalog.jsonb_typeof(v_claims_json) <> 'object'");
    expect(svcFn).toContain("v_claim_role IS DISTINCT FROM v_json_role");
    expect(svcFn).toContain(
      "v_claims_json <> '{}'::pg_catalog.jsonb AND v_claim_role IS NULL AND v_json_role IS NULL",
    );

    // Actual SQL body verification of readysphere_private.is_trusted_db_admin()
    const trustedFn = extractFn("readysphere_private.is_trusted_db_admin");
    expect(trustedFn).toContain("SESSION_USER NOT IN ('postgres', 'supabase_admin')");
    expect(trustedFn).toContain("CURRENT_USER IS DISTINCT FROM SESSION_USER");
    expect(trustedFn).toContain("IF auth.uid() IS NOT NULL THEN");
    expect(trustedFn).toContain("IF readysphere_private.is_service_role() THEN");
    expect(trustedFn).toContain("v_claims_json IS DISTINCT FROM '{}'::pg_catalog.jsonb");

    // Ensure auth.uid() IS NULL never skips trigger validation
    expect(upSql).not.toMatch(
      /IF\s*\(\s*TG_OP\s*=\s*'INSERT'\s+AND\s+auth\.uid\(\)\s+IS\s+NOT\s+NULL\s*\)/i,
    );

    // Positive-whitelist clause ordering inside every protected trigger function
    const triggerFnsToVerifyOrder = [
      "public.enforce_profile_immutability",
      "public.enforce_institution_verification_immutability",
      "public.enforce_membership_integrity",
      "public.enforce_student_record_immutability",
      "public.enforce_assignment_immutability",
      "public.enforce_emergency_event_immutability",
      "public.enforce_campus_immutability",
      "public.enforce_campus_hierarchy_integrity",
    ];
    for (const fnName of triggerFnsToVerifyOrder) {
      const body = extractFn(fnName);
      const delStart = body.indexOf("IF (TG_OP = 'DELETE')");
      const insStart = body.indexOf("IF (TG_OP = 'INSERT')");
      const updStart = body.indexOf("IF (NEW.id IS DISTINCT FROM OLD.id)");
      expect(delStart, `${fnName} missing DELETE gate`).toBeGreaterThan(-1);
      expect(insStart, `${fnName} missing INSERT gate`).toBeGreaterThan(-1);
      expect(updStart, `${fnName} missing UPDATE primary-key gate`).toBeGreaterThan(delStart);
      expect(updStart, `${fnName} missing UPDATE primary-key gate`).toBeGreaterThan(insStart);

      const bounds = [
        { op: "DELETE", idx: delStart },
        { op: "INSERT", idx: insStart },
        { op: "UPDATE", idx: updStart },
      ].sort((a, b) => a.idx - b.idx);

      for (let i = 0; i < bounds.length; i++) {
        const current = bounds[i]!;
        const nextIdx = i + 1 < bounds.length ? bounds[i + 1]!.idx : body.length;
        const slice = body.slice(current.idx, nextIdx);
        const adminIdx = slice.indexOf("readysphere_private.is_trusted_db_admin()");
        const denyIdx =
          current.op === "UPDATE"
            ? slice.indexOf("readysphere_private.is_service_role()")
            : slice.search(
                /readysphere_private\.is_service_role\(\)|RAISE EXCEPTION 'Unauthorized/i,
              );
        expect(
          adminIdx,
          `${fnName} -> ${current.op} must check trusted admin before permissive paths`,
        ).toBeGreaterThan(-1);
        expect(
          denyIdx,
          `${fnName} -> ${current.op} must enforce service_role/unauth denial after admin gate`,
        ).toBeGreaterThan(adminIdx);
      }
    }

    // Self-role escalation & created_at explicit rejection in profile trigger (no silent restore)
    const profileFn = extractFn("public.enforce_profile_immutability");
    expect(profileFn).toContain(
      "Profile roles can only be modified by trusted database maintenance",
    );
    expect(profileFn).not.toContain("NOT public.is_platform_admin()");
    expect(profileFn).toContain("IF (NEW.created_at IS DISTINCT FROM OLD.created_at) THEN");
    expect(profileFn).not.toContain("NEW.created_at := OLD.created_at;");

    // Assignment faculty campus-scope validation on teacher_id reassignment
    const assignmentFn = extractFn("public.enforce_assignment_immutability");
    const teacherReassignBranch = assignmentFn.slice(
      assignmentFn.indexOf("IF (NEW.teacher_id IS DISTINCT FROM OLD.teacher_id)"),
    );
    expect(teacherReassignBranch).toContain("m.campus_id IS NULL");
    expect(teacherReassignBranch).toContain(
      "NEW.campus_id IS NOT NULL AND m.campus_id = NEW.campus_id",
    );

    // Founder registration ordering inside register_institution() & matching founder triggers
    const registerFn = extractFn("public.register_institution");
    const instInsIdx = registerFn.indexOf("INSERT INTO public.institutions");
    const campusInsIdx = registerFn.indexOf("INSERT INTO public.campuses");
    const memberInsIdx = registerFn.indexOf("INSERT INTO public.institution_memberships");
    expect(instInsIdx).toBeGreaterThan(-1);
    expect(campusInsIdx).toBeGreaterThan(instInsIdx);
    expect(memberInsIdx).toBeGreaterThan(campusInsIdx);

    const campusFn = extractFn("public.enforce_campus_immutability");
    expect(campusFn).toContain("FOR UPDATE");
    expect(campusFn).toContain("EXISTS (\n      SELECT 1 FROM public.campuses");
    expect(campusFn).toContain("EXISTS (\n      SELECT 1 FROM public.institution_memberships");
    expect(campusFn).toContain("i.verification_status = 'pending'::public.verification_status");
    expect(campusFn).toContain("Campus cannot be reassigned to another institution");
    expect(campusFn).toContain("OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL");
    expect(campusFn).toContain("OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL");
    expect(campusFn).toContain("OLD.archived_at IS NOT NULL AND NEW.archived_at IS NOT NULL");
    expect(campusFn).toContain("NEW.archived_by := OLD.archived_by;");
    expect(campusFn).toContain("Campus archive attribution cannot be altered independently");

    const membershipFn = extractFn("public.enforce_membership_integrity");
    expect(membershipFn).toContain("NEW.created_at IS DISTINCT FROM OLD.created_at");
    expect(membershipFn).toContain("NEW.created_by IS DISTINCT FROM OLD.created_by");
    expect(membershipFn).toContain("FOR UPDATE");

    const hierarchyFn = extractFn("public.enforce_campus_hierarchy_integrity");
    expect(hierarchyFn).toContain("Campus infrastructure cannot be moved across institutions");
    expect(hierarchyFn).toContain("NEW.created_at IS DISTINCT FROM OLD.created_at");

    // Six infrastructure triggers attached BEFORE INSERT OR UPDATE OR DELETE
    const infraTriggerNames = [
      "trg_enforce_campuses_immutability",
      "trg_enforce_campus_buildings_immutability",
      "trg_enforce_building_floors_immutability",
      "trg_enforce_floor_rooms_immutability",
      "trg_enforce_evacuation_routes_immutability",
      "trg_enforce_emergency_exits_immutability",
    ];
    for (const trig of infraTriggerNames) {
      expect(upSql).toMatch(
        new RegExp(`CREATE TRIGGER ${trig}\\s+BEFORE INSERT OR UPDATE OR DELETE`, "i"),
      );
    }

    // Membership SELECT policy matches its actual scope
    expect(upSql).toContain(
      `CREATE POLICY "Users view own memberships; Admins view institution members"`,
    );
  });

  it("[STATIC SQL] down-migration drops migration-owned functions before readysphere_private without DROP SCHEMA ... CASCADE", () => {
    const uncommentedDown = downSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
    expect(uncommentedDown).not.toMatch(/\bDROP\s+SCHEMA\b[^;]*\bCASCADE\b/i);
    const dropSchemaStatements = (uncommentedDown.match(/\bDROP\s+SCHEMA\b[^;]*/gi) ?? []).map(
      (stmt) => stmt.replace(/\s+/g, " ").trim(),
    );
    expect(dropSchemaStatements).toEqual(["DROP SCHEMA IF EXISTS readysphere_private"]);

    const dropProtectedIdx = downSql.indexOf(
      "DROP FUNCTION IF EXISTS readysphere_private.can_administer_protected_fields();",
    );
    const dropTrustedIdx = downSql.indexOf(
      "DROP FUNCTION IF EXISTS readysphere_private.is_trusted_db_admin();",
    );
    const dropSvcIdx = downSql.indexOf(
      "DROP FUNCTION IF EXISTS readysphere_private.is_service_role();",
    );
    const dropSchemaIdx = downSql.indexOf("DROP SCHEMA IF EXISTS readysphere_private;");
    const dropPlatformIdx = downSql.indexOf("DROP FUNCTION IF EXISTS public.is_platform_admin();");

    expect(dropProtectedIdx).toBeGreaterThan(-1);
    expect(dropTrustedIdx).toBeGreaterThan(dropProtectedIdx);
    expect(dropSvcIdx).toBeGreaterThan(dropTrustedIdx);
    expect(dropSchemaIdx).toBeGreaterThan(dropSvcIdx);
    expect(dropPlatformIdx).toBeGreaterThan(dropSchemaIdx);

    const requiredDrops = [
      "DROP TRIGGER IF EXISTS trg_enforce_profile_immutability ON public.profiles;",
      "DROP FUNCTION IF EXISTS public.enforce_profile_immutability();",
      "DROP TRIGGER IF EXISTS trg_enforce_campuses_immutability ON public.campuses;",
      "DROP FUNCTION IF EXISTS public.enforce_campus_immutability();",
      "DROP TRIGGER IF EXISTS trg_enforce_campus_buildings_immutability ON public.campus_buildings;",
      "DROP TRIGGER IF EXISTS trg_enforce_building_floors_immutability ON public.building_floors;",
      "DROP TRIGGER IF EXISTS trg_enforce_floor_rooms_immutability ON public.floor_rooms;",
      "DROP TRIGGER IF EXISTS trg_enforce_evacuation_routes_immutability ON public.evacuation_routes;",
      "DROP TRIGGER IF EXISTS trg_enforce_emergency_exits_immutability ON public.emergency_exits;",
      "DROP FUNCTION IF EXISTS public.enforce_campus_hierarchy_integrity();",
      `DROP POLICY IF EXISTS "Users view own memberships; Admins view institution members" ON public.institution_memberships;`,
      "DROP INDEX IF EXISTS public.idx_campuses_archived_at;",
    ];
    for (const stmt of requiredDrops) {
      expect(downSql).toContain(stmt);
    }
  });

  it("[STATIC SQL] keeps rollback script under supabase/rollbacks/, excludes rollback SQL from supabase/migrations/, and leaves forward migration intact", () => {
    const migrationsDir = path.join(ROOT, "supabase/migrations");
    const rollbacksDir = path.join(ROOT, "supabase/rollbacks");

    expect(fs.existsSync(DOWN_SQL_PATH)).toBe(true);
    expect(fs.existsSync(UP_SQL_PATH)).toBe(true);
    expect(
      fs.existsSync(
        path.join(migrationsDir, "20261102000001_multi_institution_architecture_down.sql"),
      ),
    ).toBe(false);

    const migrationFiles = fs.readdirSync(migrationsDir).filter((file) => file.endsWith(".sql"));
    const rollbackFiles = fs.readdirSync(rollbacksDir).filter((file) => file.endsWith(".sql"));

    expect(migrationFiles).toEqual(["20261102000001_multi_institution_architecture.sql"]);
    expect(migrationFiles.some((file) => /_down\.sql$|rollback/i.test(file))).toBe(false);
    expect(rollbackFiles).toContain("20261102000001_multi_institution_architecture_down.sql");

    // Verify forward migration retains its exact schema-creation & no-CASCADE rollback invariants
    expect(upSql).toContain("CREATE SCHEMA IF NOT EXISTS readysphere_private;");
    const uncommentedDown = downSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
    expect(uncommentedDown).not.toMatch(/\bDROP\s+SCHEMA\b[^;]*\bCASCADE\b/i);
    expect(uncommentedDown).toContain("DROP SCHEMA IF EXISTS readysphere_private;");
  });

  it("[MOCKED] validates readysphere_private.is_service_role() & is_trusted_db_admin() across all 13+ JWT edge cases", () => {
    const evalServiceRole = (params: {
      currentUser: string;
      claimRole: string | null;
      claimsRaw: string | null;
    }): boolean => {
      if (params.currentUser === "service_role") return true;
      const claimRole = params.claimRole?.trim() || null;
      if (claimRole === "service_role") return true;

      const rawClaims = params.claimsRaw?.trim() || null;
      if (rawClaims !== null) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(rawClaims);
        } catch {
          return true; // Malformed JSON fails closed
        }
        if (parsed === null || Array.isArray(parsed) || typeof parsed !== "object") {
          return true; // JSON null, array, scalar fail closed
        }
        const obj = parsed as Record<string, unknown>;
        const rawJsonRole = obj["role"];
        const jsonRole = typeof rawJsonRole === "string" ? rawJsonRole.trim() || null : null;
        if (jsonRole === "service_role") return true;
        if (claimRole !== null && jsonRole !== null && claimRole !== jsonRole) return true;
        if (Object.keys(obj).length > 0 && claimRole === null && jsonRole === null) return true;
      }
      return false;
    };

    const evalTrustedAdmin = (params: {
      sessionUser: string;
      currentUser: string;
      authUid: string | null;
      claimRole: string | null;
      claimsRaw: string | null;
    }): boolean => {
      if (!["postgres", "supabase_admin"].includes(params.sessionUser)) return false;
      if (params.currentUser !== params.sessionUser) return false;
      if (params.authUid !== null) return false;
      if (evalServiceRole(params)) return false;
      if ((params.claimRole?.trim() || null) !== null) return false;
      const rawClaims = params.claimsRaw?.trim() || null;
      if (rawClaims !== null) {
        try {
          const parsed = JSON.parse(rawClaims);
          if (parsed === null || Array.isArray(parsed) || typeof parsed !== "object") return false;
          if (Object.keys(parsed as object).length > 0) return false;
        } catch {
          return false;
        }
      }
      return true;
    };

    // 1. Legacy = authenticated; JSON role absent
    expect(
      evalServiceRole({
        currentUser: "authenticated",
        claimRole: "authenticated",
        claimsRaw: null,
      }),
    ).toBe(false);
    // 2. Legacy absent; JSON = authenticated
    expect(
      evalServiceRole({
        currentUser: "postgres",
        claimRole: null,
        claimsRaw: '{"role":"authenticated","sub":"u1"}',
      }),
    ).toBe(false);
    // 3. Legacy = service_role; JSON absent
    expect(
      evalServiceRole({ currentUser: "postgres", claimRole: "service_role", claimsRaw: null }),
    ).toBe(true);
    // 4. Legacy absent; JSON = service_role
    expect(
      evalServiceRole({
        currentUser: "postgres",
        claimRole: null,
        claimsRaw: '{"role":"service_role"}',
      }),
    ).toBe(true);
    // 5. Legacy = authenticated; JSON = service_role (contradictory -> TRUE fail-closed)
    expect(
      evalServiceRole({
        currentUser: "postgres",
        claimRole: "authenticated",
        claimsRaw: '{"role":"service_role"}',
      }),
    ).toBe(true);
    // 6. Legacy = service_role; JSON = authenticated (contradictory -> TRUE fail-closed)
    expect(
      evalServiceRole({
        currentUser: "postgres",
        claimRole: "service_role",
        claimsRaw: '{"role":"authenticated"}',
      }),
    ).toBe(true);
    // Contradictory non-service claims -> TRUE fail-closed
    expect(
      evalServiceRole({
        currentUser: "postgres",
        claimRole: "authenticated",
        claimsRaw: '{"role":"anon"}',
      }),
    ).toBe(true);
    // 7a. Both roles absent inside non-empty JSON object -> TRUE fail-closed
    expect(
      evalServiceRole({ currentUser: "postgres", claimRole: null, claimsRaw: '{"sub":"u1"}' }),
    ).toBe(true);
    // 7b. Both roles absent with empty settings (SQL Editor vs authenticator anon)
    expect(evalServiceRole({ currentUser: "postgres", claimRole: null, claimsRaw: null })).toBe(
      false,
    );
    expect(
      evalTrustedAdmin({
        sessionUser: "postgres",
        currentUser: "postgres",
        authUid: null,
        claimRole: null,
        claimsRaw: null,
      }),
    ).toBe(true);
    expect(
      evalTrustedAdmin({
        sessionUser: "authenticator",
        currentUser: "postgres",
        authUid: null,
        claimRole: null,
        claimsRaw: null,
      }),
    ).toBe(false);
    // 8. Empty strings
    expect(evalServiceRole({ currentUser: "postgres", claimRole: "", claimsRaw: "" })).toBe(false);
    expect(
      evalTrustedAdmin({
        sessionUser: "postgres",
        currentUser: "postgres",
        authUid: null,
        claimRole: "",
        claimsRaw: "",
      }),
    ).toBe(true);
    // 9. NULL settings
    expect(evalServiceRole({ currentUser: "service_role", claimRole: null, claimsRaw: null })).toBe(
      true,
    );
    // 10. Empty JSON object '{}'
    expect(evalServiceRole({ currentUser: "postgres", claimRole: "", claimsRaw: "{}" })).toBe(
      false,
    );
    expect(
      evalTrustedAdmin({
        sessionUser: "postgres",
        currentUser: "postgres",
        authUid: null,
        claimRole: "",
        claimsRaw: "{}",
      }),
    ).toBe(true);
    // 11. JSON null
    expect(evalServiceRole({ currentUser: "postgres", claimRole: null, claimsRaw: "null" })).toBe(
      true,
    );
    // 12. JSON array
    expect(
      evalServiceRole({ currentUser: "postgres", claimRole: null, claimsRaw: '["service_role"]' }),
    ).toBe(true);
    // 13. Malformed JSON
    expect(
      evalServiceRole({ currentUser: "postgres", claimRole: null, claimsRaw: "{not_json" }),
    ).toBe(true);
    // Security Definer RPC under authenticator never qualifies as trusted DB admin
    expect(
      evalTrustedAdmin({
        sessionUser: "authenticator",
        currentUser: "postgres",
        authUid: "u1",
        claimRole: "authenticated",
        claimsRaw: '{"role":"authenticated"}',
      }),
    ).toBe(false);
    // Direct supabase_admin mismatch inside postgres-owned SECURITY DEFINER trigger fails CURRENT_USER != SESSION_USER
    expect(
      evalTrustedAdmin({
        sessionUser: "supabase_admin",
        currentUser: "postgres",
        authUid: null,
        claimRole: null,
        claimsRaw: null,
      }),
    ).toBe(false);
  });

  it("[MOCKED] simulates campus archival, attribution preservation, archived-campus blocks, reparenting, faculty reassignment, and founder registration", () => {
    interface Campus {
      id: string;
      institution_id: string;
      archived_at: string | null;
      archived_by: string | null;
    }
    interface Membership {
      id: string;
      institution_id: string;
      user_id: string;
      campus_id: string | null;
      role: "student" | "teacher" | "institution_admin";
      status: "active" | "invited" | "suspended";
    }
    interface EmergencyEvent {
      id: string;
      institution_id: string;
      campus_id: string;
      status: "simulated" | "resolved" | "cancelled";
      created_by: string;
    }
    interface Assignment {
      id: string;
      institution_id: string;
      campus_id: string | null;
      teacher_id: string;
    }

    const campuses: Campus[] = [
      { id: "c-active", institution_id: "inst-a", archived_at: null, archived_by: null },
      { id: "c-second", institution_id: "inst-a", archived_at: null, archived_by: null },
      { id: "c-empty", institution_id: "inst-a", archived_at: null, archived_by: null },
      { id: "c-inst-b", institution_id: "inst-b", archived_at: null, archived_by: null },
    ];
    let buildings = [
      { id: "b1", campus_id: "c-active" },
      { id: "b2", campus_id: "c-empty" },
    ];
    const memberships: Membership[] = [
      {
        id: "m1",
        institution_id: "inst-a",
        user_id: "admin-a",
        campus_id: null,
        role: "institution_admin",
        status: "active",
      },
      {
        id: "m2",
        institution_id: "inst-a",
        user_id: "admin-a2",
        campus_id: null,
        role: "institution_admin",
        status: "active",
      },
      {
        id: "m3",
        institution_id: "inst-b",
        user_id: "admin-a",
        campus_id: null,
        role: "institution_admin",
        status: "active",
      },
      {
        id: "m4",
        institution_id: "inst-a",
        user_id: "teacher-a",
        campus_id: "c-active",
        role: "teacher",
        status: "active",
      },
      {
        id: "m5",
        institution_id: "inst-a",
        user_id: "teacher-b",
        campus_id: "c-second",
        role: "teacher",
        status: "active",
      },
      {
        id: "m6",
        institution_id: "inst-a",
        user_id: "teacher-wide",
        campus_id: null,
        role: "teacher",
        status: "active",
      },
      {
        id: "m7",
        institution_id: "inst-a",
        user_id: "student-a",
        campus_id: "c-active",
        role: "student",
        status: "active",
      },
    ];
    const quizResults = [
      { id: "q1", student_id: "student-a", institution_id: "inst-a", campus_id: "c-active" },
    ];
    const assignments: Assignment[] = [
      { id: "a1", institution_id: "inst-a", campus_id: "c-second", teacher_id: "teacher-b" },
    ];
    const events: EmergencyEvent[] = [
      {
        id: "e1",
        institution_id: "inst-a",
        campus_id: "c-active",
        status: "simulated",
        created_by: "teacher-a",
      },
      {
        id: "e2",
        institution_id: "inst-a",
        campus_id: "c-second",
        status: "simulated",
        created_by: "teacher-b",
      },
    ];

    const isInstAdmin = (uid: string, instId: string) =>
      memberships.some(
        (m) =>
          m.user_id === uid &&
          m.institution_id === instId &&
          m.role === "institution_admin" &&
          m.status === "active",
      );

    const updateCampusArchive = (
      uid: string,
      campusId: string,
      nextArchivedAt: string | null,
      actorUidOverride?: string,
    ) => {
      const c = campuses.find((x) => x.id === campusId)!;
      if (!isInstAdmin(uid, c.institution_id)) throw new Error("Unauthorized");
      if (c.archived_at === null && nextArchivedAt !== null) {
        c.archived_at = "2026-11-27T18:00:00Z";
        c.archived_by = uid;
      } else if (c.archived_at !== null && nextArchivedAt === null) {
        c.archived_at = null;
        c.archived_by = null;
      } else if (c.archived_at !== null && nextArchivedAt !== null) {
        // Preserves original OLD.archived_at and OLD.archived_by
      } else if (actorUidOverride !== undefined && actorUidOverride !== c.archived_by) {
        throw new Error("Cannot alter archived_by independently");
      }
    };

    const insertMembership = (
      actorUid: string,
      targetUserId: string,
      instId: string,
      campusId: string | null,
    ) => {
      if (!isInstAdmin(actorUid, instId)) throw new Error("Unauthorized");
      const c = campusId
        ? campuses.find((x) => x.id === campusId && x.institution_id === instId)
        : null;
      if (campusId && (!c || c.archived_at !== null))
        throw new Error("Archived or invalid campus blocks membership INSERT");
      memberships.push({
        id: `m-${memberships.length + 1}`,
        institution_id: instId,
        user_id: targetUserId,
        campus_id: campusId,
        role: "student",
        status: "active",
      });
    };

    const moveMembershipCampus = (
      actorUid: string,
      membershipId: string,
      nextCampusId: string | null,
    ) => {
      const m = memberships.find((x) => x.id === membershipId)!;
      if (!isInstAdmin(actorUid, m.institution_id)) throw new Error("Unauthorized");
      if (nextCampusId !== m.campus_id && nextCampusId !== null) {
        const dest = campuses.find(
          (x) => x.id === nextCampusId && x.institution_id === m.institution_id,
        );
        if (!dest || dest.archived_at !== null)
          throw new Error("Cannot assign membership onto archived campus");
      }
      m.campus_id = nextCampusId;
    };

    const insertBuilding = (uid: string, campusId: string) => {
      const c = campuses.find((x) => x.id === campusId);
      if (!c || !isInstAdmin(uid, c.institution_id)) throw new Error("Unauthorized");
      if (c.archived_at !== null) throw new Error("Archived campus rejects new infrastructure");
      buildings.push({ id: `b-${buildings.length + 1}`, campus_id: campusId });
    };

    const reparentBuilding = (uid: string, buildingId: string, nextCampusId: string) => {
      const b = buildings.find((x) => x.id === buildingId)!;
      const oldC = campuses.find((x) => x.id === b.campus_id)!;
      const newC = campuses.find((x) => x.id === nextCampusId);
      if (!isInstAdmin(uid, oldC.institution_id)) throw new Error("Unauthorized");
      if (!newC || newC.institution_id !== oldC.institution_id)
        throw new Error("Cross-institution reparenting blocked");
      if (newC.archived_at !== null)
        throw new Error("Archived target campus rejects infrastructure reparenting");
      b.campus_id = nextCampusId;
    };

    const reassignAssignment = (
      uid: string,
      assignmentId: string,
      nextTeacherId: string,
      nextCampusId: string | null,
    ) => {
      const a = assignments.find((x) => x.id === assignmentId)!;
      if (!isInstAdmin(uid, a.institution_id)) throw new Error("Unauthorized");
      if (nextCampusId !== a.campus_id && nextCampusId !== null) {
        const dest = campuses.find(
          (x) => x.id === nextCampusId && x.institution_id === a.institution_id,
        );
        if (!dest || dest.archived_at !== null)
          throw new Error("Cannot move assignment onto archived campus");
      }
      const validFaculty = memberships.some(
        (m) =>
          m.user_id === nextTeacherId &&
          m.institution_id === a.institution_id &&
          m.status === "active" &&
          (m.role === "teacher" || m.role === "institution_admin") &&
          (m.campus_id === null || (nextCampusId !== null && m.campus_id === nextCampusId)),
      );
      if (!validFaculty) throw new Error("Target faculty lacks institution/campus scope");
      a.campus_id = nextCampusId;
      a.teacher_id = nextTeacherId;
    };

    const insertAssignment = (uid: string, instId: string, campusId: string | null) => {
      const c = campusId
        ? campuses.find((x) => x.id === campusId && x.institution_id === instId)
        : null;
      if (campusId && (!c || c.archived_at !== null))
        throw new Error("Archived campus rejects assignment INSERT");
      assignments.push({
        id: `a-${assignments.length + 1}`,
        institution_id: instId,
        campus_id: campusId,
        teacher_id: uid,
      });
    };

    const deleteCampus = (uid: string, campusId: string, isServiceRole = false) => {
      if (isServiceRole) throw new Error("service_role prohibited");
      const idx = campuses.findIndex((x) => x.id === campusId);
      if (idx === -1) throw new Error("Not found");
      const c = campuses[idx]!;
      if (!isInstAdmin(uid, c.institution_id)) throw new Error("Unauthorized");
      const hasHistoryOrMembers =
        quizResults.some((r) => r.campus_id === campusId) ||
        events.some((e) => e.campus_id === campusId) ||
        memberships.some((m) => m.campus_id === campusId);
      if (hasHistoryOrMembers) throw new Error("SQLSTATE 23503: ON DELETE RESTRICT");
      campuses.splice(idx, 1);
      buildings = buildings.filter((b) => b.campus_id !== campusId);
    };

    const insertQuizResult = (campusId: string, isServiceRole = false) => {
      if (isServiceRole) throw new Error("service_role prohibited");
      const c = campuses.find((x) => x.id === campusId);
      if (!c || c.archived_at !== null) throw new Error("Archived campus rejects new INSERT");
    };

    const updateEmergencyEvent = (
      uid: string,
      eventId: string,
      nextCampusId: string,
      nextStatus: "simulated" | "resolved" | "cancelled",
      isPlatformAdmin = false,
    ) => {
      const ev = events.find((e) => e.id === eventId)!;
      const oldC = campuses.find((x) => x.id === ev.campus_id)!;
      if (oldC.archived_at !== null) {
        if (nextCampusId !== ev.campus_id)
          throw new Error("Cannot change campus on archived event");
        if (
          ev.status !== "simulated" ||
          (nextStatus !== "resolved" && nextStatus !== "cancelled")
        ) {
          throw new Error("Archived campus permits only resolving or cancelling simulated events");
        }
        ev.status = nextStatus;
        return;
      }
      if (nextCampusId !== ev.campus_id) {
        const dest = campuses.find((x) => x.id === nextCampusId);
        if (!dest || dest.institution_id !== ev.institution_id || dest.archived_at !== null) {
          throw new Error("Cannot move event onto archived or cross-inst campus");
        }
      }
      if (!isPlatformAdmin && uid !== ev.created_by && !isInstAdmin(uid, ev.institution_id))
        throw new Error("Unauthorized");
      ev.status = nextStatus;
    };

    // Archive campus & preserve original archive attribution on re-update by another admin
    expect(() => updateCampusArchive("student-a", "c-active", "2026-11-27T18:00:00Z")).toThrow(
      /Unauthorized/,
    );
    updateCampusArchive("admin-a", "c-active", "2026-11-27T18:00:00Z");
    updateCampusArchive("admin-a2", "c-active", "2099-01-01T00:00:00Z");
    expect(campuses[0]!.archived_at).toBe("2026-11-27T18:00:00Z");
    expect(campuses[0]!.archived_by).toBe("admin-a");

    // Archived campus blocks INSERT/UPDATE across student logs, assignments, memberships, infrastructure, & unrelated event updates
    expect(() => insertQuizResult("c-active")).toThrow(/Archived/);
    expect(() => insertAssignment("teacher-wide", "inst-a", "c-active")).toThrow(/Archived/);
    expect(() => insertMembership("admin-a", "new-u", "inst-a", "c-active")).toThrow(/Archived/);
    expect(() => moveMembershipCampus("admin-a", "m5", "c-active")).toThrow(/archived/);
    expect(() => insertBuilding("admin-a", "c-active")).toThrow(/Archived/);
    expect(() => reparentBuilding("admin-a", "b2", "c-active")).toThrow(/Archived/);
    expect(() => updateEmergencyEvent("teacher-a", "e1", "c-active", "simulated")).toThrow(
      /only resolving or cancelling/,
    );

    // Resolve simulated emergency event on archived campus, then block reopening even for platform_admin
    updateEmergencyEvent("teacher-a", "e1", "c-active", "resolved");
    expect(events[0]!.status).toBe("resolved");
    expect(() =>
      updateEmergencyEvent("platform-admin", "e1", "c-active", "simulated", true),
    ).toThrow(/only resolving or cancelling/);

    // Prevent non-archived event moving onto archived or cross-institution campus
    expect(() => updateEmergencyEvent("admin-a", "e2", "c-active", "resolved")).toThrow(/archived/);
    expect(() => updateEmergencyEvent("admin-a", "e2", "c-inst-b", "resolved")).toThrow(
      /cross-inst/,
    );

    // Same-institution active reparenting allowed; cross-institution reparenting blocked
    reparentBuilding("admin-a", "b2", "c-second");
    expect(buildings.find((b) => b.id === "b2")!.campus_id).toBe("c-second");
    expect(() => reparentBuilding("admin-a", "b2", "c-inst-b")).toThrow(/Cross-institution/);

    // Faculty reassignment across campus boundaries & archived campuses
    expect(() => reassignAssignment("admin-a", "a1", "teacher-a", "c-second")).toThrow(
      /Target faculty/,
    );
    expect(() => reassignAssignment("admin-a", "a1", "teacher-b", "c-active")).toThrow(/archived/);
    reassignAssignment("admin-a", "a1", "teacher-wide", "c-second");
    expect(assignments[0]!.teacher_id).toBe("teacher-wide");

    // Referenced campus blocked by ON DELETE RESTRICT; empty campus cascades structural children cleanly
    expect(() => deleteCampus("admin-a", "c-active")).toThrow(/23503/);
    deleteCampus("admin-a", "c-empty");
    expect(buildings.some((b) => b.campus_id === "c-empty")).toBe(false);

    // Explicit unarchive restores campus; independent archived_by spoofing blocked
    updateCampusArchive("admin-a", "c-active", null);
    expect(campuses[0]!.archived_at).toBeNull();
    expect(() => updateCampusArchive("admin-a", "c-active", null, "spoofed-actor")).toThrow(
      /independently/,
    );
    expect(() => insertAssignment("teacher-wide", "inst-a", "c-active")).not.toThrow();

    // Founder registration sequence & concurrency guard
    const pendingInst = { id: "inst-pending", created_by: "founder-1", status: "pending" as const };
    const instCampuses: string[] = [];
    const instMembers: string[] = [];
    const tryInitialCampus = (uid: string, instId: string, isServiceRole = false) => {
      if (isServiceRole) throw new Error("service_role prohibited");
      if (
        pendingInst.id !== instId ||
        pendingInst.created_by !== uid ||
        pendingInst.status !== "pending"
      ) {
        throw new Error("Denied");
      }
      if (instCampuses.length > 0 || instMembers.length > 0)
        throw new Error("Founder exception already consumed");
      instCampuses.push("init-campus");
    };
    const tryFounderMembership = (uid: string, instId: string, isServiceRole = false) => {
      if (isServiceRole) throw new Error("service_role prohibited");
      if (
        pendingInst.id !== instId ||
        pendingInst.created_by !== uid ||
        pendingInst.status !== "pending"
      ) {
        throw new Error("Denied");
      }
      if (instMembers.length > 0) throw new Error("Founder membership already exists");
      instMembers.push(uid);
    };

    tryInitialCampus("founder-1", "inst-pending");
    expect(() => tryInitialCampus("founder-1", "inst-pending")).toThrow(/already consumed/);
    expect(() => tryInitialCampus("attacker", "inst-pending")).toThrow(/Denied/);
    tryFounderMembership("founder-1", "inst-pending");
    expect(() => tryFounderMembership("founder-1", "inst-pending")).toThrow(/already exists/);
  });
});

describe("Migration Security Remediation (Phase 1)", () => {
  it("[STATIC SQL] revokes all prior/default privileges from PUBLIC, anon, and authenticated across all 15 tables and avoids overly broad grants", () => {
    const uncommentedUp = upSql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
    const revokeMatch = uncommentedUp.match(
      /REVOKE ALL ON TABLE([\s\S]*?)FROM PUBLIC,\s*anon,\s*authenticated;/i,
    );
    expect(revokeMatch).not.toBeNull();

    const revokedBlock = revokeMatch![1]!;
    for (const tbl of [
      "public.profiles",
      "public.student_progress",
      "public.quiz_results",
      "public.simulation_results",
      "public.safety_checklists",
      "public.assignments",
      "public.emergency_events",
      "public.institutions",
      "public.campuses",
      "public.institution_memberships",
      "public.campus_buildings",
      "public.building_floors",
      "public.floor_rooms",
      "public.evacuation_routes",
      "public.emergency_exits",
    ]) {
      expect(revokedBlock).toContain(tbl);
    }

    const authGrants = Array.from(
      uncommentedUp.matchAll(/GRANT\s+([^;]+?)\s+ON\s+TABLE\s+([\s\S]*?)\s+TO\s+authenticated;/gi),
    );
    expect(authGrants.length).toBeGreaterThanOrEqual(6);

    for (const m of authGrants) {
      const privs = m[1]!.toUpperCase();
      expect(privs).not.toMatch(/\b(?:ALL|TRUNCATE|MAINTAIN|TRIGGER|REFERENCES)\b/);
    }

    // Ensure DELETE is NOT granted to authenticated on immutable/non-deletable tables
    for (const noDeleteTbl of [
      "public.profiles",
      "public.student_progress",
      "public.quiz_results",
      "public.simulation_results",
      "public.safety_checklists",
      "public.emergency_events",
      "public.institutions",
    ]) {
      const matchingDelete = authGrants.some(
        (m) => m[1]!.toUpperCase().includes("DELETE") && m[2]!.includes(noDeleteTbl),
      );
      expect(matchingDelete, `${noDeleteTbl} must not grant DELETE to authenticated`).toBe(false);
    }

    expect(uncommentedUp).toContain("GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;");
  });

  it("[STATIC SQL] enforces verified institution status across helpers and triggers while preserving founder onboarding status visibility", () => {
    const extractFn = (name: string) =>
      (
        upSql.match(
          new RegExp(
            `CREATE OR REPLACE FUNCTION ${name.replace(".", "\\.")}\\([\\s\\S]*?\\$\\$;`,
            "i",
          ),
        )?.[0] ?? ""
      ).replace(/\r\n/g, "\n");

    for (const fn of [
      "public.is_institution_member",
      "public.is_institution_teacher_or_admin",
      "public.is_institution_admin",
      "public.is_campus_member",
      "public.is_campus_teacher_or_admin",
      "public.can_submit_student_record",
      "public.can_view_profile",
      "public.enforce_assignment_immutability",
      "public.enforce_emergency_event_immutability",
    ]) {
      expect(extractFn(fn), `${fn} must enforce verified status`).toContain(
        "verification_status = 'verified'::public.verification_status",
      );
    }

    // Institution creator & active member retain read access to view own pending/rejected status
    expect(upSql).toMatch(
      /CREATE POLICY "View verified institutions or member institutions"[\s\S]*?created_by = auth\.uid\(\)/i,
    );
  });

  it("[STATIC SQL] blocks tenantless (NULL, NULL) student submissions by affiliated users while preserving unassigned students & platform admins", () => {
    const submitFn =
      upSql.match(
        /CREATE OR REPLACE FUNCTION public\.can_submit_student_record[\s\S]*?\$\$;/i,
      )?.[0] ?? "";
    expect(submitFn).toContain("NOT EXISTS (");
    expect(submitFn).toContain("FROM public.institution_memberships m");
    expect(submitFn).toContain("WHERE m.user_id = auth.uid()");
    expect(submitFn).not.toContain("m.status = 'suspended'");
  });
});
