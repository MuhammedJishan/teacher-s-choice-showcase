/**
 * ReadySphere — University Building Blueprints & Egress Model Compiler
 *
 * Bridges institution-independent university building topologies cleanly into
 * tsang326/egress's 0.25 m grid `BuildingModel`, `PlanInput`, fire `Scenario`,
 * and crowd `CrowdInput` pipeline.
 *
 * Also provides versioned, backward-compatible serialization/deserialization for
 * `building_floors.floor_plan_svg_data` (`TEXT`) alongside existing SVG payloads.
 *
 * Notice: Fires modeled via Egress (`core/fire`) use an educational two-zone
 * compartment solver (CFAST 7.7.7 formulation), not CFD, and this software is
 * not a certified life-safety or fire-engineering design tool.
 */

import {
  DEFAULT_AMBIENT_PRESSURE_PA,
  DEFAULT_AMBIENT_TEMP_K,
} from "./core/fire/constants";
import { runFire, validateScenario } from "./core/fire/index";
import { buildFire } from "./core/fire/library/index";
import type { Compartment, Result as FireResult, Scenario as FireScenario, Vent } from "./core/fire/types";
import { emptyStats } from "./core/fire/result";
import { CELL_SIZE_M } from "./core/people/constants";
import { FieldManager } from "./core/people/flowfield/recompute";
import { buildPlan, runCrowd } from "./core/people/index";
import type {
  AgentInput,
  CrowdInput,
  CrowdResult,
  Plan,
  PlanResult,
} from "./core/people/types";
import { CELL_DOOR, CELL_FREE, CELL_STAIR, CELL_WALL } from "./core/people/types";
import { DOOR_WIDTH_MIN_M } from "./core/plan/constants";
import { toFireGeometry } from "./core/plan/derive/toFireGeometry";
import { toPlanInput } from "./core/plan/derive/toPlanInput";
import { applyExits } from "./core/plan/model/exits";
import type {
  BuildingModel,
  Door,
  Edit,
  FloorSettings,
  ImportWarning,
  Room,
  RoomKind,
  StairLink,
} from "./core/plan/types";
import { createRecorder, FRAME_INTERVAL_S, type Trajectory } from "./runtime/trajectory";

export const FLOOR_PLAN_PAYLOAD_VERSION = 1 as const;

export type SemanticCapability =
  | "classroom"
  | "chemistry_lab"
  | "robotics_lab"
  | "computer_lab"
  | "eyewash"
  | "fume_hood"
  | "vapor_source"
  | "library_atrium"
  | "reading_room"
  | "cyclone_shelter"
  | "windowless_core"
  | "perimeter_glass"
  | "exit_lobby"
  | "basement_electrical"
  | "mechanical"
  | "drainage"
  | "sandbag_zone"
  | "elevated_refuge"
  | "dispatch_desk"
  | "health_centre"
  | "stair_shaft";

export interface RectRoomSpec {
  id: string;
  floorId: string;
  roomNumber: string;
  name: string;
  kind: RoomKind;
  dbRoomType:
    | "classroom"
    | "laboratory"
    | "office"
    | "auditorium"
    | "library"
    | "cafeteria"
    | "utility"
    | "restroom"
    | "other";
  capacity: number;
  defaultOccupants: number;
  capabilities: readonly SemanticCapability[];
  /** Interior cells rectangle (inclusive indices strictly inside perimeter walls). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface DoorSpec {
  id: string;
  floorId: string;
  roomIdA: string;
  roomIdB: string;
  isWindow: boolean;
  isExit: boolean;
  isAccessible: boolean;
  open: boolean;
  /** Wall strip cell coordinates `(x, y)` belonging to this opening. */
  cells: readonly { x: number; y: number }[];
  widthM?: number;
}

export interface StairShaftSpec {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  widthM: number;
}

export interface FloorBlueprintSpec {
  floorId: string;
  floorNumber: number;
  name: string;
  elevationM: number;
  ceilingHeightM: number;
  widthCells: number;
  heightCells: number;
  rooms: readonly RectRoomSpec[];
  doors: readonly DoorSpec[];
}

export interface AssemblyPointSpec {
  id: string;
  name: string;
  role: "muster" | "triage" | "responder_staging" | "refuge";
  nearExitId?: string;
}

export type DemoUniversityId = "acharya-university" | "northbridge-tech";

export interface UniversityBlueprint {
  id: string;
  institutionId: string;
  institutionName: string;
  campusName: string;
  buildingName: string;
  buildingCode: string;
  isDemonstration: boolean;
  disclaimer: string;
  floors: readonly FloorBlueprintSpec[];
  stairShafts: readonly StairShaftSpec[];
  assemblyPoints: readonly AssemblyPointSpec[];
}

export interface CompiledBlueprint {
  blueprint: UniversityBlueprint;
  model: BuildingModel;
  planInput: ReturnType<typeof toPlanInput>["planInput"];
  fireGeometry: { compartments: Compartment[]; vents: Vent[] };
  planResult: PlanResult;
  warnings: ImportWarning[];
}

export interface FloorPlanSvgDataV1 {
  readySphereEgress: {
    schemaVersion: 1;
    floorId: string;
    floorNumber: number;
    widthCells: number;
    heightCells: number;
    ceilingHeightM: number;
    rooms: readonly RectRoomSpec[];
    doors: readonly DoorSpec[];
    stairShaftIds: readonly string[];
    legacySvg?: string;
  };
}

export type ParsedFloorPlanData =
  | { kind: "empty" }
  | { kind: "legacy_svg"; svg: string }
  | { kind: "egress_v1"; payload: FloorPlanSvgDataV1["readySphereEgress"] }
  | { kind: "invalid"; reason: string };

const AMBIENT_SPECIES = { o2: 0.2314, co2: 0.0005, co: 0, h2o: 0.0065, soot: 0 };

function createCellLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  if (x0 === x1) {
    const start = Math.min(y0, y1);
    const end = Math.max(y0, y1);
    for (let y = start; y <= end; y++) cells.push({ x: x0, y });
  } else {
    const start = Math.min(x0, x1);
    const end = Math.max(x0, x1);
    for (let x = start; x <= end; x++) cells.push({ x, y: y0 });
  }
  return cells;
}

/**
 * Acharya — Central Campus, Soladevanahalli, Bengaluru (Demonstration University A)
 * Linear E-W Spine Architecture: 64x44 cells (16.0m x 11.0m) across 3 levels (-3.5m, 0.0m, +3.5m).
 * Stair shafts cleanly occupy symmetric north-west & north-east spine pockets (x 2..7 & 56..61).
 */
export const ACHARYA_UNIVERSITY_BLUEPRINT: UniversityBlueprint = {
  id: "acharya-university",
  institutionId: "a0000000-0000-0000-0000-000000000001",
  institutionName: "Acharya",
  campusName: "Acharya Central Campus",
  buildingName: "Acharya Engineering & Life-Safety Block",
  buildingCode: "ACH-ENG-01",
  isDemonstration: true,
  disclaimer:
    "Demonstration topology for educational emergency preparedness training only; not a certified life-safety engineering model.",
  stairShafts: [
    { id: "stair-north", name: "North Stairwell A", x0: 2, y0: 19, x1: 7, y1: 24, widthM: 1.5 },
    { id: "stair-east", name: "South-East Stairwell B", x0: 56, y0: 19, x1: 61, y1: 24, widthM: 1.5 },
  ],
  assemblyPoints: [
    { id: "central-lawn", name: "Central Lawn Muster Area", role: "muster", nearExitId: "au-exit-north" },
    { id: "sports-field", name: "Sports Field Muster Zone", role: "muster", nearExitId: "au-exit-north" },
    { id: "center-ground", name: "Center Ground Athletic Field", role: "muster", nearExitId: "au-exit-east" },
    { id: "east-courtyard", name: "East Courtyard", role: "muster", nearExitId: "au-exit-east" },
    { id: "upwind-triage", name: "Upwind Fresh-Air Triage Area", role: "triage", nearExitId: "au-exit-north" },
    { id: "main-gate-1", name: "Main Gate 1 Responder Staging", role: "responder_staging", nearExitId: "au-exit-east" },
  ],
  floors: [
    {
      floorId: "au-floor-b1",
      floorNumber: -1,
      name: "Sub-Level B1 (Mechanical & Sump)",
      elevationM: -3.5,
      ceilingHeightM: 3.5,
      widthCells: 64,
      heightCells: 44,
      rooms: [
        {
          id: "au-b1-workshop",
          floorId: "au-floor-b1",
          roomNumber: "B101",
          name: "Mechanical Workshop B1",
          kind: "room",
          dbRoomType: "utility",
          capacity: 25,
          defaultOccupants: 6,
          capabilities: ["basement_electrical", "mechanical"],
          x0: 2, y0: 2, x1: 31, y1: 17,
        },
        {
          id: "au-b1-pump",
          floorId: "au-floor-b1",
          roomNumber: "B102",
          name: "Stormwater Sump & Culvert Bay",
          kind: "room",
          dbRoomType: "utility",
          capacity: 15,
          defaultOccupants: 3,
          capabilities: ["drainage", "sandbag_zone", "basement_electrical"],
          x0: 33, y0: 2, x1: 61, y1: 17,
        },
        {
          id: "au-b1-stair-n",
          floorId: "au-floor-b1",
          roomNumber: "STN-B1",
          name: "North Stairwell A (B1)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 20,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 2, y0: 19, x1: 7, y1: 24,
        },
        {
          id: "au-b1-corridor",
          floorId: "au-floor-b1",
          roomNumber: "CB1",
          name: "Sub-Level Spine Corridor",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 30,
          defaultOccupants: 2,
          capabilities: [],
          x0: 9, y0: 19, x1: 54, y1: 24,
        },
        {
          id: "au-b1-stair-e",
          floorId: "au-floor-b1",
          roomNumber: "STE-B1",
          name: "South-East Stairwell B (B1)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 20,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 56, y0: 19, x1: 61, y1: 24,
        },
        {
          id: "au-b1-vault",
          floorId: "au-floor-b1",
          roomNumber: "B103",
          name: "Switchgear Transformer Room",
          kind: "room",
          dbRoomType: "utility",
          capacity: 12,
          defaultOccupants: 2,
          capabilities: ["basement_electrical"],
          x0: 2, y0: 26, x1: 61, y1: 41,
        },
      ],
      doors: [
        { id: "au-b1-d-ws", floorId: "au-floor-b1", roomIdA: "au-b1-workshop", roomIdB: "au-b1-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(16, 18, 21, 18) },
        { id: "au-b1-d-pump", floorId: "au-floor-b1", roomIdA: "au-b1-pump", roomIdB: "au-b1-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(42, 18, 47, 18) },
        { id: "au-b1-d-stn", floorId: "au-floor-b1", roomIdA: "au-b1-stair-n", roomIdB: "au-b1-corridor", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(8, 19, 8, 24) },
        { id: "au-b1-d-ste", floorId: "au-floor-b1", roomIdA: "au-b1-corridor", roomIdB: "au-b1-stair-e", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(55, 19, 55, 24) },
        { id: "au-b1-d-vault", floorId: "au-floor-b1", roomIdA: "au-b1-corridor", roomIdB: "au-b1-vault", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(26, 25, 31, 25) },
      ],
    },
    {
      floorId: "au-floor-0",
      floorNumber: 0,
      name: "Ground Floor",
      elevationM: 0,
      ceilingHeightM: 3.5,
      widthCells: 64,
      heightCells: 44,
      rooms: [
        {
          id: "au-g-chem-304",
          floorId: "au-floor-0",
          roomNumber: "304",
          name: "Chemistry Lab 304",
          kind: "room",
          dbRoomType: "laboratory",
          capacity: 35,
          defaultOccupants: 8,
          capabilities: ["chemistry_lab", "eyewash", "fume_hood", "vapor_source"],
          x0: 2, y0: 2, x1: 22, y1: 17,
        },
        {
          id: "au-g-class-101",
          floorId: "au-floor-0",
          roomNumber: "101",
          name: "Classroom Room 101",
          kind: "room",
          dbRoomType: "classroom",
          capacity: 45,
          defaultOccupants: 10,
          capabilities: ["classroom"],
          x0: 24, y0: 2, x1: 42, y1: 17,
        },
        {
          id: "au-g-dispatch",
          floorId: "au-floor-0",
          roomNumber: "G02",
          name: "Campus Control & Dispatch Desk",
          kind: "room",
          dbRoomType: "office",
          capacity: 12,
          defaultOccupants: 3,
          capabilities: ["dispatch_desk", "health_centre"],
          x0: 44, y0: 2, x1: 61, y1: 17,
        },
        {
          id: "au-g-stair-n",
          floorId: "au-floor-0",
          roomNumber: "STN-G",
          name: "North Stairwell A (Ground)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 20,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 2, y0: 19, x1: 7, y1: 24,
        },
        {
          id: "au-g-corridor",
          floorId: "au-floor-0",
          roomNumber: "CG0",
          name: "Ground Central Spine Corridor",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 40,
          defaultOccupants: 2,
          capabilities: [],
          x0: 9, y0: 19, x1: 54, y1: 24,
        },
        {
          id: "au-g-stair-e",
          floorId: "au-floor-0",
          roomNumber: "STE-G",
          name: "South-East Stairwell B (Ground)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 20,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 56, y0: 19, x1: 61, y1: 24,
        },
        {
          id: "au-g-core-shelter",
          floorId: "au-floor-0",
          roomNumber: "QUAD-CORE",
          name: "Academic Quad Windowless Core Shelter",
          kind: "room",
          dbRoomType: "auditorium",
          capacity: 80,
          defaultOccupants: 8,
          capabilities: ["cyclone_shelter", "windowless_core"],
          x0: 2, y0: 26, x1: 31, y1: 41,
        },
        {
          id: "au-g-glass-lobby",
          floorId: "au-floor-0",
          roomNumber: "LOBBY",
          name: "Glass Perimeter Lobby",
          kind: "room",
          dbRoomType: "other",
          capacity: 35,
          defaultOccupants: 6,
          capabilities: ["perimeter_glass", "exit_lobby"],
          x0: 33, y0: 26, x1: 61, y1: 41,
        },
      ],
      doors: [
        { id: "au-g-d-chem", floorId: "au-floor-0", roomIdA: "au-g-chem-304", roomIdB: "au-g-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(12, 18, 17, 18) },
        { id: "au-g-d-c101", floorId: "au-floor-0", roomIdA: "au-g-class-101", roomIdB: "au-g-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(30, 18, 35, 18) },
        { id: "au-g-d-disp", floorId: "au-floor-0", roomIdA: "au-g-dispatch", roomIdB: "au-g-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(47, 18, 52, 18) },
        { id: "au-g-d-stn", floorId: "au-floor-0", roomIdA: "au-g-stair-n", roomIdB: "au-g-corridor", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(8, 19, 8, 24) },
        { id: "au-g-d-ste", floorId: "au-floor-0", roomIdA: "au-g-corridor", roomIdB: "au-g-stair-e", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(55, 19, 55, 24) },
        { id: "au-g-d-core", floorId: "au-floor-0", roomIdA: "au-g-corridor", roomIdB: "au-g-core-shelter", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(18, 25, 23, 25) },
        { id: "au-g-d-lobby", floorId: "au-floor-0", roomIdA: "au-g-corridor", roomIdB: "au-g-glass-lobby", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(40, 25, 45, 25) },
        { id: "au-g-w-lobby", floorId: "au-floor-0", roomIdA: "au-g-glass-lobby", roomIdB: "OUTSIDE", isWindow: true, isExit: false, isAccessible: false, open: true, cells: createCellLine(38, 42, 43, 42) },
        { id: "au-exit-north", floorId: "au-floor-0", roomIdA: "au-g-class-101", roomIdB: "OUTSIDE", isWindow: false, isExit: true, isAccessible: true, open: true, cells: createCellLine(31, 1, 36, 1) },
        { id: "au-exit-east", floorId: "au-floor-0", roomIdA: "au-g-glass-lobby", roomIdB: "OUTSIDE", isWindow: false, isExit: true, isAccessible: true, open: true, cells: createCellLine(62, 31, 62, 36) },
      ],
    },
    {
      floorId: "au-floor-2",
      floorNumber: 2,
      name: "2nd Floor · Library & Computing Wing",
      elevationM: 3.5,
      ceilingHeightM: 3.5,
      widthCells: 64,
      heightCells: 44,
      rooms: [
        {
          id: "au-f2-library",
          floorId: "au-floor-2",
          roomNumber: "LIB-2F",
          name: "Library Atrium & Reading Loft",
          kind: "room",
          dbRoomType: "library",
          capacity: 65,
          defaultOccupants: 12,
          capabilities: ["library_atrium", "reading_room", "elevated_refuge"],
          x0: 2, y0: 2, x1: 36, y1: 17,
        },
        {
          id: "au-f2-cs-303",
          floorId: "au-floor-2",
          roomNumber: "303",
          name: "Advanced Computing Lab",
          kind: "room",
          dbRoomType: "laboratory",
          capacity: 40,
          defaultOccupants: 6,
          capabilities: ["computer_lab", "elevated_refuge"],
          x0: 38, y0: 2, x1: 61, y1: 17,
        },
        {
          id: "au-f2-stair-n",
          floorId: "au-floor-2",
          roomNumber: "STN-2F",
          name: "North Stairwell A (Level 2)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 20,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 2, y0: 19, x1: 7, y1: 24,
        },
        {
          id: "au-f2-corridor",
          floorId: "au-floor-2",
          roomNumber: "C20",
          name: "Upper Level 2 Corridor",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 35,
          defaultOccupants: 2,
          capabilities: ["elevated_refuge"],
          x0: 9, y0: 19, x1: 54, y1: 24,
        },
        {
          id: "au-f2-stair-e",
          floorId: "au-floor-2",
          roomNumber: "STE-2F",
          name: "South-East Stairwell B (Level 2)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 20,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 56, y0: 19, x1: 61, y1: 24,
        },
        {
          id: "au-f2-hall-204",
          floorId: "au-floor-2",
          roomNumber: "204",
          name: "Academic Block Hall 204",
          kind: "room",
          dbRoomType: "classroom",
          capacity: 55,
          defaultOccupants: 8,
          capabilities: ["classroom", "elevated_refuge"],
          x0: 2, y0: 26, x1: 61, y1: 41,
        },
      ],
      doors: [
        { id: "au-f2-d-lib", floorId: "au-floor-2", roomIdA: "au-f2-library", roomIdB: "au-f2-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(18, 18, 23, 18) },
        { id: "au-f2-d-cs", floorId: "au-floor-2", roomIdA: "au-f2-cs-303", roomIdB: "au-f2-corridor", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(46, 18, 51, 18) },
        { id: "au-f2-d-stn", floorId: "au-floor-2", roomIdA: "au-f2-stair-n", roomIdB: "au-f2-corridor", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(8, 19, 8, 24) },
        { id: "au-f2-d-ste", floorId: "au-floor-2", roomIdA: "au-f2-corridor", roomIdB: "au-f2-stair-e", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(55, 19, 55, 24) },
        { id: "au-f2-d-h204", floorId: "au-floor-2", roomIdA: "au-f2-corridor", roomIdB: "au-f2-hall-204", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(28, 25, 33, 25) },
      ],
    },
  ],
};

/**
 * Northbridge University of Technology — Innovation Campus (Demonstration University B)
 * Asymmetric Vertical-Shaft + East/West Dual Wing Architecture: 72x48 cells (18.0m x 12.0m).
 * Genuinely different room coordinates, capacities, door widths, stair shaft placement
 * (x 2..7 & x 33..38), exit directions (West Quad + South Innovation Gate), and routes.
 */
export const NORTHBRIDGE_UNIVERSITY_BLUEPRINT: UniversityBlueprint = {
  id: "northbridge-tech",
  institutionId: "b0000000-0000-0000-0000-000000000002",
  institutionName: "Northbridge University of Technology",
  campusName: "Innovation Campus, Northbridge",
  buildingName: "Applied Sciences & Engineering Complex",
  buildingCode: "NT-SCI-B",
  isDemonstration: true,
  disclaimer:
    "Demonstration topology for educational emergency preparedness training only; not a certified life-safety engineering model.",
  stairShafts: [
    { id: "nt-stair-west", name: "West Innovation Fire Stair", x0: 2, y0: 21, x1: 7, y1: 26, widthM: 1.5 },
    { id: "nt-stair-central", name: "Central Atrium Enclosed Stair", x0: 33, y0: 21, x1: 38, y1: 26, widthM: 1.5 },
  ],
  assemblyPoints: [
    { id: "west-quad-plaza", name: "West Quad Safe Plaza", role: "muster", nearExitId: "nt-exit-west" },
    { id: "track-field", name: "Northbridge Oval Track Field", role: "muster", nearExitId: "nt-exit-west" },
    { id: "library-west-court", name: "South Science Green Courtyard", role: "muster", nearExitId: "nt-exit-south" },
    { id: "hazmat-upwind-lawn", name: "HazMat Upwind Research Lawn", role: "triage", nearExitId: "nt-exit-west" },
    { id: "gate-2-staging", name: "South Innovation Gate 2 Staging", role: "responder_staging", nearExitId: "nt-exit-south" },
  ],
  floors: [
    {
      floorId: "nt-floor-b1",
      floorNumber: -1,
      name: "Sub-Level Plant & Switchgear Vault",
      elevationM: -3.5,
      ceilingHeightM: 3.5,
      widthCells: 72,
      heightCells: 48,
      rooms: [
        {
          id: "nt-b1-substation",
          floorId: "nt-floor-b1",
          roomNumber: "NT-B01",
          name: "Substation & HV Switchgear Vault",
          kind: "room",
          dbRoomType: "utility",
          capacity: 20,
          defaultOccupants: 5,
          capabilities: ["basement_electrical", "mechanical"],
          x0: 2, y0: 2, x1: 38, y1: 19,
        },
        {
          id: "nt-b1-retention",
          floorId: "nt-floor-b1",
          roomNumber: "NT-B02",
          name: "Culvert & Retention Basin Room",
          kind: "room",
          dbRoomType: "utility",
          capacity: 16,
          defaultOccupants: 3,
          capabilities: ["drainage", "sandbag_zone", "basement_electrical"],
          x0: 40, y0: 2, x1: 69, y1: 19,
        },
        {
          id: "nt-b1-stair-w",
          floorId: "nt-floor-b1",
          roomNumber: "STW-B1",
          name: "West Innovation Fire Stair (B1)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 22,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 2, y0: 21, x1: 7, y1: 26,
        },
        {
          id: "nt-b1-corridor-w",
          floorId: "nt-floor-b1",
          roomNumber: "NCB-W",
          name: "Sub-Level West Gallery",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 25,
          defaultOccupants: 1,
          capabilities: [],
          x0: 9, y0: 21, x1: 31, y1: 26,
        },
        {
          id: "nt-b1-stair-c",
          floorId: "nt-floor-b1",
          roomNumber: "STC-B1",
          name: "Central Atrium Enclosed Stair (B1)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 22,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 33, y0: 21, x1: 38, y1: 26,
        },
        {
          id: "nt-b1-corridor-e",
          floorId: "nt-floor-b1",
          roomNumber: "NCB-E",
          name: "Sub-Level East Tunnel",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 30,
          defaultOccupants: 1,
          capabilities: [],
          x0: 40, y0: 21, x1: 69, y1: 26,
        },
        {
          id: "nt-b1-pump-annex",
          floorId: "nt-floor-b1",
          roomNumber: "NT-B03",
          name: "Chiller & Backup Generator Annex",
          kind: "room",
          dbRoomType: "utility",
          capacity: 18,
          defaultOccupants: 2,
          capabilities: ["mechanical"],
          x0: 2, y0: 28, x1: 69, y1: 45,
        },
      ],
      doors: [
        { id: "nt-b1-d-sub", floorId: "nt-floor-b1", roomIdA: "nt-b1-substation", roomIdB: "nt-b1-corridor-w", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(16, 20, 21, 20) },
        { id: "nt-b1-d-ret", floorId: "nt-floor-b1", roomIdA: "nt-b1-retention", roomIdB: "nt-b1-corridor-e", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(52, 20, 57, 20) },
        { id: "nt-b1-d-stw", floorId: "nt-floor-b1", roomIdA: "nt-b1-stair-w", roomIdB: "nt-b1-corridor-w", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(8, 21, 8, 26) },
        { id: "nt-b1-d-cw", floorId: "nt-floor-b1", roomIdA: "nt-b1-corridor-w", roomIdB: "nt-b1-stair-c", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(32, 21, 32, 26) },
        { id: "nt-b1-d-ce", floorId: "nt-floor-b1", roomIdA: "nt-b1-stair-c", roomIdB: "nt-b1-corridor-e", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(39, 21, 39, 26) },
        { id: "nt-b1-d-gen", floorId: "nt-floor-b1", roomIdA: "nt-b1-corridor-e", roomIdB: "nt-b1-pump-annex", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(46, 27, 51, 27) },
      ],
    },
    {
      floorId: "nt-floor-0",
      floorNumber: 0,
      name: "Ground Quad Level",
      elevationM: 0,
      ceilingHeightM: 3.5,
      widthCells: 72,
      heightCells: 48,
      rooms: [
        {
          id: "nt-g-chem-lab",
          floorId: "nt-floor-0",
          roomNumber: "NL-01",
          name: "Materials & Chemical Lab L1",
          kind: "room",
          dbRoomType: "laboratory",
          capacity: 28,
          defaultOccupants: 7,
          capabilities: ["chemistry_lab", "eyewash", "fume_hood", "vapor_source"],
          x0: 2, y0: 2, x1: 24, y1: 19,
        },
        {
          id: "nt-g-lecture-102",
          floorId: "nt-floor-0",
          roomNumber: "LT-102",
          name: "Lecture Theatre 102",
          kind: "room",
          dbRoomType: "classroom",
          capacity: 70,
          defaultOccupants: 12,
          capabilities: ["classroom"],
          x0: 26, y0: 2, x1: 49, y1: 19,
        },
        {
          id: "nt-g-command",
          floorId: "nt-floor-0",
          roomNumber: "CMD-01",
          name: "Campus Command & Triage Post",
          kind: "room",
          dbRoomType: "office",
          capacity: 14,
          defaultOccupants: 3,
          capabilities: ["dispatch_desk", "health_centre"],
          x0: 51, y0: 2, x1: 69, y1: 19,
        },
        {
          id: "nt-g-stair-w",
          floorId: "nt-floor-0",
          roomNumber: "STW-G",
          name: "West Innovation Fire Stair (Ground)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 22,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 2, y0: 21, x1: 7, y1: 26,
        },
        {
          id: "nt-g-corridor-w",
          floorId: "nt-floor-0",
          roomNumber: "NCG-W",
          name: "West Quad Access Concourse",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 30,
          defaultOccupants: 2,
          capabilities: [],
          x0: 9, y0: 21, x1: 31, y1: 26,
        },
        {
          id: "nt-g-stair-c",
          floorId: "nt-floor-0",
          roomNumber: "STC-G",
          name: "Central Atrium Enclosed Stair (Ground)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 22,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 33, y0: 21, x1: 38, y1: 26,
        },
        {
          id: "nt-g-corridor-e",
          floorId: "nt-floor-0",
          roomNumber: "NCG-E",
          name: "East Engineering Promenade",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 35,
          defaultOccupants: 2,
          capabilities: [],
          x0: 40, y0: 21, x1: 69, y1: 26,
        },
        {
          id: "nt-g-bunker-core",
          floorId: "nt-floor-0",
          roomNumber: "SHL-B1",
          name: "Bunker Auditorium Core Shelter",
          kind: "room",
          dbRoomType: "auditorium",
          capacity: 90,
          defaultOccupants: 9,
          capabilities: ["cyclone_shelter", "windowless_core"],
          x0: 2, y0: 28, x1: 38, y1: 45,
        },
        {
          id: "nt-g-curtain-lobby",
          floorId: "nt-floor-0",
          roomNumber: "AT-GL",
          name: "South Glass Curtain Atrium Lobby",
          kind: "room",
          dbRoomType: "other",
          capacity: 36,
          defaultOccupants: 6,
          capabilities: ["perimeter_glass", "exit_lobby"],
          x0: 40, y0: 28, x1: 69, y1: 45,
        },
      ],
      doors: [
        { id: "nt-g-d-chem", floorId: "nt-floor-0", roomIdA: "nt-g-chem-lab", roomIdB: "nt-g-corridor-w", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(14, 20, 19, 20) },
        { id: "nt-g-d-lt", floorId: "nt-floor-0", roomIdA: "nt-g-lecture-102", roomIdB: "nt-g-corridor-e", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(41, 20, 46, 20) },
        { id: "nt-g-d-cmd", floorId: "nt-floor-0", roomIdA: "nt-g-command", roomIdB: "nt-g-corridor-e", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(58, 20, 63, 20) },
        { id: "nt-g-d-stw", floorId: "nt-floor-0", roomIdA: "nt-g-stair-w", roomIdB: "nt-g-corridor-w", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(8, 21, 8, 26) },
        { id: "nt-g-d-cw", floorId: "nt-floor-0", roomIdA: "nt-g-corridor-w", roomIdB: "nt-g-stair-c", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(32, 21, 32, 26) },
        { id: "nt-g-d-ce", floorId: "nt-floor-0", roomIdA: "nt-g-stair-c", roomIdB: "nt-g-corridor-e", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(39, 21, 39, 26) },
        { id: "nt-g-d-bunk", floorId: "nt-floor-0", roomIdA: "nt-g-corridor-w", roomIdB: "nt-g-bunker-core", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(16, 27, 21, 27) },
        { id: "nt-g-d-gl", floorId: "nt-floor-0", roomIdA: "nt-g-corridor-e", roomIdB: "nt-g-curtain-lobby", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(48, 27, 53, 27) },
        { id: "nt-g-w-gl", floorId: "nt-floor-0", roomIdA: "nt-g-curtain-lobby", roomIdB: "OUTSIDE", isWindow: true, isExit: false, isAccessible: false, open: true, cells: createCellLine(58, 46, 63, 46) },
        { id: "nt-exit-west", floorId: "nt-floor-0", roomIdA: "nt-g-chem-lab", roomIdB: "OUTSIDE", isWindow: false, isExit: true, isAccessible: true, open: true, cells: createCellLine(1, 8, 1, 13) },
        { id: "nt-exit-south", floorId: "nt-floor-0", roomIdA: "nt-g-curtain-lobby", roomIdB: "OUTSIDE", isWindow: false, isExit: true, isAccessible: true, open: true, cells: createCellLine(46, 46, 51, 46) },
      ],
    },
    {
      floorId: "nt-floor-1",
      floorNumber: 1,
      name: "Level 1 · Innovation Loft & Robotics Wing",
      elevationM: 3.5,
      ceilingHeightM: 3.5,
      widthCells: 72,
      heightCells: 48,
      rooms: [
        {
          id: "nt-f1-library",
          floorId: "nt-floor-1",
          roomNumber: "LIB-L1",
          name: "Commons Open Library Loft",
          kind: "room",
          dbRoomType: "library",
          capacity: 85,
          defaultOccupants: 14,
          capabilities: ["library_atrium", "reading_room", "elevated_refuge"],
          x0: 2, y0: 2, x1: 38, y1: 19,
        },
        {
          id: "nt-f1-robotics",
          floorId: "nt-floor-1",
          roomNumber: "ROB-104",
          name: "Robotics & Mechatronics Lab",
          kind: "room",
          dbRoomType: "laboratory",
          capacity: 32,
          defaultOccupants: 6,
          capabilities: ["robotics_lab", "elevated_refuge"],
          x0: 40, y0: 2, x1: 69, y1: 19,
        },
        {
          id: "nt-f1-stair-w",
          floorId: "nt-floor-1",
          roomNumber: "STW-L1",
          name: "West Innovation Fire Stair (Level 1)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 22,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 2, y0: 21, x1: 7, y1: 26,
        },
        {
          id: "nt-f1-corridor-w",
          floorId: "nt-floor-1",
          roomNumber: "NC1-W",
          name: "Level 1 West Mezzanine",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 28,
          defaultOccupants: 2,
          capabilities: ["elevated_refuge"],
          x0: 9, y0: 21, x1: 31, y1: 26,
        },
        {
          id: "nt-f1-stair-c",
          floorId: "nt-floor-1",
          roomNumber: "STC-L1",
          name: "Central Atrium Enclosed Stair (Level 1)",
          kind: "stair",
          dbRoomType: "other",
          capacity: 22,
          defaultOccupants: 0,
          capabilities: ["stair_shaft"],
          x0: 33, y0: 21, x1: 38, y1: 26,
        },
        {
          id: "nt-f1-corridor-e",
          floorId: "nt-floor-1",
          roomNumber: "NC1-E",
          name: "Level 1 East Skybridge",
          kind: "corridor",
          dbRoomType: "other",
          capacity: 30,
          defaultOccupants: 2,
          capabilities: ["elevated_refuge"],
          x0: 40, y0: 21, x1: 69, y1: 26,
        },
        {
          id: "nt-f1-seminar",
          floorId: "nt-floor-1",
          roomNumber: "SEM-208",
          name: "Seminar Suite 208",
          kind: "room",
          dbRoomType: "classroom",
          capacity: 40,
          defaultOccupants: 6,
          capabilities: ["classroom", "elevated_refuge"],
          x0: 2, y0: 28, x1: 69, y1: 45,
        },
      ],
      doors: [
        { id: "nt-f1-d-lib", floorId: "nt-floor-1", roomIdA: "nt-f1-library", roomIdB: "nt-f1-corridor-w", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(18, 20, 23, 20) },
        { id: "nt-f1-d-rob", floorId: "nt-floor-1", roomIdA: "nt-f1-robotics", roomIdB: "nt-f1-corridor-e", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(52, 20, 57, 20) },
        { id: "nt-f1-d-stw", floorId: "nt-floor-1", roomIdA: "nt-f1-stair-w", roomIdB: "nt-f1-corridor-w", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(8, 21, 8, 26) },
        { id: "nt-f1-d-cw", floorId: "nt-floor-1", roomIdA: "nt-f1-corridor-w", roomIdB: "nt-f1-stair-c", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(32, 21, 32, 26) },
        { id: "nt-f1-d-ce", floorId: "nt-floor-1", roomIdA: "nt-f1-stair-c", roomIdB: "nt-f1-corridor-e", isWindow: false, isExit: false, isAccessible: false, open: true, cells: createCellLine(39, 21, 39, 26) },
        { id: "nt-f1-d-sem", floorId: "nt-floor-1", roomIdA: "nt-f1-corridor-w", roomIdB: "nt-f1-seminar", isWindow: false, isExit: false, isAccessible: true, open: true, cells: createCellLine(20, 27, 25, 27) },
      ],
    },
  ],
};

export const UNIVERSITY_BLUEPRINTS: Readonly<Record<DemoUniversityId, UniversityBlueprint>> = {
  "acharya-university": ACHARYA_UNIVERSITY_BLUEPRINT,
  "northbridge-tech": NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
};

function applySingleEditToDoors(doors: Door[], edit: Edit): Door[] {
  if (edit.kind === "setDoorOpen") {
    return doors.map((d) => (!d.isWindow && d.id === edit.doorId ? { ...d, open: edit.open } : d));
  }
  if (edit.kind === "setWindowOpen") {
    return doors.map((d) => (d.isWindow && d.id === edit.windowId ? { ...d, open: edit.open } : d));
  }
  return doors;
}

/**
 * Compiles a programmatic UniversityBlueprint into a genuine Egress `BuildingModel`,
 * derives crowd `PlanInput` + fire geometry (`toPlanInput` / `toFireGeometry`), and
 * builds the spatial flow-field `Plan` via `buildPlan`.
 */
export function compileBlueprint(
  blueprint: UniversityBlueprint,
  edits: readonly Edit[] = [],
): CompiledBlueprint {
  const sortedFloors = [...blueprint.floors].sort((a, b) => a.floorNumber - b.floorNumber);
  const warnings: ImportWarning[] = [];

  const floors: FloorSettings[] = sortedFloors.map((f) => ({
    floorId: f.floorId,
    name: f.name,
    elevationM: f.elevationM,
    ceilingHeightM: f.ceilingHeightM,
  }));

  const grids: BuildingModel["grids"] = {};
  const rooms: Room[] = [];
  let doors: Door[] = [];
  const confirmedExits: string[] = [];

  for (const floorSpec of sortedFloors) {
    const w = floorSpec.widthCells;
    const h = floorSpec.heightCells;
    const cellType = new Uint8Array(w * h);
    // Start all interior inside perimeter margin (x 1..w-2, y 1..h-2) as WALL; outside border (x=0|w-1 or y=0|h-1) as FREE.
    cellType.fill(CELL_WALL);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
          cellType[y * w + x] = CELL_FREE;
        }
      }
    }

    for (const r of floorSpec.rooms) {
      const cells: number[] = [];
      const fillCode = r.kind === "stair" ? CELL_STAIR : CELL_FREE;
      for (let y = r.y0; y <= r.y1; y++) {
        for (let x = r.x0; x <= r.x1; x++) {
          const idx = y * w + x;
          cellType[idx] = fillCode;
          cells.push(idx);
        }
      }
      const bboxW = (r.x1 - r.x0 + 1) * CELL_SIZE_M;
      const bboxH = (r.y1 - r.y0 + 1) * CELL_SIZE_M;
      rooms.push({
        id: r.id,
        floorId: floorSpec.floorId,
        name: r.name,
        kind: r.kind,
        cells: Int32Array.from(cells),
        areaM2: cells.length * CELL_SIZE_M * CELL_SIZE_M,
        bboxWidthM: bboxW,
        bboxHeightM: bboxH,
        touchesBorder: false,
      });
    }

    for (const d of floorSpec.doors) {
      const indices = d.cells.map(({ x, y }) => y * w + x);
      for (const idx of indices) {
        if (!d.isWindow) cellType[idx] = CELL_DOOR;
      }
      const widthM = d.widthM ?? Math.max(DOOR_WIDTH_MIN_M, d.cells.length * CELL_SIZE_M);
      doors.push({
        id: d.id,
        floorId: floorSpec.floorId,
        cells: Int32Array.from(indices),
        roomIdA: d.roomIdA,
        roomIdB: d.roomIdB,
        isWindow: d.isWindow,
        isExit: d.isExit,
        open: d.open,
        widthM,
      });
      if (d.isExit && !d.isWindow) {
        confirmedExits.push(d.id);
      }
    }

    for (const edit of edits) {
      if (edit.kind === "paintWall") {
        if (edit.floorId !== floorSpec.floorId) continue;
        for (const pt of edit.cells) {
          if (pt.x >= 0 && pt.x < w && pt.y >= 0 && pt.y < h) {
            cellType[pt.y * w + pt.x] = CELL_WALL;
          }
        }
      } else if (edit.kind === "eraseWall") {
        if (edit.floorId !== floorSpec.floorId) continue;
        for (const pt of edit.cells) {
          if (pt.x >= 0 && pt.x < w && pt.y >= 0 && pt.y < h) {
            cellType[pt.y * w + pt.x] = CELL_FREE;
          }
        }
      }
    }

    grids[floorSpec.floorId] = { widthCells: w, heightCells: h, cellType };
  }

  for (const edit of edits) {
    doors = applySingleEditToDoors(doors, edit);
  }

  const exited = applyExits(doors, confirmedExits);
  doors = exited.doors;
  warnings.push(...exited.warnings);

  // Build continuous adjacent StairLinks bottom-to-top using all building stair shafts
  const stairLinks: StairLink[] = [];
  for (let i = 0; i < sortedFloors.length - 1; i++) {
    const lo = sortedFloors[i];
    const up = sortedFloors[i + 1];
    if (!lo || !up) continue;
    const footprint: number[] = [];
    let minWidthM = Infinity;
    for (const shaft of blueprint.stairShafts) {
      minWidthM = Math.min(minWidthM, shaft.widthM);
      for (let y = shaft.y0; y <= shaft.y1; y++) {
        for (let x = shaft.x0; x <= shaft.x1; x++) {
          footprint.push(y * lo.widthCells + x);
        }
      }
    }
    stairLinks.push({
      id: `${lo.floorId}:${up.floorId}:stair`,
      lowerFloorId: lo.floorId,
      upperFloorId: up.floorId,
      footprint: Int32Array.from(footprint),
      widthM: Number.isFinite(minWidthM) ? minWidthM : 1.5,
    });
  }

  const model: BuildingModel = {
    floors,
    floorSources: sortedFloors.map((f) => ({
      floorId: f.floorId,
      fileName: `${blueprint.buildingCode}-${f.floorId}`,
    })),
    layerMaps: {},
    grids,
    rooms,
    doors,
    stairLinks,
    edits: [...edits],
  };

  const planRes = toPlanInput(model);
  const fireRes = toFireGeometry(model);
  warnings.push(...planRes.warnings, ...fireRes.warnings);

  const planResult = buildPlan(planRes.planInput);

  return {
    blueprint,
    model,
    planInput: planRes.planInput,
    fireGeometry: { compartments: fireRes.compartments, vents: fireRes.vents },
    planResult,
    warnings,
  };
}

/** Room centre coordinate in metres from `(x0..x1, y0..y1)`. */
export function rectRoomCentreM(room: RectRoomSpec): { xM: number; yM: number } {
  return {
    xM: ((room.x0 + room.x1 + 1) / 2) * CELL_SIZE_M,
    yM: ((room.y0 + room.y1 + 1) / 2) * CELL_SIZE_M,
  };
}

/**
 * Generates deterministic occupant starting coordinates (`AgentInput[]`) distributed evenly inside
 * each specified room, validated strictly against `fitsAgent` cells (`plan.floors[].fitsAgent === 1`).
 */
export function buildOccupantsForBlueprint(
  compiled: CompiledBlueprint,
  occupancyByRoomId?: Readonly<Record<string, number>>,
): AgentInput[] {
  const plan = compiled.planResult.plan;
  if (!plan) return [];
  const agents: AgentInput[] = [];

  for (const floorSpec of compiled.blueprint.floors) {
    const planFloor = plan.floors.find((f) => f.id === floorSpec.floorId);
    if (!planFloor) continue;
    const w = planFloor.widthCells;

    for (const roomSpec of floorSpec.rooms) {
      const requested = occupancyByRoomId
        ? (occupancyByRoomId[roomSpec.id] ?? 0)
        : roomSpec.defaultOccupants;
      if (requested <= 0) continue;

      const compIndex = plan.compartmentIds.indexOf(roomSpec.id);
      if (compIndex < 0) continue;

      const validCells: number[] = [];
      for (let c = 0; c < planFloor.cellType.length; c++) {
        if (
          planFloor.compartment[c] === compIndex &&
          planFloor.cellType[c] === CELL_FREE &&
          planFloor.fitsAgent[c] === 1
        ) {
          validCells.push(c);
        }
      }
      if (validCells.length === 0) continue;

      const count = Math.min(requested, roomSpec.capacity, validCells.length);
      for (let j = 0; j < count; j++) {
        const cell = validCells[Math.floor(((j + 0.5) * validCells.length) / count)]!;
        const xM = ((cell % w) + 0.5) * CELL_SIZE_M;
        const yM = (Math.floor(cell / w) + 0.5) * CELL_SIZE_M;
        agents.push({
          id: `${roomSpec.id}:occ-${j + 1}`,
          type: j === 0 ? "staff" : "visitor",
          floorId: floorSpec.floorId,
          xM,
          yM,
        });
      }
    }
  }
  return agents;
}

/**
 * Builds an ambient (no-combustion, zero-smoke, ambient temperature) `FireResult` compatible
 * with `runCrowd`. Used strictly for non-fire scenarios (earthquake, flood, cyclone, general
 * dispatch) so they use real Egress building movement without artificial fire/smoke hazards.
 */
function buildAmbientCompartmentSeries(c: Compartment, steps: number) {
  const fillSeries = (val: number): Float64Array => new Float64Array(steps).fill(val);
  const ambientLayer = () => ({
    o2: fillSeries(AMBIENT_SPECIES.o2),
    co2: fillSeries(AMBIENT_SPECIES.co2),
    co: fillSeries(AMBIENT_SPECIES.co),
    h2o: fillSeries(AMBIENT_SPECIES.h2o),
    soot: fillSeries(AMBIENT_SPECIES.soot),
    opticalDensityPerM: fillSeries(0),
    visibilityM: fillSeries(100),
  });
  return {
    id: c.id,
    upperTempK: fillSeries(DEFAULT_AMBIENT_TEMP_K),
    lowerTempK: fillSeries(DEFAULT_AMBIENT_TEMP_K),
    interfaceHeightM: fillSeries(c.heightM),
    pressurePa: fillSeries(DEFAULT_AMBIENT_PRESSURE_PA),
    upperVolumeM3: fillSeries(0.01),
    upper: ambientLayer(),
    lower: ambientLayer(),
    burnedHrrW: [],
    doorJetHrrW: fillSeries(0),
  };
}

export function createAmbientFireResult(
  compartments: readonly Compartment[],
  durationS: number,
  sampleIntervalS = 2,
): FireResult {
  const steps = Math.max(2, Math.floor(durationS / sampleIntervalS) + 1);
  const timesS = new Float64Array(steps);
  for (let i = 0; i < steps; i++) timesS[i] = Math.min(durationS, i * sampleIntervalS);

  return {
    status: "ok",
    warnings: [],
    flags: [],
    stats: emptyStats(),
    timesS,
    outsideDoorJetHrrW: new Float64Array(steps),
    compartments: compartments.map((c) => buildAmbientCompartmentSeries(c, steps)),
    vents: [],
  };
}

/** Executes Egress crowd + optional real two-zone CFAST fire simulation + trajectory recorder. */
export function runUniversityEgress(params: {
  compiled: CompiledBlueprint;
  agents: AgentInput[];
  durationS: number;
  seed?: number;
  alarmTimeS?: number;
  fireConfig?: {
    compartmentId: string;
    floorId: string;
    growth?: "slow" | "medium" | "fast";
    peakKW?: number;
    xM?: number;
    yM?: number;
    /** Default 'affected_floor' simulates fire-floor compartments (~10x faster); 'full_building' couples all stacked shafts. */
    scope?: "affected_floor" | "full_building";
  };
}): {
  fireResult: FireResult;
  crowdResult: CrowdResult;
  trajectory: Trajectory;
  fireWarnings: readonly ImportWarning[] | ReturnType<typeof validateScenario>;
} {
  const { compiled, agents, durationS, seed = 1, alarmTimeS = 5, fireConfig } = params;
  const plan = compiled.planResult.plan;
  if (!plan) {
    throw new Error(
      `Plan failed to build: ${compiled.planResult.warnings.map((w) => w.message).join("; ")}`,
    );
  }

  let fireResult: FireResult;
  let fireWarnings: ReturnType<typeof validateScenario> = [];

  if (fireConfig) {
    const scope = fireConfig.scope ?? "affected_floor";
    const floorRoomIds = new Set(
      compiled.model.rooms.filter((r) => r.floorId === fireConfig.floorId).map((r) => r.id),
    );
    const activeCompartments = (
      scope === "full_building"
        ? compiled.fireGeometry.compartments
        : compiled.fireGeometry.compartments.filter((c) => floorRoomIds.has(c.id))
    ).map((c) => ({ ...c }));
    const activeIds = new Set(activeCompartments.map((c) => c.id));
    const activeVents =
      scope === "full_building"
        ? [...compiled.fireGeometry.vents]
        : compiled.fireGeometry.vents.filter((v) => {
            if (v.kind === "wall") {
              return (
                (v.from === "OUTSIDE" || activeIds.has(v.from)) &&
                (v.to === "OUTSIDE" || activeIds.has(v.to))
              );
            }
            if (v.kind === "ceilingFloor") {
              return (
                (v.lower === "OUTSIDE" || activeIds.has(v.lower)) &&
                (v.upper === "OUTSIDE" || activeIds.has(v.upper))
              );
            }
            return activeIds.has(v.compartmentId);
          });

    // Ensure upper/basement floor isolates in affected_floor scope include realistic CFAST
    // stairwell pressure relief to OUTSIDE so hermetic compartments do not stall BDF steps.
    const hasOutsideVent = activeVents.some(
      (v) =>
        (v.kind === "wall" && (v.from === "OUTSIDE" || v.to === "OUTSIDE")) ||
        (v.kind === "ceilingFloor" && (v.lower === "OUTSIDE" || v.upper === "OUTSIDE")),
    );
    if (!hasOutsideVent) {
      for (const ac of activeCompartments) {
        ac.leakage = { wallAreaRatio: 0.0008, floorAreaRatio: 0.0002 };
      }
      const stairComp = activeCompartments.find((c) => c.isStair);
      if (stairComp) {
        activeVents.push({
          kind: "ceilingFloor",
          id: `${fireConfig.floorId}:shaft-relief:vent`,
          lower: stairComp.id,
          upper: "OUTSIDE",
          areaM2: Math.min(1.5, stairComp.widthM * stairComp.depthM),
          shape: "square",
          open: 1,
        });
      }
    }

    const comp = activeCompartments.find((c) => c.id === fireConfig.compartmentId);
    if (!comp) {
      throw new Error(`Fire compartment '${fireConfig.compartmentId}' not found in blueprint`);
    }
    const fireDurationS = Math.min(durationS, 50);
    const rawFire = buildFire(
      { kind: "tSquared", growth: fireConfig.growth ?? "medium", peakKW: fireConfig.peakKW ?? 450 },
      comp.id,
      comp.widthM / 2,
      comp.depthM / 2,
      fireDurationS,
    );
    // Condense intermediate 10s piecewise kinks down to start -> midpoint -> peak/end so BDF1 does not cold-restart every 10s
    const condensedTable =
      rawFire.table.length > 3
        ? [
            rawFire.table[0]!,
            rawFire.table[Math.floor(rawFire.table.length / 2)]!,
            rawFire.table[rawFire.table.length - 1]!,
          ]
        : rawFire.table;
    const fire = { ...rawFire, table: condensedTable };
    const scenario: FireScenario = {
      schemaVersion: 1,
      title: `${compiled.blueprint.institutionName} — ${compiled.blueprint.buildingName}`,
      durationS: fireDurationS,
      printIntervalS: 10,
      seed,
      ambient: {
        interiorTempK: DEFAULT_AMBIENT_TEMP_K,
        exteriorTempK: DEFAULT_AMBIENT_TEMP_K,
        pressurePa: DEFAULT_AMBIENT_PRESSURE_PA,
        species: { ...AMBIENT_SPECIES },
      },
      compartments: activeCompartments,
      vents: activeVents,
      fires: [fire],
    };
    fireWarnings = validateScenario(scenario);
    if (fireWarnings.some((w) => w.severity === "error")) {
      throw new Error(
        `Invalid fire scenario: ${fireWarnings.map((w) => w.message).join("; ")}`,
      );
    }
    const solvedFire = runFire(scenario);
    if (scope === "affected_floor" && solvedFire.status === "ok" && solvedFire.timesS.length > 0) {
      const steps = solvedFire.timesS.length;
      const mergedCompartments = compiled.fireGeometry.compartments.map(
        (c) =>
          solvedFire.compartments.find((sc) => sc.id === c.id) ??
          buildAmbientCompartmentSeries(c, steps),
      );
      fireResult = { ...solvedFire, compartments: mergedCompartments };
    } else {
      fireResult = solvedFire;
    }
  } else {
    fireResult = createAmbientFireResult(compiled.fireGeometry.compartments, durationS);
  }

  const crowdInput: CrowdInput = {
    schemaVersion: 1,
    durationS,
    seed,
    plan,
    agents,
    alarmTimeS,
    ...(fireConfig
      ? {
          fireSites: [
            {
              floorId: fireConfig.floorId,
              xM: fireConfig.xM ?? 2,
              yM: fireConfig.yM ?? 2,
            },
          ],
        }
      : {}),
  };

  const recorder = createRecorder(
    agents.map((a) => a.id),
    durationS,
    FRAME_INTERVAL_S,
  );
  const crowdResult = runCrowd(crowdInput, fireResult, { onStep: recorder.onStep });
  const trajectory = recorder.finish();

  return { fireResult, crowdResult, trajectory, fireWarnings };
}

/**
 * Inspects Dijkstra shortest-path distance (m) from a starting room centre on any floor
 * to the nearest reachable exit via `Plan.baseFields` (or refreshed `FieldManager`).
 */
export function measureRoomExitDistanceM(
  compiled: CompiledBlueprint,
  floorId: string,
  roomId: string,
): { exitId: string; costSecondsApprox: number } | null {
  const plan = compiled.planResult.plan;
  if (!plan) return null;
  const floorIdx = plan.floors.findIndex((f) => f.id === floorId);
  if (floorIdx < 0) return null;
  const floor = plan.floors[floorIdx];
  const offset = plan.nodeOffset[floorIdx];
  if (!floor || offset === undefined) return null;

  const compIdx = plan.compartmentIds.indexOf(roomId);
  if (compIdx < 0) return null;

  const fm = new FieldManager(plan);
  const needed = new Uint8Array(plan.exits.length).fill(1);
  const cls = new Uint8Array(plan.compartmentIds.length);
  const mult = new Float64Array(plan.compartmentIds.length).fill(1);
  fm.update(0, cls, mult, needed, true);

  let sampleCell = -1;
  for (let c = 0; c < floor.cellType.length; c++) {
    if (floor.compartment[c] === compIdx && floor.cellType[c] === CELL_FREE && floor.fitsAgent[c] === 1) {
      sampleCell = c;
      break;
    }
  }
  if (sampleCell < 0) return null;
  const node = offset + sampleCell;

  let best: { exitId: string; costSecondsApprox: number } | null = null;
  for (let e = 0; e < plan.exits.length; e++) {
    const field = fm.fields[e];
    const spec = plan.exits[e];
    if (!field || !spec) continue;
    const cost = field.cost[node];
    if (cost === undefined || !Number.isFinite(cost)) continue;
    if (!best || cost < best.costSecondsApprox) {
      best = { exitId: spec.id, costSecondsApprox: cost };
    }
  }
  return best;
}

/** Looks up rooms in a blueprint carrying a given semantic capability tag. */
export function findRoomsByCapability(
  blueprint: UniversityBlueprint,
  capability: SemanticCapability,
): RectRoomSpec[] {
  const out: RectRoomSpec[] = [];
  for (const floor of blueprint.floors) {
    for (const room of floor.rooms) {
      if (room.capabilities.includes(capability)) out.push(room);
    }
  }
  return out;
}

/**
 * Versioned serializer for `building_floors.floor_plan_svg_data` (`TEXT`).
 * Stores validated `readySphereEgress` JSON v1 while allowing an optional legacy SVG string.
 */
export function serializeFloorPlanPayload(
  floor: FloorBlueprintSpec,
  stairShaftIds: readonly string[],
  legacySvg?: string,
): string {
  const payload: FloorPlanSvgDataV1 = {
    readySphereEgress: {
      schemaVersion: FLOOR_PLAN_PAYLOAD_VERSION,
      floorId: floor.floorId,
      floorNumber: floor.floorNumber,
      widthCells: floor.widthCells,
      heightCells: floor.heightCells,
      ceilingHeightM: floor.ceilingHeightM,
      rooms: floor.rooms,
      doors: floor.doors,
      stairShaftIds,
      ...(legacySvg ? { legacySvg } : {}),
    },
  };
  return JSON.stringify(payload);
}

/**
 * Backward-compatible deserializer for `building_floors.floor_plan_svg_data`.
 * Never throws; distinguishes empty rows, raw `<svg>` strings, valid v1 JSON, and invalid inputs.
 */
export function parseFloorPlanSvgData(raw: string | null | undefined): ParsedFloorPlanData {
  if (raw === null || raw === undefined) return { kind: "empty" };
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { kind: "empty" };
  if (trimmed.startsWith("<")) return { kind: "legacy_svg", svg: raw };

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { kind: "invalid", reason: "Root payload must be a JSON object." };
    }
    const envelope = (parsed as Record<string, unknown>)["readySphereEgress"];
    if (typeof envelope !== "object" || envelope === null || Array.isArray(envelope)) {
      return { kind: "invalid", reason: "Missing 'readySphereEgress' object envelope." };
    }
    const rec = envelope as Record<string, unknown>;
    if (rec["schemaVersion"] !== FLOOR_PLAN_PAYLOAD_VERSION) {
      return {
        kind: "invalid",
        reason: `Unsupported floor_plan_svg_data schemaVersion: ${String(rec["schemaVersion"])}.`,
      };
    }
    if (
      typeof rec["floorId"] !== "string" ||
      typeof rec["floorNumber"] !== "number" ||
      !Number.isInteger(rec["floorNumber"]) ||
      typeof rec["widthCells"] !== "number" ||
      !Number.isInteger(rec["widthCells"]) ||
      rec["widthCells"] <= 0 ||
      typeof rec["heightCells"] !== "number" ||
      !Number.isInteger(rec["heightCells"]) ||
      rec["heightCells"] <= 0 ||
      typeof rec["ceilingHeightM"] !== "number" ||
      !Number.isFinite(rec["ceilingHeightM"]) ||
      rec["ceilingHeightM"] <= 0 ||
      !Array.isArray(rec["rooms"]) ||
      !Array.isArray(rec["doors"]) ||
      !Array.isArray(rec["stairShaftIds"])
    ) {
      return { kind: "invalid", reason: "Incomplete or invalid v1 floor plan fields." };
    }
    if (rec["legacySvg"] !== undefined && typeof rec["legacySvg"] !== "string") {
      return { kind: "invalid", reason: "legacySvg must be a string when present." };
    }
    // Validate each room and door basic geometry safely
    for (const r of rec["rooms"] as unknown[]) {
      if (typeof r !== "object" || r === null) return { kind: "invalid", reason: "Invalid room entry." };
      const rr = r as Record<string, unknown>;
      if (
        typeof rr["id"] !== "string" ||
        typeof rr["x0"] !== "number" ||
        typeof rr["y0"] !== "number" ||
        typeof rr["x1"] !== "number" ||
        typeof rr["y1"] !== "number" ||
        typeof rr["capacity"] !== "number"
      ) {
        return { kind: "invalid", reason: "Room entry missing id, bounds, or capacity." };
      }
    }
    for (const d of rec["doors"] as unknown[]) {
      if (typeof d !== "object" || d === null) return { kind: "invalid", reason: "Invalid door entry." };
      const dd = d as Record<string, unknown>;
      if (
        typeof dd["id"] !== "string" ||
        typeof dd["roomIdA"] !== "string" ||
        typeof dd["roomIdB"] !== "string" ||
        !Array.isArray(dd["cells"])
      ) {
        return { kind: "invalid", reason: "Door entry missing id, rooms, or cells." };
      }
    }

    return {
      kind: "egress_v1",
      payload: envelope as FloorPlanSvgDataV1["readySphereEgress"],
    };
  } catch (err) {
    return {
      kind: "invalid",
      reason: err instanceof Error ? err.message : "Malformed JSON payload.",
    };
  }
}


