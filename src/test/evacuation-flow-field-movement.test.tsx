import { describe, expect, it } from "vitest";
import { FlowFieldGrid } from "@/components/simulation-engine/flow-field";
import { EvacuationAgentEngine } from "@/components/simulation-engine/agent-engine";
import { DEFAULT_SCIENCE_LAB_OCCUPANTS } from "@/components/simulation-engine/scenario-data";
import { SimulatedOccupant } from "@/components/simulation-engine/types";

describe("ReadySphere Milestone 7.4 – Part B: 2D Flow-Field & Multi-Agent Evacuation Dynamics", () => {
  // 1. Grid Dimensions and Resolution
  it("initializes FlowFieldGrid with 50x27 cells matching 1000x540 viewport", () => {
    const grid = new FlowFieldGrid();
    expect(grid.width).toBe(1000);
    expect(grid.height).toBe(540);
    expect(grid.cellSize).toBe(20);
    expect(grid.cols).toBe(50);
    expect(grid.rows).toBe(27);

    // Verify origin cell
    const cell0 = grid.getCell(0, 0);
    expect(cell0).toBeDefined();
    expect(cell0?.worldX).toBe(10);
    expect(cell0?.worldY).toBe(10);
  });

  // 2. Static Obstacle Mapping
  it("correctly flags CAD facility perimeter walls and lab furniture as non-walkable", () => {
    const grid = new FlowFieldGrid();

    // Perimeter boundary: (10, 10) is outer margin -> non-walkable
    expect(grid.isPositionWalkable(10, 10, 5)).toBe(false);

    // Lab bench: Reagents Storage (minX: 65, minY: 110, maxX: 200, maxY: 195)
    expect(grid.isPositionWalkable(130, 150, 5)).toBe(false);

    // Lab bench: Chemical Solvent (minX: 225, minY: 180, maxX: 395, maxY: 295)
    expect(grid.isPositionWalkable(300, 240, 5)).toBe(false);

    // Lab furniture: Fume Hood 01 (minX: 65, minY: 280, maxX: 200, maxY: 425)
    expect(grid.isPositionWalkable(130, 350, 5)).toBe(false);

    // Central core pillar between stairwells (minX: 615, minY: 245, maxX: 745, maxY: 310)
    expect(grid.isPositionWalkable(680, 275, 5)).toBe(false);

    // Walkable floor area in Lab 304 between benches
    expect(grid.isPositionWalkable(140, 240, 5)).toBe(true);
  });

  // 3. Interior Wall and Doorway 15 Egress
  it("blocks interior dividing wall (x=480) while preserving Door 15 opening (y in 210..290) as walkable", () => {
    const grid = new FlowFieldGrid();

    // Dividing wall above Door 15 (y = 100) -> non-walkable
    expect(grid.isPositionWalkable(480, 100, 5)).toBe(false);

    // Dividing wall below Door 15 (y = 380) -> non-walkable
    expect(grid.isPositionWalkable(480, 380, 5)).toBe(false);

    // Door 15 egress opening (y = 250) -> WALKABLE!
    expect(grid.isPositionWalkable(480, 250, 5)).toBe(true);
  });

  // 4. BFS Distance Transform and Goal Initialization
  it("initializes goal cells at Central Lawn with distance 0 and propagates gradient into lab", () => {
    const grid = new FlowFieldGrid();

    // Goal cell in Central Lawn (x=880, y=260)
    const goalCell = grid.getCellAt(880, 260);
    expect(goalCell).toBeDefined();
    expect(goalCell?.distance).toBe(0);

    // East Corridor cell (x=540, y=160)
    const corridorCell = grid.getCellAt(540, 160);
    expect(corridorCell).toBeDefined();
    expect(corridorCell?.distance).toBeGreaterThan(0);
    expect(corridorCell?.distance).toBeLessThan(100);

    // Lab interior cell (x=320, y=250)
    const labCell = grid.getCellAt(320, 250);
    expect(labCell).toBeDefined();
    expect(labCell?.distance).toBeGreaterThan(corridorCell?.distance || 0);
  });

  // 5. Dynamic Route Recalculation on Stairwell A Obstruction
  it("dynamically redirects gradient vectors through Stairwell B when Stairwell A is blocked", () => {
    const grid = new FlowFieldGrid();

    // 1. Initial state (Stairwell A clear)
    expect(grid.isStairwellABlocked()).toBe(false);
    const stairwellACell = grid.getCellAt(650, 160);
    expect(stairwellACell?.walkable).toBe(true);

    // Vector in corridor junction (x=530, y=220) points toward Stairwell A (North/East)
    const clearVec = grid.getVectorAt(530, 220);
    expect(clearVec.x).toBeGreaterThan(0); // eastward

    // 2. Block Stairwell A
    grid.setStairwellABlocked(true);
    expect(grid.isStairwellABlocked()).toBe(true);

    // Stairwell A is now non-walkable obstacle
    const blockedCell = grid.getCellAt(650, 160);
    expect(blockedCell?.walkable).toBe(false);
    expect(blockedCell?.distance).toBe(Infinity);

    // Vector in corridor junction now redirects South toward West Corridor / Stairwell B!
    const blockedVec = grid.getVectorAt(530, 220);
    expect(blockedVec.y).toBeGreaterThan(0); // southward redirect towards Stairwell B

    // 3. Clear Stairwell A
    grid.setStairwellABlocked(false);
    expect(grid.isStairwellABlocked()).toBe(false);
    const restoredCell = grid.getCellAt(650, 160);
    expect(restoredCell?.walkable).toBe(true);
  });

  // 6. Continuous 2D Agent Movement (No Piecewise Hardcoded Snaps)
  it("advances agents continuously in 2D space without piecewise coordinate snapping", () => {
    const grid = new FlowFieldGrid();
    const testOccupants: SimulatedOccupant[] = [
      {
        id: "occ_test_1",
        name: "Test Runner",
        role: "student",
        status: "in_room",
        x: 320.0,
        y: 150.0,
        progress: 0,
        isPlayer: false,
      },
    ];

    const engine = new EvacuationAgentEngine(testOccupants);
    const startOcc = engine.getOccupants()[0]!;
    expect(startOcc.x).toBe(320);
    expect(startOcc.y).toBe(150);

    // Step physics by 100ms
    const step1 = engine.step(0.1, grid);
    const occ1 = step1[0]!;

    // Movement must be continuous floating-point advance
    expect(occ1.x).not.toBe(320);
    expect(Math.abs(occ1.x - 320)).toBeGreaterThan(1.0);
    expect(Math.abs(occ1.x - 320)).toBeLessThan(15.0); // smooth delta-time speed, not an abrupt piecewise jump of +100px!
    expect(typeof occ1.x).toBe("number");
    expect(typeof occ1.y).toBe("number");

    // After further stepping, agent navigates along flow field through lab
    for (let i = 0; i < 40; i++) {
      engine.step(0.1, grid);
    }
    const occAdvanced = engine.getOccupants()[0]!;
    expect(occAdvanced.x).not.toBe(occ1.x);
  });

  // 7. Collision Clamping: Agent does not penetrate lab benches
  it("prevents agents from walking through solid furniture benches", () => {
    const grid = new FlowFieldGrid();
    // Place agent right above Chemical Solvent Bench (y=180..295, x=225..395)
    const testOccupants: SimulatedOccupant[] = [
      {
        id: "occ_coll_test",
        name: "Collision Test Agent",
        role: "student",
        status: "in_room",
        x: 300.0,
        y: 172.0, // Just above bench top
        progress: 0,
        isPlayer: true,
      },
    ];

    const engine = new EvacuationAgentEngine(testOccupants);

    // Apply player input directed downward into the bench (dy = 1)
    for (let i = 0; i < 10; i++) {
      engine.step(0.05, grid, { dx: 0, dy: 1 });
    }

    const clampedOcc = engine.getOccupants()[0]!;
    // Agent must be clamped and NOT enter inside bench (y in 180..295)
    expect(clampedOcc.y).toBeLessThanOrEqual(180);
  });

  // 8. Soft Inter-Agent Separation Repulsion
  it("applies soft repulsive forces between overlapping agents to prevent stacking", () => {
    const grid = new FlowFieldGrid();
    // Place two agents at almost the exact same coordinate in walkable aisle
    const testOccupants: SimulatedOccupant[] = [
      {
        id: "occ_a",
        name: "Agent A",
        role: "student",
        status: "in_room",
        x: 350.0,
        y: 340.0,
        progress: 0,
        isPlayer: false,
      },
      {
        id: "occ_b",
        name: "Agent B",
        role: "student",
        status: "in_room",
        x: 352.0,
        y: 340.0,
        progress: 0,
        isPlayer: false,
      },
    ];

    const engine = new EvacuationAgentEngine(testOccupants);
    const initialDist = Math.hypot(
      testOccupants[0]!.x - testOccupants[1]!.x,
      testOccupants[0]!.y - testOccupants[1]!.y,
    );
    expect(initialDist).toBe(2);

    // Step physics
    for (let i = 0; i < 5; i++) {
      engine.step(0.05, grid);
    }

    const updated = engine.getOccupants();
    const updatedDist = Math.hypot(updated[0]!.x - updated[1]!.x, updated[0]!.y - updated[1]!.y);

    // Separation repulsion must have pushed them apart
    expect(updatedDist).toBeGreaterThan(initialDist);
  });

  // 9. Doorway Bottleneck Queuing
  it("decelerates agents queuing near Door 15 bottleneck when another agent is ahead", () => {
    const grid = new FlowFieldGrid();
    const testOccupants: SimulatedOccupant[] = [
      {
        id: "occ_front",
        name: "Front Agent",
        role: "student",
        status: "in_room",
        x: 480.0, // in doorway
        y: 250.0,
        progress: 30,
        isPlayer: false,
      },
      {
        id: "occ_back",
        name: "Back Agent",
        role: "student",
        status: "in_room",
        x: 460.0, // directly behind
        y: 250.0,
        progress: 25,
        isPlayer: false,
      },
    ];

    const engine = new EvacuationAgentEngine(testOccupants);

    // Step physics
    engine.step(0.1, grid);
    const agentBack = engine.getAgent("occ_back");

    expect(agentBack).toBeDefined();
    // Back agent's speed must be throttled due to front agent queuing
    expect(agentBack!.vx).toBeLessThan(70);
  });

  // 10. Player Manual Keyboard Steering
  it("overrides flow field when player provides manual keyboard input vector", () => {
    const grid = new FlowFieldGrid();
    const testOccupants: SimulatedOccupant[] = [
      {
        id: "occ_player",
        name: "You (Player)",
        role: "student",
        status: "in_room",
        x: 320.0,
        y: 150.0,
        progress: 0,
        isPlayer: true,
      },
    ];

    const engine = new EvacuationAgentEngine(testOccupants);

    // Press Up/W: dx = 0, dy = -1 (opposite of flow field east vector)
    engine.step(0.1, grid, { dx: 0, dy: -1 });

    const player = engine.getOccupants()[0]!;
    expect(player.y).toBeLessThan(150.0); // Moved upward in response to player keypress!
  });

  // 11. Arrival Detection and Assembly Slot Assignment
  it("transitions status to reached_muster and navigates into assigned muster slot at Central Lawn", () => {
    const grid = new FlowFieldGrid();
    const testOccupants: SimulatedOccupant[] = [
      {
        id: "occ_arriving",
        name: "Arriving Agent",
        role: "student",
        status: "evacuating_corridor",
        x: 818.0, // reached muster zone threshold (x >= 815)
        y: 270.0,
        progress: 95,
        isPlayer: false,
      },
    ];

    const engine = new EvacuationAgentEngine(testOccupants);

    // Step physics
    engine.step(0.1, grid);

    const occupant = engine.getOccupants()[0]!;
    expect(occupant.status).toBe("reached_muster");
    expect(occupant.progress).toBe(100);

    // After additional steps, agent should settle near slot coordinates (840, 295)
    for (let i = 0; i < 20; i++) {
      engine.step(0.1, grid);
    }

    const settled = engine.getOccupants()[0]!;
    expect(settled.x).toBeCloseTo(840, 0);
    expect(settled.y).toBeCloseTo(295, 0);
  });
});
