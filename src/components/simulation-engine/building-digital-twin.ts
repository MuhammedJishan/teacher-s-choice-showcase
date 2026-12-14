/**
 * Configurable building digital-twin primitives.
 *
 * This is an educational scenario engine. It is not a certified fire/smoke
 * solver and must not be used as a substitute for an approved evacuation plan.
 */

export type BuildingKind = "academic-research" | "industrial-commercial";
export type BuildingRoomKind =
  | "laboratory" | "classroom" | "workshop" | "warehouse" | "server-room"
  | "office" | "corridor" | "stairwell" | "lobby" | "assembly";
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
  occupantsByRoom: Record<string, number>;
  evacuatedByRoom: Record<string, number>;
  totalOccupants: number;
  evacuated: number;
  evacuationCredit: number;
  seed: number;
  eventLog: string[];
}
export interface BuildingSimulationOptions {
  occupants?: number;
  seed?: number;
}

const ACADEMIC_ROOMS: BuildingRoom[] = [
  { id: "chemistry-lab", name: "Chemistry Laboratory", kind: "laboratory", floor: 0, capacity: 24, x: 24, y: 28, width: 180, height: 112, connections: ["east-corridor"] },
  { id: "physics-lab", name: "Physics Laboratory", kind: "laboratory", floor: 0, capacity: 20, x: 24, y: 176, width: 180, height: 112, connections: ["west-corridor"] },
  { id: "electronics-lab", name: "Electronics Laboratory", kind: "laboratory", floor: 1, capacity: 18, x: 24, y: 28, width: 180, height: 112, connections: ["east-corridor-upper"] },
  { id: "classroom", name: "Teaching Room", kind: "classroom", floor: 1, capacity: 32, x: 24, y: 176, width: 180, height: 112, connections: ["west-corridor-upper"] },
  { id: "east-corridor", name: "East Corridor", kind: "corridor", floor: 0, capacity: 40, x: 250, y: 28, width: 190, height: 112, connections: ["chemistry-lab", "north-stair", "main-lobby"] },
  { id: "west-corridor", name: "West Corridor", kind: "corridor", floor: 0, capacity: 40, x: 250, y: 176, width: 190, height: 112, connections: ["physics-lab", "south-stair", "main-lobby"] },
  { id: "east-corridor-upper", name: "Upper East Corridor", kind: "corridor", floor: 1, capacity: 30, x: 250, y: 28, width: 190, height: 112, connections: ["electronics-lab", "north-stair-upper"] },
  { id: "west-corridor-upper", name: "Upper West Corridor", kind: "corridor", floor: 1, capacity: 30, x: 250, y: 176, width: 190, height: 112, connections: ["classroom", "south-stair-upper"] },
  { id: "north-stair-upper", name: "North Stairwell (Upper)", kind: "stairwell", floor: 1, capacity: 24, x: 480, y: 28, width: 100, height: 112, connections: ["north-stair"] },
  { id: "south-stair-upper", name: "South Stairwell (Upper)", kind: "stairwell", floor: 1, capacity: 24, x: 480, y: 176, width: 100, height: 112, connections: ["south-stair"] },
  { id: "north-stair", name: "North Stairwell", kind: "stairwell", floor: 0, capacity: 24, x: 480, y: 28, width: 100, height: 112, connections: ["east-corridor", "north-stair-upper", "assembly-yard"] },
  { id: "south-stair", name: "South Stairwell", kind: "stairwell", floor: 0, capacity: 24, x: 480, y: 176, width: 100, height: 112, connections: ["west-corridor", "south-stair-upper", "assembly-yard"] },
  { id: "main-lobby", name: "Main Lobby", kind: "lobby", floor: 0, capacity: 60, x: 620, y: 96, width: 120, height: 112, connections: ["east-corridor", "west-corridor"] },
  { id: "assembly-yard", name: "Outdoor Assembly Area", kind: "assembly", floor: 0, capacity: 300, x: 790, y: 96, width: 140, height: 112, connections: ["north-stair", "south-stair"], isExit: true, isAssemblyPoint: true },
];

const INDUSTRIAL_ROOMS: BuildingRoom[] = [
  { id: "control-room", name: "Electrical Control Room", kind: "laboratory", floor: 0, capacity: 8, x: 24, y: 28, width: 180, height: 112, connections: ["service-corridor"] },
  { id: "workshop", name: "Mechanical Workshop", kind: "workshop", floor: 0, capacity: 26, x: 24, y: 176, width: 180, height: 112, connections: ["service-corridor"] },
  { id: "warehouse", name: "Storage Warehouse", kind: "warehouse", floor: 0, capacity: 18, x: 250, y: 28, width: 190, height: 112, connections: ["service-corridor", "loading-corridor"] },
  { id: "server-room", name: "Server & Data Room", kind: "server-room", floor: 1, capacity: 6, x: 24, y: 28, width: 180, height: 112, connections: ["office-corridor"] },
  { id: "service-corridor", name: "Service Corridor", kind: "corridor", floor: 0, capacity: 35, x: 480, y: 28, width: 180, height: 112, connections: ["control-room", "workshop", "warehouse", "loading-corridor"] },
  { id: "loading-corridor", name: "Loading Bay Passage", kind: "corridor", floor: 0, capacity: 24, x: 700, y: 28, width: 150, height: 112, connections: ["warehouse", "service-corridor", "loading-exit"] },
  { id: "office-corridor", name: "Office Corridor", kind: "corridor", floor: 1, capacity: 24, x: 250, y: 176, width: 180, height: 112, connections: ["server-room", "office", "protected-stair"] },
  { id: "office", name: "Operations Office", kind: "office", floor: 1, capacity: 16, x: 480, y: 176, width: 150, height: 112, connections: ["office-corridor", "protected-stair"] },
  { id: "protected-stair", name: "Protected Stairwell", kind: "stairwell", floor: 1, capacity: 30, x: 700, y: 176, width: 100, height: 112, connections: ["office-corridor", "office", "service-corridor", "main-exit"] },
  { id: "loading-exit", name: "Loading Bay Exit", kind: "assembly", floor: 0, capacity: 120, x: 880, y: 28, width: 100, height: 112, connections: ["loading-corridor"], isExit: true, isAssemblyPoint: true },
  { id: "main-exit", name: "External Safe Assembly", kind: "assembly", floor: 1, capacity: 180, x: 880, y: 176, width: 120, height: 112, connections: ["protected-stair"], isExit: true, isAssemblyPoint: true },
];

export const BUILDING_CATALOG: Record<BuildingKind, BuildingDefinition> = {
  "academic-research": {
    id: "academic-research",
    name: "Academic & Research Complex",
    description: "Two-floor academic complex with laboratories, teaching rooms and two stairwells.",
    floors: 2,
    defaultHazardRoomId: "chemistry-lab",
    rooms: ACADEMIC_ROOMS,
  },
  "industrial-commercial": {
    id: "industrial-commercial",
    name: "Industrial & Commercial Complex",
    description: "Two-floor industrial complex with workshop, warehouse, control, server and office spaces.",
    floors: 2,
    defaultHazardRoomId: "control-room",
    defaultBlockedConnection: ["warehouse", "loading-corridor"],
    rooms: INDUSTRIAL_ROOMS,
  },
};

function edgeKey(a: string, b: string): string {
  return [a, b].sort().join("::");
}

function getNeighbors(building: BuildingDefinition, roomId: string): string[] {
  return building.rooms
    .filter((room) => room.id === roomId || room.connections.includes(roomId))
    .flatMap((room) => room.id === roomId ? room.connections : [room.id])
    .filter((id, index, all) => all.indexOf(id) === index);
}

function allocateOccupants(building: BuildingDefinition, total: number, seed: number): Record<string, number> {
  const occupiable = building.rooms.filter((room) =>
    !room.isExit && !room.isAssemblyPoint &&
    ["laboratory", "classroom", "workshop", "warehouse", "server-room", "office"].includes(room.kind),
  );
  const capacityTotal = occupiable.reduce((sum, room) => sum + room.capacity, 0);
  const allocations = occupiable.map((room) => {
    const exact = total * room.capacity / capacityTotal;
    return { id: room.id, count: Math.floor(exact), remainder: exact - Math.floor(exact) };
  });
  let unallocated = total - allocations.reduce((sum, item) => sum + item.count, 0);
  // Seeded tie-break keeps equal-remainder allocations reproducible for a given seed.
  const tie = (id: string) => {
    let hash = seed >>> 0;
    for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    return hash;
  };
  const ranked = [...allocations].sort((a, b) =>
    b.remainder - a.remainder || tie(a.id) - tie(b.id) || a.id.localeCompare(b.id),
  );
  for (let i = 0; i < unallocated; i++) ranked[i % ranked.length].count++;
  return Object.fromEntries(building.rooms.map((room) => [
    room.id, allocations.find((item) => item.id === room.id)?.count ?? 0,
  ]));
}

export function createBuildingSimulation(
  buildingId: BuildingKind,
  options: BuildingSimulationOptions = {},
): BuildingSimulationState {
  const building = BUILDING_CATALOG[buildingId];
  const totalOccupants = Math.max(1, Math.min(500, Math.floor(options.occupants ?? 80)));
  const seed = Math.floor(options.seed ?? 1) >>> 0;
  const initialSmoke = Object.fromEntries(building.rooms.map((room) => [room.id, 0]));
  const initialEvacuated = Object.fromEntries(building.rooms.map((room) => [room.id, 0]));
  const defaultBlocked = building.defaultBlockedConnection
    ? [edgeKey(...building.defaultBlockedConnection)]
    : [];
  return {
    buildingId, elapsedSeconds: 0, alarmActive: false,
    hazardRoomId: building.defaultHazardRoomId, hazardIntensity: 0,
    blockedConnections: defaultBlocked, closedRooms: [], smokeByRoom: initialSmoke,
    occupantsByRoom: allocateOccupants(building, totalOccupants, seed),
    evacuatedByRoom: initialEvacuated, totalOccupants, evacuated: 0,
    evacuationCredit: 0, seed,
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

export function toggleClosedRoom(state: BuildingSimulationState, roomId: string): BuildingSimulationState {
  const building = BUILDING_CATALOG[state.buildingId];
  if (!building.rooms.some((room) => room.id === roomId)) throw new Error(`Unknown room: ${roomId}`);
  const closed = state.closedRooms.includes(roomId);
  return {
    ...state,
    closedRooms: closed ? state.closedRooms.filter((id) => id !== roomId) : [...state.closedRooms, roomId],
    eventLog: [...state.eventLog, `Room ${roomId} ${closed ? "reopened" : "closed"}.`],
  };
}

function shortestRoute(
  building: BuildingDefinition,
  start: string,
  blocked: Set<string>,
  closed: Set<string>,
): string[] {
  if (closed.has(start)) return [];
  const startRoom = building.rooms.find((room) => room.id === start);
  if (!startRoom) return [];
  if (startRoom.isExit) return [start];
  const queue: Array<{ id: string; path: string[] }> = [{ id: start, path: [start] }];
  const visited = new Set([start]);
  while (queue.length) {
    const current = queue.shift()!;
    const room = building.rooms.find((item) => item.id === current.id);
    for (const next of getNeighbors(building, current.id)) {
      if (visited.has(next) || closed.has(next) || blocked.has(edgeKey(current.id, next))) continue;
      const nextRoom = building.rooms.find((item) => item.id === next);
      if (!nextRoom) continue;
      const path = [...current.path, next];
      if (nextRoom.isExit) return path;
      visited.add(next);
      queue.push({ id: next, path });
    }
  }
  return [];
}

export function stepBuildingSimulation(state: BuildingSimulationState, seconds = 1): BuildingSimulationState {
  const dt = Math.max(0, Math.min(10, seconds));
  if (dt === 0) return state;
  const building = BUILDING_CATALOG[state.buildingId];
  const intensity = Math.min(100, state.hazardIntensity + dt * (state.alarmActive ? 2.4 : 1.2));

  // Inject the source first, then diffuse from an immutable snapshot so room
  // iteration order cannot cause multi-hop propagation in a single tick.
  const previousSmoke = { ...state.smokeByRoom };
  previousSmoke[state.hazardRoomId] = Math.min(
    100, (previousSmoke[state.hazardRoomId] ?? 0) + intensity * dt * 0.025,
  );
  const nextSmoke = { ...previousSmoke };
  const blocked = new Set(state.blockedConnections.map((key) => {
    const [a, b] = key.split("::");
    return a && b ? edgeKey(a, b) : key;
  }));
  const closed = new Set(state.closedRooms);
  for (const room of building.rooms) {
    if (room.isAssemblyPoint || closed.has(room.id)) continue;
    const level = previousSmoke[room.id] ?? 0;
    for (const neighborId of getNeighbors(building, room.id)) {
      const neighbor = building.rooms.find((item) => item.id === neighborId);
      if (!neighbor || neighbor.isAssemblyPoint || closed.has(neighborId) || blocked.has(edgeKey(room.id, neighborId))) continue;
      nextSmoke[neighborId] = Math.min(100, (nextSmoke[neighborId] ?? 0) + level * dt * 0.002);
    }
  }

  let evacuated = state.evacuated;
  let evacuationCredit = state.evacuationCredit;
  const evacuatedByRoom = { ...state.evacuatedByRoom };
  if (state.alarmActive && evacuated < state.totalOccupants) {
    evacuationCredit += dt * 1.8;
    let remaining = Math.min(state.totalOccupants - evacuated, Math.floor(evacuationCredit));
    evacuationCredit -= Math.floor(evacuationCredit);
    const sourceRooms = building.rooms.filter((room) =>
      (state.occupantsByRoom[room.id] ?? 0) > 0 && !closed.has(room.id),
    );
    for (const room of sourceRooms) {
      if (remaining <= 0) break;
      const route = shortestRoute(building, room.id, blocked, closed);
      if (!route.length || (nextSmoke[room.id] ?? 0) >= 75) continue;
      const available = Math.max(0,
        (state.occupantsByRoom[room.id] ?? 0) - (evacuatedByRoom[room.id] ?? 0),
      );
      const moved = Math.min(remaining, available);
      evacuatedByRoom[room.id] = (evacuatedByRoom[room.id] ?? 0) + moved;
      evacuated += moved;
      remaining -= moved;
    }
    // Preserve unserved credit so blocked routes do not silently discard progress.
    if (remaining > 0) evacuationCredit += remaining;
  }
  return {
    ...state,
    elapsedSeconds: state.elapsedSeconds + dt,
    hazardIntensity: intensity,
    smokeByRoom: nextSmoke,
    evacuatedByRoom,
    evacuated,
    evacuationCredit,
    eventLog: state.eventLog,
  };
}

export function getBuildingRoute(
  buildingId: BuildingKind,
  startRoomId: string,
  blockedConnections: string[] = [],
  closedRooms: string[] = [],
): string[] {
  const building = BUILDING_CATALOG[buildingId];
  if (!building.rooms.some((room) => room.id === startRoomId)) return [];
  const blocked = new Set(blockedConnections.map((key) => {
    const [a, b] = key.split("::");
    return a && b ? edgeKey(a, b) : key;
  }));
  return shortestRoute(building, startRoomId, blocked, new Set(closedRooms));
}
