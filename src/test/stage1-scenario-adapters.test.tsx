import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  applySensorReadingUpdate,
  evaluateSensorStatus,
  getScenarioAdapter,
  getScenarioEducationalFeedback,
  resolveSensorId,
} from "@/components/simulation-engine/scenario-adapters";
import {
  INTERACTIVE_SCENARIOS,
  getInteractiveScenario,
} from "@/components/simulation-engine/scenario-data";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";
import { SCENARIO_TO_MODULE_MAP } from "@/lib/curriculum-canonical";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe("Phase 2B Stage 1 — Scenario Adapters, Dynamic Telemetry & Canonical Mappings", () => {
  const mockOnExit = vi.fn();
  const mockOnSaveResult = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("evaluates unit-aware thresholds for all supported sensor units", () => {
    expect(evaluateSensorStatus({ sensorId: "IOT-MQ2-304", unit: "PPM" }, 50)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-MQ2-304", unit: "PPM" }, 150)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-MQ2-304", unit: "PPM" }, 310)).toBe("critical");

    // Chemical vapor stricter thresholds
    expect(evaluateSensorStatus({ sensorId: "IOT-MQ2-304B", unit: "PPM" }, 40)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-MQ2-304B", unit: "PPM" }, 100)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-MQ2-304B", unit: "PPM" }, 220)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-DHT22-304", unit: "°C" }, 28)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-DHT22-304", unit: "°C" }, 42)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-DHT22-304", unit: "°C" }, 58)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-ADXL345-AC2", unit: "g" }, 0.05)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-ADXL345-AC2", unit: "g" }, 0.2)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-ADXL345-AC2", unit: "g" }, 0.4)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-US-FL01", unit: "cm" }, 15)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-US-FL01", unit: "cm" }, 50)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-US-FL01", unit: "cm" }, 90)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-RAIN-02", unit: "mm/hr" }, 10)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-RAIN-02", unit: "mm/hr" }, 35)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-RAIN-02", unit: "mm/hr" }, 85)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-WIND-01", unit: "km/h" }, 40)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-WIND-01", unit: "km/h" }, 90)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-WIND-01", unit: "km/h" }, 135)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-PWR-01", unit: "Amps" }, 0)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-PWR-01", unit: "Amps" }, 15)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-PWR-01", unit: "Amps" }, 50)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-COMMS-01", unit: "% Link" }, 95)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-COMMS-01", unit: "% Link" }, 60)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-COMMS-01", unit: "% Link" }, 20)).toBe("critical");

    expect(evaluateSensorStatus({ sensorId: "IOT-PIR-302", unit: "Binary" }, 1)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-PIR-302", unit: "Binary" }, 0)).toBe("warning");
    expect(evaluateSensorStatus({ sensorId: "IOT-DOOR-09", unit: "State" }, 1)).toBe("nominal");
    expect(evaluateSensorStatus({ sensorId: "IOT-DOOR-09", unit: "State" }, 0)).toBe("warning");
  });

  it("resolves sensor IDs dynamically from the active scenario configuration", () => {
    const sim1 = getInteractiveScenario("sim-1");
    expect(resolveSensorId(sim1.sensors, { unit: "PPM" })).toBe("IOT-MQ2-101");
    expect(resolveSensorId(sim1.sensors, { unit: "°C" })).toBe("IOT-DHT22-101");

    const updated = applySensorReadingUpdate(sim1.sensors, { unit: "PPM" }, 45);
    expect(updated.updatedSensorId).toBe("IOT-MQ2-101");
    expect(updated.sensors[0]?.status).toBe("nominal");
    expect(updated.sensors[0]?.displayReading).toBe("45 PPM");
  });

  it("maps all 12 scenario titles in INTERACTIVE_SCENARIOS to canonical curriculum modules", () => {
    const allScenarios = Object.values(INTERACTIVE_SCENARIOS);
    expect(allScenarios).toHaveLength(12);

    for (const scenario of allScenarios) {
      const mapping = SCENARIO_TO_MODULE_MAP[scenario.title];
      expect(mapping, `Missing SCENARIO_TO_MODULE_MAP entry for "${scenario.title}"`).toBeDefined();
    }
  });

  it("scopes 2D flow-field physics strictly to scenarios with usesFlowField=true", () => {
    expect(getScenarioAdapter("sim-2").usesFlowField).toBe(true);
    expect(getScenarioAdapter("sim-3").usesFlowField).toBe(false);
    expect(getScenarioAdapter("sim-quake-1").usesFlowField).toBe(false);
    expect(getScenarioAdapter("sim-flood-1").usesFlowField).toBe(false);

    vi.useFakeTimers();
    const quakeScenario = getInteractiveScenario("sim-quake-1");
    render(
      <SimulationWorkspace
        scenario={quakeScenario}
        isGuest={true}
        isPersisted={false}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    fireEvent.click(screen.getByTestId("start-drill-btn"));
    act(() => {
      vi.advanceTimersByTime(15000);
    });

    // Flow-field occupants must NOT evacuate automatically in earthquake scenario
    expect(screen.getByTestId("evacuation-percentage-badge")).toHaveTextContent("0% Evacuated");
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 4");
  });

  it(
    "preserves full interactive completion for sim-3, sim-quake-1, and sim-flood-1 with scenario-specific feedback",
    () => {
    // 1. sim-3 Blocked Stairwell
    const sim3 = getInteractiveScenario("sim-3");
    const view3 = render(
      <SimulationWorkspace
        scenario={sim3}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );
    fireEvent.click(screen.getByTestId("toggle-stairwell-a"));
    fireEvent.click(screen.getByTestId("graph-node-node_muster"));
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_crawl"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith("Blocked Stairwell", 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+180");
    view3.unmount();

    // 2. sim-quake-1 Earthquake Classroom Drill
    vi.clearAllMocks();
    const quake = getInteractiveScenario("sim-quake-1");
    const viewQuake = render(
      <SimulationWorkspace
        scenario={quake}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );
    fireEvent.click(screen.getByTestId("button-toggle-dch"));
    fireEvent.click(screen.getByTestId("interactive-power-switch"));
    fireEvent.click(screen.getByTestId("interactive-door-wedge"));
    fireEvent.click(screen.getByTestId("interactive-safe-field"));
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_stairs_rush"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith("Earthquake Classroom Drill", 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+140");
    viewQuake.unmount();

    // 3. sim-flood-1 Campus Flood Inundation Drill
    vi.clearAllMocks();
    const flood = getInteractiveScenario("sim-flood-1");
    const viewFlood = render(
      <SimulationWorkspace
        scenario={flood}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );
    fireEvent.click(screen.getByTestId("interactive-sandbags"));
    fireEvent.click(screen.getByTestId("interactive-basement-power"));
    fireEvent.click(screen.getByTestId("interactive-storm-drain"));
    fireEvent.click(screen.getByTestId("button-ascend-refuge"));
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_water_force"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledWith("Campus Flood Inundation Drill", 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+160");
    viewFlood.unmount();

    // Scenario-specific feedback exists for every scenario
    for (const s of Object.values(INTERACTIVE_SCENARIOS)) {
      expect(getScenarioEducationalFeedback(s).length).toBeGreaterThanOrEqual(2);
    }
  },
    15_000,
  );
});
