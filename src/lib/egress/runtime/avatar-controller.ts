/**
 * ReadySphere — 3D Game-Controller & Dual-Mobility Avatar Kinematics
 *
 * Implements participant-controlled 3D avatar navigation with:
 * - Selectable Walking vs. Wheelchair mobility modes (half eye height + turning kinematics
 *   inspired by Rossolov et al. 2026, Safety Science 198, Section 4.3 & Fig. 7)
 * - Selectable 3rd-Person Avatar view vs. 1st-Person POV view
 * - Keyboard (WASD / Arrows / Shift / E), Mouse Drag Look, Touch D-Pad, and Hardware Gamepad
 * - Sliding circle-vs-AABB collision against building walls and dynamically closed doors
 * - Vertical stairwell transitions and live proximity detection for scenario task stations
 */

import type {
  ColliderRect2D,
  CompiledScene3D,
  InteractiveProp3D,
  RoomZone3D,
  StairFlight3D,
} from "./scene3d-builder";

export type MobilityMode = "walking" | "wheelchair";
export type CameraPerspective = "third_person" | "first_person";

export interface ControllerInputState {
  forward: number; // -1 (back) .. +1 (forward)
  strafe: number; // -1 (left) .. +1 (right)
  turnYaw: number; // -1 (turn left) .. +1 (turn right)
  sprint: boolean;
}

export interface AvatarState {
  floorId: string;
  floorNumber: number;
  xM: number;
  yM: number;
  zM: number;
  yawRad: number;
  pitchRad: number;
  mobilityMode: MobilityMode;
  perspective: CameraPerspective;
  isCrouched: boolean;
  isMoving: boolean;
  speedMps: number;
  distanceTravelledM: number;
  elapsedControlledS: number;
  distanceToMusterM: number;
  reachedMuster: boolean;
  currentRoomId: string | null;
  currentRoomName: string;
  inStairZone: StairFlight3D | null;
  blockedByDoorId: string | null;
  nearestProp: InteractiveProp3D | null;
  nearestPropDistanceM: number | null;
}

export interface MobilityProfile {
  eyeHeightM: number;
  crouchedEyeHeightM: number;
  radiusM: number;
  cruiseSpeedMps: number;
  fastSpeedMps: number;
  turnSpeedRadPerS: number;
}

export const MOBILITY_PROFILES: Readonly<Record<MobilityMode, MobilityProfile>> = {
  walking: {
    eyeHeightM: 1.65,
    crouchedEyeHeightM: 0.85,
    radiusM: 0.27,
    cruiseSpeedMps: 2.0,
    fastSpeedMps: 3.8,
    turnSpeedRadPerS: 2.5,
  },
  wheelchair: {
    // Half standing height per Rossolov et al. (2026) Section 4.3 wheelchair simulation insight
    eyeHeightM: 0.95,
    crouchedEyeHeightM: 0.78,
    radiusM: 0.34,
    cruiseSpeedMps: 1.35,
    fastSpeedMps: 2.2,
    turnSpeedRadPerS: 1.95,
  },
};

export function createInitialAvatarState(
  scene3d: CompiledScene3D,
  options?: { mobilityMode?: MobilityMode; perspective?: CameraPerspective },
): AvatarState {
  const startFloor =
    scene3d.floors.find((f) => f.floorId === scene3d.spawnPose.floorId) ?? scene3d.floors[0];
  const startRoom = startFloor?.rooms.find(
    (r) =>
      scene3d.spawnPose.xM >= r.minXM &&
      scene3d.spawnPose.xM <= r.maxXM &&
      scene3d.spawnPose.zM >= r.minZM &&
      scene3d.spawnPose.zM <= r.maxZM,
  );
  const distMuster = Math.hypot(
    scene3d.musterSite.xM - scene3d.spawnPose.xM,
    scene3d.musterSite.zM - scene3d.spawnPose.zM,
  );
  const { prop, dist } = findNearestInteractiveProp(
    scene3d,
    scene3d.spawnPose.floorId,
    scene3d.spawnPose.xM,
    scene3d.spawnPose.zM,
  );

  return {
    floorId: scene3d.spawnPose.floorId,
    floorNumber: startFloor?.floorNumber ?? 0,
    xM: scene3d.spawnPose.xM,
    yM: scene3d.spawnPose.yM,
    zM: scene3d.spawnPose.zM,
    yawRad: scene3d.spawnPose.yawRad,
    pitchRad: -0.14,
    mobilityMode: options?.mobilityMode ?? "walking",
    perspective: options?.perspective ?? "third_person",
    isCrouched: false,
    isMoving: false,
    speedMps: 0,
    distanceTravelledM: 0,
    elapsedControlledS: 0,
    distanceToMusterM: distMuster,
    reachedMuster: distMuster <= 2.5 && (startFloor?.floorNumber ?? 0) === 0,
    currentRoomId: startRoom?.id ?? null,
    currentRoomName: startRoom?.name ?? "Inside Building",
    inStairZone: findStairZoneAt(scene3d, scene3d.spawnPose.floorId, scene3d.spawnPose.xM, scene3d.spawnPose.zM),
    blockedByDoorId: null,
    nearestProp: prop,
    nearestPropDistanceM: dist,
  };
}

export function findRoomAtPosition(
  scene3d: CompiledScene3D,
  floorId: string,
  xM: number,
  zM: number,
): RoomZone3D | null {
  const floor = scene3d.floors.find((f) => f.floorId === floorId);
  if (!floor) return null;
  for (const r of floor.rooms) {
    if (xM >= r.minXM && xM <= r.maxXM && zM >= r.minZM && zM <= r.maxZM) {
      return r;
    }
  }
  return null;
}

export function findStairZoneAt(
  scene3d: CompiledScene3D,
  floorId: string,
  xM: number,
  zM: number,
): StairFlight3D | null {
  const pad = 0.65;
  for (const flight of scene3d.stairFlights) {
    if (flight.fromFloorId !== floorId && flight.toFloorId !== floorId) continue;
    if (
      xM >= flight.minXM - pad &&
      xM <= flight.maxXM + pad &&
      zM >= flight.minZM - pad &&
      zM <= flight.maxZM + pad
    ) {
      return flight;
    }
  }
  return null;
}

export function findNearestInteractiveProp(
  scene3d: CompiledScene3D,
  floorId: string,
  xM: number,
  zM: number,
  maxRadiusM = 3.2,
): { prop: InteractiveProp3D | null; dist: number | null } {
  let bestProp: InteractiveProp3D | null = null;
  let bestDist = Infinity;

  const currentFloor = scene3d.floors.find((f) => f.floorId === floorId);
  const isOnGroundOrOutside = (currentFloor?.floorNumber ?? 0) === 0;

  for (const prop of scene3d.interactiveProps) {
    const propFloor = scene3d.floors.find((f) => f.floorId === prop.floorId);
    const sameFloor = prop.floorId === floorId;
    const bothGroundOutdoor = isOnGroundOrOutside && (propFloor?.floorNumber ?? 0) === 0;
    if (!sameFloor && !bothGroundOutdoor) continue;

    const d = Math.hypot(prop.xM - xM, prop.zM - zM);
    if (d <= maxRadiusM && d < bestDist) {
      bestDist = d;
      bestProp = prop;
    }
  }

  return bestProp
    ? { prop: bestProp, dist: Math.round(bestDist * 10) / 10 }
    : { prop: null, dist: null };
}

function resolveCircleColliders(
  xM: number,
  zM: number,
  radiusM: number,
  colliders: readonly ColliderRect2D[],
): { xM: number; zM: number; blockedByDoorId: string | null } {
  let cx = xM;
  let cz = zM;
  let blockedByDoorId: string | null = null;

  for (let pass = 0; pass < 2; pass += 1) {
    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
      const dx = cx - closestX;
      const dz = cz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radiusM * radiusM) {
        if (box.source === "closed_door" && box.doorId) {
          blockedByDoorId = box.doorId;
        }
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = radiusM - dist;
          cx += (dx / dist) * push;
          cz += (dz / dist) * push;
        } else {
          // Inside collider center; push out toward closest face
          const penLeft = Math.abs(cx - box.minX);
          const penRight = Math.abs(box.maxX - cx);
          const penTop = Math.abs(cz - box.minZ);
          const penBottom = Math.abs(box.maxZ - cz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) cx = box.minX - radiusM;
          else if (minPen === penRight) cx = box.maxX + radiusM;
          else if (minPen === penTop) cz = box.minZ - radiusM;
          else cz = box.maxZ + radiusM;
        }
      }
    }
  }

  return { xM: cx, zM: cz, blockedByDoorId };
}

export function transitionAvatarFloor(
  state: AvatarState,
  scene3d: CompiledScene3D,
  targetFloorId: string,
): AvatarState {
  const targetFloor = scene3d.floors.find((f) => f.floorId === targetFloorId);
  if (!targetFloor || targetFloor.floorId === state.floorId) return state;

  // Snap position to the closest connecting stair center if outside valid corridor
  const connectingFlight = scene3d.stairFlights.find(
    (s) =>
      (s.fromFloorId === state.floorId && s.toFloorId === targetFloorId) ||
      (s.toFloorId === state.floorId && s.fromFloorId === targetFloorId),
  );

  const nextX = connectingFlight ? connectingFlight.centerXM : state.xM;
  const nextZ = connectingFlight ? connectingFlight.centerZM : state.zM;
  const room = findRoomAtPosition(scene3d, targetFloor.floorId, nextX, nextZ);
  const { prop, dist } = findNearestInteractiveProp(scene3d, targetFloor.floorId, nextX, nextZ);

  return {
    ...state,
    floorId: targetFloor.floorId,
    floorNumber: targetFloor.floorNumber,
    xM: nextX,
    yM: targetFloor.elevationM,
    zM: nextZ,
    currentRoomId: room?.id ?? null,
    currentRoomName: room?.name ?? targetFloor.name,
    inStairZone: findStairZoneAt(scene3d, targetFloor.floorId, nextX, nextZ),
    nearestProp: prop,
    nearestPropDistanceM: dist,
  };
}

export function stepAvatarPhysics(
  state: AvatarState,
  input: ControllerInputState,
  scene3d: CompiledScene3D,
  dtS: number,
): AvatarState {
  const safeDt = Math.max(0, Math.min(0.1, dtS));
  const profile = MOBILITY_PROFILES[state.mobilityMode];

  // Wheelchair constrains lateral strafing (realistic caster drive + rotation), walking allows free strafe
  const effectiveStrafe = state.mobilityMode === "wheelchair" ? 0 : input.strafe;
  const yawDelta =
    (input.turnYaw + (state.mobilityMode === "wheelchair" ? input.strafe * 0.85 : 0)) *
    profile.turnSpeedRadPerS *
    safeDt;

  const nextYaw = state.yawRad + yawDelta;

  let moveForward = input.forward;
  let moveStrafe = effectiveStrafe;
  const mag = Math.hypot(moveForward, moveStrafe);
  if (mag > 1) {
    moveForward /= mag;
    moveStrafe /= mag;
  }

  const maxSpeed = state.isCrouched
    ? profile.cruiseSpeedMps * 0.45
    : input.sprint
      ? profile.fastSpeedMps
      : profile.cruiseSpeedMps;

  // Forward direction in Three.js XZ plane (+yaw rotates left/CCW around +Y; forward = (-sin yaw, -cos yaw) or (sin yaw, cos yaw))
  // Define yaw = 0 facing +Z (south), yaw = +PI/2 facing +X (east)
  const fx = Math.sin(nextYaw);
  const fz = Math.cos(nextYaw);
  const rx = -Math.cos(nextYaw);
  const rz = Math.sin(nextYaw);

  const worldVx = (fx * moveForward + rx * moveStrafe) * maxSpeed;
  const worldVz = (fz * moveForward + rz * moveStrafe) * maxSpeed;

  const rawX = state.xM + worldVx * safeDt;
  const rawZ = state.zM + worldVz * safeDt;

  const floorGeo = scene3d.floors.find((f) => f.floorId === state.floorId);
  const resolved = resolveCircleColliders(
    rawX,
    rawZ,
    profile.radiusM,
    floorGeo?.colliders ?? [],
  );

  // Clamp inside campus plaza boundaries
  const clampedX = Math.max(
    scene3d.plazaBounds.minXM + 0.5,
    Math.min(scene3d.plazaBounds.maxXM - 0.5, resolved.xM),
  );
  const clampedZ = Math.max(
    scene3d.plazaBounds.minZM + 0.5,
    Math.min(scene3d.plazaBounds.maxZM - 0.5, resolved.zM),
  );

  const actualStepDist = Math.hypot(clampedX - state.xM, clampedZ - state.zM);
  const isMoving = actualStepDist > 0.002;
  const actualSpeed = safeDt > 0 ? actualStepDist / safeDt : 0;

  const room = findRoomAtPosition(scene3d, state.floorId, clampedX, clampedZ);
  const floorNumber = floorGeo?.floorNumber ?? state.floorNumber;
  const inStairZone = findStairZoneAt(scene3d, state.floorId, clampedX, clampedZ);
  const isOutsideBuilding =
    !room &&
    (clampedX < 0 ||
      clampedX > (floorGeo?.widthM ?? scene3d.buildingWidthM) ||
      clampedZ < 0 ||
      clampedZ > (floorGeo?.depthM ?? scene3d.buildingDepthM));

  const distToMusterM = Math.hypot(
    scene3d.musterSite.xM - clampedX,
    scene3d.musterSite.zM - clampedZ,
  );
  const { prop, dist } = findNearestInteractiveProp(scene3d, state.floorId, clampedX, clampedZ);

  return {
    ...state,
    xM: clampedX,
    zM: clampedZ,
    yawRad: nextYaw,
    isMoving,
    speedMps: actualSpeed,
    distanceTravelledM: state.distanceTravelledM + actualStepDist,
    elapsedControlledS: state.elapsedControlledS + safeDt,
    distanceToMusterM: distToMusterM,
    reachedMuster: floorNumber === 0 && distToMusterM <= 2.6,
    currentRoomId: room?.id ?? null,
    currentRoomName: room
      ? room.name
      : isOutsideBuilding
        ? distToMusterM <= 3.5
          ? `${scene3d.musterSite.name}`
          : "Campus Exterior Plaza"
        : floorGeo?.name ?? "Corridor",
    inStairZone,
    blockedByDoorId: resolved.blockedByDoorId,
    nearestProp: prop,
    nearestPropDistanceM: dist,
  };
}
