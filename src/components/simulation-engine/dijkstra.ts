/**
 * ReadySphere – Shared Dijkstra Shortest Path & Evacuation Routing Engine
 * Milestone 7.3 – Digital Twin Integration + Interactive Evacuation Simulation
 */

export interface EvacuationGraphNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  isOrigin?: boolean;
  isDestination?: boolean;
  blocked?: boolean;
  sensorId?: string;
  sensorStatus?: "nominal" | "warning" | "critical";
  zone?: "room" | "corridor" | "stairwell" | "muster";
}

export interface EvacuationGraphEdge {
  from: string;
  to: string;
  weight: number; // distance in meters
  label: string;
}

export interface DijkstraRouteResult {
  path: string[];
  totalDistance: number;
  isRecalculated: boolean;
  status: "optimal_primary" | "recalculated_secondary" | "compromised";
}

/**
 * Computes shortest evacuation path using Dijkstra's algorithm.
 * Recomputes in-memory without external side-effects when nodes are blocked.
 */
export function computeDijkstraShortestPath(
  nodes: EvacuationGraphNode[],
  edges: EvacuationGraphEdge[],
  startId: string,
  endId: string,
  blockedNodeIds: Set<string>,
): DijkstraRouteResult {
  const distances = new Map<string, number>();
  const previous = new Map<string, string | null>();
  const unvisited = new Set<string>();

  nodes.forEach((n) => {
    distances.set(n.id, Infinity);
    previous.set(n.id, null);
    unvisited.add(n.id);
  });

  if (blockedNodeIds.has(startId) || blockedNodeIds.has(endId)) {
    return {
      path: [],
      totalDistance: Infinity,
      isRecalculated: false,
      status: "compromised",
    };
  }

  distances.set(startId, 0);

  // Build adjacency list (bi-directional for campus corridors)
  const adj = new Map<string, Array<{ to: string; weight: number }>>();
  nodes.forEach((n) => adj.set(n.id, []));

  edges.forEach((e) => {
    const fromList = adj.get(e.from) || [];
    fromList.push({ to: e.to, weight: e.weight });
    adj.set(e.from, fromList);

    const toList = adj.get(e.to) || [];
    toList.push({ to: e.from, weight: e.weight });
    adj.set(e.to, toList);
  });

  while (unvisited.size > 0) {
    let current: string | null = null;
    let minDistance = Infinity;

    unvisited.forEach((id) => {
      const dist = distances.get(id) ?? Infinity;
      if (dist < minDistance) {
        minDistance = dist;
        current = id;
      }
    });

    if (current === null || minDistance === Infinity) {
      break;
    }

    if (current === endId) {
      break;
    }

    unvisited.delete(current);

    if (blockedNodeIds.has(current) && current !== startId) {
      continue;
    }

    const currentDist = distances.get(current) ?? Infinity;
    const neighbors = adj.get(current) || [];
    for (const neighbor of neighbors) {
      if (!unvisited.has(neighbor.to)) continue;
      if (blockedNodeIds.has(neighbor.to)) continue;

      const alt = currentDist + neighbor.weight;
      const neighborDist = distances.get(neighbor.to) ?? Infinity;
      if (alt < neighborDist) {
        distances.set(neighbor.to, alt);
        previous.set(neighbor.to, current);
      }
    }
  }

  // Reconstruct path
  const path: string[] = [];
  let curr: string | null = endId;
  while (curr) {
    path.unshift(curr);
    curr = previous.get(curr) ?? null;
  }

  if (path[0] === startId) {
    const isBlockedActive = blockedNodeIds.size > 0;
    return {
      path,
      totalDistance: distances.get(endId) ?? Infinity,
      isRecalculated: isBlockedActive,
      status: isBlockedActive ? "recalculated_secondary" : "optimal_primary",
    };
  }

  return {
    path: [],
    totalDistance: Infinity,
    isRecalculated: false,
    status: "compromised",
  };
}

/**
 * Standard demonstration graph for Chemistry Laboratory Block Ground Floor
 */
export const SCIENCE_LAB_DEMO_NODES: EvacuationGraphNode[] = [
  {
    id: "node_lab304",
    label: "Lab 304",
    sublabel: "Distillation Bench Origin",
    x: 280,
    y: 240,
    isOrigin: true,
    zone: "room",
    sensorId: "IOT-MQ2-304",
    sensorStatus: "critical",
  },
  {
    id: "node_door15",
    label: "Door 15 Frame",
    sublabel: "Lab Egress Latch",
    x: 590,
    y: 240,
    zone: "corridor",
    sensorId: "IOT-DOOR-09",
    sensorStatus: "warning",
  },
  {
    id: "node_corridor_east",
    label: "East Corridor",
    sublabel: "Primary Hallway Route",
    x: 680,
    y: 170,
    zone: "corridor",
    sensorId: "IOT-MCP-10",
    sensorStatus: "nominal",
  },
  {
    id: "node_stairwell_a",
    label: "North Stairwell A",
    sublabel: "Primary Fire Stair",
    x: 770,
    y: 130,
    zone: "stairwell",
    sensorId: "IOT-FIRE-01",
    sensorStatus: "nominal",
  },
  {
    id: "node_corridor_west",
    label: "West Corridor",
    sublabel: "Secondary Bypass Route",
    x: 240,
    y: 450,
    zone: "corridor",
    sensorStatus: "nominal",
  },
  {
    id: "node_stairwell_b",
    label: "South Exit Stair B",
    sublabel: "Secondary Fire Stair",
    x: 560,
    y: 450,
    zone: "stairwell",
    sensorStatus: "nominal",
  },
  {
    id: "node_concourse",
    label: "Ground Concourse",
    sublabel: "Main Building Lobby",
    x: 740,
    y: 300,
    zone: "corridor",
    sensorStatus: "nominal",
  },
  {
    id: "node_muster",
    label: "Central Lawn",
    sublabel: "Designated Safe Assembly Point",
    x: 830,
    y: 440,
    isDestination: true,
    zone: "muster",
  },
];

export const SCIENCE_LAB_DEMO_EDGES: EvacuationGraphEdge[] = [
  { from: "node_lab304", to: "node_door15", weight: 8, label: "8m" },
  { from: "node_door15", to: "node_corridor_east", weight: 12, label: "12m" },
  { from: "node_corridor_east", to: "node_stairwell_a", weight: 14, label: "14m" },
  { from: "node_stairwell_a", to: "node_concourse", weight: 18, label: "18m" },
  { from: "node_concourse", to: "node_muster", weight: 15, label: "15m" },

  // Alternative Western Egress Branch
  { from: "node_lab304", to: "node_corridor_west", weight: 16, label: "16m" },
  { from: "node_corridor_west", to: "node_stairwell_b", weight: 22, label: "22m" },
  { from: "node_stairwell_b", to: "node_muster", weight: 18, label: "18m" },
];
