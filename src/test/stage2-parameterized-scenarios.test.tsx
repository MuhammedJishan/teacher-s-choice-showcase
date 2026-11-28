import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getInitialInteractionState,
  getScenarioAdapter,
} from "@/components/simulation-engine/scenario-adapters";
import { getInteractiveScenario } from "@/components/simulation-engine/scenario-data";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe("Phase 2B Stage 2 — Parameterized Scenarios (sim-1, sim-4, sim-quake-2, sim-flood-2)", () => {
  const mockOnExit = vi.fn();
  const mockOnSaveResult = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sim-1 (Classroom Evacuation): renders Room 101 variant, enforces seal-before-muster, ignores Lab 304 IDs, scores +120 XP, and resets cleanly", () => {
    const scenario = getInteractiveScenario("sim-1");
    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Correct Room 101 canvas variant and no Lab 304 elements
    expect(screen.getByTestId("classroom-evacuation-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("interactive-solvent-burner")).not.toBeInTheDocument();
    expect(screen.queryByTestId("interactive-fume-hood")).not.toBeInTheDocument();

    // 2. Correct Room 101 sensor IDs
    expect(screen.getByTestId("sensor-card-IOT-MQ2-101")).toBeInTheDocument();
    expect(screen.getByTestId("sensor-card-IOT-DHT22-101")).toBeInTheDocument();
    expect(screen.getByTestId("classroom-smoke-badge")).toHaveTextContent("IOT-MQ2-101");
    expect(screen.getByTestId("classroom-temp-badge")).toHaveTextContent("IOT-DHT22-101");

    // 3. Initial objectives incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("objective-obj_seal_room")).toBeInTheDocument();
    expect(screen.getByTestId("objective-obj_muster_headcount")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("incomplete-drill-error")).toBeInTheDocument();
    expect(screen.queryByTestId("simulation-results-screen")).not.toBeInTheDocument();

    // 4. Order enforcement: muster blocked before classroom is sealed
    fireEvent.click(screen.getByTestId("interactive-sports-field-muster"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("event-log-container")).toHaveTextContent(/seal/i);

    // 5. Adapter rejects unrelated Lab 304 object IDs
    const adapter = getScenarioAdapter("sim-1");
    const unrelatedResult = adapter.onObjectClick(
      "solvent_burner",
      getInitialInteractionState("sim-1"),
      scenario.sensors,
    );
    expect(unrelatedResult.statePatch).toBeUndefined();
    expect(unrelatedResult.completedObjectiveIds ?? []).toHaveLength(0);

    // 6. Intended Room 101 triggers in correct order
    fireEvent.click(screen.getByTestId("interactive-seal-room"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-MQ2-101")).toHaveTextContent("85");

    fireEvent.click(screen.getByTestId("button-sports-field-muster"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");

    // 7. Debrief checkpoint & completion (+120 XP)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_back_hand"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+120");

    // 8. Reset restores initial incomplete state
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.queryByTestId("simulation-results-screen")).not.toBeInTheDocument();
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
  });

  it("sim-4 (Library Smoke Escape): renders Library Atrium graph, enforces bypass before courtyard muster, scores +250 XP, and resets cleanly", () => {
    const scenario = getInteractiveScenario("sim-4");
    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Library Atrium variant and 5 nodes
    expect(screen.getByTestId("library-atrium-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("graph-node-node_library_atrium")).toHaveTextContent("Atrium");
    expect(screen.getByTestId("graph-node-node_central_open_stair")).toHaveTextContent(
      "Central Open Stair",
    );
    expect(screen.getByTestId("graph-node-node_isolated_fire_stair")).toHaveTextContent(
      "Isolated Fire Stair",
    );
    expect(screen.getByTestId("graph-node-node_ground_reading_room")).toHaveTextContent(
      "Ground Reading Room",
    );
    expect(screen.getByTestId("graph-node-node_east_courtyard")).toHaveTextContent(
      "East Courtyard",
    );

    // 2. Correct sensor ID
    expect(screen.getByTestId("sensor-card-IOT-MQ2-LIB")).toBeInTheDocument();
    expect(screen.getByTestId("sensor-reading-IOT-MQ2-LIB")).toHaveTextContent("380");

    // 3. Initial incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("incomplete-drill-error")).toBeInTheDocument();

    // 4. Order enforcement: East Courtyard muster blocked until Central Open Stair is bypassed
    fireEvent.click(screen.getByTestId("graph-node-node_east_courtyard"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    // 5. Intended interactions
    fireEvent.click(screen.getByTestId("toggle-atrium-stair"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");
    expect(screen.getByTestId("route-status-badge")).toHaveTextContent(
      "Bypass via Isolated Fire Stair",
    );

    fireEvent.click(screen.getByTestId("graph-node-node_east_courtyard"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");

    // 6. Debrief checkpoint & completion (+250 XP)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_chimney_stack"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+250");

    // 7. Reset
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
  });

  it("sim-quake-2 (Campus Seismic Evacuation): renders exterior campus variant, enforces facade inspection before center ground, scores +180 XP, and resets cleanly", () => {
    const scenario = getInteractiveScenario("sim-quake-2");
    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Exterior canvas variant & no classroom indoor DCH buttons
    expect(screen.getByTestId("campus-seismic-exterior-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("button-toggle-dch")).not.toBeInTheDocument();
    expect(screen.queryByTestId("interactive-door-wedge")).not.toBeInTheDocument();

    // 2. Sensor ID
    expect(screen.getByTestId("sensor-card-IOT-ADXL-ATH")).toBeInTheDocument();

    // 3. Initial incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("incomplete-drill-error")).toBeInTheDocument();

    // 4. Order enforcement: center ground muster blocked before facade perimeter inspection
    fireEvent.click(screen.getByTestId("interactive-center-ground"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    // 5. Intended interactions
    fireEvent.click(screen.getByTestId("interactive-facade-perimeter"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");

    fireEvent.click(screen.getByTestId("button-center-ground"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");

    // 6. Debrief checkpoint & completion (+180 XP)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_15x_height"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+180");

    // 7. Reset
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
  });

  it("sim-flood-2 (Basement Vertical Evacuation): renders basement variant, enforces 3-phase breaker before ascent, logs ALERT on violation, scores +200 XP, and resets cleanly", () => {
    const scenario = getInteractiveScenario("sim-flood-2");
    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Basement variant & no exterior culvert controls
    expect(screen.getByTestId("basement-flood-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("interactive-sandbags")).not.toBeInTheDocument();
    expect(screen.queryByTestId("interactive-storm-drain")).not.toBeInTheDocument();

    // 2. Sensor ID
    expect(screen.getByTestId("sensor-card-IOT-US-BASE")).toBeInTheDocument();
    expect(screen.getByTestId("sensor-reading-IOT-US-BASE")).toHaveTextContent("95");

    // 3. Initial incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("incomplete-drill-error")).toBeInTheDocument();

    // 4. Order enforcement: wading to stairwell blocked with ALERT until 3-phase power isolated
    fireEvent.click(screen.getByTestId("interactive-first-floor-corridor"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("event-log-container")).toHaveTextContent(/ALERT/);

    // 5. Intended interactions
    fireEvent.click(screen.getByTestId("interactive-machinery-breaker"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");

    fireEvent.click(screen.getByTestId("button-ascend-first-floor"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");

    // 6. Debrief checkpoint & completion (+200 XP)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_cut_3phase"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+200");

    // 7. Reset
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
  });

  it("preserves existing sim-2 Science Lab Fire controls and telemetry unaffected by Stage 2 sim-1 classroom variant", () => {
    const sim2 = getInteractiveScenario("sim-2");
    render(
      <SimulationWorkspace
        scenario={sim2}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    expect(screen.queryByTestId("classroom-evacuation-canvas")).not.toBeInTheDocument();
    expect(screen.getByTestId("interactive-solvent-burner")).toBeInTheDocument();
    expect(screen.getByTestId("interactive-fume-hood")).toBeInTheDocument();
    expect(screen.getByTestId("sensor-card-IOT-MQ2-304")).toBeInTheDocument();
    expect(screen.getByTestId("sensor-card-IOT-DHT22-304")).toBeInTheDocument();
  });
});
