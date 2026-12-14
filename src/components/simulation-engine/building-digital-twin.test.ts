import { describe, expect, it } from "vitest";
import {
  BUILDING_CATALOG,
  createBuildingSimulation,
  getBuildingRoute,
  setBuildingAlarm,
  setBuildingHazard,
  stepBuildingSimulation,
  toggleBuildingConnection,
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
    const alarmed = setBuildingAlarm(initial);
    const next = stepBuildingSimulation(alarmed, 5);
    expect(next.elapsedSeconds).toBe(5);
    expect(next.hazardIntensity).toBeGreaterThan(0);
    expect(next.evacuated).toBeGreaterThan(0);
    expect(next.evacuated).toBeLessThanOrEqual(next.totalOccupants);
  });

  it("blocks and reopens a connection without mutating prior state", () => {
    const initial = createBuildingSimulation("industrial-commercial");
    const blocked = toggleBuildingConnection(initial, "warehouse", "loading-corridor");
    expect(blocked.blockedConnections).toContain("loading-corridor::warehouse");
    expect(initial.blockedConnections).toHaveLength(0);
    const reopened = toggleBuildingConnection(blocked, "loading-corridor", "warehouse");
    expect(reopened.blockedConnections).toHaveLength(0);
  });
});
