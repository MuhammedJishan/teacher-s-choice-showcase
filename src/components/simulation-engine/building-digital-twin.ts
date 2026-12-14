/**
 * Configurable building digital-twin primitives.
 *
 * This is an educational, deterministic scenario engine. It is not a
 * certified fire/smoke solver or a substitute for an approved evacuation plan.
 */

export type BuildingKind = "academic-research" | "industrial-commercial";
export type BuildingRoomKind =
  | "laboratory"
  | "classroom"
  | "workshop"
  | "warehouse"
  | "server-room"
  | "office"
  | "corridor"
  | "stairwell"
  | "lobby"
  | "assembly";
export type HazardKind = "fire";

export interface BuildingRoom {
  id: string;
  name: string;
  kind: BuildingRoomKind;
  floor: number;
  capacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
  connections: string[];
  isExit?: boolean;
  isAssemblyPoint?: boolean;
}
export interface BuildingDefinition {
  id: BuildingKind;
  name: string;
  description: string;
  floors: number;
  rooms: BuildingRoom[];
  defaultHazardRoomId: string;
  defaultBlockedConnection?: readonly [string, string];
}
export interface BuildingSimulationState {
  buildingId: BuildingKind;
  elapsedSeconds: number;
  alarmActive: boolean;
  hazardRoomId: string;
  hazardIntensity: number;
  blockedConnections: string[];
  closedRooms: string[];
  smokeByRoom: Record<string, number>;
  evacuatedByRoom: Record<string, number>;
  totalOccupants: number;
  evacuated: number;
  eventLog: string[];
}
export interface BuildingSimulationOptions {
  occupants?: number;
  seed?: number;
}

export const BUILDING_CATALOG: Record<BuildingKind, BuildingDefinition> = {
  "academic-research": {
    id: "academic-research",
    name: "Academic & Research Complex",
    description: "Chemistry, physics, electronics and teaching spaces connected by two stairwells.",
    floors: 3,
    defaultHazardRoomId: "chemistry-lab",
    rooms: [
      { id: "chemistry-lab", name: "Chemistry Laboratory", kind: "laboratory", floor: 0, capacity: 24, x: 24, y: 28, width: 180, height: 112, connections: ["east-corridor"] },
      { id: "physics-lab", name: "Physics Laboratory", kind: "laboratory", floor: 0, capacity: 20, x: 24, y: 176, width: 180, height: 112, connections: ["west-corridor"] },
      { id: "electronics-lab", name: "Electronics Laboratory", kind: "laboratory", floor: 1, capacity: 18, x: 24, y: 28, width: 180, height: 112, connections: ["east-corridor"] },
      { id: "classroom", name: "Teaching Room", kind: "classroom", floor: 1, capacity: 32, x: 24, y: 176, width: 180, height: 112, connections: ["west-corridor"] },
      { id: "east-corridor", name: "East Corridor", kind: "corridor", floor: 0, capacity: 40, x: 250, y: 28, width: 190, height: 112, connections: ["chemistry-lab", "north-stair", "main-lobby"] },
      { id: "west-corridor", name: "West Corridor", kind: "corridor", floor: 0, capacity: 40, x: 250, y: 176, width: 190, height: 112, connections: ["physics-lab", "south-stair", "main-lobby"] },
      { id: "north-stair", name: "North Stairwell", kind: "stairwell", floor: 0, capacity: 24, x: 480, y: 28, width: 100, height: 112, connections: ["east-corridor", "assembly-yard"] },
      { id: "south-stair", name: "South Stairwell", kind: "stairwell", floor: 0, capacity: 24, x: 480, y: 176, width: 100, height: 112, connections: ["west-corridor", "assembly-yard"] },
      { id: "main-lobby", name: "Main Lobby", kind: "lobby", floor: 0, capacity: 60, x: 620, y: 96, width: 120, height: 112, connections: ["east-corridor", "west-corridor", "assembly-yard"] },
      { id: "assembly-yard", name: "Outdoor Assembly Area", kind: "assembly", floor: 0, capacity: 300, x: 790, y: 96, width: 140, height: 112, connections: ["north-stair", "south-stair", "main-lobby"], isExit: true, isAssemblyPoint: true },
    ],
  },
  "industrial-commercial": {
    id: "industrial-commercial",
    name: "Industrial & Commercial Complex",
    description: "Workshop, warehouse, electrical control, server and office spaces with separated egress paths.",
    floors: 2,
    defaultHazardRoomId: "control-room",
    defaultBlockedConnection: ["warehouse", "loading-corridor"],
    rooms: [
      { id: "control-room", name: "Electrical Control Room", kind: "laboratory", floor: 0, capacity: 8, x: 24, y: 28, width: 180, height: 112, connections: ["service-corridor"] },
      { id: "workshop", name: "Mechanical Workshop", kind: "workshop", floor: 0, capacity: 26, x: 24, y: 176, width: 180, height: 112, connections: ["service-corridor"] },
      { id: "warehouse", name: "Storage Warehouse", kind: "warehouse", floor: 0, capacity: 18, x: 250, y: 28, width: 190, height: 112, connections: ["service-corridor", "loading-corridor"] },
      { id: "server-room", name: "Server & Data Room", kind: "server-room", floor: 1, capacity: 6, x: 250, y: 176, width: 190, height: 112, connections: ["office-corridor"] },
      { id: "service-corridor", name: "Service Corridor", kind: "corridor", floor: 0, capacity: 35, x: 480, y: 28, width: 180, height: 112, connections: ["control-room", "workshop", "warehouse", "loading-corridor"] },
      { id: "loading-corridor", name: "Loading Bay Passage", kind: "corridor", floor: 0, capacity: 24, x: 700, y: 28, width: 150, height: 112, connections: ["warehouse", "service-corridor", "loading-exit"] },
      { id: "office-corridor", name: "Office Corridor", kind: "corridor", floor: 1, capacity: 24, x: 480, y: 176, width: 180, height: 112, connections: ["server-room", "office", "protected-stair"] },
      { id: "office", name: "Operations Office", kind: "office", floor: 1, capacity: 16, x: 700, y: 176, width: 150, height: 112, connections: ["office-corridor", "protected-stair"] },
      { id: "protected-stair", name: "Protected Stairwell", kind: "stairwell", floor: 1, capacity: 30, x: 880, y: 176, width: 100, height: 112, connections: ["office-corridor", "office", "main-exit"] },
      { id: "loading-exit", name: "Loading Bay Exit", kind: "assembly", floor: 0, capacity: 120, x: 880, y: 28, width: 100, height: 112, connections: ["loading-corridor"], isExit: true, isAssemblyPoint: true },
      { id: "main-exit", name: "External Safe Assembly", kind: "assembly", floor: 0, capacity: 180, x: 1020, y: 176, width: 120, height: 112, connections: ["protected-stair"], isExit: true, isAssemblyPoint: true },
    ],
  },
};

function edgeKey(a: string, b: string): string {
  return [a, b].sort().join("::");
}

export function createBuildingSimulation(
  buildingId: BuildingKind,
  options: BuildingSimulationOptions = {},
): BuildingSimulationState {
  const building = BUILDING_CATALOG[buildingId];
  const totalOccupants = Math.max(1, Math.min(500, Math.floor(options.occupants ?? 80)));
  const initialSmoke = Object.fromEntries(building.rooms.map((room) => [room.id, 0]));
  const initialEvacuated = Object.fromEntries(building.rooms.map((room) => [room.id, 0]));
  return {
    buildingId, elapsedSeconds: 0, alarmActive: false,
    hazardRoomId: building.defaultHazardRoomId, hazardIntensity: 0,
    blockedConnections: [], closedRooms: [], smokeByRoom: initialSmoke,
    evacuatedByRoom: initialEvacuated, totalOccupants, evacuated: 0,
    eventLog: ["Scenario loaded. Activate the alarm to begin the drill."],
  };
}

export function setBuildingAlarm(state: BuildingSimulationState): BuildingSimulationState {
  if (state.alarmActive) return state;
  return { ...state, alarmActive: true, eventLog: [...state.eventLog, "Alarm activated; occupants begin responding."] };
}

export function setBuildingHazard(state: BuildingSimulationState, roomId: string): BuildingSimulationState {
  const building = BUILDING_CATALOG[state.buildingId];
  if (!building.rooms.some((room) => room.id === roomId)) throw new Error(`Unknown room: ${roomId}`);
  return { ...state, hazardRoomId: roomId, eventLog: [...state.eventLog, `Hazard origin moved to ${roomId}.`] };
}

export function toggleBuildingConnection(state: BuildingSimulationState, a: string, b: string): BuildingSimulationState {
  const key = edgeKey(a, b);
  const blocked = state.blockedConnections.includes(key);
  return {
    ...state,
    blockedConnections: blocked ? state.blockedConnections.filter((item) => item !== key) : [...state.blockedConnections, key],
    eventLog: [...state.eventLog, `Passage ${a} ↔ ${b} ${blocked ? "reopened" : "blocked"}.`],
  };
}

function shortestRoute(building: BuildingDefinition, start: string, blocked: Set<string>, closed: Set<string>): string[] {
  const queue: Array<{ id: string; path: string[] }> = [{ id: start, path: [start] }];
  const visited = new Set([start]);
  while (queue.length) {
    const current = queue.shift()!;
    const room = building.rooms.find((item) => item.id === current.id);
    if (room?.isExit) return current.path;
    for (const next of room?.connections ?? []) {
      if (visited.has(next) || closed.has(next) || blocked.has(edgeKey(current.id, next))) continue;
      visited.add(next);
      queue.push({ id: next, path: [...current.path, next] });
    }
  }
  return [];
}

export function stepBuildingSimulation(state: BuildingSimulationState, seconds = 1): BuildingSimulationState {
  const dt = Math.max(0, Math.min(10, seconds));
  if (dt === 0) return state;
  const building = BUILDING_CATALOG[state.buildingId];
  const smoke = { ...state.smokeByRoom };
  const intensity = Math.min(100, state.hazardIntensity + dt * (state.alarmActive ? 2.4 : 1.2));
  smoke[state.hazardRoomId] = Math.min(100, (smoke[state.hazardRoomId] ?? 0) + intensity * dt * 0.025);
  for (const room of building.rooms) {
    const level = smoke[room.id] ?? 0;
    for (const neighborId of room.connections) {
      if (state.closedRooms.includes(room.id) || state.closedRooms.includes(neighborId)) continue;
      if (state.blockedConnections.includes(edgeKey(room.id, neighborId))) continue;
      smoke[neighborId] = Math.min(100, (smoke[neighborId] ?? 0) + level * dt * 0.002);
    }
  }

  let evacuated = state.evacuated;
  const evacuatedByRoom = { ...state.evacuatedByRoom };
  if (state.alarmActive) {
    const sourceRooms = building.rooms.filter((room) => !room.isExit && !room.isAssemblyPoint);
    const target = Math.min(state.totalOccupants - evacuated, Math.max(0, Math.floor(dt * 1.8)));
    let remaining = target;
    for (const room of sourceRooms) {
      if (remaining <= 0) break;
      const route = shortestRoute(building, room.id, new Set(state.blockedConnections), new Set(state.closedRooms));
      if (!route.length || (smoke[room.id] ?? 0) >= 75) continue;
      const occupantsHere = Math.max(0, Math.round(state.totalOccupants * room.capacity / sourceRooms.reduce((sum, item) => sum + item.capacity, 0)) - (evacuatedByRoom[room.id] ?? 0));
      const moved = Math.min(remaining, occupantsHere);
      evacuatedByRoom[room.id] = (evacuatedByRoom[room.id] ?? 0) + moved;
      evacuated += moved;
      remaining -= moved;
    }
  }
  return {
    ...state, elapsedSeconds: state.elapsedSeconds + dt, hazardIntensity: intensity,
    smokeByRoom: smoke, evacuatedByRoom, evacuated,
    eventLog: state.eventLog,
  };
}

export function getBuildingRoute(buildingId: BuildingKind, startRoomId: string, blockedConnections: string[] = []): string[] {
  const building = BUILDING_CATALOG[buildingId];
  if (!building.rooms.some((room) => room.id === startRoomId)) return [];
  return shortestRoute(building, startRoomId, new Set(blockedConnections), new Set());
}
