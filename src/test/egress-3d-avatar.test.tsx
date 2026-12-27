import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
} from "@/lib/egress/university-blueprints";
import {
  applyUniversityToScenarioConfig,
  resolveScenarioBinding,
} from "@/lib/egress/scenario-bindings";
import { compileBlueprintToScene3D } from "@/lib/egress/runtime/scene3d-builder";
import {
  createInitialAvatarState,
  MOBILITY_PROFILES,
  stepAvatarPhysics,
  transitionAvatarFloor,
} from "@/lib/egress/runtime/avatar-controller";
import { Egress3DGameCanvas } from "@/components/simulation-engine/visual-canvases/Egress3DGameCanvas";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";
import { getInteractiveScenario } from "@/components/simulation-engine/scenario-data";

describe("3D Avatar Simulation, Game Controller & Unified Label Alignment", () => {
  it("compiles distinct multi-floor 3D geometries and interactive props for Acharya and Northbridge", () => {
    const acharyaBind = resolveScenarioBinding("sim-2", ACHARYA_UNIVERSITY_BLUEPRINT);
    const northBind = resolveScenarioBinding("sim-2", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    const acharya3D = compileBlueprintToScene3D(ACHARYA_UNIVERSITY_BLUEPRINT, acharyaBind, []);
    const north3D = compileBlueprintToScene3D(NORTHBRIDGE_UNIVERSITY_BLUEPRINT, northBind, []);

    expect(acharya3D.floors.length).toBe(ACHARYA_UNIVERSITY_BLUEPRINT.floors.length);
    expect(north3D.floors.length).toBe(NORTHBRIDGE_UNIVERSITY_BLUEPRINT.floors.length);
    expect(acharya3D.stairFlights.length).toBeGreaterThan(0);
    expect(north3D.stairFlights.length).toBeGreaterThan(0);
    expect(acharya3D.musterSite.name).not.toBe(north3D.musterSite.name);
    expect(acharya3D.interactiveProps.some((p) => p.objectId === "solvent_burner")).toBe(true);
    expect(north3D.interactiveProps.some((p) => p.objectId === "muster_point")).toBe(true);
  });

  it("enforces Rossolov et al. dual mobility profiles (Walking vs Wheelchair half-height) and wall collision", () => {
    expect(MOBILITY_PROFILES.walking.eyeHeightM).toBe(1.65);
    expect(MOBILITY_PROFILES.wheelchair.eyeHeightM).toBe(0.95);
    expect(MOBILITY_PROFILES.wheelchair.cruiseSpeedMps).toBeLessThan(
      MOBILITY_PROFILES.walking.cruiseSpeedMps,
    );

    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const scene3d = compileBlueprintToScene3D(NORTHBRIDGE_UNIVERSITY_BLUEPRINT, binding, []);
    let avatar = createInitialAvatarState(scene3d, { mobilityMode: "walking" });

    // Walk forward smoothly
    for (let i = 0; i < 15; i += 1) {
      avatar = stepAvatarPhysics(
        avatar,
        { forward: 1, strafe: 0, turnYaw: 0, sprint: false },
        scene3d,
        0.05,
      );
    }
    expect(avatar.distanceTravelledM).toBeGreaterThan(0.5);

    // Closed door creates a physical collider
    const closedScene = compileBlueprintToScene3D(NORTHBRIDGE_UNIVERSITY_BLUEPRINT, binding, [
      { kind: "setDoorOpen", doorId: binding.primaryStairDoorId, open: false },
    ]);
    const activeFloor = closedScene.floors.find((f) => f.floorId === avatar.floorId)!;
    expect(activeFloor.colliders.some((c) => c.source === "closed_door")).toBe(true);

    // Vertical stairwell transition moves avatar elevation cleanly to upper floor
    const upperFloor = closedScene.floors.find((f) => f.floorNumber > 0)!;
    const ascended = transitionAvatarFloor(avatar, closedScene, upperFloor.floorId);
    expect(ascended.floorId).toBe(upperFloor.floorId);
    expect(ascended.yM).toBe(upperFloor.elevationM);
  });

  it("renders 3D Game Controller HUD with mobility mode, camera POV, virtual D-Pad, and [E] interact action", () => {
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const onInteract = vi.fn();
    const onFloorChange = vi.fn();

    render(
      <Egress3DGameCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        edits={[]}
        activeFloorId={binding.startingFloor.floorId}
        onActiveFloorChange={onFloorChange}
        playback={null}
        interactionState={{}}
        isPlaying={false}
        onObjectInteract={onInteract}
      />,
    );

    expect(screen.getByTestId("egress-3d-game-viewport")).toBeInTheDocument();
    expect(screen.getByTestId("avatar-current-room")).toHaveTextContent(binding.startingRoom.name);

    // Toggle Mobility Mode -> Wheelchair
    fireEvent.click(screen.getByTestId("mobility-mode-wheelchair"));
    expect(screen.getByTestId("egress-3d-fallback-surface")).toHaveTextContent("0.95m eye level");

    // Toggle Camera Perspective -> 1st Person
    fireEvent.click(screen.getByTestId("camera-perspective-toggle"));
    expect(screen.getByTestId("camera-perspective-toggle")).toHaveTextContent("1st-Person POV");

    // Virtual controller movement increases distance travelled
    fireEvent.click(screen.getByTestId("controller-move-forward"));
    expect(screen.getByTestId("avatar-distance-travelled")).not.toHaveTextContent("Moved: 0.0m");
  });

  it("eliminates all Room 101 / Sports Field / 0-of-8 headcount / 52m mismatches on Northbridge sim-1", async () => {
    const base = getInteractiveScenario("sim-1");
    const hydrated = applyUniversityToScenarioConfig(base, NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const expectedTotal = Object.values(binding.occupancyByRoomId).reduce((a, b) => a + b, 0);

    const { container } = render(
      <SimulationWorkspace
        scenario={hydrated}
        universityBlueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        preferSynchronousEgress
        isGuest={false}
        isPersisted={true}
        onExit={vi.fn()}
        onSaveResult={vi.fn()}
      />,
    );

    const fullText = container.textContent ?? "";
    expect(fullText).not.toContain("Room 101");
    expect(fullText).not.toContain("Sports Field");
    expect(fullText).not.toContain("52m");
    expect(fullText).toContain(binding.startingRoom.name);
    expect(fullText).toContain(binding.musterPoint.name);

    // KPI Total Occupants and Cohort Roster denominator match 1:1
    expect(screen.getByTestId("kpi-total")).toHaveTextContent(String(expectedTotal));
    expect(screen.getByTestId("evacuated-count-badge")).toHaveTextContent(`0 / ${expectedTotal}`);

    // Can switch cleanly between 3D Avatar Game and 2D Blueprint in the unified stage
    expect(await screen.findByTestId("egress-3d-game-viewport")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("view-mode-2d-btn"));
    expect(screen.getByTestId("egress-2d-canvas")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("view-mode-3d-btn"));
    expect(await screen.findByTestId("egress-3d-game-viewport")).toBeInTheDocument();
  });
});
