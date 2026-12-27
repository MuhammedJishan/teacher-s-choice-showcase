/**
 * ReadySphere — Procedural 3D Multi-Floor Building & Campus Scene Compiler
 *
 * Converts any `UniversityBlueprint` (Acharya, Northbridge, or Supabase tenant buildings)
 * plus a `ScenarioEgressBinding` and live `Edit[]` toggles directly into 3D floor slabs,
 * carved perimeter/partition walls, stair flights, directional signage, an exterior muster
 * plaza with an evacuation bus (inspired by Rossolov et al. 2026, Safety Science 198, 107140),
 * and scenario-specific interactive 3D task stations + circle-AABB colliders.
 *
 * Educational preparedness visualization only; not a certified safety engineering model.
 */

import { CELL_SIZE_M } from "../core/people/constants";
import { CELL_WALL } from "../core/people/types";
import type { Edit } from "../core/plan/types";
import type { ScenarioEgressBinding } from "../scenario-bindings";
import {
  compileBlueprint,
  type DoorSpec,
  type FloorBlueprintSpec,
  type RectRoomSpec,
  type StairShaftSpec,
  type UniversityBlueprint,
} from "../university-blueprints";

export interface Box3D {
  xM: number;
  yM: number;
  zM: number;
  widthM: number;
  heightM: number;
  depthM: number;
}

export interface WallSegment3D extends Box3D {
  floorId: string;
  isClosedDoor?: boolean | undefined;
  doorId?: string | undefined;
}

export interface ColliderRect2D {
  floorId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  source: "wall" | "closed_door";
  doorId?: string | undefined;
}

export interface RoomZone3D {
  id: string;
  floorId: string;
  floorNumber: number;
  name: string;
  kind: RectRoomSpec["kind"];
  elevationM: number;
  ceilingHeightM: number;
  minXM: number;
  maxXM: number;
  minZM: number;
  maxZM: number;
  centerXM: number;
  centerZM: number;
}

export interface DoorPortal3D {
  id: string;
  floorId: string;
  floorNumber: number;
  elevationM: number;
  isExit: boolean;
  isWindow: boolean;
  isAccessible: boolean;
  open: boolean;
  roomIdA: string;
  roomIdB: string;
  centerXM: number;
  centerZM: number;
  widthM: number;
  depthM: number;
  normalAxis: "x" | "z";
}

export interface StairFlight3D {
  shaftId: string;
  name: string;
  fromFloorId: string;
  toFloorId: string;
  fromElevationM: number;
  toElevationM: number;
  minXM: number;
  maxXM: number;
  minZM: number;
  maxZM: number;
  centerXM: number;
  centerZM: number;
}

export interface FloorGeometry3D {
  floorId: string;
  floorNumber: number;
  name: string;
  elevationM: number;
  ceilingHeightM: number;
  widthM: number;
  depthM: number;
  walls: readonly WallSegment3D[];
  colliders: readonly ColliderRect2D[];
  rooms: readonly RoomZone3D[];
  doors: readonly DoorPortal3D[];
}

export interface InteractiveProp3D {
  id: string;
  objectId: string;
  label: string;
  actionVerb: string;
  floorId: string;
  xM: number;
  yM: number;
  zM: number;
  colorHex: number;
  category:
    | "valve"
    | "door_seal"
    | "alarm"
    | "extinguisher"
    | "breaker"
    | "eyewash"
    | "shelter"
    | "muster"
    | "barrier"
    | "dispatch";
}

export interface MusterSite3D {
  id: string;
  name: string;
  xM: number;
  yM: number;
  zM: number;
  busX: number;
  busZ: number;
  busYawRad: number;
  nearExitCenterXM: number;
  nearExitCenterZM: number;
}

export interface CompiledScene3D {
  blueprintId: string;
  buildingWidthM: number;
  buildingDepthM: number;
  plazaBounds: { minXM: number; maxXM: number; minZM: number; maxZM: number };
  floors: readonly FloorGeometry3D[];
  stairFlights: readonly StairFlight3D[];
  musterSite: MusterSite3D;
  spawnPose: {
    floorId: string;
    xM: number;
    yM: number;
    zM: number;
    yawRad: number;
  };
  interactiveProps: readonly InteractiveProp3D[];
}

function resolveDoorOpen(door: DoorSpec, edits: readonly Edit[]): boolean {
  let open = door.open;
  for (const edit of edits) {
    if (edit.kind === "setDoorOpen" && edit.doorId === door.id) {
      open = edit.open;
    } else if (edit.kind === "setWindowOpen" && edit.windowId === door.id) {
      open = edit.open;
    }
  }
  return open;
}

function greedyMergeCellGrid(
  floor: FloorBlueprintSpec,
  solidMask: Uint8Array,
  closedDoorByCell: ReadonlyMap<number, string>,
  wallHeightM: number,
): { walls: WallSegment3D[]; colliders: ColliderRect2D[] } {
  const w = floor.widthCells;
  const h = floor.heightCells;
  const visited = new Uint8Array(w * h);
  const walls: WallSegment3D[] = [];
  const colliders: ColliderRect2D[] = [];

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x;
      if (visited[idx] || solidMask[idx] === 0) continue;

      const doorId = closedDoorByCell.get(idx);
      const isClosedDoor = Boolean(doorId);

      // Expand horizontally while sharing same solid state and closed-door status
      let runW = 1;
      while (x + runW < w) {
        const nextIdx = y * w + (x + runW);
        if (visited[nextIdx] || solidMask[nextIdx] === 0) break;
        if ((closedDoorByCell.get(nextIdx) ?? undefined) !== doorId) break;
        runW += 1;
      }

      // Expand vertically if the entire horizontal span matches
      let runH = 1;
      outer: while (y + runH < h) {
        for (let dx = 0; dx < runW; dx += 1) {
          const checkIdx = (y + runH) * w + (x + dx);
          if (visited[checkIdx] || solidMask[checkIdx] === 0) break outer;
          if ((closedDoorByCell.get(checkIdx) ?? undefined) !== doorId) break outer;
        }
        runH += 1;
      }

      for (let dy = 0; dy < runH; dy += 1) {
        for (let dx = 0; dx < runW; dx += 1) {
          visited[(y + dy) * w + (x + dx)] = 1;
        }
      }

      const widthM = runW * CELL_SIZE_M;
      const depthM = runH * CELL_SIZE_M;
      const minX = x * CELL_SIZE_M;
      const minZ = y * CELL_SIZE_M;

      walls.push({
        floorId: floor.floorId,
        xM: minX + widthM / 2,
        yM: floor.elevationM + wallHeightM / 2,
        zM: minZ + depthM / 2,
        widthM,
        heightM: isClosedDoor ? wallHeightM * 0.88 : wallHeightM,
        depthM,
        ...(doorId !== undefined ? { isClosedDoor: true, doorId } : {}),
      });

      colliders.push({
        floorId: floor.floorId,
        minX,
        maxX: minX + widthM,
        minZ,
        maxZ: minZ + depthM,
        source: isClosedDoor ? "closed_door" : "wall",
        ...(doorId !== undefined ? { doorId } : {}),
      });
    }
  }

  return { walls, colliders };
}

function buildDoorPortal(
  floor: FloorBlueprintSpec,
  door: DoorSpec,
  open: boolean,
): DoorPortal3D {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const c of door.cells) {
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
  }

  const widthCells = Math.max(1, maxX - minX + 1);
  const depthCells = Math.max(1, maxY - minY + 1);
  const widthM = widthCells * CELL_SIZE_M;
  const depthM = depthCells * CELL_SIZE_M;

  return {
    id: door.id,
    floorId: floor.floorId,
    floorNumber: floor.floorNumber,
    elevationM: floor.elevationM,
    isExit: door.isExit,
    isWindow: door.isWindow,
    isAccessible: door.isAccessible,
    open,
    roomIdA: door.roomIdA,
    roomIdB: door.roomIdB,
    centerXM: (minX + maxX + 1) * 0.5 * CELL_SIZE_M,
    centerZM: (minY + maxY + 1) * 0.5 * CELL_SIZE_M,
    widthM,
    depthM,
    normalAxis: widthCells >= depthCells ? "z" : "x",
  };
}

function roomCenter(r: RectRoomSpec): { xM: number; zM: number } {
  return {
    xM: ((r.x0 + r.x1 + 1) / 2) * CELL_SIZE_M,
    zM: ((r.y0 + r.y1 + 1) / 2) * CELL_SIZE_M,
  };
}

function computeMusterSite(
  blueprint: UniversityBlueprint,
  groundFloor: FloorGeometry3D | undefined,
  binding: ScenarioEgressBinding,
): MusterSite3D {
  const groundExits = groundFloor?.doors.filter((d) => d.isExit && !d.isWindow) ?? [];
  const preferredExit =
    groundExits.find((d) => d.id === binding.musterPoint.nearExitId) ??
    groundExits.find((d) => d.open) ??
    groundExits[0];

  const bWidth = groundFloor?.widthM ?? 14;
  const bDepth = groundFloor?.depthM ?? 10;

  if (!preferredExit) {
    return {
      id: binding.musterPoint.id,
      name: binding.musterPoint.name,
      xM: bWidth * 0.5,
      yM: 0,
      zM: bDepth + 7.5,
      busX: bWidth * 0.5 + 3.2,
      busZ: bDepth + 8.5,
      busYawRad: Math.PI / 2,
      nearExitCenterXM: bWidth * 0.5,
      nearExitCenterZM: bDepth,
    };
  }

  // Project 6.5 m outward from the perimeter where the exit sits
  const distLeft = preferredExit.centerXM;
  const distRight = bWidth - preferredExit.centerXM;
  const distTop = preferredExit.centerZM;
  const distBottom = bDepth - preferredExit.centerZM;
  const minEdge = Math.min(distLeft, distRight, distTop, distBottom);

  let outX = preferredExit.centerXM;
  let outZ = preferredExit.centerZM;
  let busYawRad = 0;

  if (minEdge === distBottom) {
    outZ = bDepth + 7.2;
    busYawRad = Math.PI / 2;
  } else if (minEdge === distTop) {
    outZ = -7.2;
    busYawRad = Math.PI / 2;
  } else if (minEdge === distLeft) {
    outX = -7.2;
    busYawRad = 0;
  } else {
    outX = bWidth + 7.2;
    busYawRad = 0;
  }

  const busX = outX + (minEdge === distBottom || minEdge === distTop ? 3.8 : 0);
  const busZ = outZ + (minEdge === distLeft || minEdge === distRight ? 3.8 : 0);

  return {
    id: binding.musterPoint.id,
    name: binding.musterPoint.name,
    xM: outX,
    yM: 0,
    zM: outZ,
    busX,
    busZ,
    busYawRad,
    nearExitCenterXM: preferredExit.centerXM,
    nearExitCenterZM: preferredExit.centerZM,
  };
}

function buildInteractiveProps(
  binding: ScenarioEgressBinding,
  floors: readonly FloorGeometry3D[],
  musterSite: MusterSite3D,
): InteractiveProp3D[] {
  const startRoom = binding.startingRoom;
  const sCenter = roomCenter(startRoom);
  const startElev = binding.startingFloor.elevationM;
  const startFloorGeo = floors.find((f) => f.floorId === binding.startingFloor.floorId);

  const stairDoor =
    startFloorGeo?.doors.find((d) => d.id === binding.primaryStairDoorId) ??
    startFloorGeo?.doors[0];
  const corridor = binding.startingFloor.rooms.find((r) => r.kind === "corridor");
  const corCenter = corridor ? roomCenter(corridor) : { xM: sCenter.xM + 2, zM: sCenter.zM };

  const targetFloor = binding.targetFloor ?? binding.startingFloor;
  const targetRoom = binding.targetRoom;
  const tCenter = targetRoom ? roomCenter(targetRoom) : { xM: sCenter.xM, zM: sCenter.zM };
  const groundFloor = floors.find((f) => f.floorNumber === 0) ?? floors[0];

  const makeProp = (
    objectId: string,
    label: string,
    actionVerb: string,
    floorId: string,
    xM: number,
    yM: number,
    zM: number,
    colorHex: number,
    category: InteractiveProp3D["category"],
  ): InteractiveProp3D => ({
    id: `prop-${binding.scenarioId}-${objectId}`,
    objectId,
    label,
    actionVerb,
    floorId,
    xM,
    yM,
    zM,
    colorHex,
    category,
  });

  switch (binding.scenarioId) {
    case "sim-1":
      return [
        makeProp(
          "classroom_windows_door",
          `${startRoom.name} Windows & Door`,
          "Seal Windows & Door",
          binding.startingFloor.floorId,
          startRoom.x1 * CELL_SIZE_M - 0.8,
          startElev,
          sCenter.zM,
          0xf59e0b,
          "door_seal",
        ),
        makeProp(
          "sports_field_muster",
          `${musterSite.name} Muster Bus`,
          "Complete Roll Call",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-2":
      return [
        makeProp(
          "solvent_burner",
          "Solvent Ignition Burner Valve",
          "Shut Off Gas",
          binding.startingFloor.floorId,
          sCenter.xM - 0.9,
          startElev,
          sCenter.zM - 0.4,
          0xef4444,
          "valve",
        ),
        makeProp(
          "fume_hood",
          "Fume Hood Extraction Switch",
          "Toggle Fume Hood",
          binding.startingFloor.floorId,
          sCenter.xM + 0.9,
          startElev,
          sCenter.zM - 0.6,
          0x38bdf8,
          "valve",
        ),
        makeProp(
          "fire_extinguisher",
          "PASS CO2 Extinguisher",
          "Ready PASS Pin",
          binding.startingFloor.floorId,
          startRoom.x0 * CELL_SIZE_M + 0.7,
          startElev,
          sCenter.zM + 0.5,
          0xdc2626,
          "extinguisher",
        ),
        makeProp(
          "lab_door",
          `${startRoom.name} Fire Door`,
          "Close Fire Door",
          binding.startingFloor.floorId,
          stairDoor ? stairDoor.centerXM : startRoom.x1 * CELL_SIZE_M,
          startElev,
          sCenter.zM,
          0xf97316,
          "door_seal",
        ),
        makeProp(
          "corridor_mcp",
          "Manual Call Point (MCP)",
          "Pull Fire Alarm",
          binding.startingFloor.floorId,
          corCenter.xM,
          startElev,
          corCenter.zM,
          0xef4444,
          "alarm",
        ),
        makeProp(
          "muster_point",
          `${musterSite.name} Assembly Bus`,
          "Check In Cohort",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-3":
    case "sim-4":
      return [
        makeProp(
          binding.scenarioId === "sim-4" ? "node_central_open_stair" : "node_stairwell_a",
          "Smoked Stairwell Entry",
          "Mark Blocked & Reroute",
          binding.startingFloor.floorId,
          stairDoor?.centerXM ?? corCenter.xM,
          startElev,
          stairDoor?.centerZM ?? corCenter.zM,
          0xf59e0b,
          "barrier",
        ),
        makeProp(
          binding.scenarioId === "sim-4" ? "node_east_courtyard" : "node_muster",
          `${musterSite.name} Refuge`,
          "Verify Bypass Muster",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-quake-1":
      return [
        makeProp(
          "student_desk",
          "Reinforced Study Desk",
          "Drop, Cover & Hold",
          binding.startingFloor.floorId,
          sCenter.xM,
          startElev,
          sCenter.zM,
          0x3b82f6,
          "shelter",
        ),
        makeProp(
          "power_isolation",
          "Main Breaker Switchboard",
          "Cut Mains Power",
          binding.startingFloor.floorId,
          startRoom.x0 * CELL_SIZE_M + 0.65,
          startElev,
          sCenter.zM,
          0xeab308,
          "breaker",
        ),
        makeProp(
          "door_wedge",
          "Corridor Exit Door Frame",
          "Wedge Door Open",
          binding.startingFloor.floorId,
          startRoom.x1 * CELL_SIZE_M - 0.5,
          startElev,
          sCenter.zM,
          0x10b981,
          "door_seal",
        ),
        makeProp(
          "evac_field",
          `${musterSite.name} Ground`,
          "Evacuate After Tremors",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-quake-2":
      return [
        makeProp(
          "inspect_facade_perimeter",
          "1.5x Facade Collapse Boundary",
          "Inspect Overhang Buffer",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.nearExitCenterXM,
          0,
          musterSite.nearExitCenterZM + (musterSite.zM >= musterSite.nearExitCenterZM ? 2.6 : -2.6),
          0xf59e0b,
          "barrier",
        ),
        makeProp(
          "center_ground_muster",
          `${musterSite.name} Safe Plaza`,
          "Muster Clear of Facade",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-flood-1":
      return [
        makeProp(
          "sandbags",
          "Lower Portal Sandbag Kit",
          "Deploy Sandbag Barrier",
          binding.startingFloor.floorId,
          sCenter.xM + 0.8,
          startElev,
          sCenter.zM,
          0xd97706,
          "barrier",
        ),
        makeProp(
          "basement_power",
          "Sub-Level Distribution Panel",
          "Isolate Basement Power",
          binding.startingFloor.floorId,
          sCenter.xM - 0.8,
          startElev,
          sCenter.zM,
          0xef4444,
          "breaker",
        ),
        makeProp(
          "storm_drain",
          "Culvert Drain Grate",
          "Clear Storm Drain",
          binding.startingFloor.floorId,
          corCenter.xM,
          startElev,
          corCenter.zM,
          0x06b6d4,
          "valve",
        ),
        makeProp(
          "refuge_zone",
          targetRoom?.name ?? "Upper Dry Refuge",
          "Ascend to Safe Floor",
          targetFloor.floorId,
          tCenter.xM,
          targetFloor.elevationM,
          tCenter.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-flood-2":
      return [
        makeProp(
          "machinery_breaker",
          "3-Phase HV Breaker Panel",
          "Lock Out HV Power",
          binding.startingFloor.floorId,
          sCenter.xM - 0.7,
          startElev,
          sCenter.zM,
          0xef4444,
          "breaker",
        ),
        makeProp(
          "first_floor_corridor",
          targetRoom?.name ?? "Upper Dry Floor",
          "Ascend Vertical Egress",
          targetFloor.floorId,
          tCenter.xM,
          targetFloor.elevationM,
          tCenter.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-cyclone-1":
      return [
        makeProp(
          "glass_perimeter_zone",
          "Exterior Glass Curtain Wall",
          "Flag Shatter Hazard",
          binding.startingFloor.floorId,
          startRoom.x0 * CELL_SIZE_M + 0.8,
          startElev,
          sCenter.zM,
          0xf59e0b,
          "barrier",
        ),
        makeProp(
          "storm_shutters",
          "Cyclone Storm Shutters",
          "Lock Storm Shutters",
          binding.startingFloor.floorId,
          sCenter.xM,
          startElev,
          startRoom.y1 * CELL_SIZE_M - 0.5,
          0x38bdf8,
          "door_seal",
        ),
        makeProp(
          "interior_shelter_core",
          targetRoom?.name ?? "Windowless Core Shelter",
          "Shelter in Inner Core",
          targetFloor.floorId,
          tCenter.xM,
          targetFloor.elevationM,
          tCenter.zM,
          0x10b981,
          "shelter",
        ),
      ];

    case "sim-cyclone-2":
      return [
        makeProp(
          "establish_exclusion_perimeter",
          "Downed Live Cable Zone",
          "Set 10m Safety Cordon",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.nearExitCenterXM + 1.5,
          0,
          musterSite.nearExitCenterZM + (musterSite.zM >= musterSite.nearExitCenterZM ? 2.2 : -2.2),
          0xef4444,
          "breaker",
        ),
        makeProp(
          "report_obstructions",
          "Blocked Route / Fallen Debris",
          "Log Alternate Bypass",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-med-1":
      return [
        makeProp(
          "isolate_vapor_source",
          "Solvent Vapor Spill Bench",
          "Seal Vapor Source",
          binding.startingFloor.floorId,
          sCenter.xM - 0.8,
          startElev,
          sCenter.zM,
          0xef4444,
          "valve",
        ),
        makeProp(
          "activate_eyewash",
          "Emergency Eyewash Booth",
          "Flush Eyes (15m Cycle)",
          binding.startingFloor.floorId,
          sCenter.xM + 0.8,
          startElev,
          sCenter.zM,
          0x06b6d4,
          "eyewash",
        ),
        makeProp(
          "move_to_fresh_air",
          `${musterSite.name} Upwind Triage`,
          "Move to Fresh Air",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x10b981,
          "muster",
        ),
      ];

    case "sim-med-2":
    default:
      return [
        makeProp(
          "assign_gate1_escort",
          `${musterSite.name} Responder Gate`,
          "Station Campus Escort",
          groundFloor?.floorId ?? binding.startingFloor.floorId,
          musterSite.xM,
          musterSite.yM,
          musterSite.zM,
          0x3b82f6,
          "dispatch",
        ),
      ];
  }
}

export function compileBlueprintToScene3D(
  blueprint: UniversityBlueprint,
  binding: ScenarioEgressBinding,
  edits: readonly Edit[],
): CompiledScene3D {
  const compiled = compileBlueprint(blueprint);
  const floors: FloorGeometry3D[] = [];
  let maxW = 14;
  let maxD = 10;

  for (const floorSpec of blueprint.floors) {
    const planFloor = compiled.planInput.floors.find((f) => f.id === floorSpec.floorId);
    const w = floorSpec.widthCells;
    const h = floorSpec.heightCells;
    const solidMask = new Uint8Array(w * h);
    const closedDoorByCell = new Map<number, string>();

    if (planFloor) {
      for (let i = 0; i < Math.min(planFloor.cells.length, w * h); i += 1) {
        if (Number(planFloor.cells[i]) === CELL_WALL) {
          solidMask[i] = 1;
        }
      }
    }

    const doorPortals: DoorPortal3D[] = [];
    for (const d of floorSpec.doors) {
      const open = resolveDoorOpen(d, edits);
      doorPortals.push(buildDoorPortal(floorSpec, d, open));
      if (!open || d.isWindow) {
        for (const cell of d.cells) {
          const idx = cell.y * w + cell.x;
          if (idx >= 0 && idx < solidMask.length) {
            solidMask[idx] = 1;
            if (!d.isWindow) {
              closedDoorByCell.set(idx, d.id);
            }
          }
        }
      }
    }

    const wallHeightM = Math.max(2.6, Math.min(3.4, floorSpec.ceilingHeightM - 0.15));
    const { walls, colliders } = greedyMergeCellGrid(
      floorSpec,
      solidMask,
      closedDoorByCell,
      wallHeightM,
    );

    const widthM = w * CELL_SIZE_M;
    const depthM = h * CELL_SIZE_M;
    if (widthM > maxW) maxW = widthM;
    if (depthM > maxD) maxD = depthM;

    const rooms: RoomZone3D[] = floorSpec.rooms.map((rm) => {
      const c = roomCenter(rm);
      return {
        id: rm.id,
        floorId: floorSpec.floorId,
        floorNumber: floorSpec.floorNumber,
        name: rm.name,
        kind: rm.kind,
        elevationM: floorSpec.elevationM,
        ceilingHeightM: floorSpec.ceilingHeightM,
        minXM: rm.x0 * CELL_SIZE_M,
        maxXM: (rm.x1 + 1) * CELL_SIZE_M,
        minZM: rm.y0 * CELL_SIZE_M,
        maxZM: (rm.y1 + 1) * CELL_SIZE_M,
        centerXM: c.xM,
        centerZM: c.zM,
      };
    });

    floors.push({
      floorId: floorSpec.floorId,
      floorNumber: floorSpec.floorNumber,
      name: floorSpec.name,
      elevationM: floorSpec.elevationM,
      ceilingHeightM: floorSpec.ceilingHeightM,
      widthM,
      depthM,
      walls,
      colliders,
      rooms,
      doors: doorPortals,
    });
  }

  // Build stair flights connecting adjacent vertical levels along each StairShaftSpec
  const sortedFloors = [...blueprint.floors].sort((a, b) => a.floorNumber - b.floorNumber);
  const stairFlights: StairFlight3D[] = [];
  const stairRect = (shaft: StairShaftSpec) => ({
    minXM: shaft.x0 * CELL_SIZE_M,
    maxXM: (shaft.x1 + 1) * CELL_SIZE_M,
    minZM: shaft.y0 * CELL_SIZE_M,
    maxZM: (shaft.y1 + 1) * CELL_SIZE_M,
    centerXM: ((shaft.x0 + shaft.x1 + 1) / 2) * CELL_SIZE_M,
    centerZM: ((shaft.y0 + shaft.y1 + 1) / 2) * CELL_SIZE_M,
  });

  for (const shaft of blueprint.stairShafts) {
    for (let i = 0; i < sortedFloors.length - 1; i += 1) {
      const lower = sortedFloors[i]!;
      const upper = sortedFloors[i + 1]!;
      const lowerHas = lower.rooms.some(
        (r) =>
          r.kind === "stair" &&
          r.x0 <= shaft.x1 &&
          r.x1 >= shaft.x0 &&
          r.y0 <= shaft.y1 &&
          r.y1 >= shaft.y0,
      );
      const upperHas = upper.rooms.some(
        (r) =>
          r.kind === "stair" &&
          r.x0 <= shaft.x1 &&
          r.x1 >= shaft.x0 &&
          r.y0 <= shaft.y1 &&
          r.y1 >= shaft.y0,
      );
      if (lowerHas && upperHas) {
        const rect = stairRect(shaft);
        stairFlights.push({
          shaftId: shaft.id,
          name: shaft.name,
          fromFloorId: lower.floorId,
          toFloorId: upper.floorId,
          fromElevationM: lower.elevationM,
          toElevationM: upper.elevationM,
          ...rect,
        });
      }
    }
  }

  const groundFloor = floors.find((f) => f.floorNumber === 0) ?? floors[0];
  const musterSite = computeMusterSite(blueprint, groundFloor, binding);
  const spawnCenter = roomCenter(binding.startingRoom);
  const dxMuster = musterSite.xM - spawnCenter.xM;
  const dzMuster = musterSite.zM - spawnCenter.zM;

  const interactiveProps = buildInteractiveProps(binding, floors, musterSite);

  return {
    blueprintId: blueprint.id,
    buildingWidthM: maxW,
    buildingDepthM: maxD,
    plazaBounds: {
      minXM: Math.min(-14, musterSite.xM - 6),
      maxXM: Math.max(maxW + 14, musterSite.xM + 6),
      minZM: Math.min(-14, musterSite.zM - 6),
      maxZM: Math.max(maxD + 14, musterSite.zM + 6),
    },
    floors,
    stairFlights,
    musterSite,
    spawnPose: {
      floorId: binding.startingFloor.floorId,
      xM: spawnCenter.xM,
      yM: binding.startingFloor.elevationM,
      zM: spawnCenter.zM,
      yawRad: Math.atan2(dxMuster, dzMuster),
    },
    interactiveProps,
  };
}
