/**
 * ReadySphere — Shared Egress Runtime Adapter
 *
 * Bridges Egress plan compilation, Dijkstra flow-field route tracing, optional CFAST
 * two-zone fire physics, SFPE/ISO-13571 crowd execution, trajectory sampling, and
 * cancellable Web Worker / synchronous execution for React UI & automated tests.
 */

import type { ProgressEvent, Result as FireResult } from "../core/fire/types";
import { CELL_SIZE_M } from "../core/people/constants";
import { FieldManager } from "../core/people/flowfield/recompute";
import { CELL_FREE, type CrowdResult, type ExitField, type Plan } from "../core/people/types";
import type { Door, Edit } from "../core/plan/types";
import {
  buildOccupantsForBlueprint,
  compileBlueprint,
  runUniversityEgress,
  type CompiledBlueprint,
  type UniversityBlueprint,
} from "../university-blueprints";
import {
  AGENT_FILL,
  atEyeHeight,
  sampleIndexAt,
  seriesLookup,
  SMOKE_ABOVE_HEAD,
  SMOKE_FILL,
  smokeBand,
  type AgentDot,
  type SmokeBand,
} from "./plan-renderer";
import {
  SHOW_INCAPACITATED,
  SHOW_OUT,
  SHOW_QUEUED,
  SHOW_WAITING,
  type Trajectory,
} from "./trajectory";
import type {
  EgressExecutionRequest,
  EgressWorkerPayloadResult,
  FireScenarioOption,
  FromEgressWorker,
  ToEgressWorker,
} from "./worker-protocol";

export interface EgressWorkerLike {
  onmessage: ((e: MessageEvent<FromEgressWorker>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onmessageerror?: ((e: MessageEvent) => void) | null;
  postMessage(message: ToEgressWorker): void;
  terminate(): void;
}

export type EgressWorkerFactory = () => EgressWorkerLike;

export interface RouteWaypoint {
  floorId: string;
  floorIndex: number;
  xM: number;
  yM: number;
}

export interface TracedEgressRoute {
  originRoomId: string;
  targetExitId: string;
  costSecondsApprox: number;
  waypoints: readonly RouteWaypoint[];
}

export interface RoomOccupancySnapshot {
  roomId: string;
  roomName: string;
  floorId: string;
  capacity: number;
  initialCount: number;
  currentCount: number;
  reachable: boolean;
}

export interface PlaybackSnapshot {
  timeS: number;
  agentsByFloor: Readonly<Record<string, AgentDot[]>>;
  counts: {
    total: number;
    waiting: number;
    moving: number;
    queued: number;
    out: number;
    incapacitated: number;
    trapped: number;
  };
  smokeByRoomId: Readonly<Record<string, { band: SmokeBand; fill: string; inSmoke: boolean; visibilityM: number; tempC: number }>>;
}

export interface CancellableRun {
  promise: Promise<EgressRuntimeResult>;
  cancel: () => void;
}

export interface EgressRuntimeResult {
  blueprintId: UniversityBlueprint["id"];
  edits: readonly Edit[];
  compiled: CompiledBlueprint;
  fireResult: FireResult;
  crowdResult: CrowdResult;
  trajectory: Trajectory;
  tracedRoutesByRoomId: Readonly<Record<string, TracedEgressRoute | null>>;
  hasFireModel: boolean;
}

export const defaultEgressWorkerFactory: EgressWorkerFactory = () =>
  new Worker(new URL("./egress.worker.ts", import.meta.url), {
    type: "module",
  }) as unknown as EgressWorkerLike;

/**
 * Validates all requested edits against the current `BuildingModel` so invalid room IDs,
 * missing doors, or nonexistent exits fail explicitly instead of falling back silently.
 */
export function validateEditsForBlueprint(
  blueprint: UniversityBlueprint,
  edits: readonly Edit[],
): { valid: boolean; errors: string[] } {
  const roomIds = new Set(blueprint.floors.flatMap((f) => f.rooms.map((r) => r.id)));
  const doors = blueprint.floors.flatMap((f) => f.doors);
  const floorIds = new Set(blueprint.floors.map((f) => f.floorId));
  const errors: string[] = [];

  for (const edit of edits) {
    if (edit.kind === "setDoorOpen") {
      const target = doors.find((d) => !d.isWindow && d.id === edit.doorId);
      if (!target) {
        errors.push(`Unknown door id '${edit.doorId}' in blueprint '${blueprint.id}'.`);
      } else if (target.isExit && !edit.open) {
        // Check that at least one exit remains open before allowing an exterior exit closure
        const remainingOpenExits = doors.filter((d) => d.isExit && !d.isWindow && d.id !== edit.doorId);
        const closedOtherExits = new Set(
          edits
            .filter((e): e is Extract<Edit, { kind: "setDoorOpen" }> => e.kind === "setDoorOpen" && !e.open)
            .map((e) => e.doorId),
        );
        if (remainingOpenExits.every((e) => closedOtherExits.has(e.id))) {
          errors.push(`Cannot close all emergency exits cleanly without isolating exits (${edit.doorId}).`);
        }
      }
    } else if (edit.kind === "setWindowOpen") {
      if (!doors.some((d) => d.isWindow && d.id === edit.windowId)) {
        errors.push(`Unknown window id '${edit.windowId}' in blueprint '${blueprint.id}'.`);
      }
    } else if (edit.kind === "paintWall" || edit.kind === "eraseWall") {
      if (!floorIds.has(edit.floorId)) {
        errors.push(`Unknown floor id '${edit.floorId}' for wall edit.`);
      }
    } else if (edit.kind === "renameRoom" || edit.kind === "setRoomKind") {
      if (!roomIds.has(edit.roomId)) {
        errors.push(`Unknown room id '${edit.roomId}' in blueprint '${blueprint.id}'.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates optional fire origin parameters cleanly against the selected blueprint.
 */
export function validateFireConfigForBlueprint(
  blueprint: UniversityBlueprint,
  fireConfig: FireScenarioOption,
): { valid: boolean; error?: string } {
  const floor = blueprint.floors.find((f) => f.floorId === fireConfig.floorId);
  if (!floor) {
    return { valid: false, error: `Unknown fire floor '${fireConfig.floorId}' in '${blueprint.id}'.` };
  }
  const room = floor.rooms.find((r) => r.id === fireConfig.compartmentId);
  if (!room) {
    return {
      valid: false,
      error: `Fire room '${fireConfig.compartmentId}' does not exist on floor '${floor.floorId}'.`,
    };
  }
  return { valid: true };
}

/** Resolves a global graph node index into `{ floorIndex, floorId, cellIndex, xM, yM }`. */
function decodePlanNode(plan: Plan, node: number): RouteWaypoint | null {
  if (node < 0 || node >= plan.nodeCount) return null;
  let floorIndex = 0;
  for (let i = 0; i < plan.floors.length; i++) {
    const start = plan.nodeOffset[i]!;
    const fl = plan.floors[i]!;
    const end = start + fl.widthCells * fl.heightCells;
    if (node >= start && node < end) {
      floorIndex = i;
      const cellIndex = node - start;
      const x = cellIndex % fl.widthCells;
      const y = Math.floor(cellIndex / fl.widthCells);
      return {
        floorId: fl.id,
        floorIndex,
        xM: (x + 0.5) * CELL_SIZE_M,
        yM: (y + 0.5) * CELL_SIZE_M,
      };
    }
  }
  return null;
}

/**
 * Traces true Egress Dijkstra `ExitField.next` path from a room on any floor through
 * corridors, open doors, stair links, and down to the nearest reachable exit.
 */
export function traceExitPathFromRoom(
  plan: Plan,
  floorId: string,
  roomId: string,
  precomputedFields?: readonly ExitField[],
): TracedEgressRoute | null {
  const floorIndex = plan.floors.findIndex((f) => f.id === floorId);
  if (floorIndex < 0) return null;
  const floor = plan.floors[floorIndex]!;
  const offset = plan.nodeOffset[floorIndex]!;
  const compIdx = plan.compartmentIds.indexOf(roomId);
  if (compIdx < 0) return null;

  const startCell = (() => {
    const valid: number[] = [];
    let sx = 0;
    let sy = 0;
    for (let c = 0; c < floor.cellType.length; c++) {
      if (floor.compartment[c] === compIdx && floor.cellType[c] === CELL_FREE && floor.fitsAgent[c] === 1) {
        valid.push(c);
        sx += c % floor.widthCells;
        sy += Math.floor(c / floor.widthCells);
      }
    }
    if (valid.length === 0) return -1;
    const cx = sx / valid.length;
    const cy = sy / valid.length;
    let bestCell = valid[0]!;
    let bestDist2 = Infinity;
    for (const c of valid) {
      const dx = (c % floor.widthCells) - cx;
      const dy = Math.floor(c / floor.widthCells) - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        bestCell = c;
      }
    }
    return bestCell;
  })();

  if (startCell < 0) return null;
  const startNode = offset + startCell;

  const fields = precomputedFields ?? plan.baseFields;

  let bestIdx = -1;
  let bestCost = Infinity;
  for (let e = 0; e < plan.exits.length; e++) {
    const field = fields[e];
    if (!field) continue;
    const cost = field.cost[startNode];
    if (cost !== undefined && Number.isFinite(cost) && cost < bestCost) {
      bestCost = cost;
      bestIdx = e;
    }
  }

  if (bestIdx < 0) return null;
  const field: ExitField = fields[bestIdx]!;
  const spec = plan.exits[bestIdx]!;
  const waypoints: RouteWaypoint[] = [];
  const visited = new Set<number>();

  let cur = startNode;
  while (cur >= 0 && !visited.has(cur) && waypoints.length < 500) {
    visited.add(cur);
    const pt = decodePlanNode(plan, cur);
    if (pt) waypoints.push(pt);
    if (field.cost[cur] === 0) break;
    cur = field.next[cur] ?? -1;
  }

  return {
    originRoomId: roomId,
    targetExitId: spec.id,
    costSecondsApprox: bestCost,
    waypoints,
  };
}

/** Computes reachable Dijkstra exit routes for every occupiable room in a compiled blueprint cleanly reusing one FieldManager/baseFields pass. */
export function traceAllRoomRoutes(compiled: CompiledBlueprint): Record<string, TracedEgressRoute | null> {
  const out: Record<string, TracedEgressRoute | null> = {};
  const plan = compiled.planResult.plan;
  if (!plan) return out;

  // Plan.baseFields are already built by buildPlan; ensure all exits have fresh fields cleanly once
  const fields =
    plan.baseFields.length === plan.exits.length
      ? plan.baseFields
      : (() => {
          const fm = new FieldManager(plan);
          const needed = new Uint8Array(plan.exits.length).fill(1);
          const cls = new Uint8Array(plan.compartmentIds.length);
          const mult = new Float64Array(plan.compartmentIds.length).fill(1);
          fm.update(0, cls, mult, needed, true);
          return fm.fields;
        })();

  for (const floor of compiled.blueprint.floors) {
    for (const room of floor.rooms) {
      if (room.kind === "stair") continue;
      out[room.id] = traceExitPathFromRoom(plan, floor.floorId, room.id, fields);
    }
  }
  return out;
}

const MAX_SYNC_CACHE = 24;
const syncResultCache = new Map<string, EgressRuntimeResult>();

function makeSyncCacheKey(request: EgressExecutionRequest): string {
  return JSON.stringify({
    blueprintId: request.blueprint.id,
    edits: request.edits,
    occupancyByRoomId: request.occupancyByRoomId ?? null,
    durationS: request.durationS,
    seed: request.seed ?? 1,
    alarmTimeS: request.alarmTimeS ?? 5,
    fireConfig: request.fireConfig ?? null,
  });
}

/** Builds a runtime simulation synchronously cleanly (for unit tests and deterministic execution). */
export function runEgressSynchronously(request: EgressExecutionRequest): EgressRuntimeResult {
  const editCheck = validateEditsForBlueprint(request.blueprint, request.edits);
  if (!editCheck.valid) {
    throw new Error(editCheck.errors.join(" "));
  }
  if (request.fireConfig) {
    const fireCheck = validateFireConfigForBlueprint(request.blueprint, request.fireConfig);
    if (!fireCheck.valid) {
      throw new Error(fireCheck.error);
    }
  }

  const cacheKey = makeSyncCacheKey(request);
  const cached = syncResultCache.get(cacheKey);
  if (cached) {
    // Refresh insertion order for LRU eviction
    syncResultCache.delete(cacheKey);
    syncResultCache.set(cacheKey, cached);
    return cached;
  }

  const compiled = compileBlueprint(request.blueprint, request.edits);
  if (!compiled.planResult.plan) {
    throw new Error(
      compiled.planResult.warnings.map((w) => w.message).join("; ") || "Plan build failed.",
    );
  }
  const agents = buildOccupantsForBlueprint(compiled, request.occupancyByRoomId);
  if (agents.length === 0) {
    throw new Error("No valid occupant cells could be placed for simulation.");
  }

  const out = runUniversityEgress({
    compiled,
    agents,
    durationS: request.durationS,
    ...(request.seed !== undefined ? { seed: request.seed } : {}),
    ...(request.alarmTimeS !== undefined ? { alarmTimeS: request.alarmTimeS } : {}),
    ...(request.fireConfig !== undefined ? { fireConfig: request.fireConfig } : {}),
  });

  if (out.crowdResult.status !== "ok") {
    throw new Error(
      out.crowdResult.warnings.map((w) => w.message).join("; ") || "Crowd simulation failed.",
    );
  }

  const result: EgressRuntimeResult = {
    blueprintId: request.blueprint.id,
    edits: [...request.edits],
    compiled,
    fireResult: out.fireResult,
    crowdResult: out.crowdResult,
    trajectory: out.trajectory,
    tracedRoutesByRoomId: traceAllRoomRoutes(compiled),
    hasFireModel: Boolean(request.fireConfig),
  };

  if (syncResultCache.size >= MAX_SYNC_CACHE) {
    const oldestKey = syncResultCache.keys().next().value;
    if (oldestKey !== undefined) syncResultCache.delete(oldestKey);
  }
  syncResultCache.set(cacheKey, result);
  return result;
}

let nextRunRequestId = 1;

/**
 * Starts an Egress simulation asynchronously using a Web Worker when available (`useWorker = true`
 * and `Worker` is defined), with clean cancellation, timeout-free teardown, and error safety.
 * Falls back cleanly to synchronous execution when workers are disabled or unavailable (SSR / Vitest).
 */
export function runEgressAsync(
  request: EgressExecutionRequest,
  options?: {
    useWorker?: boolean;
    workerFactory?: EgressWorkerFactory;
    onProgress?: (stage: "compiling" | "fire" | "crowd", event: ProgressEvent) => void;
  },
): CancellableRun {
  const editCheck = validateEditsForBlueprint(request.blueprint, request.edits);
  if (!editCheck.valid) {
    return {
      promise: Promise.reject(new Error(editCheck.errors.join(" "))),
      cancel: () => {},
    };
  }
  if (request.fireConfig) {
    const fireCheck = validateFireConfigForBlueprint(request.blueprint, request.fireConfig);
    if (!fireCheck.valid) {
      return {
        promise: Promise.reject(new Error(fireCheck.error)),
        cancel: () => {},
      };
    }
  }

  const canUseWorker =
    (options?.useWorker ?? true) &&
    (options?.workerFactory !== undefined || typeof Worker !== "undefined");

  if (!canUseWorker) {
    const promise = Promise.resolve().then(() => runEgressSynchronously(request));
    return { promise, cancel: () => {} };
  }

  const id = nextRunRequestId++;
  const factory = options?.workerFactory ?? defaultEgressWorkerFactory;
  let worker: EgressWorkerLike | null = null;
  let settled = false;

  const cleanup = () => {
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      if ("onmessageerror" in worker) worker.onmessageerror = null;
      worker.terminate();
      worker = null;
    }
  };

  const promise = new Promise<EgressRuntimeResult>((resolve, reject) => {
    try {
      worker = factory();
    } catch (err) {
      // Fallback safely to sync if worker bundle creation throws in constrained test/env
      try {
        resolve(runEgressSynchronously(request));
      } catch (syncErr) {
        reject(syncErr instanceof Error ? syncErr : new Error(String(err)));
      }
      return;
    }

    const compiled = compileBlueprint(request.blueprint, request.edits);
    const tracedRoutesByRoomId = traceAllRoomRoutes(compiled);

    worker.onmessage = (e) => {
      if (settled) return;
      const msg = e.data;
      if (msg.id !== id) return;
      if (msg.type === "progress") {
        options?.onProgress?.(msg.stage, msg.event);
      } else if (msg.type === "result") {
        settled = true;
        cleanup();
        const payload: EgressWorkerPayloadResult = msg.payload;
        resolve({
          blueprintId: request.blueprint.id,
          edits: [...request.edits],
          compiled,
          fireResult: payload.fireResult,
          crowdResult: payload.crowdResult,
          trajectory: payload.trajectory,
          tracedRoutesByRoomId,
          hasFireModel: Boolean(request.fireConfig),
        });
      } else {
        settled = true;
        cleanup();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (e) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(e.message || "Unhandled error in Egress Web Worker."));
    };

    if ("onmessageerror" in worker) {
      worker.onmessageerror = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Egress Web Worker sent an unreadable message."));
      };
    }

    worker.postMessage({ type: "run", id, request });
  });

  return {
    promise,
    cancel: () => {
      settled = true;
      cleanup();
    },
  };
}

/**
 * Evaluates agent positions per floor, evacuation state counts, and compartment smoke bands
 * at playback timestamp `t` using Egress trajectory and fire layer series cleanly.
 */
export function samplePlaybackAt(
  run: EgressRuntimeResult,
  t: number,
  activeFloorIds: readonly string[],
): PlaybackSnapshot {
  const tr = run.trajectory;
  const plan = run.compiled.planResult.plan;
  const agentsByFloor: Record<string, AgentDot[]> = {};
  for (const id of activeFloorIds) agentsByFloor[id] = [];

  const counts = {
    total: tr.n,
    waiting: 0,
    moving: 0,
    queued: 0,
    out: 0,
    incapacitated: 0,
    trapped: run.crowdResult.summary?.stillInside ?? 0,
  };

  if (tr.frames > 0 && plan) {
    const k = Math.min(tr.frames - 1, Math.max(0, Math.floor(t / tr.intervalS + 1e-9)));
    const recordMap = new Map(run.crowdResult.agents.map((a) => [a.id, a]));
    const offset = k * tr.n;

    for (let i = 0; i < tr.n; i++) {
      const id = tr.agentIds[i]!;
      const rec = recordMap.get(id);
      let show = tr.show[offset + i]!;
      if (rec?.exitTimeS != null && t >= rec.exitTimeS) show = SHOW_OUT;
      else if (rec?.incapacitatedTimeS != null && t >= rec.incapacitatedTimeS) show = SHOW_INCAPACITATED;

      if (show === SHOW_WAITING) counts.waiting++;
      else if (show === SHOW_QUEUED) counts.queued++;
      else if (show === SHOW_OUT) counts.out++;
      else if (show === SHOW_INCAPACITATED) counts.incapacitated++;
      else counts.moving++;

      const fi = tr.floor[offset + i]!;
      const fl = plan.floors[fi];
      if (fl && agentsByFloor[fl.id]) {
        agentsByFloor[fl.id]!.push({
          xM: tr.x[offset + i]!,
          yM: tr.y[offset + i]!,
          show,
        });
      }
    }
  }

  const smokeByRoomId: Record<
    string,
    { band: SmokeBand; fill: string; inSmoke: boolean; visibilityM: number; tempC: number }
  > = {};
  const sampleIdx = sampleIndexAt(run.fireResult.timesS, t);
  const stairCompIds = run.compiled.model.rooms
    .filter((r) => r.kind === "stair")
    .map((r) => r.id);
  const lookup = seriesLookup(run.fireResult, stairCompIds);

  for (const floor of run.compiled.blueprint.floors) {
    for (const room of floor.rooms) {
      const series = lookup(room.id);
      if (!series || !run.hasFireModel) {
        smokeByRoomId[room.id] = {
          band: "clear",
          fill: SMOKE_FILL.clear,
          inSmoke: false,
          visibilityM: 100,
          tempC: 20,
        };
        continue;
      }
      const eye = atEyeHeight(series, sampleIdx);
      const band = smokeBand(eye.visibilityM);
      const fill = band === "clear" ? (eye.inSmoke ? SMOKE_ABOVE_HEAD : SMOKE_FILL.clear) : SMOKE_FILL[band];
      smokeByRoomId[room.id] = {
        band,
        fill,
        inSmoke: eye.inSmoke,
        visibilityM: eye.visibilityM,
        tempC: eye.tempK - 273.15,
      };
    }
  }

  return { timeS: t, agentsByFloor, counts, smokeByRoomId };
}

/** Computes live occupancy per room on the selected run & timestamp cleanly. */
export function computeRoomOccupanciesAt(
  run: EgressRuntimeResult,
  t: number,
): RoomOccupancySnapshot[] {
  const plan = run.compiled.planResult.plan;
  if (!plan) return [];

  const initialByRoom = new Map<string, number>();
  const currentByRoom = new Map<string, number>();

  const tr = run.trajectory;
  const k = tr.frames > 0 ? Math.min(tr.frames - 1, Math.max(0, Math.floor(t / tr.intervalS + 1e-9))) : 0;
  const recordMap = new Map(run.crowdResult.agents.map((a) => [a.id, a]));

  const roomAt = (floorIndex: number, xM: number, yM: number): string | null => {
    const f = plan.floors[floorIndex];
    if (!f) return null;
    const x = Math.max(0, Math.min(f.widthCells - 1, Math.floor(xM / CELL_SIZE_M)));
    const y = Math.max(0, Math.min(f.heightCells - 1, Math.floor(yM / CELL_SIZE_M)));
    const compIdx = f.compartment[y * f.widthCells + x];
    if (compIdx === undefined || compIdx >= plan.compartmentIds.length) return null;
    return plan.compartmentIds[compIdx] ?? null;
  };

  for (let i = 0; i < tr.n; i++) {
    const startRoom = roomAt(tr.floor[i]!, tr.x[i]!, tr.y[i]!);
    if (startRoom) initialByRoom.set(startRoom, (initialByRoom.get(startRoom) ?? 0) + 1);

    if (tr.frames > 0) {
      const id = tr.agentIds[i]!;
      const rec = recordMap.get(id);
      const exited = rec?.exitTimeS != null && t >= rec.exitTimeS;
      if (!exited) {
        const off = k * tr.n + i;
        const curRoom = roomAt(tr.floor[off]!, tr.x[off]!, tr.y[off]!);
        if (curRoom) currentByRoom.set(curRoom, (currentByRoom.get(curRoom) ?? 0) + 1);
      }
    }
  }

  const out: RoomOccupancySnapshot[] = [];
  for (const floor of run.compiled.blueprint.floors) {
    for (const room of floor.rooms) {
      if (room.kind === "stair") continue;
      out.push({
        roomId: room.id,
        roomName: room.name,
        floorId: floor.floorId,
        capacity: room.capacity,
        initialCount: initialByRoom.get(room.id) ?? 0,
        currentCount: currentByRoom.get(room.id) ?? 0,
        reachable: Boolean(run.tracedRoutesByRoomId[room.id]),
      });
    }
  }
  return out;
}

/** Helper to check toggleable non-exit interior doors cleanly for UI controls. */
export function getToggleableDoors(blueprint: UniversityBlueprint, floorId: string): Door[] {
  const compiled = compileBlueprint(blueprint);
  return compiled.model.doors.filter((d) => d.floorId === floorId && !d.isWindow && !d.isExit);
}

export { AGENT_FILL };
