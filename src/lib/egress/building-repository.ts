/**
 * ReadySphere — Multi-Institution Building Configuration Repository
 *
 * Persists and loads tenant-scoped Egress `UniversityBlueprint` models using the
 * existing normalized PostgreSQL tables:
 *   - `institutions`
 *   - `campuses`
 *   - `campus_buildings`
 *   - `building_floors` (versioned `readySphereEgress` v1 payload in `floor_plan_svg_data`)
 *   - `floor_rooms`
 *   - `evacuation_routes`
 *   - `emergency_exits`
 *
 * Security & RLS Contract:
 *   - Never bypasses RLS or uses `service_role` credentials.
 *   - Guest users only access public demonstration blueprints (`ACHARYA_UNIVERSITY_BLUEPRINT`,
 *     `NORTHBRIDGE_UNIVERSITY_BLUEPRINT`) in memory without database writes.
 *   - Authenticated reads require active membership matching `(institutionId, campusId)`
 *     or platform admin status; institution verification status is checked symmetrically with
 *     PostgreSQL `is_campus_member` / `is_institution_admin`.
 */

import type { HazardMarker } from "@/components/simulation-engine/visual-canvases/EgressFloorCanvas";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  compileBlueprint,
  parseFloorPlanSvgData,
  serializeFloorPlanPayload,
  type AssemblyPointSpec,
  type DoorSpec,
  type FloorBlueprintSpec,
  type RectRoomSpec,
  type StairShaftSpec,
  type UniversityBlueprint,
} from "./university-blueprints";
import {
  supabase,
  UNASSIGNED_CAMPUS_ID,
  UNASSIGNED_INSTITUTION_ID,
  type BuildingFloor,
  type Campus,
  type CampusBuilding,
  type EmergencyExit,
  type EvacuationRoute,
  type FloorRoom,
  type InstitutionMembership,
  type VerificationStatus,
} from "@/lib/supabase";

export const EGRESS_DEMO_DISCLAIMER =
  "Educational preparedness simulation based on Egress. Not a certified fire-safety, smoke-dynamics, or life-safety engineering tool.";

export interface BuildingHazardPlacement extends HazardMarker {
  scenarioId?: string;
}

export interface StoredUniversityBuilding {
  buildingDbId: string;
  campusId: string;
  institutionId: string;
  blueprint: UniversityBlueprint;
  hazards: readonly BuildingHazardPlacement[];
  diagnostics: readonly string[];
  updatedAt: string;
}

export interface TenantAuthContext {
  userId: string | null;
  institutionId: string | null;
  campusId: string | null;
  institutionName?: string | undefined;
  campusName?: string | undefined;
  institutionVerificationStatus?: VerificationStatus | undefined;
  memberships: readonly InstitutionMembership[];
  isPlatformAdmin: boolean;
}

export interface RepositoryResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  diagnostics: readonly string[];
}

export interface QueryError {
  message: string;
  code?: string;
}

export interface QueryResponse<T = unknown> {
  data: T | null;
  error: QueryError | null;
}

export interface QueryBuilderLike {
  select(columns?: string): QueryBuilderLike;
  insert(values: Record<string, unknown> | Record<string, unknown>[]): QueryBuilderLike;
  update(values: Record<string, unknown>): QueryBuilderLike;
  upsert(
    values: Record<string, unknown> | Record<string, unknown>[],
    options?: { onConflict?: string },
  ): QueryBuilderLike;
  delete(): QueryBuilderLike;
  eq(column: string, value: unknown): QueryBuilderLike;
  in(column: string, values: unknown[]): QueryBuilderLike;
  is(column: string, value: null): QueryBuilderLike;
  order(column: string, options?: { ascending?: boolean }): QueryBuilderLike;
  single(): Promise<QueryResponse<unknown>>;
  maybeSingle(): Promise<QueryResponse<unknown>>;
  then<TResult1 = QueryResponse<unknown[]>, TResult2 = never>(
    onfulfilled?: ((value: QueryResponse<unknown[]>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2>;
}

export interface BuildingRepoClient {
  from(table: string): QueryBuilderLike;
}

export function isAssignableTenantId(id: string | null | undefined): id is string {
  return (
    typeof id === "string" &&
    id.trim().length > 0 &&
    id !== UNASSIGNED_INSTITUTION_ID &&
    id !== UNASSIGNED_CAMPUS_ID
  );
}

/**
 * Mirrors PostgreSQL `public.is_campus_member(institutionId, campusId)` + verified check.
 */
export function canReadTenantCampus(
  ctx: TenantAuthContext,
  institutionId: string,
  campusId?: string | null,
): { allowed: boolean; reason?: string } {
  if (!ctx.userId) {
    return { allowed: false, reason: "Authentication is required to access institutional building records." };
  }
  if (!isAssignableTenantId(institutionId)) {
    return { allowed: false, reason: "User is not assigned to a verified institution." };
  }
  if (ctx.isPlatformAdmin) {
    return { allowed: true };
  }
  if (
    ctx.institutionVerificationStatus !== undefined &&
    ctx.institutionVerificationStatus !== "verified"
  ) {
    return {
      allowed: false,
      reason: `Institution verification status is '${ctx.institutionVerificationStatus}'. Private infrastructure requires verified status.`,
    };
  }
  const hasMembership = ctx.memberships.some((m) => {
    if (m.status !== "active" || m.institution_id !== institutionId) return false;
    if (m.role === "institution_admin") return true;
    if (!campusId) return true;
    return m.campus_id === null || m.campus_id === campusId;
  });

  if (!hasMembership) {
    return {
      allowed: false,
      reason: "Cross-tenant or cross-campus access denied: active membership does not cover this campus.",
    };
  }
  return { allowed: true };
}

/**
 * Mirrors PostgreSQL `public.is_institution_admin(institutionId)` + verified check.
 */
export function canAdministerTenantInstitution(
  ctx: TenantAuthContext,
  institutionId: string,
): { allowed: boolean; reason?: string } {
  if (!ctx.userId) {
    return { allowed: false, reason: "Authentication is required for administrative writes." };
  }
  if (!isAssignableTenantId(institutionId)) {
    return { allowed: false, reason: "Cannot modify infrastructure without a valid institution tenant." };
  }
  if (ctx.isPlatformAdmin) {
    return { allowed: true };
  }
  if (
    ctx.institutionVerificationStatus !== undefined &&
    ctx.institutionVerificationStatus !== "verified"
  ) {
    return {
      allowed: false,
      reason: `Administrative changes require a verified institution (current status: '${ctx.institutionVerificationStatus}').`,
    };
  }
  const isAdmin = ctx.memberships.some(
    (m) =>
      m.status === "active" &&
      m.institution_id === institutionId &&
      m.role === "institution_admin",
  );
  if (!isAdmin) {
    return {
      allowed: false,
      reason: "Unauthorized: only verified Institution Administrators may modify building configurations.",
    };
  }
  return { allowed: true };
}

function asRecord(val: unknown): Record<string, unknown> | null {
  if (typeof val === "object" && val !== null && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return null;
}

function parseFloorRoomRow(row: FloorRoom, fallbackFloorId: string): RectRoomSpec | null {
  const coords = asRecord(row.coordinates);
  if (!coords) return null;
  const x0 = coords["x0"];
  const y0 = coords["y0"];
  const x1 = coords["x1"];
  const y1 = coords["y1"];
  if (
    typeof x0 !== "number" ||
    typeof y0 !== "number" ||
    typeof x1 !== "number" ||
    typeof y1 !== "number"
  ) {
    return null;
  }
  const kindRaw = coords["kind"];
  const kind: RectRoomSpec["kind"] =
    kindRaw === "corridor" || kindRaw === "stair" || kindRaw === "room" ? kindRaw : "room";
  const defaultOccupantsRaw = coords["defaultOccupants"];
  const defaultOccupants =
    typeof defaultOccupantsRaw === "number" && Number.isFinite(defaultOccupantsRaw)
      ? Math.max(0, Math.round(defaultOccupantsRaw))
      : 0;
  const capsRaw = coords["capabilities"];
  const capabilities = Array.isArray(capsRaw)
    ? (capsRaw.filter((c) => typeof c === "string") as RectRoomSpec["capabilities"])
    : [];
  const egressRoomId =
    typeof coords["egressRoomId"] === "string" ? coords["egressRoomId"] : row.id;

  return {
    id: egressRoomId,
    floorId: fallbackFloorId,
    roomNumber: row.room_number,
    name: row.name,
    kind,
    dbRoomType: row.room_type,
    capacity: Math.max(0, row.capacity ?? 0),
    defaultOccupants,
    capabilities,
    x0,
    y0,
    x1,
    y1,
  };
}

function parseEmergencyExitRow(row: EmergencyExit, fallbackFloorId: string): DoorSpec | null {
  const coords = asRecord(row.coordinates);
  if (!coords) return null;
  const roomIdA = coords["roomIdA"];
  const roomIdB = coords["roomIdB"];
  const cellsRaw = coords["cells"];
  if (typeof roomIdA !== "string" || typeof roomIdB !== "string" || !Array.isArray(cellsRaw)) {
    return null;
  }
  const cells: { x: number; y: number }[] = [];
  for (const item of cellsRaw) {
    const rec = asRecord(item);
    if (rec && typeof rec["x"] === "number" && typeof rec["y"] === "number") {
      cells.push({ x: rec["x"], y: rec["y"] });
    }
  }
  if (cells.length === 0) return null;
  const widthMRaw = coords["widthM"];
  return {
    id: typeof coords["doorId"] === "string" ? coords["doorId"] : row.exit_label,
    floorId: fallbackFloorId,
    roomIdA,
    roomIdB,
    isWindow: false,
    isExit: true,
    isAccessible: row.is_accessible,
    open: coords["open"] !== false,
    cells,
    ...(typeof widthMRaw === "number" && Number.isFinite(widthMRaw) ? { widthM: widthMRaw } : {}),
  };
}

function hydrateFloorAndExtras(
  floorRow: BuildingFloor,
  roomRows: readonly FloorRoom[],
  exitRows: readonly EmergencyExit[],
  routeRows: readonly EvacuationRoute[],
  diagnostics: string[],
): {
  floor: FloorBlueprintSpec | null;
  stairShafts: StairShaftSpec[];
  assemblyPoints: AssemblyPointSpec[];
  hazards: BuildingHazardPlacement[];
} {
  const parsedSvg = parseFloorPlanSvgData(floorRow.floor_plan_svg_data);
  if (parsedSvg.kind === "legacy_svg") {
    diagnostics.push(
      `Floor '${floorRow.name}' contained legacy raw <svg> data; reconstructing grid topology from normalized database rows.`,
    );
  } else if (parsedSvg.kind === "invalid") {
    diagnostics.push(
      `Floor '${floorRow.name}' has invalid floor_plan_svg_data (${parsedSvg.reason}); attempting recovery from normalized database rows.`,
    );
  }

  let floorId = parsedSvg.kind === "egress_v1" ? parsedSvg.payload.floorId : floorRow.id;
  let elevationM = floorRow.floor_number * 3.5;
  let ceilingHeightM = parsedSvg.kind === "egress_v1" ? parsedSvg.payload.ceilingHeightM : 3.2;
  let widthCells = parsedSvg.kind === "egress_v1" ? parsedSvg.payload.widthCells : 56;
  let heightCells = parsedSvg.kind === "egress_v1" ? parsedSvg.payload.heightCells : 36;

  const stairShafts: StairShaftSpec[] = [];
  const assemblyPoints: AssemblyPointSpec[] = [];
  const hazards: BuildingHazardPlacement[] = [];
  let routeInteriorDoors: DoorSpec[] = [];

  for (const route of routeRows) {
    const primary = asRecord(route.primary_exit_path);
    if (primary) {
      if (typeof primary["floorId"] === "string") floorId = primary["floorId"];
      if (typeof primary["elevationM"] === "number") elevationM = primary["elevationM"];
      if (typeof primary["ceilingHeightM"] === "number") ceilingHeightM = primary["ceilingHeightM"];
      if (typeof primary["widthCells"] === "number") widthCells = primary["widthCells"];
      if (typeof primary["heightCells"] === "number") heightCells = primary["heightCells"];

      if (Array.isArray(primary["stairShafts"])) {
        for (const s of primary["stairShafts"]) {
          const rec = asRecord(s);
          if (
            rec &&
            typeof rec["id"] === "string" &&
            typeof rec["name"] === "string" &&
            typeof rec["x0"] === "number" &&
            typeof rec["y0"] === "number" &&
            typeof rec["x1"] === "number" &&
            typeof rec["y1"] === "number" &&
            typeof rec["widthM"] === "number"
          ) {
            stairShafts.push({
              id: rec["id"],
              name: rec["name"],
              x0: rec["x0"],
              y0: rec["y0"],
              x1: rec["x1"],
              y1: rec["y1"],
              widthM: rec["widthM"],
            });
          }
        }
      }
      if (Array.isArray(primary["assemblyPoints"])) {
        for (const ap of primary["assemblyPoints"]) {
          const rec = asRecord(ap);
          if (
            rec &&
            typeof rec["id"] === "string" &&
            typeof rec["name"] === "string" &&
            (rec["role"] === "muster" ||
              rec["role"] === "triage" ||
              rec["role"] === "responder_staging" ||
              rec["role"] === "refuge")
          ) {
            const nearExitId =
              typeof rec["nearExitId"] === "string" ? rec["nearExitId"] : undefined;
            assemblyPoints.push({
              id: rec["id"],
              name: rec["name"],
              role: rec["role"],
              ...(nearExitId !== undefined ? { nearExitId } : {}),
            });
          }
        }
      }
      if (Array.isArray(primary["interiorDoors"])) {
        routeInteriorDoors = primary["interiorDoors"] as DoorSpec[];
      }
    }

    const secondary = asRecord(route.secondary_exit_path);
    if (secondary && Array.isArray(secondary["hazards"])) {
      for (const h of secondary["hazards"]) {
        const rec = asRecord(h);
        if (
          rec &&
          typeof rec["id"] === "string" &&
          typeof rec["label"] === "string" &&
          typeof rec["kind"] === "string"
        ) {
          const scenarioId =
            typeof rec["scenarioId"] === "string" ? rec["scenarioId"] : undefined;
          hazards.push({
            id: rec["id"],
            floorId,
            label: rec["label"],
            kind: rec["kind"] as HazardMarker["kind"],
            ...(scenarioId !== undefined ? { scenarioId } : {}),
          });
        }
      }
    }
  }

  // Merge room metadata authoritatively from normalized `floor_rooms` when available
  const parsedDbRooms = roomRows
    .map((r) => parseFloorRoomRow(r, floorId))
    .filter((r): r is RectRoomSpec => r !== null);

  let rooms: RectRoomSpec[] = [];
  if (parsedSvg.kind === "egress_v1") {
    const dbById = new Map(parsedDbRooms.map((r) => [r.id, r]));
    rooms = parsedSvg.payload.rooms.map((svgRoom) => {
      const dbMatch = dbById.get(svgRoom.id);
      return dbMatch ? { ...svgRoom, ...dbMatch, floorId } : { ...svgRoom, floorId };
    });
    // Append any normalized DB rooms added directly without SVG payload regeneration
    for (const dbRoom of parsedDbRooms) {
      if (!rooms.some((r) => r.id === dbRoom.id)) {
        rooms.push(dbRoom);
      }
    }
  } else {
    rooms = parsedDbRooms;
  }

  const parsedExits = exitRows
    .map((ex) => parseEmergencyExitRow(ex, floorId))
    .filter((d): d is DoorSpec => d !== null);

  let doors: DoorSpec[] = [];
  if (parsedSvg.kind === "egress_v1") {
    const exitById = new Map(parsedExits.map((ex) => [ex.id, ex]));
    doors = parsedSvg.payload.doors.map((d) => {
      const dbExit = exitById.get(d.id);
      return dbExit ? { ...d, ...dbExit, floorId } : { ...d, floorId };
    });
    for (const dbExit of parsedExits) {
      if (!doors.some((d) => d.id === dbExit.id)) {
        doors.push(dbExit);
      }
    }
  } else {
    doors = [...routeInteriorDoors, ...parsedExits];
  }

  if (rooms.length === 0) {
    diagnostics.push(
      `Floor '${floorRow.name}' has no valid spatial room geometry and cannot be compiled for Egress.`,
    );
    return { floor: null, stairShafts, assemblyPoints, hazards };
  }

  return {
    floor: {
      floorId,
      floorNumber: floorRow.floor_number,
      name: floorRow.name,
      elevationM,
      ceilingHeightM,
      widthCells,
      heightCells,
      rooms,
      doors,
    },
    stairShafts,
    assemblyPoints,
    hazards,
  };
}

/**
 * Lists non-archived campuses strictly within the active user's verified institution.
 */
export async function listCampusesForTenant(
  ctx: TenantAuthContext,
  client: BuildingRepoClient = supabase as unknown as BuildingRepoClient,
): Promise<RepositoryResult<Campus[]>> {
  const authCheck = canReadTenantCampus(ctx, ctx.institutionId ?? "", null);
  if (!authCheck.allowed || !ctx.institutionId) {
    return {
      ok: false,
      error: authCheck.reason ?? "Unauthorized institution access.",
      diagnostics: [],
    };
  }

  const { data, error } = await client
    .from("campuses")
    .select("*")
    .eq("institution_id", ctx.institutionId)
    .is("archived_at", null)
    .order("created_at", { ascending: true });

  if (error) {
    return { ok: false, error: error.message, diagnostics: [] };
  }
  return { ok: true, data: ((data as Campus[] | null) ?? []), diagnostics: [] };
}

/**
 * Creates a new campus under the verified institution admin's active institution.
 */
export async function createCampusForTenant(
  ctx: TenantAuthContext,
  input: { name: string; address: string },
  client: BuildingRepoClient = supabase as unknown as BuildingRepoClient,
): Promise<RepositoryResult<Campus>> {
  if (!ctx.institutionId) {
    return { ok: false, error: "Active institution is required.", diagnostics: [] };
  }
  const authCheck = canAdministerTenantInstitution(ctx, ctx.institutionId);
  if (!authCheck.allowed) {
    return {
      ok: false,
      error: authCheck.reason ?? "Forbidden: administrator privileges required.",
      diagnostics: [],
    };
  }
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    return { ok: false, error: "Campus name must be at least 2 characters.", diagnostics: [] };
  }

  const { data, error } = await client
    .from("campuses")
    .insert({
      institution_id: ctx.institutionId,
      name: trimmedName,
      address: input.address.trim() || "Address pending",
      created_by: ctx.userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to register campus.", diagnostics: [] };
  }
  return { ok: true, data: data as Campus, diagnostics: [] };
}

/**
 * Loads all validated Egress university buildings scoped strictly to the authorized tenant campus.
 */
export async function loadCampusBuildingsForTenant(
  ctx: TenantAuthContext,
  targetCampusId?: string | null,
  client: BuildingRepoClient = supabase as unknown as BuildingRepoClient,
): Promise<RepositoryResult<StoredUniversityBuilding[]>> {
  const campusId = targetCampusId ?? ctx.campusId;
  if (!ctx.institutionId || !campusId) {
    return {
      ok: false,
      error: "An active verified institution and campus are required to load tenant buildings.",
      diagnostics: [],
    };
  }

  const authCheck = canReadTenantCampus(ctx, ctx.institutionId, campusId);
  if (!authCheck.allowed) {
    return {
      ok: false,
      error: authCheck.reason ?? "Access denied.",
      diagnostics: [],
    };
  }

  // Verify the campus itself belongs to ctx.institutionId and is not archived (tenant boundary guard)
  const campusResp = await client
    .from("campuses")
    .select("*")
    .eq("id", campusId)
    .eq("institution_id", ctx.institutionId)
    .is("archived_at", null)
    .maybeSingle();

  if (campusResp.error) {
    return { ok: false, error: campusResp.error.message, diagnostics: [] };
  }
  const campusRow = campusResp.data as Campus | null;
  if (!campusRow) {
    return {
      ok: false,
      error: "Campus not found within your active institution or has been archived.",
      diagnostics: [],
    };
  }

  const buildingsResp = await client
    .from("campus_buildings")
    .select("*")
    .eq("campus_id", campusRow.id)
    .order("created_at", { ascending: true });

  if (buildingsResp.error) {
    return { ok: false, error: buildingsResp.error.message, diagnostics: [] };
  }

  const buildingRows = (buildingsResp.data as CampusBuilding[] | null) ?? [];
  const results: StoredUniversityBuilding[] = [];
  const allDiagnostics: string[] = [];

  for (const building of buildingRows) {
    const rowDiagnostics: string[] = [];
    const floorsResp = await client
      .from("building_floors")
      .select("*")
      .eq("building_id", building.id)
      .order("floor_number", { ascending: true });

    if (floorsResp.error) {
      rowDiagnostics.push(`Failed loading floors for ${building.name}: ${floorsResp.error.message}`);
      allDiagnostics.push(...rowDiagnostics);
      continue;
    }

    const floorRows = (floorsResp.data as BuildingFloor[] | null) ?? [];
    if (floorRows.length === 0) {
      rowDiagnostics.push(`Building '${building.name}' has no configured floors yet.`);
      allDiagnostics.push(...rowDiagnostics);
      continue;
    }

    const floorIds = floorRows.map((f) => f.id);
    const [roomsResp, exitsResp, routesResp] = await Promise.all([
      client.from("floor_rooms").select("*").in("floor_id", floorIds),
      client.from("emergency_exits").select("*").in("floor_id", floorIds),
      client.from("evacuation_routes").select("*").in("floor_id", floorIds),
    ]);

    const roomRows = (roomsResp.data as FloorRoom[] | null) ?? [];
    const exitRows = (exitsResp.data as EmergencyExit[] | null) ?? [];
    const routeRows = (routesResp.data as EvacuationRoute[] | null) ?? [];

    const hydratedFloors: FloorBlueprintSpec[] = [];
    let stairShafts: StairShaftSpec[] = [];
    let assemblyPoints: AssemblyPointSpec[] = [];
    const hazards: BuildingHazardPlacement[] = [];

    for (const floorRow of floorRows) {
      const fRooms = roomRows.filter((r) => r.floor_id === floorRow.id);
      const fExits = exitRows.filter((e) => e.floor_id === floorRow.id);
      const fRoutes = routeRows.filter((rt) => rt.floor_id === floorRow.id);

      const hydrated = hydrateFloorAndExtras(
        floorRow,
        fRooms,
        fExits,
        fRoutes,
        rowDiagnostics,
      );
      if (hydrated.floor) {
        hydratedFloors.push(hydrated.floor);
      }
      if (hydrated.stairShafts.length > 0 && stairShafts.length === 0) {
        stairShafts = hydrated.stairShafts;
      }
      if (hydrated.assemblyPoints.length > 0 && assemblyPoints.length === 0) {
        assemblyPoints = hydrated.assemblyPoints;
      }
      hazards.push(...hydrated.hazards);
    }

    if (hydratedFloors.length === 0) {
      allDiagnostics.push(...rowDiagnostics);
      continue;
    }

    const blueprint: UniversityBlueprint = {
      id: `tenant-building:${building.id}`,
      institutionId: ctx.institutionId,
      institutionName: ctx.institutionName ?? "Institution Campus",
      campusName: campusRow.name,
      buildingName: building.name,
      buildingCode: building.code ?? "BLDG-01",
      isDemonstration: false,
      disclaimer: EGRESS_DEMO_DISCLAIMER,
      floors: hydratedFloors,
      stairShafts,
      assemblyPoints,
    };

    try {
      const compiled = compileBlueprint(blueprint);
      for (const w of compiled.warnings) {
        rowDiagnostics.push(w.message);
      }
      results.push({
        buildingDbId: building.id,
        campusId: campusRow.id,
        institutionId: ctx.institutionId,
        blueprint,
        hazards,
        diagnostics: rowDiagnostics,
        updatedAt: building.created_at ?? "",
      });
    } catch (err: unknown) {
      rowDiagnostics.push(
        `Building '${building.name}' could not compile into an Egress model: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    allDiagnostics.push(...rowDiagnostics);
  }

  return {
    ok: true,
    data: results,
    diagnostics: allDiagnostics,
  };
}

/**
 * Validates and persists a `UniversityBlueprint` and its hazard anchors into the existing
 * normalized PostgreSQL infrastructure tables for the active institution's campus.
 */
export async function saveUniversityBlueprintToDb(
  ctx: TenantAuthContext,
  input: {
    targetCampusId: string;
    buildingDbId?: string;
    blueprint: UniversityBlueprint;
    hazards?: readonly BuildingHazardPlacement[];
  },
  client: BuildingRepoClient = supabase as unknown as BuildingRepoClient,
): Promise<RepositoryResult<StoredUniversityBuilding>> {
  if (!ctx.institutionId) {
    return { ok: false, error: "Active institution context is missing.", diagnostics: [] };
  }
  const authCheck = canAdministerTenantInstitution(ctx, ctx.institutionId);
  if (!authCheck.allowed) {
    return {
      ok: false,
      error: authCheck.reason ?? "Forbidden: administrator authorization required.",
      diagnostics: [],
    };
  }

  // Verify target campus belongs cleanly to ctx.institutionId
  const campusResp = await client
    .from("campuses")
    .select("*")
    .eq("id", input.targetCampusId)
    .eq("institution_id", ctx.institutionId)
    .is("archived_at", null)
    .maybeSingle();

  if (campusResp.error) {
    return { ok: false, error: campusResp.error.message, diagnostics: [] };
  }
  const campusRow = campusResp.data as Campus | null;
  if (!campusRow) {
    return {
      ok: false,
      error: "Cross-tenant write blocked: target campus does not belong to your active institution.",
      diagnostics: [],
    };
  }

  // Validate compiled Egress blueprint strictly before persisting anything to PostgreSQL
  const candidateBlueprint: UniversityBlueprint = {
    ...input.blueprint,
    institutionId: ctx.institutionId,
    institutionName: ctx.institutionName ?? input.blueprint.institutionName,
    campusName: campusRow.name,
    isDemonstration: false,
  };

  try {
    compileBlueprint(candidateBlueprint);
  } catch (err: unknown) {
    return {
      ok: false,
      error: `Invalid building topology: ${err instanceof Error ? err.message : String(err)}`,
      diagnostics: [],
    };
  }

  // 1. Upsert `campus_buildings`
  let buildingRow: CampusBuilding | null = null;
  if (input.buildingDbId) {
    const upd = await client
      .from("campus_buildings")
      .update({
        name: candidateBlueprint.buildingName,
        code: candidateBlueprint.buildingCode,
        floors_count: candidateBlueprint.floors.length,
      })
      .eq("id", input.buildingDbId)
      .eq("campus_id", campusRow.id)
      .select("*")
      .single();
    if (upd.error || !upd.data) {
      return {
        ok: false,
        error: upd.error?.message ?? "Building not found inside the selected campus.",
        diagnostics: [],
      };
    }
    buildingRow = upd.data as CampusBuilding;
  } else {
    const ins = await client
      .from("campus_buildings")
      .insert({
        campus_id: campusRow.id,
        name: candidateBlueprint.buildingName,
        code: candidateBlueprint.buildingCode,
        floors_count: candidateBlueprint.floors.length,
      })
      .select("*")
      .single();
    if (ins.error || !ins.data) {
      return {
        ok: false,
        error: ins.error?.message ?? "Failed to create campus building.",
        diagnostics: [],
      };
    }
    buildingRow = ins.data as CampusBuilding;
  }

  // 2. Sync `building_floors`
  const existingFloorsResp = await client
    .from("building_floors")
    .select("*")
    .eq("building_id", buildingRow.id);
  const existingFloors = (existingFloorsResp.data as BuildingFloor[] | null) ?? [];

  const desiredFloorNumbers = new Set(candidateBlueprint.floors.map((f) => f.floorNumber));
  const staleFloorIds = existingFloors
    .filter((ef) => !desiredFloorNumbers.has(ef.floor_number))
    .map((ef) => ef.id);
  if (staleFloorIds.length > 0) {
    await client.from("building_floors").delete().in("id", staleFloorIds);
  }

  const hazards = input.hazards ?? [];
  const stairShaftIds = candidateBlueprint.stairShafts.map((s) => s.id);
  const assemblySummary =
    candidateBlueprint.assemblyPoints.map((a) => a.name).join(" | ") || "Primary Assembly Zone";

  for (let floorIdx = 0; floorIdx < candidateBlueprint.floors.length; floorIdx++) {
    const floor = candidateBlueprint.floors[floorIdx]!;
    const floorPayload = serializeFloorPlanPayload(floor, stairShaftIds);
    const existingFloor = existingFloors.find((ef) => ef.floor_number === floor.floorNumber);

    let floorDbId: string;
    if (existingFloor) {
      const floorUpd = await client
        .from("building_floors")
        .update({
          name: floor.name,
          floor_plan_svg_data: floorPayload,
        })
        .eq("id", existingFloor.id)
        .select("*")
        .single();
      if (floorUpd.error || !floorUpd.data) {
        return {
          ok: false,
          error: floorUpd.error?.message ?? `Failed updating floor '${floor.name}'.`,
          diagnostics: [],
        };
      }
      floorDbId = (floorUpd.data as BuildingFloor).id;
    } else {
      const floorIns = await client
        .from("building_floors")
        .insert({
          building_id: buildingRow.id,
          floor_number: floor.floorNumber,
          name: floor.name,
          floor_plan_svg_data: floorPayload,
        })
        .select("*")
        .single();
      if (floorIns.error || !floorIns.data) {
        return {
          ok: false,
          error: floorIns.error?.message ?? `Failed creating floor '${floor.name}'.`,
          diagnostics: [],
        };
      }
      floorDbId = (floorIns.data as BuildingFloor).id;
    }

    // 3. Replace child `floor_rooms` for this floor cleanly
    await client.from("floor_rooms").delete().eq("floor_id", floorDbId);
    if (floor.rooms.length > 0) {
      const roomInserts = floor.rooms.map((r) => ({
        floor_id: floorDbId,
        room_number: r.roomNumber,
        name: r.name,
        room_type: r.dbRoomType,
        capacity: r.capacity,
        coordinates: {
          egressRoomId: r.id,
          kind: r.kind,
          x0: r.x0,
          y0: r.y0,
          x1: r.x1,
          y1: r.y1,
          defaultOccupants: r.defaultOccupants,
          capabilities: [...r.capabilities],
        },
      }));
      const roomResp = await client.from("floor_rooms").insert(roomInserts);
      if (roomResp.error) {
        return { ok: false, error: roomResp.error.message, diagnostics: [] };
      }
    }

    // 4. Replace child `emergency_exits` for this floor
    await client.from("emergency_exits").delete().eq("floor_id", floorDbId);
    const exitDoors = floor.doors.filter((d) => d.isExit);
    if (exitDoors.length > 0) {
      const exitInserts = exitDoors.map((d) => ({
        floor_id: floorDbId,
        exit_label: d.id,
        is_accessible: d.isAccessible,
        coordinates: {
          doorId: d.id,
          roomIdA: d.roomIdA,
          roomIdB: d.roomIdB,
          open: d.open,
          cells: [...d.cells],
          ...(d.widthM !== undefined ? { widthM: d.widthM } : {}),
        },
      }));
      const exitResp = await client.from("emergency_exits").insert(exitInserts);
      if (exitResp.error) {
        return { ok: false, error: exitResp.error.message, diagnostics: [] };
      }
    }

    // 5. Upsert `evacuation_routes` metadata row per floor
    await client.from("evacuation_routes").delete().eq("floor_id", floorDbId);
    const routeResp = await client.from("evacuation_routes").insert({
      floor_id: floorDbId,
      route_name: "Primary Egress Configuration",
      description: `Versioned Egress route metadata for ${floor.name}`,
      assembly_point_name: assemblySummary,
      primary_exit_path: {
        schemaVersion: 1,
        floorId: floor.floorId,
        elevationM: floor.elevationM,
        ceilingHeightM: floor.ceilingHeightM,
        widthCells: floor.widthCells,
        heightCells: floor.heightCells,
        stairShafts: floorIdx === 0 ? candidateBlueprint.stairShafts : [],
        assemblyPoints: floorIdx === 0 ? candidateBlueprint.assemblyPoints : [],
        interiorDoors: floor.doors.filter((d) => !d.isExit),
      },
      secondary_exit_path: {
        schemaVersion: 1,
        blueprintId: candidateBlueprint.id,
        hazards: hazards.filter((h) => h.floorId === floor.floorId),
        secondaryExitIds: exitDoors.map((d) => d.id),
      },
    });
    if (routeResp.error) {
      return { ok: false, error: routeResp.error.message, diagnostics: [] };
    }
  }

  const persistedBlueprint: UniversityBlueprint = {
    ...candidateBlueprint,
    id: `tenant-building:${buildingRow.id}`,
  };

  return {
    ok: true,
    data: {
      buildingDbId: buildingRow.id,
      campusId: campusRow.id,
      institutionId: ctx.institutionId,
      blueprint: persistedBlueprint,
      hazards,
      diagnostics: [],
      updatedAt: buildingRow.created_at ?? "",
    },
    diagnostics: [],
  };
}

/**
 * Deletes a campus building after checking verified Institution Administrator rights and campus ownership.
 */
export async function deleteCampusBuildingForTenant(
  ctx: TenantAuthContext,
  targetCampusId: string,
  buildingDbId: string,
  client: BuildingRepoClient = supabase as unknown as BuildingRepoClient,
): Promise<RepositoryResult<{ deletedId: string }>> {
  if (!ctx.institutionId) {
    return { ok: false, error: "Active institution required.", diagnostics: [] };
  }
  const authCheck = canAdministerTenantInstitution(ctx, ctx.institutionId);
  if (!authCheck.allowed) {
    return { ok: false, error: authCheck.reason ?? "Forbidden.", diagnostics: [] };
  }

  const campusCheck = await client
    .from("campuses")
    .select("id")
    .eq("id", targetCampusId)
    .eq("institution_id", ctx.institutionId)
    .maybeSingle();
  if (campusCheck.error || !campusCheck.data) {
    return {
      ok: false,
      error: "Cross-tenant delete rejected: target campus does not belong to your active institution.",
      diagnostics: [],
    };
  }

  const delResp = await client
    .from("campus_buildings")
    .delete()
    .eq("id", buildingDbId)
    .eq("campus_id", targetCampusId);

  if (delResp.error) {
    return { ok: false, error: delResp.error.message, diagnostics: [] };
  }
  return { ok: true, data: { deletedId: buildingDbId }, diagnostics: [] };
}

/**
 * Generates an editable starter university blueprint cloned from a validated Egress academic
 * template so institution admins start with working stair shafts, rooms, and scenario capabilities.
 */
export function createTemplateUniversityBlueprint(options: {
  institutionId: string;
  institutionName: string;
  campusName: string;
  buildingName: string;
  buildingCode: string;
  suffix?: string;
}): UniversityBlueprint {
  const tag = options.suffix ?? "tpl";
  const prefix = `custom-${tag}-`;
  const cloned: UniversityBlueprint = JSON.parse(JSON.stringify(ACHARYA_UNIVERSITY_BLUEPRINT));
  const idMap = new Map<string, string>();
  const remapFloorId = (fid: string) => {
    const mapped = idMap.get(fid) ?? `${prefix}${fid}`;
    idMap.set(fid, mapped);
    return mapped;
  };
  const remapRoomId = (rid: string) => {
    if (rid === "OUTSIDE") return "OUTSIDE";
    const mapped = idMap.get(rid) ?? `${prefix}${rid}`;
    idMap.set(rid, mapped);
    return mapped;
  };

  return {
    ...cloned,
    id: `draft-${tag}-${Date.now().toString(36)}`,
    institutionId: options.institutionId,
    institutionName: options.institutionName,
    campusName: options.campusName,
    buildingName: options.buildingName,
    buildingCode: options.buildingCode,
    isDemonstration: false,
    floors: cloned.floors.map((f) => {
      const nextFloorId = remapFloorId(f.floorId);
      return {
        ...f,
        floorId: nextFloorId,
        rooms: f.rooms.map((r) => ({
          ...r,
          id: remapRoomId(r.id),
          floorId: nextFloorId,
        })),
        doors: f.doors.map((d) => ({
          ...d,
          id: `${prefix}${d.id}`,
          floorId: nextFloorId,
          roomIdA: remapRoomId(d.roomIdA),
          roomIdB: remapRoomId(d.roomIdB),
        })),
      };
    }),
    stairShafts: cloned.stairShafts.map((s) => ({
      ...s,
      id: `${prefix}${s.id}`,
    })),
    assemblyPoints: cloned.assemblyPoints.map((a) => ({
      ...a,
      id: `${prefix}${a.id}`,
      ...(a.nearExitId ? { nearExitId: `${prefix}${a.nearExitId}` } : {}),
    })),
  };
}

export function addRoomToBlueprintFloor(
  blueprint: UniversityBlueprint,
  floorId: string,
  room: RectRoomSpec,
): UniversityBlueprint {
  return {
    ...blueprint,
    floors: blueprint.floors.map((f) =>
      f.floorId === floorId ? { ...f, rooms: [...f.rooms, { ...room, floorId }] } : f,
    ),
  };
}

export function updateRoomInBlueprintFloor(
  blueprint: UniversityBlueprint,
  floorId: string,
  roomId: string,
  patch: Partial<
    Pick<RectRoomSpec, "name" | "roomNumber" | "dbRoomType" | "capacity" | "defaultOccupants" | "capabilities">
  >,
): UniversityBlueprint {
  return {
    ...blueprint,
    floors: blueprint.floors.map((f) =>
      f.floorId === floorId
        ? {
            ...f,
            rooms: f.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
          }
        : f,
    ),
  };
}

export function removeRoomFromBlueprintFloor(
  blueprint: UniversityBlueprint,
  floorId: string,
  roomId: string,
): UniversityBlueprint {
  return {
    ...blueprint,
    floors: blueprint.floors.map((f) =>
      f.floorId === floorId
        ? {
            ...f,
            rooms: f.rooms.filter((r) => r.id !== roomId),
            doors: f.doors.filter((d) => d.roomIdA !== roomId && d.roomIdB !== roomId),
          }
        : f,
    ),
  };
}

export function updateDoorInBlueprintFloor(
  blueprint: UniversityBlueprint,
  floorId: string,
  doorId: string,
  patch: Partial<Pick<DoorSpec, "open" | "isExit" | "isAccessible">>,
): UniversityBlueprint {
  return {
    ...blueprint,
    floors: blueprint.floors.map((f) =>
      f.floorId === floorId
        ? {
            ...f,
            doors: f.doors.map((d) => (d.id === doorId ? { ...d, ...patch } : d)),
          }
        : f,
    ),
  };
}

export function upsertDoorInBlueprintFloor(
  blueprint: UniversityBlueprint,
  floorId: string,
  door: DoorSpec,
): UniversityBlueprint {
  return {
    ...blueprint,
    floors: blueprint.floors.map((f) => {
      if (f.floorId !== floorId) return f;
      const exists = f.doors.some((d) => d.id === door.id);
      return {
        ...f,
        doors: exists
          ? f.doors.map((d) => (d.id === door.id ? { ...door, floorId } : d))
          : [...f.doors, { ...door, floorId }],
      };
    }),
  };
}

export function addAssemblyPointToBlueprint(
  blueprint: UniversityBlueprint,
  point: AssemblyPointSpec,
): UniversityBlueprint {
  const exists = blueprint.assemblyPoints.some((a) => a.id === point.id);
  return {
    ...blueprint,
    assemblyPoints: exists
      ? blueprint.assemblyPoints.map((a) => (a.id === point.id ? point : a))
      : [...blueprint.assemblyPoints, point],
  };
}
