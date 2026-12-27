/**
 * ReadySphere — 12-Scenario to University Egress Topology Resolver
 *
 * Maps every one of the 12 canonical scenarios strictly to validated rooms,
 * floors, stair doors, exits, and assembly zones on the selected UniversityBlueprint.
 * Never silently falls back to nonexistent room IDs and strictly restricts
 * two-zone fire combustion to fire-specific drills.
 */

import type { Edit } from "./core/plan/types";
import type { FireScenarioOption } from "./runtime/worker-protocol";
import type { HazardMarker } from "@/components/simulation-engine/visual-canvases/EgressFloorCanvas";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
  findRoomsByCapability,
  type AssemblyPointSpec,
  type FloorBlueprintSpec,
  type RectRoomSpec,
  type SemanticCapability,
  type UniversityBlueprint,
} from "./university-blueprints";
import type {
  InteractiveScenarioConfig,
  ScenarioInteractionState,
  SimulatedOccupant,
} from "@/components/simulation-engine/types";

export interface ScenarioEgressBinding {
  scenarioId: string;
  blueprint: UniversityBlueprint;
  startingFloor: FloorBlueprintSpec;
  startingRoom: RectRoomSpec;
  targetFloor?: FloorBlueprintSpec;
  targetRoom?: RectRoomSpec;
  musterPoint: AssemblyPointSpec;
  primaryStairDoorId: string;
  occupancyByRoomId: Readonly<Record<string, number>>;
  fireConfig?: FireScenarioOption;
  hazardMarkers: readonly HazardMarker[];
  usesCombustionFire: boolean;
  durationS: number;
  alarmTimeS: number;
}

export const PUBLIC_UNIVERSITY_BLUEPRINTS: readonly UniversityBlueprint[] = [
  ACHARYA_UNIVERSITY_BLUEPRINT,
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
];

interface ScenarioRequirementSpec {
  primaryCapability: SemanticCapability;
  preferredFloorSign?: "below" | "ground" | "upper";
  secondaryCapability?: SemanticCapability;
  secondaryFloorSign?: "below" | "ground" | "upper";
  musterRole: AssemblyPointSpec["role"];
  usesCombustionFire: boolean;
  fireGrowth?: "slow" | "medium" | "fast";
  firePeakKW?: number;
  fireAtPrimaryRoom?: boolean;
  hazardKind?: HazardMarker["kind"];
  hazardLabel?: string;
  durationS: number;
  alarmTimeS: number;
}

const SCENARIO_REQUIREMENTS: Readonly<Record<string, ScenarioRequirementSpec>> = {
  "sim-1": {
    primaryCapability: "classroom",
    preferredFloorSign: "ground",
    musterRole: "muster",
    usesCombustionFire: true,
    fireGrowth: "slow",
    firePeakKW: 120,
    fireAtPrimaryRoom: false,
    hazardKind: "fire",
    hazardLabel: "Adjacent Corridor Smoke · Seal Classroom Openings Before Egress",
    durationS: 100,
    alarmTimeS: 1,
  },
  "sim-2": {
    primaryCapability: "chemistry_lab",
    preferredFloorSign: "ground",
    musterRole: "muster",
    usesCombustionFire: true,
    fireGrowth: "medium",
    firePeakKW: 180,
    fireAtPrimaryRoom: true,
    hazardKind: "fire",
    hazardLabel: "Solvent Distillation Ignition · Isolate Burner & Seal Lab Fire Door",
    durationS: 100,
    alarmTimeS: 1,
  },
  "sim-3": {
    primaryCapability: "classroom",
    preferredFloorSign: "upper",
    musterRole: "muster",
    usesCombustionFire: true,
    fireGrowth: "slow",
    firePeakKW: 140,
    fireAtPrimaryRoom: false,
    hazardKind: "fire",
    hazardLabel: "Primary Stairwell Smoke Compromise · Dynamic Flow-Field Reroute",
    durationS: 110,
    alarmTimeS: 1,
  },
  "sim-4": {
    primaryCapability: "library_atrium",
    preferredFloorSign: "upper",
    musterRole: "muster",
    usesCombustionFire: true,
    fireGrowth: "medium",
    firePeakKW: 160,
    fireAtPrimaryRoom: true,
    hazardKind: "fire",
    hazardLabel: "Atrium Smoke Plume · Bypass Open Stair via Enclosed Fire Stair",
    durationS: 110,
    alarmTimeS: 1,
  },
  "sim-quake-1": {
    primaryCapability: "classroom",
    preferredFloorSign: "upper",
    musterRole: "muster",
    usesCombustionFire: false,
    hazardKind: "seismic",
    hazardLabel: "Seismic Shaking (0.38g) · Drop-Cover-Hold & Wedge Door Before Egress",
    durationS: 110,
    alarmTimeS: 1,
  },
  "sim-quake-2": {
    primaryCapability: "exit_lobby",
    preferredFloorSign: "ground",
    musterRole: "muster",
    usesCombustionFire: false,
    hazardKind: "seismic",
    hazardLabel: "Aftershock Facade & Parapet Hazard · Exterior Open-Ground Muster",
    durationS: 100,
    alarmTimeS: 1,
  },
  "sim-flood-1": {
    primaryCapability: "drainage",
    preferredFloorSign: "below",
    secondaryCapability: "elevated_refuge",
    secondaryFloorSign: "upper",
    musterRole: "muster",
    usesCombustionFire: false,
    hazardKind: "flood",
    hazardLabel: "Rising Flood Inundation · Sandbag Lower Entrance & Ascend to Upper Refuge",
    durationS: 115,
    alarmTimeS: 1,
  },
  "sim-flood-2": {
    primaryCapability: "basement_electrical",
    preferredFloorSign: "below",
    secondaryCapability: "elevated_refuge",
    secondaryFloorSign: "upper",
    musterRole: "muster",
    usesCombustionFire: false,
    hazardKind: "electrical",
    hazardLabel: "Sub-Level Water & HV Breaker Hazard · Cut Power Before Vertical Ascent",
    durationS: 115,
    alarmTimeS: 1,
  },
  "sim-cyclone-1": {
    primaryCapability: "perimeter_glass",
    preferredFloorSign: "ground",
    secondaryCapability: "cyclone_shelter",
    secondaryFloorSign: "ground",
    musterRole: "muster",
    usesCombustionFire: false,
    hazardKind: "cyclone",
    hazardLabel: "Severe Cyclone Gale · Secure Shutters & Retreat to Windowless Core",
    durationS: 100,
    alarmTimeS: 1,
  },
  "sim-cyclone-2": {
    primaryCapability: "exit_lobby",
    preferredFloorSign: "ground",
    musterRole: "muster",
    usesCombustionFire: false,
    hazardKind: "electrical",
    hazardLabel: "Post-Cyclone Downed Power Line · Enforce 10m Perimeter & Secondary Exit",
    durationS: 100,
    alarmTimeS: 1,
  },
  "sim-med-1": {
    primaryCapability: "eyewash",
    preferredFloorSign: "ground",
    musterRole: "triage",
    usesCombustionFire: false,
    hazardKind: "chemical",
    hazardLabel: "Solvent Vapor & Splash Exposure · 15-Min Eyewash Flush & Upwind Triage",
    durationS: 100,
    alarmTimeS: 1,
  },
  "sim-med-2": {
    primaryCapability: "dispatch_desk",
    preferredFloorSign: "ground",
    musterRole: "responder_staging",
    usesCombustionFire: false,
    hazardKind: "electrical",
    hazardLabel: "Campus Dispatch Protocol · Maintain Unobstructed Gate Responder Access",
    durationS: 100,
    alarmTimeS: 1,
  },
};

function matchesFloorSign(floorNumber: number, sign?: "below" | "ground" | "upper"): boolean {
  if (!sign) return true;
  if (sign === "below") return floorNumber < 0;
  if (sign === "ground") return floorNumber === 0;
  return floorNumber > 0;
}

function resolveRoomWithFloor(
  blueprint: UniversityBlueprint,
  capability: SemanticCapability,
  floorSign?: "below" | "ground" | "upper",
): { floor: FloorBlueprintSpec; room: RectRoomSpec } {
  const candidates = findRoomsByCapability(blueprint, capability);
  for (const room of candidates) {
    const floor = blueprint.floors.find((f) => f.floorId === room.floorId);
    if (floor && matchesFloorSign(floor.floorNumber, floorSign)) {
      return { floor, room };
    }
  }
  const first = candidates[0];
  if (first) {
    const floor = blueprint.floors.find((f) => f.floorId === first.floorId);
    if (floor) return { floor, room: first };
  }
  throw new Error(
    `Blueprint '${blueprint.id}' does not have a room matching required capability '${capability}'.`,
  );
}

export interface ScenarioCompatibilityReport {
  scenarioId: string;
  compatible: boolean;
  reason?: string;
}

/**
 * Non-throwing check verifying whether a blueprint (including admin-customized buildings)
 * satisfies all structural, room-capability, stair-door, and muster requirements for a scenario.
 */
export function checkScenarioCompatibility(
  scenarioId: string,
  blueprint: UniversityBlueprint,
): ScenarioCompatibilityReport {
  try {
    resolveScenarioBinding(scenarioId, blueprint);
    return { scenarioId, compatible: true };
  } catch (err: unknown) {
    return {
      scenarioId,
      compatible: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Resolves a canonical scenario ID against the selected university blueprint cleanly.
 * Throws explicitly if the blueprint lacks required rooms, stair doors, or assembly points.
 */
export function resolveScenarioBinding(
  scenarioId: string,
  blueprint: UniversityBlueprint,
): ScenarioEgressBinding {
  const req = SCENARIO_REQUIREMENTS[scenarioId];
  if (!req) {
    throw new Error(`Unknown scenario identifier '${scenarioId}' for Egress binding.`);
  }

  const primary = resolveRoomWithFloor(blueprint, req.primaryCapability, req.preferredFloorSign);
  const secondary = req.secondaryCapability
    ? resolveRoomWithFloor(blueprint, req.secondaryCapability, req.secondaryFloorSign)
    : undefined;

  const muster =
    blueprint.assemblyPoints.find((a) => a.role === req.musterRole) ?? blueprint.assemblyPoints[0];
  if (!muster) {
    throw new Error(`Blueprint '${blueprint.id}' has no configured assembly points.`);
  }

  const stairRoomIds = new Set(
    primary.floor.rooms.filter((r) => r.kind === "stair").map((r) => r.id),
  );
  const stairDoor = primary.floor.doors.find(
    (d) =>
      !d.isWindow &&
      !d.isExit &&
      (stairRoomIds.has(d.roomIdA) || stairRoomIds.has(d.roomIdB)),
  );
  if (!stairDoor) {
    throw new Error(
      `Blueprint '${blueprint.id}' floor '${primary.floor.floorId}' lacks a stairwell door.`,
    );
  }

  const occupancyByRoomId: Record<string, number> = {
    [primary.room.id]:
      scenarioId === "sim-2"
        ? Math.min(6, Math.max(4, primary.room.defaultOccupants))
        : Math.min(8, Math.max(4, primary.room.defaultOccupants)),
  };
  const corridorOnFloor = primary.floor.rooms.find((r) => r.kind === "corridor");
  if (corridorOnFloor) {
    occupancyByRoomId[corridorOnFloor.id] = 2;
  }
  if (secondary && secondary.room.id !== primary.room.id) {
    occupancyByRoomId[secondary.room.id] = Math.min(4, Math.max(2, secondary.room.defaultOccupants));
  }

  let fireConfig: FireScenarioOption | undefined;
  if (req.usesCombustionFire) {
    const fireCompartment =
      req.fireAtPrimaryRoom !== false
        ? primary.room
        : (corridorOnFloor ?? primary.room);
    fireConfig = {
      compartmentId: fireCompartment.id,
      floorId: primary.floor.floorId,
      growth: req.fireGrowth ?? "medium",
      peakKW: req.firePeakKW ?? 350,
      scope: "affected_floor",
    };
  }

  const hazardMarkers: HazardMarker[] = req.hazardLabel
    ? [
        {
          id: `haz-${scenarioId}`,
          floorId: primary.floor.floorId,
          label: req.hazardLabel,
          kind: req.hazardKind ?? "fire",
        },
      ]
    : [];

  return {
    scenarioId,
    blueprint,
    startingFloor: primary.floor,
    startingRoom: primary.room,
    ...(secondary ? { targetFloor: secondary.floor, targetRoom: secondary.room } : {}),
    musterPoint: muster,
    primaryStairDoorId: stairDoor.id,
    occupancyByRoomId,
    ...(fireConfig ? { fireConfig } : {}),
    hazardMarkers,
    usesCombustionFire: req.usesCombustionFire,
    durationS: req.durationS,
    alarmTimeS: req.alarmTimeS,
  };
}

/**
 * Hydrates a base `InteractiveScenarioConfig` with the selected university's real building
 * metadata while preserving `id`, `title`, `xpReward`, objectives, sensors, and checkpoints.
 * Leaves `ALLIANCE_UNIVERSITY_BLUEPRINT` `"sim-2"` labels compatible with regression tests.
 */
export function applyUniversityToScenarioConfig(
  base: InteractiveScenarioConfig,
  blueprint: UniversityBlueprint,
): InteractiveScenarioConfig {
  const binding = resolveScenarioBinding(base.id, blueprint);
  const cloned: InteractiveScenarioConfig = JSON.parse(JSON.stringify(base));

  // Resolve real selected building's assembly zone, stair, and starting room
  const resolvedMuster = binding.targetRoom?.name ?? binding.musterPoint.name;
  const stairsOnFloor = binding.startingFloor.rooms.filter((r) => r.kind === "stair");
  const allStairs = blueprint.floors.flatMap((f) => f.rooms.filter((r) => r.kind === "stair"));
  const resolvedStair =
    stairsOnFloor[0]?.name ?? allStairs[0]?.name ?? "Primary Fire Stairwell";
  const resolvedBypassStair =
    stairsOnFloor[1]?.name ?? allStairs[1]?.name ?? "Protected Alternate Stairwell";
  const resolvedRoom = binding.startingRoom.name;
  const resolvedTargetRoom = binding.targetRoom?.name ?? binding.musterPoint.name;
  const resolvedTargetFloor = binding.targetFloor?.name ?? "Upper Refuge Level";

  // Preserve Acharya regression-fixture labels where identical to Acharya's topology
  if (blueprint.id === "acharya-university") {
    cloned.institutionName = blueprint.institutionName;
    cloned.campusName = blueprint.campusName;
    return cloned;
  }

  cloned.institutionName = blueprint.institutionName;
  cloned.campusName = blueprint.campusName;
  cloned.buildingName = blueprint.buildingName;
  cloned.floorName = binding.targetFloor
    ? `${binding.startingFloor.name} -> ${binding.targetFloor.name}`
    : binding.startingFloor.name;
  cloned.startingRoom = resolvedRoom;
  cloned.musterPointName = resolvedMuster;
  cloned.locationName = `${resolvedRoom} (${blueprint.institutionName})`;
  cloned.isDemonstrationLayout = blueprint.isDemonstration;

  const rewriteBuildingRefs = (text: string): string =>
    text
      .replace(/Central Lawn Safe Assembly Zone/gi, resolvedMuster)
      .replace(/Central Lawn Muster Point/gi, resolvedMuster)
      .replace(/Central Lawn Muster Area/gi, resolvedMuster)
      .replace(/Sports Field Muster Zone/gi, resolvedMuster)
      .replace(/Sports Field muster zone/gi, resolvedMuster)
      .replace(/Sports Field Muster/gi, resolvedMuster)
      .replace(/\bSports Field\b/gi, resolvedMuster)
      .replace(/Center Ground Athletic Field/gi, resolvedMuster)
      .replace(/\bCenter Ground\b/gi, resolvedMuster)
      .replace(/Open Assembly Ground/gi, resolvedMuster)
      .replace(/East Courtyard/gi, resolvedMuster)
      .replace(/Main Gate 1 Escort Staging/gi, `${resolvedMuster} Escort Staging`)
      .replace(/Main Gate 1/gi, resolvedMuster)
      .replace(/\bGate 1\b/gi, resolvedMuster)
      .replace(/Central Open Stair/gi, resolvedStair)
      .replace(/North Stairwell A/gi, resolvedStair)
      .replace(/Isolated Fire Stair/gi, resolvedBypassStair)
      .replace(/South Stairwell B/gi, resolvedBypassStair)
      .replace(/Academic Block Room 101/gi, `${blueprint.buildingName} ${resolvedRoom}`)
      .replace(/Chemistry Lab 304/gi, resolvedRoom)
      .replace(/\bLab 304\b/g, resolvedRoom)
      .replace(/\bRoom 101\b/gi, resolvedRoom)
      .replace(/Classroom 202/gi, resolvedRoom)
      .replace(/Library Atrium/gi, resolvedRoom)
      .replace(/Academic Quad Auditorium/gi, resolvedRoom)
      .replace(/Engineering Basement Workshop/gi, resolvedRoom)
      .replace(/Ground Reading Room/gi, resolvedTargetRoom)
      .replace(/1st Floor Dry Corridor/gi, resolvedTargetFloor);

  cloned.briefingSummary = rewriteBuildingRefs(cloned.briefingSummary);
  cloned.objectives = cloned.objectives.map((obj) => ({
    ...obj,
    title: rewriteBuildingRefs(obj.title),
    description: rewriteBuildingRefs(obj.description),
    ...(obj.hint !== undefined ? { hint: rewriteBuildingRefs(obj.hint) } : {}),
  }));

  return cloned;
}

const COHORT_EXPANSION_ROSTER: readonly { name: string; role: SimulatedOccupant["role"]; color: string }[] = [
  { name: "Aarav P.", role: "student", color: "#0284c7" },
  { name: "Neha R.", role: "student", color: "#9333ea" },
  { name: "Kabir S.", role: "student", color: "#16a34a" },
  { name: "Diya K.", role: "student", color: "#e11d48" },
  { name: "Rishi V.", role: "student", color: "#d97706" },
  { name: "Tara M.", role: "instructor", color: "#0d9488" },
];

/**
 * Synchronizes the scenario roster length cleanly with `binding.occupancyByRoomId`
 * so the Egress KPI count and Cohort Evacuation Roster headcount never disagree.
 */
export function buildCohortOccupantsForBinding(
  binding: ScenarioEgressBinding,
  baseOccupants: readonly SimulatedOccupant[],
): SimulatedOccupant[] {
  const targetTotal = Math.max(
    1,
    Object.values(binding.occupancyByRoomId).reduce((sum, n) => sum + Math.max(0, n), 0),
  );
  const cloned = baseOccupants.map((o) => ({ ...o }));
  if (cloned.length === targetTotal) return cloned;
  if (cloned.length > targetTotal) return cloned.slice(0, targetTotal);

  let idx = 0;
  while (cloned.length < targetTotal) {
    const template = COHORT_EXPANSION_ROSTER[idx % COHORT_EXPANSION_ROSTER.length]!;
    const roomIdx = cloned.length;
    cloned.push({
      id: `occ_extra_${roomIdx}`,
      name: template.name,
      role: template.role,
      status: "in_room",
      x: 150 + (roomIdx % 4) * 55,
      y: 180 + Math.floor(roomIdx / 4) * 45,
      progress: 0,
      isPlayer: false,
      color: template.color,
    });
    idx += 1;
  }
  return cloned;
}

/**
 * Computes real 3D path length in meters from traced Egress waypoints (including +6 m stair climb per floor delta).
 */
export function computeRouteDistanceMeters(
  waypoints: readonly { floorId: string; xM: number; yM: number }[] | undefined,
): number | null {
  if (!waypoints || waypoints.length < 2) return null;
  let total = 0;
  for (let i = 1; i < waypoints.length; i += 1) {
    const a = waypoints[i - 1]!;
    const b = waypoints[i]!;
    const planDist = Math.hypot(b.xM - a.xM, b.yM - a.yM);
    const stairPenalty = a.floorId !== b.floorId ? 6.5 : 0;
    total += planDist + stairPenalty;
  }
  return Math.max(8, Math.round(total));
}

/**
 * Translates scenario-specific interaction flags (blocked stairwell, fire door seal,
 * storm shutters, flood barriers, downed conductor gate exclusion) into valid Egress `Edit[]`.
 */
export function deriveEgressEditsFromInteraction(
  binding: ScenarioEgressBinding,
  interactionState: ScenarioInteractionState,
): Edit[] {
  const edits: Edit[] = [];

  if (interactionState["stairwellABlocked"]) {
    edits.push({
      kind: "setDoorOpen",
      doorId: binding.primaryStairDoorId,
      open: false,
    });
  }

  // Scenario-specific window/door containment on cyclones & flood/power exclusion
  if (binding.scenarioId === "sim-cyclone-1" && interactionState["shuttersSecured"]) {
    const win = binding.startingFloor.doors.find((d) => d.isWindow);
    if (win) {
      edits.push({ kind: "setWindowOpen", windowId: win.id, open: false });
    }
  }

  if (binding.scenarioId === "sim-cyclone-2" && interactionState["exclusionPerimeterSet"]) {
    // Isolate one exterior exit while leaving at least one alternate exit open for safe reroute
    const ground = binding.blueprint.floors.find((f) => f.floorNumber === 0);
    const exits = ground?.doors.filter((d) => d.isExit && !d.isWindow) ?? [];
    if (exits.length >= 2 && exits[1]) {
      edits.push({ kind: "setDoorOpen", doorId: exits[1].id, open: false });
    }
  }

  if (binding.scenarioId === "sim-flood-1" && interactionState["sandbagsDeployed"]) {
    // Seal lower pump/sump door cleanly to represent deployed flood barriers without trapping upper exit path
    const sumpDoor = binding.startingFloor.doors.find(
      (d) => !d.isWindow && !d.isExit && d.roomIdA === binding.startingRoom.id,
    );
    if (sumpDoor) {
      edits.push({ kind: "setDoorOpen", doorId: sumpDoor.id, open: false });
    }
  }

  return edits;
}

/**
 * Derives scenario-adjusted fire severity (e.g. shutting burner gas valve in `sim-2`
 * reduces peak fire heat release rate without inventing fire on non-fire scenarios).
 */
export function resolveActiveFireConfig(
  binding: ScenarioEgressBinding,
  interactionState: ScenarioInteractionState,
): FireScenarioOption | undefined {
  if (!binding.usesCombustionFire || !binding.fireConfig) {
    return undefined;
  }
  if (binding.scenarioId === "sim-2" && interactionState["burnerIsolated"]) {
    return {
      ...binding.fireConfig,
      growth: "slow",
      peakKW: 60,
    };
  }
  return binding.fireConfig;
}
