import { describe, expect, it } from "vitest";
import {
  BUILDING_CATALOG,
  createBuildingSimulation,
  getBuildingRoute,
  setBuildingAlarm,
  setBuildingHazard,
  stepBuildingSimulation,
  toggleBuildingConnection,
  toggleClosedRoom,
} from "./building-digital-twin";

describe("configurable building digital twin", () => {
  it("provides two distinct building layouts with independent rooms", () => {
    const academic = BUILDING_CATALOG["academic-research"];
    const industrial = BUILDING_CATALOG["industrial-commercial"];
    expect(academic.rooms.map((room) => room.id)).toContain("chemistry-lab");
    expect(academic.rooms.map((room) => room.id)).toContain("physics-lab");
    expect(industrial.rooms.map((room) => room.id)).toContain("warehouse");
    expect(industrial.rooms.map((room) => room.id)).toContain("control-room");
    expect(academic.rooms.map((room) => room.id)).not.toEqual(industrial.rooms.map((room) => room.id));
  });

  it("routes around a blocked academic stairwell", () => {
    const normal = getBuildingRoute("academic-research", "chemistry-lab");
    const blocked = getBuildingRoute("academic-research", "chemistry-lab", ["east-corridor::north-stair"]);
    expect(normal).toContain("north-stair");
    expect(blocked).not.toContain("north-stair");
    expect(blocked).toContain("south-stair");
  });

  it("supports a separate industrial egress route", () => {
    const route = getBuildingRoute("industrial-commercial", "control-room");
    expect(route[0]).toBe("control-room");
    expect(BUILDING_CATALOG["industrial-commercial"].rooms.find((room) => room.id === route.at(-1))?.isExit).toBe(true);
  });

  it("moves the hazard origin only to a known room", () => {
    const initial = createBuildingSimulation("academic-research");
    expect(setBuildingHazard(initial, "physics-lab").hazardRoomId).toBe("physics-lab");
    expect(() => setBuildingHazard(initial, "missing-room")).toThrow("Unknown room");
  });

  it("activates alarm, advances the drill and records evacuation progress", () => {
    const initial = createBuildingSimulation("academic-research", { occupants: 40 });
    const next = stepBuildingSimulation(setBuildingAlarm(initial), 5);
    expect(next.elapsedSeconds).toBe(5);
    expect(next.hazardIntensity).toBeGreaterThan(0);
    expect(next.evacuated).toBeGreaterThan(0);
    expect(next.evacuated).toBeLessThanOrEqual(next.totalOccupants);
  });

  it("blocks and reopens a connection without mutating prior state", () => {
    const initial = createBuildingSimulation("industrial-commercial");
    const blocked = toggleBuildingConnection(initial, "warehouse", "loading-corridor");
    expect(blocked.blockedConnections).toContain("loading-corridor::warehouse");
    expect(initial.blockedConnections).toHaveLength(1);
    const reopened = toggleBuildingConnection(blocked, "loading-corridor", "warehouse");
    expect(reopened.blockedConnections).toHaveLength(1);
  });

  it("allocates every occupant exactly once, including a single occupant", () => {
    for (const buildingId of ["academic-research", "industrial-commercial"] as const) {
      for (const occupants of [1, 40, 137, 500]) {
        const state = createBuildingSimulation(buildingId, { occupants, seed: 7 });
        expect(Object.values(state.occupantsByRoom).reduce((sum, count) => sum + count, 0)).toBe(occupants);
        expect(state.occupantsByRoom).toEqual(
          createBuildingSimulation(buildingId, { occupants, seed: 7 }).occupantsByRoom,
        );
      }
    }
  });

  it("accumulates evacuation progress over short UI ticks", () => {
    let state = setBuildingAlarm(createBuildingSimulation("academic-research", { occupants: 1 }));
    for (let i = 0; i < 20; i++) state = stepBuildingSimulation(state, 0.1);
    expect(state.evacuated).toBe(1);
  });

  it("diffuses smoke one graph edge per tick without contaminating the outdoor assembly point", () => {
    const initial = setBuildingHazard(createBuildingSimulation("academic-research"), "chemistry-lab");
    const once = stepBuildingSimulation(initial, 1);
    const twice = stepBuildingSimulation(once, 1);
    expect(once.smokeByRoom["east-corridor"]).toBeGreaterThan(0);
    expect(once.smokeByRoom["north-stair"]).toBe(0);
    expect(once.smokeByRoom["assembly-yard"]).toBe(0);
    expect(twice.smokeByRoom["north-stair"]).toBeGreaterThan(0);
  });

  it("applies the industrial default blocked passage and normalizes reversed edge keys", () => {
    const state = createBuildingSimulation("industrial-commercial");
    expect(getBuildingRoute("industrial-commercial", "warehouse", state.blockedConnections))
      .not.toContain("loading-corridor");
    expect(getBuildingRoute("academic-research", "chemistry-lab", ["north-stair::east-corridor"]))
      .not.toContain("north-stair");
  });

  it("can close and reopen rooms and returns no route from a closed start", () => {
    const initial = createBuildingSimulation("academic-research");
    const closed = toggleClosedRoom(initial, "chemistry-lab");
    expect(getBuildingRoute("academic-research", "chemistry-lab", [], closed.closedRooms)).toEqual([]);
    expect(toggleClosedRoom(closed, "chemistry-lab").closedRooms).toEqual([]);
  });

  it("connects every room to a route or reports no route when all exits are cut off", () => {
    const academic = BUILDING_CATALOG["academic-research"];
    expect(academic.floors).toBe(2);
    for (const room of academic.rooms) {
      expect(room.floor).toBeGreaterThanOrEqual(0);
      expect(room.floor).toBeLessThan(academic.floors);
    }
    const cutOff = getBuildingRoute("academic-research", "chemistry-lab", [
      "north-stair::assembly-yard",
      "south-stair::assembly-yard",
    ]);
    expect(cutOff).toEqual([]);
  });
});
