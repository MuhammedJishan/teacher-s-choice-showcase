import { describe, expect, it } from "vitest";
import { DEFAULT_AMBIENT_TEMP_K } from "@/lib/egress/core/fire/constants";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
  buildOccupantsForBlueprint,
  compileBlueprint,
  findRoomsByCapability,
  measureRoomExitDistanceM,
  parseFloorPlanSvgData,
  runUniversityEgress,
  serializeFloorPlanPayload,
  type SemanticCapability,
} from "@/lib/egress/university-blueprints";

describe("Phase 1 — Egress Core Foundation & Two University Blueprints", () => {
  it("compiles Acharya blueprint into a valid Egress Plan and fire geometry without error warnings", () => {
    const compiled = compileBlueprint(ACHARYA_UNIVERSITY_BLUEPRINT);

    expect(compiled.planResult.plan).not.toBeNull();
    const errors = compiled.warnings.filter((w) => w.severity === "error");
    expect(errors, JSON.stringify(errors.map((e) => `${e.code}: ${e.message}`))).toHaveLength(0);
    expect(compiled.planResult.warnings.filter((w) => w.severity === "error")).toHaveLength(0);

    const plan = compiled.planResult.plan!;
    expect(plan.floors).toHaveLength(3);
    expect(plan.stairLinks).toHaveLength(2);
    expect(plan.exits).toHaveLength(2);
    expect(compiled.fireGeometry.compartments.length).toBeGreaterThanOrEqual(18);
    expect(compiled.fireGeometry.compartments.length).toBeLessThanOrEqual(30);
  });

  it("compiles Northbridge University of Technology blueprint into a valid Egress Plan and fire geometry without error warnings", () => {
    const compiled = compileBlueprint(NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    expect(compiled.planResult.plan).not.toBeNull();
    const errors = compiled.warnings.filter((w) => w.severity === "error");
    expect(errors, JSON.stringify(errors.map((e) => `${e.code}: ${e.message}`))).toHaveLength(0);
    expect(compiled.planResult.warnings.filter((w) => w.severity === "error")).toHaveLength(0);

    const plan = compiled.planResult.plan!;
    expect(plan.floors).toHaveLength(3);
    expect(plan.stairLinks).toHaveLength(2);
    expect(plan.exits).toHaveLength(2);
    expect(compiled.fireGeometry.compartments.length).toBeGreaterThanOrEqual(18);
    expect(compiled.fireGeometry.compartments.length).toBeLessThanOrEqual(30);
  });

  it("enforces genuinely distinct multi-floor topologies, capacities, stair coordinates, and exits between the two universities", () => {
    const au = compileBlueprint(ACHARYA_UNIVERSITY_BLUEPRINT);
    const nt = compileBlueprint(NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    expect(au.blueprint.institutionName).toBe("Acharya");
    expect(nt.blueprint.institutionName).toBe("Northbridge University of Technology");

    // Distinct grid dimensions (64x44 vs 72x48)
    expect(au.blueprint.floors[1]!.widthCells).not.toBe(nt.blueprint.floors[1]!.widthCells);
    expect(au.blueprint.floors[1]!.heightCells).not.toBe(nt.blueprint.floors[1]!.heightCells);

    // Distinct stair positions & assembly points
    expect(au.blueprint.stairShafts[1]!.x0).not.toBe(nt.blueprint.stairShafts[1]!.x0);
    expect(au.blueprint.assemblyPoints.map((a) => a.name)).not.toEqual(
      nt.blueprint.assemblyPoints.map((a) => a.name),
    );

    // Distinct shortest-path egress distances from basement workshop/substation to an exit
    const auDist = measureRoomExitDistanceM(au, "au-floor-b1", "au-b1-workshop");
    const ntDist = measureRoomExitDistanceM(nt, "nt-floor-b1", "nt-b1-substation");
    expect(auDist).not.toBeNull();
    expect(ntDist).not.toBeNull();
    expect(auDist!.exitId).not.toBe(ntDist!.exitId);
    expect(Math.abs(auDist!.costSecondsApprox - ntDist!.costSecondsApprox)).toBeGreaterThan(0.1);
  });

  it("supports all required scenario capabilities on both universities", () => {
    const requiredCapabilities: SemanticCapability[] = [
      "classroom",
      "chemistry_lab",
      "eyewash",
      "fume_hood",
      "library_atrium",
      "cyclone_shelter",
      "windowless_core",
      "perimeter_glass",
      "basement_electrical",
      "drainage",
      "elevated_refuge",
      "dispatch_desk",
    ];

    for (const cap of requiredCapabilities) {
      expect(findRoomsByCapability(ACHARYA_UNIVERSITY_BLUEPRINT, cap).length).toBeGreaterThan(0);
      expect(findRoomsByCapability(NORTHBRIDGE_UNIVERSITY_BLUEPRINT, cap).length).toBeGreaterThan(0);
    }
  });

  it("reaches exits cleanly from every floor in non-fire mode without adding synthetic combustion/smoke", () => {
    for (const blueprint of [ACHARYA_UNIVERSITY_BLUEPRINT, NORTHBRIDGE_UNIVERSITY_BLUEPRINT]) {
      const compiled = compileBlueprint(blueprint);
      const agents = buildOccupantsForBlueprint(compiled);
      expect(agents.length).toBeGreaterThan(20);

      // Every single floor has at least one starting occupant
      const floorsRepresented = new Set(agents.map((a) => a.floorId));
      expect(floorsRepresented.size).toBe(3);

      const sim = runUniversityEgress({
        compiled,
        agents,
        durationS: 120,
        alarmTimeS: 2,
      });

      expect(sim.crowdResult.status).toBe("ok");
      expect(sim.crowdResult.summary).not.toBeNull();
      expect(sim.crowdResult.summary!.total).toBe(agents.length);
      expect(sim.crowdResult.summary!.out).toBe(agents.length);
      expect(sim.trajectory.frames).toBeGreaterThan(10);
      expect(sim.trajectory.n).toBe(agents.length);

      // Non-fire scenarios stay at ambient temperature with zero soot/CO/optical smoke
      for (const comp of sim.fireResult.compartments) {
        const lastIdx = comp.upperTempK.length - 1;
        expect(comp.upperTempK[lastIdx]).toBeCloseTo(DEFAULT_AMBIENT_TEMP_K, 4);
        expect(comp.upper.co[lastIdx]).toBe(0);
        expect(comp.upper.opticalDensityPerM[lastIdx]).toBe(0);
      }
    }
  });

  it("executes real two-zone CFAST compartment fire model only when fireConfig is supplied", () => {
    const au = compileBlueprint(ACHARYA_UNIVERSITY_BLUEPRINT);
    const agents = buildOccupantsForBlueprint(au, {
      "au-g-chem-304": 8,
      "au-f2-library": 6,
    });

    const sim = runUniversityEgress({
      compiled: au,
      agents,
      durationS: 90,
      alarmTimeS: 5,
      fireConfig: {
        compartmentId: "au-g-chem-304",
        floorId: "au-floor-0",
        growth: "fast",
        peakKW: 600,
      },
    });

    expect(sim.fireResult.status).toBe("ok");
    const labSeries = sim.fireResult.compartments.find((c) => c.id === "au-g-chem-304");
    expect(labSeries).toBeDefined();
    const maxTemp = Math.max(...Array.from(labSeries!.upperTempK));
    const maxSmoke = Math.max(...Array.from(labSeries!.upper.opticalDensityPerM));
    expect(maxTemp).toBeGreaterThan(DEFAULT_AMBIENT_TEMP_K + 20);
    expect(maxSmoke).toBeGreaterThan(0);

    expect(sim.crowdResult.status).toBe("ok");
    expect(sim.crowdResult.summary).not.toBeNull();
    expect(sim.crowdResult.summary!.out).toBe(agents.length);
  }, 15_000);

  it("reroutes multi-floor occupants cleanly when primary stairwell is blocked via Edit, and tracks trapped agents if all exits close", () => {
    // 1. Primary stairwell blocked on Northbridge Level 1 -> alternate Central Stair still succeeds
    const ntBlockedPrimaryStair = compileBlueprint(NORTHBRIDGE_UNIVERSITY_BLUEPRINT, [
      { kind: "setDoorOpen", doorId: "nt-f1-d-stw", open: false },
    ]);
    const ntAgents = buildOccupantsForBlueprint(ntBlockedPrimaryStair, {
      "nt-f1-library": 6,
    });
    const reroutedSim = runUniversityEgress({
      compiled: ntBlockedPrimaryStair,
      agents: ntAgents,
      durationS: 120,
      alarmTimeS: 2,
    });
    expect(reroutedSim.crowdResult.summary).not.toBeNull();
    expect(reroutedSim.crowdResult.summary!.out).toBe(6);

    // 2. Corridor isolated from all exits -> trapped occupants remain tracked as stillInside (never silently evacuated)
    const auBlockedRoom = compileBlueprint(ACHARYA_UNIVERSITY_BLUEPRINT, [
      { kind: "setDoorOpen", doorId: "au-g-d-chem", open: false },
    ]);
    const trappedDist = measureRoomExitDistanceM(auBlockedRoom, "au-floor-0", "au-g-chem-304");
    expect(trappedDist).toBeNull();

    const trappedAgents = buildOccupantsForBlueprint(auBlockedRoom, {
      "au-g-chem-304": 4,
    });
    const trappedSim = runUniversityEgress({
      compiled: auBlockedRoom,
      agents: trappedAgents,
      durationS: 30,
      alarmTimeS: 1,
    });
    expect(trappedSim.crowdResult.summary).not.toBeNull();
    expect(trappedSim.crowdResult.summary!.out).toBe(0);
    expect(trappedSim.crowdResult.summary!.stillInside).toBe(4);
  });

  it("serializes and deserializes versioned floor_plan_svg_data with full legacy SVG and NULL backward compatibility", () => {
    const floor = ACHARYA_UNIVERSITY_BLUEPRINT.floors[1]!;
    const encoded = serializeFloorPlanPayload(
      floor,
      ACHARYA_UNIVERSITY_BLUEPRINT.stairShafts.map((s) => s.id),
      '<svg viewBox="0 0 100 100"><rect /></svg>',
    );
    const parsedV1 = parseFloorPlanSvgData(encoded);
    expect(parsedV1.kind).toBe("egress_v1");
    if (parsedV1.kind === "egress_v1") {
      expect(parsedV1.payload.schemaVersion).toBe(1);
      expect(parsedV1.payload.floorId).toBe(floor.floorId);
      expect(parsedV1.payload.rooms.length).toBe(floor.rooms.length);
      expect(parsedV1.payload.legacySvg).toContain("<svg");
    }

    expect(parseFloorPlanSvgData(null)).toEqual({ kind: "empty" });
    expect(parseFloorPlanSvgData(undefined)).toEqual({ kind: "empty" });
    expect(parseFloorPlanSvgData("")).toEqual({ kind: "empty" });

    const legacySvg = '<svg width="400" height="300"></svg>';
    expect(parseFloorPlanSvgData(legacySvg)).toEqual({
      kind: "legacy_svg",
      svg: legacySvg,
    });

    expect(parseFloorPlanSvgData("{not valid json").kind).toBe("invalid");
    expect(
      parseFloorPlanSvgData(JSON.stringify({ readySphereEgress: { schemaVersion: 99 } })).kind,
    ).toBe("invalid");
  });
});
