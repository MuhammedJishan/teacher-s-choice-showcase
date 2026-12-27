import React, { type ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UNASSIGNED_CAMPUS_ID,
  UNASSIGNED_INSTITUTION_ID,
  type BuildingFloor,
  type Campus,
  type CampusBuilding,
  type EmergencyExit,
  type EvacuationRoute,
  type FloorRoom,
  type Institution,
  type InstitutionMembership,
} from "@/lib/supabase";
import {
  createCampusForTenant,
  createTemplateUniversityBlueprint,
  deleteCampusBuildingForTenant,
  listCampusesForTenant,
  loadCampusBuildingsForTenant,
  saveUniversityBlueprintToDb,
  type BuildingRepoClient,
  type QueryBuilderLike,
  type QueryResponse,
  type TenantAuthContext,
} from "@/lib/egress/building-repository";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  serializeFloorPlanPayload,
} from "@/lib/egress/university-blueprints";
import { checkScenarioCompatibility } from "@/lib/egress/scenario-bindings";
import { AdminBuildingConfigurator } from "@/components/admin/AdminBuildingConfigurator";
import { CampusSosModal } from "@/components/campus/campus-sos-modal";
import {
  clearSosOutbox,
  dispatchOrQueueSos,
  flushPendingSosOutbox,
  loadSosOutbox,
} from "@/lib/resqnet-sos";
import { Route as StudentSimulationsRoute } from "@/routes/student.simulations";
import { simulations } from "@/lib/data";

// ---------------------------------------------------------------------------
// 1. Stateful In-Memory PostgreSQL + Strict RLS Simulator
// ---------------------------------------------------------------------------

interface DbActor {
  userId: string | null;
  isPlatformAdmin: boolean;
}

class RlsMockDatabase implements BuildingRepoClient {
  institutions: Institution[] = [];
  campuses: Campus[] = [];
  memberships: InstitutionMembership[] = [];
  campus_buildings: CampusBuilding[] = [];
  building_floors: BuildingFloor[] = [];
  floor_rooms: FloorRoom[] = [];
  emergency_exits: EmergencyExit[] = [];
  evacuation_routes: EvacuationRoute[] = [];

  actor: DbActor = { userId: null, isPlatformAdmin: false };
  private seq = 1;

  private nextUuid(prefix: string): string {
    const n = String(this.seq++).padStart(4, "0");
    return `${prefix}-0000-0000-0000-${n}00000000`;
  }

  private isInstitutionVerified(institutionId: string): boolean {
    const inst = this.institutions.find((i) => i.id === institutionId);
    return inst?.verification_status === "verified";
  }

  private isInstitutionAdmin(institutionId: string): boolean {
    if (!this.actor.userId) return false;
    if (this.actor.isPlatformAdmin) return true;
    if (!this.isInstitutionVerified(institutionId)) return false;
    return this.memberships.some(
      (m) =>
        m.user_id === this.actor.userId &&
        m.institution_id === institutionId &&
        m.role === "institution_admin" &&
        m.status === "active",
    );
  }

  private isCampusMember(institutionId: string, campusId: string | null): boolean {
    if (!this.actor.userId) return false;
    if (this.actor.isPlatformAdmin) return true;
    if (!this.isInstitutionVerified(institutionId)) return false;
    if (this.isInstitutionAdmin(institutionId)) return true;
    return this.memberships.some(
      (m) =>
        m.user_id === this.actor.userId &&
        m.institution_id === institutionId &&
        m.status === "active" &&
        (campusId === null ? m.campus_id === null : m.campus_id === null || m.campus_id === campusId),
    );
  }

  private resolveInstitutionForCampus(campusId: string): Campus | undefined {
    return this.campuses.find((c) => c.id === campusId);
  }

  private resolveCampusForBuilding(buildingId: string): Campus | undefined {
    const b = this.campus_buildings.find((cb) => cb.id === buildingId);
    return b ? this.resolveInstitutionForCampus(b.campus_id) : undefined;
  }

  private resolveCampusForFloor(floorId: string): Campus | undefined {
    const f = this.building_floors.find((bf) => bf.id === floorId);
    return f ? this.resolveCampusForBuilding(f.building_id) : undefined;
  }

  private canReadRow(table: string, row: Record<string, unknown>): boolean {
    if (table === "campuses") {
      return this.isCampusMember(String(row["institution_id"]), String(row["id"]));
    }
    if (table === "campus_buildings") {
      const c = this.resolveInstitutionForCampus(String(row["campus_id"]));
      return Boolean(c && this.isCampusMember(c.institution_id, c.id));
    }
    if (table === "building_floors") {
      const c = this.resolveCampusForBuilding(String(row["building_id"]));
      return Boolean(c && this.isCampusMember(c.institution_id, c.id));
    }
    if (table === "floor_rooms" || table === "emergency_exits" || table === "evacuation_routes") {
      const c = this.resolveCampusForFloor(String(row["floor_id"]));
      return Boolean(c && this.isCampusMember(c.institution_id, c.id));
    }
    return false;
  }

  private canWriteRow(table: string, row: Record<string, unknown>): boolean {
    if (table === "campuses") {
      return this.isInstitutionAdmin(String(row["institution_id"]));
    }
    if (table === "campus_buildings") {
      const c = this.resolveInstitutionForCampus(String(row["campus_id"]));
      return Boolean(c && this.isInstitutionAdmin(c.institution_id));
    }
    if (table === "building_floors") {
      const c = this.resolveCampusForBuilding(String(row["building_id"]));
      return Boolean(c && this.isInstitutionAdmin(c.institution_id));
    }
    if (table === "floor_rooms" || table === "emergency_exits" || table === "evacuation_routes") {
      const c = this.resolveCampusForFloor(String(row["floor_id"]));
      return Boolean(c && this.isInstitutionAdmin(c.institution_id));
    }
    return false;
  }

  private getTableArray(table: string): Record<string, unknown>[] {
    const map: Record<string, unknown[]> = {
      campuses: this.campuses,
      campus_buildings: this.campus_buildings,
      building_floors: this.building_floors,
      floor_rooms: this.floor_rooms,
      emergency_exits: this.emergency_exits,
      evacuation_routes: this.evacuation_routes,
    };
    return (map[table] ?? []) as Record<string, unknown>[];
  }

  from(table: string): QueryBuilderLike {
    const db = this;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let mode: "select" | "insert" | "update" | "delete" = "select";
    let payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
    let returnSingle = false;
    let returnMaybeSingle = false;

    const execute = async (): Promise<QueryResponse<unknown>> => {
      const rows = db.getTableArray(table);

      if (mode === "select") {
        const matched = rows.filter(
          (r) => db.canReadRow(table, r) && filters.every((fn) => fn(r)),
        );
        if (returnSingle) {
          return matched[0]
            ? { data: structuredClone(matched[0]), error: null }
            : { data: null, error: { message: "No matching row found (or denied by RLS)." } };
        }
        if (returnMaybeSingle) {
          return { data: matched[0] ? structuredClone(matched[0]) : null, error: null };
        }
        return { data: structuredClone(matched), error: null };
      }

      if (mode === "insert") {
        const list = Array.isArray(payload) ? payload : payload ? [payload] : [];
        const inserted: Record<string, unknown>[] = [];
        for (const item of list) {
          if (!db.canWriteRow(table, item)) {
            return {
              data: null,
              error: {
                message: `new row violates row-level security policy for table "${table}"`,
                code: "42501",
              },
            };
          }
          const created = {
            id: typeof item["id"] === "string" ? item["id"] : db.nextUuid(table.slice(0, 4)),
            created_at: "2026-12-14T10:00:00Z",
            ...structuredClone(item),
          };
          rows.push(created);
          inserted.push(created);
        }
        if (returnSingle) {
          return { data: structuredClone(inserted[0] ?? null), error: null };
        }
        return { data: structuredClone(inserted), error: null };
      }

      if (mode === "update") {
        const targets = rows.filter(
          (r) => db.canWriteRow(table, r) && filters.every((fn) => fn(r)),
        );
        if (targets.length === 0) {
          return {
            data: null,
            error: { message: `update blocked by RLS or no matching row in "${table}"`, code: "42501" },
          };
        }
        const patch = (payload ?? {}) as Record<string, unknown>;
        for (const t of targets) {
          Object.assign(t, structuredClone(patch));
        }
        return {
          data: returnSingle ? structuredClone(targets[0]) : structuredClone(targets),
          error: null,
        };
      }

      if (mode === "delete") {
        // Check if any matching row fails RLS even if caller lacks write permission
        const matchingAny = rows.filter((r) => filters.every((fn) => fn(r)));
        for (const row of matchingAny) {
          if (!db.canWriteRow(table, row)) {
            return {
              data: null,
              error: { message: `delete denied by RLS on "${table}"`, code: "42501" },
            };
          }
        }
        const remaining = rows.filter((r) => !filters.every((fn) => fn(r)));
        rows.length = 0;
        rows.push(...remaining);
        return { data: [], error: null };
      }

      return { data: [], error: null };
    };

    const builder: QueryBuilderLike = {
      select() {
        return builder;
      },
      insert(values) {
        mode = "insert";
        payload = values;
        return builder;
      },
      update(values) {
        mode = "update";
        payload = values;
        return builder;
      },
      upsert(values) {
        mode = "insert";
        payload = values;
        return builder;
      },
      delete() {
        mode = "delete";
        return builder;
      },
      eq(col, val) {
        filters.push((r) => r[col] === val);
        return builder;
      },
      in(col, vals) {
        filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      is(col, val) {
        filters.push((r) => (val === null ? r[col] === null || r[col] === undefined : r[col] === val));
        return builder;
      },
      order() {
        return builder;
      },
      async single() {
        returnSingle = true;
        return execute();
      },
      async maybeSingle() {
        returnMaybeSingle = true;
        return execute();
      },
      then(onfulfilled, onrejected) {
        return (execute() as Promise<QueryResponse<unknown[]>>).then(onfulfilled, onrejected);
      },
    };
    return builder;
  }
}

// ---------------------------------------------------------------------------
// 2. Shared Test Fixtures & Mock Context Wiring
// ---------------------------------------------------------------------------

const INST_A_ID = "11111111-1111-1111-1111-111111111111";
const INST_B_ID = "22222222-2222-2222-2222-222222222222";
const INST_PENDING_ID = "33333333-3333-3333-3333-333333333333";

const CAMPUS_A1_ID = "aaaaaaaa-0001-0000-0000-000000000001";
const CAMPUS_A2_ID = "aaaaaaaa-0002-0000-0000-000000000002";
const CAMPUS_B1_ID = "bbbbbbbb-0001-0000-0000-000000000001";
const CAMPUS_PENDING_ID = "cccccccc-0001-0000-0000-000000000001";

const ADMIN_A_UID = "user-admin-a";
const STUDENT_A1_UID = "user-student-a1";
const ADMIN_B_UID = "user-admin-b";
const STUDENT_B1_UID = "user-student-b1";
const UNAFFILIATED_UID = "user-unassigned";
const PENDING_ADMIN_UID = "user-pending-admin";

const hoisted = vi.hoisted(() => ({
  mockDb: null as unknown as RlsMockDatabase,
  authSnapshot: {
    user: null as { id: string; email?: string } | null,
    activeInstitution: {
      id: "00000000-0000-0000-0000-000000000000",
      name: "Unassigned / Public Demo",
      institution_type: "university" as const,
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      address: "Public Demo",
      verification_status: "verified" as const,
      created_at: "2026-10-01T00:00:00Z",
    } as Institution,
    activeCampus: {
      id: "00000000-0000-0000-0000-000000000001",
      institution_id: "00000000-0000-0000-0000-000000000000",
      name: "Public Demo Campus",
      address: "Public Demo",
      archived_at: null,
      created_at: "2026-10-01T00:00:00Z",
    } as Campus,
    memberships: [] as InstitutionMembership[],
    isPlatformAdmin: false,
    isInstitutionAdmin: false,
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: { children: ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/student/simulations" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => (config: Record<string, unknown>) => ({
    ...config,
    options: config,
  }),
}));

vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
      from: (table: string) => hoisted.mockDb.from(table),
    },
  };
});

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => hoisted.authSnapshot,
}));

vi.mock("@/lib/student-progress-context", () => ({
  useStudentProgress: () => ({
    simulationResults: [],
    saveSimulationResult: vi.fn(),
    isPersisted: false,
  }),
}));

function seedMockDatabase(): RlsMockDatabase {
  const db = new RlsMockDatabase();
  db.institutions = [
    {
      id: INST_A_ID,
      name: "University Alpha",
      institution_type: "university",
      country: "India",
      state_region: "Karnataka",
      city: "Bengaluru",
      address: "Alpha Road",
      verification_status: "verified",
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: INST_B_ID,
      name: "University Beta",
      institution_type: "university",
      country: "India",
      state_region: "Maharashtra",
      city: "Pune",
      address: "Beta Tech Park",
      verification_status: "verified",
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: INST_PENDING_ID,
      name: "Unverified Institute Gamma",
      institution_type: "college",
      country: "India",
      state_region: "Delhi",
      city: "New Delhi",
      address: "Pending Ave",
      verification_status: "pending",
      created_at: "2026-10-01T00:00:00Z",
    },
  ];
  db.campuses = [
    {
      id: CAMPUS_A1_ID,
      institution_id: INST_A_ID,
      name: "Alpha Central Campus",
      address: "100 Alpha Way",
      archived_at: null,
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: CAMPUS_A2_ID,
      institution_id: INST_A_ID,
      name: "Alpha Marine Campus",
      address: "200 Harbour Rd",
      archived_at: null,
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: CAMPUS_B1_ID,
      institution_id: INST_B_ID,
      name: "Beta Research Quad",
      address: "42 Beta Boulevard",
      archived_at: null,
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: CAMPUS_PENDING_ID,
      institution_id: INST_PENDING_ID,
      name: "Gamma Main Campus",
      address: "Pending Site",
      archived_at: null,
      created_at: "2026-10-01T00:00:00Z",
    },
  ];
  db.memberships = [
    {
      id: "mem-admin-a",
      user_id: ADMIN_A_UID,
      institution_id: INST_A_ID,
      campus_id: null,
      role: "institution_admin",
      status: "active",
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: "mem-student-a1",
      user_id: STUDENT_A1_UID,
      institution_id: INST_A_ID,
      campus_id: CAMPUS_A1_ID,
      role: "student",
      status: "active",
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: "mem-admin-b",
      user_id: ADMIN_B_UID,
      institution_id: INST_B_ID,
      campus_id: null,
      role: "institution_admin",
      status: "active",
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: "mem-student-b1",
      user_id: STUDENT_B1_UID,
      institution_id: INST_B_ID,
      campus_id: CAMPUS_B1_ID,
      role: "student",
      status: "active",
      created_at: "2026-10-01T00:00:00Z",
    },
    {
      id: "mem-pending-admin",
      user_id: PENDING_ADMIN_UID,
      institution_id: INST_PENDING_ID,
      campus_id: null,
      role: "institution_admin",
      status: "active",
      created_at: "2026-10-01T00:00:00Z",
    },
  ];
  hoisted.mockDb = db;
  return db;
}

function makeCtx(
  db: RlsMockDatabase,
  opts: {
    userId: string | null;
    institutionId: string | null;
    campusId: string | null;
    verificationStatus?: Institution["verification_status"];
    isPlatformAdmin?: boolean;
  },
): TenantAuthContext {
  db.actor = { userId: opts.userId, isPlatformAdmin: opts.isPlatformAdmin ?? false };
  return {
    userId: opts.userId,
    institutionId: opts.institutionId,
    campusId: opts.campusId,
    institutionName:
      db.institutions.find((i) => i.id === opts.institutionId)?.name ?? "Unknown Institution",
    campusName: db.campuses.find((c) => c.id === opts.campusId)?.name ?? "Unknown Campus",
    institutionVerificationStatus: opts.verificationStatus,
    memberships: db.memberships.filter((m) => m.user_id === opts.userId),
    isPlatformAdmin: opts.isPlatformAdmin ?? false,
  };
}

// ---------------------------------------------------------------------------
// 3. Test Suites
// ---------------------------------------------------------------------------

describe("Phase 4 — Building Repository, Serialization & Multi-Tenant RLS Security", () => {
  beforeEach(() => {
    const db = seedMockDatabase();
    hoisted.authSnapshot = {
      user: null,
      activeInstitution: {
        id: UNASSIGNED_INSTITUTION_ID,
        name: "Public Demo",
        institution_type: "university",
        country: "India",
        state_region: "Karnataka",
        city: "Bengaluru",
        address: "Demo",
        verification_status: "verified",
        created_at: "2026-10-01T00:00:00Z",
      },
      activeCampus: {
        id: UNASSIGNED_CAMPUS_ID,
        institution_id: UNASSIGNED_INSTITUTION_ID,
        name: "Public Demo Campus",
        address: "Demo",
        archived_at: null,
        created_at: "2026-10-01T00:00:00Z",
      },
      memberships: [],
      isPlatformAdmin: false,
      isInstitutionAdmin: false,
    };
    db.actor = { userId: null, isPlatformAdmin: false };
  });

  it("persists and reloads a full multi-floor university building across normalized tables + egressV1 JSON", async () => {
    const db = hoisted.mockDb;
    const adminACtx = makeCtx(db, {
      userId: ADMIN_A_UID,
      institutionId: INST_A_ID,
      campusId: CAMPUS_A1_ID,
      verificationStatus: "verified",
    });

    const draft = createTemplateUniversityBlueprint({
      institutionId: INST_A_ID,
      institutionName: "University Alpha",
      campusName: "Alpha Central Campus",
      buildingName: "Alpha Engineering & Safety Wing",
      buildingCode: "AES-100",
      suffix: "alpha1",
    });

    const saveRes = await saveUniversityBlueprintToDb(
      adminACtx,
      {
        targetCampusId: CAMPUS_A1_ID,
        blueprint: draft,
        hazards: [
          {
            id: "haz-alpha-1",
            floorId: draft.floors[1]!.floorId,
            label: "Fume Hood Exhaust Containment Drill",
            kind: "chemical",
          },
        ],
      },
      db,
    );

    expect(saveRes.ok).toBe(true);
    expect(saveRes.data?.buildingDbId).toBeTruthy();
    expect(db.campus_buildings).toHaveLength(1);
    expect(db.building_floors.length).toBe(draft.floors.length);
    expect(db.floor_rooms.length).toBeGreaterThan(0);
    expect(db.emergency_exits.length).toBeGreaterThan(0);
    expect(db.evacuation_routes.length).toBe(draft.floors.length);

    // Verify stored payload uses versioned `readySphereEgress` v1 envelope
    expect(db.building_floors[0]!.floor_plan_svg_data).toContain('"schemaVersion":1');

    // Update & re-save the same building ID rather than duplicating
    const updatedName = "Alpha Renamed Safety Complex";
    const updateRes = await saveUniversityBlueprintToDb(
      adminACtx,
      {
        targetCampusId: CAMPUS_A1_ID,
        buildingDbId: saveRes.data!.buildingDbId,
        blueprint: { ...saveRes.data!.blueprint, buildingName: updatedName },
        hazards: saveRes.data!.hazards,
      },
      db,
    );
    expect(updateRes.ok).toBe(true);
    expect(db.campus_buildings).toHaveLength(1);

    // Reload cleanly as Institution A Student assigned to Campus A1
    const studentACtx = makeCtx(db, {
      userId: STUDENT_A1_UID,
      institutionId: INST_A_ID,
      campusId: CAMPUS_A1_ID,
      verificationStatus: "verified",
    });
    const loaded = await loadCampusBuildingsForTenant(studentACtx, CAMPUS_A1_ID, db);
    expect(loaded.ok).toBe(true);
    expect(loaded.data).toHaveLength(1);
    const reloadedBp = loaded.data![0]!.blueprint;
    expect(reloadedBp.buildingName).toBe(updatedName);
    expect(reloadedBp.buildingCode).toBe("AES-100");
    expect(reloadedBp.isDemonstration).toBe(false);
    expect(checkScenarioCompatibility("sim-1", reloadedBp).compatible).toBe(true);
    expect(checkScenarioCompatibility("sim-med-1", reloadedBp).compatible).toBe(true);
  });

  it("handles legacy <svg>, null, and corrupted floor_plan_svg_data safely without throwing", async () => {
    const db = hoisted.mockDb;
    const adminACtx = makeCtx(db, {
      userId: ADMIN_A_UID,
      institutionId: INST_A_ID,
      campusId: CAMPUS_A1_ID,
      verificationStatus: "verified",
    });

    const draft = createTemplateUniversityBlueprint({
      institutionId: INST_A_ID,
      institutionName: "University Alpha",
      campusName: "Alpha Central Campus",
      buildingName: "Legacy Recoverable Hall",
      buildingCode: "LEG-01",
      suffix: "leg",
    });
    const saved = await saveUniversityBlueprintToDb(
      adminACtx,
      { targetCampusId: CAMPUS_A1_ID, blueprint: draft },
      db,
    );
    expect(saved.ok).toBe(true);

    // Replace floor 0's payload with legacy <svg> and floor 1's payload with invalid JSON
    db.building_floors[0]!.floor_plan_svg_data = "<svg><rect width='10' height='10'/></svg>";
    db.building_floors[1]!.floor_plan_svg_data = "{corrupted-json";

    const reloaded = await loadCampusBuildingsForTenant(adminACtx, CAMPUS_A1_ID, db);
    expect(reloaded.ok).toBe(true);
    expect(reloaded.data).toHaveLength(1);
    expect(reloaded.diagnostics.some((d) => d.includes("legacy raw <svg>"))).toBe(true);
    expect(reloaded.diagnostics.some((d) => d.includes("invalid floor_plan_svg_data"))).toBe(true);

    // Missing completely across all floors when floor_rooms also wiped reports diagnostic safely rather than crashing
    for (const bf of db.building_floors) {
      bf.floor_plan_svg_data = null;
    }
    db.floor_rooms = [];
    const emptyReload = await loadCampusBuildingsForTenant(adminACtx, CAMPUS_A1_ID, db);
    expect(emptyReload.ok).toBe(true);
    expect(emptyReload.data).toHaveLength(0);
    expect(emptyReload.diagnostics.length).toBeGreaterThan(0);
  });

  it("enforces strict cross-tenant isolation, student read-only rights, unaffiliated denials, and pending-institution locks", async () => {
    const db = hoisted.mockDb;

    // 1. Institution B Admin saves private Building B
    const adminBCtx = makeCtx(db, {
      userId: ADMIN_B_UID,
      institutionId: INST_B_ID,
      campusId: CAMPUS_B1_ID,
      verificationStatus: "verified",
    });
    const draftB = createTemplateUniversityBlueprint({
      institutionId: INST_B_ID,
      institutionName: "University Beta",
      campusName: "Beta Research Quad",
      buildingName: "Beta Classified Photonics Lab",
      buildingCode: "BETA-P1",
      suffix: "beta1",
    });
    const saveB = await saveUniversityBlueprintToDb(
      adminBCtx,
      { targetCampusId: CAMPUS_B1_ID, blueprint: draftB },
      db,
    );
    expect(saveB.ok).toBe(true);

    // 2. Institution A Admin saves Building A & tries to read or tamper with Institution B
    const adminACtx = makeCtx(db, {
      userId: ADMIN_A_UID,
      institutionId: INST_A_ID,
      campusId: CAMPUS_A1_ID,
      verificationStatus: "verified",
    });
    const draftA = createTemplateUniversityBlueprint({
      institutionId: INST_A_ID,
      institutionName: "University Alpha",
      campusName: "Alpha Central Campus",
      buildingName: "Alpha Civic Hall",
      buildingCode: "ALP-C1",
      suffix: "alp1",
    });
    const saveA = await saveUniversityBlueprintToDb(
      adminACtx,
      { targetCampusId: CAMPUS_A1_ID, blueprint: draftA },
      db,
    );
    expect(saveA.ok).toBe(true);

    // Inst A Admin cannot read Inst B campus buildings even if targeting CAMPUS_B1_ID
    const crossRead = await loadCampusBuildingsForTenant(adminACtx, CAMPUS_B1_ID, db);
    expect(crossRead.ok).toBe(false);
    expect(crossRead.data).toBeUndefined();

    // Even querying directly as Admin A actor against B1 returns zero rows under RLS
    const crossCampusSpoof = await loadCampusBuildingsForTenant(
      { ...adminACtx, institutionId: INST_B_ID, campusId: CAMPUS_B1_ID },
      CAMPUS_B1_ID,
      db,
    );
    expect(crossCampusSpoof.ok).toBe(false);

    // Inst A Admin cannot write or delete inside Inst B campus
    const crossWrite = await saveUniversityBlueprintToDb(
      adminACtx,
      { targetCampusId: CAMPUS_B1_ID, blueprint: draftA },
      db,
    );
    expect(crossWrite.ok).toBe(false);
    const crossDelete = await deleteCampusBuildingForTenant(
      adminACtx,
      CAMPUS_B1_ID,
      saveB.data!.buildingDbId,
      db,
    );
    expect(crossDelete.ok).toBe(false);

    // 3. Institution B Student can read Campus B1 but cannot write or read Campus A1
    const studentBCtx = makeCtx(db, {
      userId: STUDENT_B1_UID,
      institutionId: INST_B_ID,
      campusId: CAMPUS_B1_ID,
      verificationStatus: "verified",
    });
    const readB = await loadCampusBuildingsForTenant(studentBCtx, CAMPUS_B1_ID, db);
    expect(readB.ok).toBe(true);
    expect(readB.data?.map((b) => b.blueprint.buildingName)).toEqual(["Beta Classified Photonics Lab"]);

    const studentWriteAttempt = await saveUniversityBlueprintToDb(
      studentBCtx,
      { targetCampusId: CAMPUS_B1_ID, blueprint: draftB },
      db,
    );
    expect(studentWriteAttempt.ok).toBe(false);
    expect(studentWriteAttempt.error).toMatch(/Institution Administrators/i);

    const studentCrossRead = await loadCampusBuildingsForTenant(studentBCtx, CAMPUS_A1_ID, db);
    expect(studentCrossRead.ok).toBe(false);

    // 4. Campus-scoped Student A1 cannot read Campus A2
    const studentA1Ctx = makeCtx(db, {
      userId: STUDENT_A1_UID,
      institutionId: INST_A_ID,
      campusId: CAMPUS_A1_ID,
      verificationStatus: "verified",
    });
    const crossCampusA2 = await loadCampusBuildingsForTenant(studentA1Ctx, CAMPUS_A2_ID, db);
    expect(crossCampusA2.ok).toBe(false);

    // 5. Unaffiliated & Guest users cannot access or mutate private buildings
    const unaffiliatedCtx = makeCtx(db, {
      userId: UNAFFILIATED_UID,
      institutionId: UNASSIGNED_INSTITUTION_ID,
      campusId: UNASSIGNED_CAMPUS_ID,
    });
    expect((await loadCampusBuildingsForTenant(unaffiliatedCtx, CAMPUS_A1_ID, db)).ok).toBe(false);
    expect((await listCampusesForTenant(unaffiliatedCtx, db)).ok).toBe(false);

    const guestCtx = makeCtx(db, { userId: null, institutionId: null, campusId: null });
    expect((await loadCampusBuildingsForTenant(guestCtx, CAMPUS_A1_ID, db)).ok).toBe(false);
    expect((await saveUniversityBlueprintToDb(guestCtx, { targetCampusId: CAMPUS_A1_ID, blueprint: draftA }, db)).ok).toBe(false);

    // 6. Pending institution admin cannot write until verified by platform admin
    const pendingAdminCtx = makeCtx(db, {
      userId: PENDING_ADMIN_UID,
      institutionId: INST_PENDING_ID,
      campusId: CAMPUS_PENDING_ID,
      verificationStatus: "pending",
    });
    const pendingCampusAttempt = await createCampusForTenant(
      pendingAdminCtx,
      { name: "Unauthorized Pending Campus", address: "123 Pending" },
      db,
    );
    expect(pendingCampusAttempt.ok).toBe(false);
    expect(pendingCampusAttempt.error).toMatch(/verified institution/i);
  });

  it(
    "allows Institution A Admin to customize, preview with EgressFloorCanvas, save, and reload in AdminBuildingConfigurator",
    async () => {
    const db = hoisted.mockDb;
    const instA = db.institutions.find((i) => i.id === INST_A_ID)!;
    const campusA1 = db.campuses.find((c) => c.id === CAMPUS_A1_ID)!;

    db.actor = { userId: ADMIN_A_UID, isPlatformAdmin: false };
    hoisted.authSnapshot = {
      user: { id: ADMIN_A_UID, email: "admin@alpha.edu" },
      activeInstitution: instA,
      activeCampus: campusA1,
      memberships: db.memberships.filter((m) => m.user_id === ADMIN_A_UID),
      isPlatformAdmin: false,
      isInstitutionAdmin: true,
    };

    render(<AdminBuildingConfigurator repoClient={db} preferSynchronousPreview />);

    await waitFor(() => {
      expect(screen.getByTestId("admin-building-configurator")).toBeInTheDocument();
    });

    // Customize building name and code
    const nameInput = screen.getByTestId("admin-building-name-input") as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Alpha Innovation Pavilion" } });

    const codeInput = screen.getByTestId("admin-building-code-input") as HTMLInputElement;
    fireEvent.change(codeInput, { target: { value: "AIP-2026" } });

    // Add a custom classroom room
    fireEvent.click(screen.getByTestId("admin-add-room-btn"));

    // Save to mocked RLS PostgreSQL repository
    await act(async () => {
      fireEvent.click(screen.getByTestId("admin-save-building-btn"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("admin-repo-status")).toHaveTextContent(
        "Alpha Innovation Pavilion",
      );
    });

    expect(db.campus_buildings.some((b) => b.name === "Alpha Innovation Pavilion")).toBe(true);

    // Reload from DB and verify persisted configuration comes back
    await act(async () => {
      fireEvent.click(screen.getByTestId("admin-reload-buildings-btn"));
    });

    await waitFor(() => {
      expect((screen.getByTestId("admin-building-name-input") as HTMLInputElement).value).toBe(
        "Alpha Innovation Pavilion",
      );
    });
  },
    15000,
  );

  it("blocks writes inside AdminBuildingConfigurator when signed in as a student (read-only RLS gate)", async () => {
    const db = hoisted.mockDb;
    const instA = db.institutions.find((i) => i.id === INST_A_ID)!;
    const campusA1 = db.campuses.find((c) => c.id === CAMPUS_A1_ID)!;

    db.actor = { userId: STUDENT_A1_UID, isPlatformAdmin: false };
    hoisted.authSnapshot = {
      user: { id: STUDENT_A1_UID, email: "student@alpha.edu" },
      activeInstitution: instA,
      activeCampus: campusA1,
      memberships: db.memberships.filter((m) => m.user_id === STUDENT_A1_UID),
      isPlatformAdmin: false,
      isInstitutionAdmin: false,
    };

    render(<AdminBuildingConfigurator repoClient={db} preferSynchronousPreview />);

    expect(screen.getByTestId("admin-rls-guard-banner")).toBeInTheDocument();
    expect(screen.getByTestId("admin-save-building-btn")).toBeDisabled();
  });

  it("loads only active institution buildings for authenticated students without Acharya/Northbridge demo fallback across all 12 scenarios", async () => {
    const db = hoisted.mockDb;

    // Seed private buildings for BOTH Inst A and Inst B
    const adminACtx = makeCtx(db, {
      userId: ADMIN_A_UID,
      institutionId: INST_A_ID,
      campusId: CAMPUS_A1_ID,
      verificationStatus: "verified",
    });
    const bpA = createTemplateUniversityBlueprint({
      institutionId: INST_A_ID,
      institutionName: "University Alpha",
      campusName: "Alpha Central Campus",
      buildingName: "Alpha Robotics & Fire Hall",
      buildingCode: "ARF-01",
      suffix: "a_stud",
    });
    await saveUniversityBlueprintToDb(adminACtx, { targetCampusId: CAMPUS_A1_ID, blueprint: bpA }, db);

    const adminBCtx = makeCtx(db, {
      userId: ADMIN_B_UID,
      institutionId: INST_B_ID,
      campusId: CAMPUS_B1_ID,
      verificationStatus: "verified",
    });
    const bpB = createTemplateUniversityBlueprint({
      institutionId: INST_B_ID,
      institutionName: "University Beta",
      campusName: "Beta Research Quad",
      buildingName: "Beta Classified Secret Bunker",
      buildingCode: "BCS-99",
      suffix: "b_stud",
    });
    await saveUniversityBlueprintToDb(adminBCtx, { targetCampusId: CAMPUS_B1_ID, blueprint: bpB }, db);

    // 1. Log in as Student A1 -> automatically loads Alpha Robotics & Fire Hall; demo selector is NOT available
    const instA = db.institutions.find((i) => i.id === INST_A_ID)!;
    const campusA1 = db.campuses.find((c) => c.id === CAMPUS_A1_ID)!;
    db.actor = { userId: STUDENT_A1_UID, isPlatformAdmin: false };
    hoisted.authSnapshot = {
      user: { id: STUDENT_A1_UID, email: "student@alpha.edu" },
      activeInstitution: instA,
      activeCampus: campusA1,
      memberships: db.memberships.filter((m) => m.user_id === STUDENT_A1_UID),
      isPlatformAdmin: false,
      isInstitutionAdmin: false,
    };

    const StudentSimulationsComponent = StudentSimulationsRoute.options
      .component as React.ComponentType;
    const { unmount } = render(<StudentSimulationsComponent />);

    await waitFor(() => {
      expect(screen.getByTestId("tenant-buildings-selector")).toBeInTheDocument();
      expect(screen.getByText("Alpha Robotics & Fire Hall")).toBeInTheDocument();
    });
    expect(screen.queryByText("Beta Classified Secret Bunker")).not.toBeInTheDocument();
    // Authenticated students must NOT manually pick public demo universities to bypass tenant scope
    expect(screen.queryByTestId("demo-university-selector")).toBeNull();
    expect(screen.queryByTestId("select-university-acharya-university")).toBeNull();
    expect(screen.queryByTestId("select-university-northbridge-tech")).toBeNull();

    // All 12 scenarios run against University Alpha's building
    const launchButtons = screen.getAllByTestId(/^launch-drill-/);
    expect(launchButtons).toHaveLength(12);
    for (const btn of launchButtons) {
      expect(btn).not.toBeDisabled();
    }
    unmount();

    // 2. Pending / unverified membership -> explicit pending state, NO demo fallback
    const instPending = db.institutions.find((i) => i.id === INST_PENDING_ID)!;
    const campusPending = db.campuses.find((c) => c.id === CAMPUS_PENDING_ID)!;
    db.actor = { userId: PENDING_ADMIN_UID, isPlatformAdmin: false };
    hoisted.authSnapshot = {
      user: { id: PENDING_ADMIN_UID, email: "pending@gamma.edu" },
      activeInstitution: instPending,
      activeCampus: campusPending,
      memberships: db.memberships.filter((m) => m.user_id === PENDING_ADMIN_UID),
      isPlatformAdmin: false,
      isInstitutionAdmin: true,
    };

    const { unmount: unmountPending } = render(<StudentSimulationsComponent />);
    await waitFor(() => {
      expect(screen.getByTestId("student-membership-pending-state")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("demo-university-selector")).toBeNull();
    expect(screen.getByTestId("launch-drill-sim-1")).toBeDisabled();
    unmountPending();

    // 3. Verified institution with NO building configured on campus -> explicit missing-building state, NO demo fallback
    const instAEmptyCampus = db.campuses.find((c) => c.id === CAMPUS_A2_ID)!;
    db.actor = { userId: ADMIN_A_UID, isPlatformAdmin: false };
    hoisted.authSnapshot = {
      user: { id: ADMIN_A_UID, email: "admin@alpha.edu" },
      activeInstitution: instA,
      activeCampus: instAEmptyCampus,
      memberships: db.memberships.filter((m) => m.user_id === ADMIN_A_UID),
      isPlatformAdmin: false,
      isInstitutionAdmin: true,
    };

    render(<StudentSimulationsComponent />);
    await waitFor(() => {
      expect(screen.getByTestId("student-building-not-configured-state")).toBeInTheDocument();
    });
    expect(screen.getByTestId("launch-drill-sim-1")).toBeDisabled();

    // Verify unused reference check
    expect(ACHARYA_UNIVERSITY_BLUEPRINT.floors.length).toBeGreaterThan(0);
    expect(typeof serializeFloorPlanPayload).toBe("function");
  });

  it("queues ResQNet-SOS messages honestly offline, prevents false Delivered states, and delivers only upon receiver ACK", async () => {
    clearSosOutbox();

    // 1. Offline with no native bridge -> stays strictly Pending (NEVER Delivered)
    const offlineRecord = await dispatchOrQueueSos(
      {
        studentId: STUDENT_A1_UID,
        studentName: "Aarav Sharma",
        institutionId: INST_A_ID,
        institutionName: "University Alpha",
        campusId: CAMPUS_A1_ID,
        campusName: "Alpha Central Campus",
        buildingName: "Alpha Robotics & Fire Hall",
        floorName: "Ground Floor",
        roomName: "Chemistry Lab 304",
        message: "Smoke in Chemistry Lab",
      },
      { online: false, nativeBridge: null },
    );

    expect(offlineRecord.status).toBe("pending");
    expect(offlineRecord.acknowledgedAt).toBeUndefined();
    expect(loadSosOutbox()).toHaveLength(1);

    // 2. Online without receiver ACK -> fails honestly rather than faking delivery
    const onlineNoAck = await flushPendingSosOutbox({ online: true, nativeBridge: null });
    expect(onlineNoAck[0]?.status).toBe("failed");

    // 3. Online restoration with verified ACK receiver -> delivers & stamps acknowledgedAt
    const acked = await flushPendingSosOutbox({
      online: true,
      onlineSender: async () => ({ ok: true, acknowledgedAt: "2026-12-14T16:15:00Z" }),
    });
    expect(acked[0]?.status).toBe("delivered");
    expect(acked[0]?.acknowledgedAt).toBe("2026-12-14T16:15:00Z");

    // 4. Native Android hardware bridge simulation when offline -> delivers only when bridge ACKs
    clearSosOutbox();
    const nativeAck = await dispatchOrQueueSos(
      {
        studentId: STUDENT_A1_UID,
        studentName: "Aarav Sharma",
        institutionId: INST_A_ID,
        institutionName: "University Alpha",
        campusId: CAMPUS_A1_ID,
        campusName: "Alpha Central Campus",
        message: "Mesh SOS Beacon",
      },
      {
        online: false,
        nativeBridge: {
          transportLabel: "Android BLE/Wi-Fi Direct Test Bridge",
          isTransportAvailable: () => true,
          sendOfflineSos: async () => ({
            ok: true,
            acknowledgedAt: "2026-12-14T16:16:00Z",
          }),
        },
      },
    );
    expect(nativeAck.status).toBe("delivered");
    expect(nativeAck.transportUsed).toBe("native_bridge");

    // 5. Render CampusSosModal with offline connection -> displays Pending state and caller context
    clearSosOutbox();
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: false });
    const db = hoisted.mockDb;
    hoisted.authSnapshot = {
      user: { id: STUDENT_A1_UID, email: "student@alpha.edu" },
      activeInstitution: db.institutions.find((i) => i.id === INST_A_ID)!,
      activeCampus: db.campuses.find((c) => c.id === CAMPUS_A1_ID)!,
      memberships: db.memberships.filter((m) => m.user_id === STUDENT_A1_UID),
      isPlatformAdmin: false,
      isInstitutionAdmin: false,
    };

    render(
      <CampusSosModal
        isOpen={true}
        onClose={() => {}}
        buildingName="Alpha Robotics & Fire Hall"
        floorName="Ground Floor"
        roomName="Lab 101"
      />,
    );

    expect(screen.getByTestId("sos-network-badge")).toHaveTextContent("Offline Mode");
    await act(async () => {
      fireEvent.click(screen.getByTestId("sos-queue-submit-btn"));
    });
    await waitFor(() => {
      expect(screen.getByTestId("sos-record-pending")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("sos-record-delivered")).toBeNull();
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: true });
  });
});
