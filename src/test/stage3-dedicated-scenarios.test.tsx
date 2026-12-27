import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getInteractiveScenario } from "@/components/simulation-engine/scenario-data";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe("Phase 2B Stage 3 — Dedicated Hazard Interfaces (sim-cyclone-1, sim-cyclone-2, sim-med-1, sim-med-2)", () => {
  const mockOnExit = vi.fn();
  const mockOnSaveResult = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sim-cyclone-1 (Severe Cyclonic Storm Shelter Drill): dedicated CycloneShelterCanvas, shutter-before-shelter order, weather-radio checkpoint, +180 XP once, and Reset", () => {
    const scenario = getInteractiveScenario("sim-cyclone-1");
    expect(scenario.id).toBe("sim-cyclone-1");
    expect(scenario.canvasType).toBe("cyclone_shelter");

    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Dedicated CycloneShelterCanvas & no earthquake classroom controls
    expect(screen.getByTestId("cyclone-shelter-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("button-toggle-dch")).not.toBeInTheDocument();
    expect(screen.queryByTestId("interactive-door-wedge")).not.toBeInTheDocument();

    // 2. Correct sensor ID and unit (IOT-WIND-01, km/h)
    expect(screen.getByTestId("sensor-card-IOT-WIND-01")).toBeInTheDocument();
    expect(screen.getByTestId("cyclone-wind-badge")).toHaveTextContent("IOT-WIND-01: 135 km/h");

    // 3. Initial objectives incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("objective-obj_secure_shutters")).toBeInTheDocument();
    expect(screen.getByTestId("objective-obj_shelter_interior")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("incomplete-drill-error")).toBeInTheDocument();

    // 4. Invalid order blocked: cannot shelter in core before shutters are secured
    fireEvent.click(screen.getByTestId("button-shelter-interior"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("event-log-container")).toHaveTextContent(/storm shutters/i);

    // 5. Flag exposed glass perimeter, lock shutters, retreat to windowless core
    fireEvent.click(screen.getByTestId("interactive-glass-perimeter"));
    fireEvent.click(screen.getByTestId("button-secure-shutters"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-WIND-01")).toHaveTextContent("85");

    fireEvent.click(screen.getByTestId("button-shelter-interior"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");
    expect(screen.getByTestId("cyclone-cohort-sheltered")).toBeInTheDocument();
    expect(screen.getByTestId("sensor-reading-IOT-WIND-01")).toHaveTextContent("55");

    // 6. Weather-radio checkpoint & completion (+180 XP, saved once)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_stay_interior_radio"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledTimes(1);
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+180");

    // 7. Reset restores initial state
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.queryByTestId("simulation-results-screen")).not.toBeInTheDocument();
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-WIND-01")).toHaveTextContent("135");
  }, 15000);

  it("sim-cyclone-2 (Post-Cyclone Hazard Egress): dedicated PostCycloneEgressCanvas, unsafe conductor failure & retry, perimeter-before-obstruction order, +220 XP once", () => {
    const scenario = getInteractiveScenario("sim-cyclone-2");
    expect(scenario.id).toBe("sim-cyclone-2");
    expect(scenario.canvasType).toBe("post_cyclone_egress");

    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Dedicated PostCycloneEgressCanvas & no exterior flood controls
    expect(screen.getByTestId("post-cyclone-egress-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("interactive-sandbags")).not.toBeInTheDocument();
    expect(screen.queryByTestId("interactive-storm-drain")).not.toBeInTheDocument();

    // 2. Correct sensor ID and unit (IOT-PWR-01, Amps)
    expect(screen.getByTestId("sensor-card-IOT-PWR-01")).toBeInTheDocument();
    expect(screen.getByTestId("cyclone-power-badge")).toHaveTextContent("IOT-PWR-01: 42 Amps");

    // 3. Initial incomplete & failure test on unsafe downed-cable approach
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("objective-obj_avoid_downed_lines")).toBeInTheDocument();
    expect(screen.getByTestId("objective-obj_clear_perimeter")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("unsafe-approach-conductor"));
    expect(screen.getByTestId("simulation-failure-screen")).toBeInTheDocument();
    expect(screen.getByTestId("failure-xp-display")).toHaveTextContent("0 XP");
    expect(mockOnSaveResult).not.toHaveBeenCalled();

    // 4. Retry restores initial clean state
    fireEvent.click(screen.getByTestId("retry-drill-btn"));
    expect(screen.queryByTestId("simulation-failure-screen")).not.toBeInTheDocument();
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-PWR-01")).toHaveTextContent("42");

    // 5. Invalid order blocked: cannot log route obstruction before 10m power buffer is set
    fireEvent.click(screen.getByTestId("button-report-obstructions"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    // 6. Intended interactions + telemetry update + checkpoint + completion (+220 XP saved once)
    fireEvent.click(screen.getByTestId("button-set-exclusion-perimeter"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-PWR-01")).toHaveTextContent("15");

    fireEvent.click(screen.getByTestId("button-report-obstructions"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-PWR-01")).toHaveTextContent("0");

    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_treat_live_10m"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledTimes(1);
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+220");

    // 7. Reset
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-PWR-01")).toHaveTextContent("42");
  });

  it("sim-med-1 (Science Lab Chemical Smoke Triage): dedicated ChemicalTriageCanvas, 15-min eyewash duration enforcement, disclaimer, fresh-air triage, +140 XP once, and Reset", () => {
    const scenario = getInteractiveScenario("sim-med-1");
    expect(scenario.id).toBe("sim-med-1");
    expect(scenario.canvasType).toBe("chemical_triage");

    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Dedicated ChemicalTriageCanvas + educational disclaimer + no Lab 304 fire controls
    expect(screen.getByTestId("chemical-triage-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("chemical-triage-disclaimer")).toBeInTheDocument();
    expect(screen.queryByTestId("interactive-solvent-burner")).not.toBeInTheDocument();

    // 2. Sensor ID & unit (IOT-MQ2-304B, PPM)
    expect(screen.getByTestId("sensor-card-IOT-MQ2-304B")).toBeInTheDocument();
    expect(screen.getByTestId("chemical-vapor-badge")).toHaveTextContent("IOT-MQ2-304B: 220 PPM");

    // 3. Initial objectives incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("objective-obj_eyewash_flush")).toBeInTheDocument();
    expect(screen.getByTestId("objective-obj_fresh_air")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("incomplete-drill-error")).toBeInTheDocument();

    // 4. Invalid order: activating eyewash blocked before vapor source isolated
    fireEvent.click(screen.getByTestId("button-activate-eyewash"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    // 5. Isolate vapor source -> 110 PPM, then activate eyewash -> STILL incomplete (0 / 15 min)
    fireEvent.click(screen.getByTestId("button-isolate-vapor"));
    expect(screen.getByTestId("sensor-reading-IOT-MQ2-304B")).toHaveTextContent("110");

    fireEvent.click(screen.getByTestId("button-activate-eyewash"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("eyewash-timer-badge")).toHaveTextContent("0 / 15 min");

    // Cannot move casualty to fresh air before 15-min flush finishes
    fireEvent.click(screen.getByTestId("button-move-fresh-air"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    // 6. Advance simulated 15-min flush (5 -> 10 -> 15 min)
    fireEvent.click(screen.getByTestId("button-advance-eyewash"));
    expect(screen.getByTestId("eyewash-timer-badge")).toHaveTextContent("5 / 15 min");
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    fireEvent.click(screen.getByTestId("button-advance-eyewash"));
    expect(screen.getByTestId("eyewash-timer-badge")).toHaveTextContent("10 / 15 min");
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    fireEvent.click(screen.getByTestId("button-advance-eyewash"));
    expect(screen.getByTestId("eyewash-timer-badge")).toHaveTextContent("15 / 15 min");
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");

    // 7. Move casualty to Upwind Fresh-Air Triage Area -> 35 PPM, completes obj_fresh_air
    fireEvent.click(screen.getByTestId("button-move-fresh-air"));
    expect(screen.getByTestId("casualty-in-fresh-air")).toBeInTheDocument();
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-MQ2-304B")).toHaveTextContent("35");

    // 8. Symptom/triage checkpoint & completion (+140 XP saved once)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_fresh_air_sds"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledTimes(1);
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+140");

    // 9. Reset restores 0 / 2 and 0 / 15 min
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("eyewash-timer-badge")).toHaveTextContent("0 / 15 min");
    expect(screen.getByTestId("sensor-reading-IOT-MQ2-304B")).toHaveTextContent("220");
  });

  it("sim-med-2 (Campus Dispatch Emergency Report Drill): dedicated EmergencyDispatchCanvas, 5-field validation & review preview, separate Gate 1 escort, +160 XP once, and Reset", () => {
    const scenario = getInteractiveScenario("sim-med-2");
    expect(scenario.id).toBe("sim-med-2");
    expect(scenario.canvasType).toBe("emergency_dispatch");

    render(
      <SimulationWorkspace
        scenario={scenario}
        isGuest={false}
        isPersisted={true}
        onExit={mockOnExit}
        onSaveResult={mockOnSaveResult}
      />,
    );

    // 1. Dedicated EmergencyDispatchCanvas & no blocked stairwell graph reused
    expect(screen.getByTestId("emergency-dispatch-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("toggle-stairwell-a")).not.toBeInTheDocument();

    // 2. Sensor ID & unit (IOT-COMMS-01, % Link)
    expect(screen.getByTestId("sensor-card-IOT-COMMS-01")).toBeInTheDocument();
    expect(screen.getByTestId("dispatch-comms-badge")).toHaveTextContent("IOT-COMMS-01: 68 % Link");

    // 3. Initial objectives incomplete & premature completion blocked
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("objective-obj_call_dispatch")).toBeInTheDocument();
    expect(screen.getByTestId("objective-obj_guide_responders")).toBeInTheDocument();

    // 4. Dispatch blocked until all 5 fields are valid
    fireEvent.click(screen.getByTestId("button-submit-dispatch"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("error-dispatch-field-what")).toBeInTheDocument();

    // Gate 1 escort blocked until 5-point report is dispatched
    fireEvent.click(screen.getByTestId("button-assign-gate1-escort"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");

    // 5. Fill 5 structured report fields & verify visible review preview before submission
    fireEvent.change(screen.getByTestId("dispatch-field-what"), {
      target: { value: "Chemical solvent ignition & inhalation exposure" },
    });
    fireEvent.change(screen.getByTestId("dispatch-field-where"), {
      target: { value: "Building B Chemistry Lab 304" },
    });
    fireEvent.change(screen.getByTestId("dispatch-field-who"), {
      target: { value: "2 students exposed, 18 accounted for" },
    });
    fireEvent.change(screen.getByTestId("dispatch-field-hazards"), {
      target: { value: "Solvent vapor plume, wing power isolated" },
    });
    fireEvent.change(screen.getByTestId("dispatch-field-assistance"), {
      target: { value: "112 Ambulance & Hazmat tender" },
    });

    const preview = screen.getByTestId("dispatch-report-preview");
    expect(preview).toHaveTextContent("Building B Chemistry Lab 304");
    expect(preview).toHaveTextContent("112 Ambulance & Hazmat tender");

    // 6. Transmit dispatch -> completes obj_call_dispatch & updates IOT-COMMS-01 to 92
    fireEvent.click(screen.getByTestId("button-submit-dispatch"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("1 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-COMMS-01")).toHaveTextContent("92");

    // 7. Separate Gate 1 escort interaction -> completes obj_guide_responders & updates IOT-COMMS-01 to 99
    fireEvent.click(screen.getByTestId("button-assign-gate1-escort"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("2 / 2");
    expect(screen.getByTestId("sensor-reading-IOT-COMMS-01")).toHaveTextContent("99");

    // 8. Checkpoint & completion (+160 XP saved once)
    fireEvent.click(screen.getByTestId("checkpoint-opt-opt_escort_gate1"));
    fireEvent.click(screen.getByTestId("evaluate-drill-btn"));
    expect(screen.getByTestId("simulation-results-screen")).toBeInTheDocument();
    expect(mockOnSaveResult).toHaveBeenCalledTimes(1);
    expect(mockOnSaveResult).toHaveBeenCalledWith(scenario.title, 100);
    expect(screen.getByTestId("xp-earned-display")).toHaveTextContent("+160");

    // 9. Reset restores form, objectives, and initial comms reading
    fireEvent.click(screen.getByTestId("reset-drill-btn"));
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 2");
    expect(screen.getByTestId("dispatch-field-what")).toHaveValue("");
    expect(screen.getByTestId("sensor-reading-IOT-COMMS-01")).toHaveTextContent("68");
  });
});
