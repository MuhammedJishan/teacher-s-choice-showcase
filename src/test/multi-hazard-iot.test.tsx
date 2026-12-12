import { render, screen, fireEvent, act } from "@testing-library/react";
import { describe, expect, it, beforeEach } from "vitest";
import React from "react";
import { useCampusSafety, clamp, galToEstimatedMmi } from "@/lib/campus-safety-state";
import { UnifiedIotHub } from "@/components/campus/unified-iot-hub";

// Test consumer component for state validation
function StateTester({
  onMount,
}: {
  onMount?: (state: ReturnType<typeof useCampusSafety>) => void;
}) {
  const state = useCampusSafety();
  React.useEffect(() => {
    onMount?.(state);
  }, [state, onMount]);

  return (
    <div>
      <div data-testid="smoke-val">{state.fire.smokePpm}</div>
      <div data-testid="temp-val">{state.fire.tempC}</div>
      <div data-testid="seismic-val">{state.earthquake.seismicAcceleration}</div>
      <div data-testid="tilt-val">{state.earthquake.structuralTilt}</div>
      <div data-testid="flood-val">{state.flood.waterLevelCm}</div>
      <div data-testid="rain-val">{state.flood.rainfallMmHr}</div>
      <div data-testid="wind-val">{state.cyclone.windSpeedKmh}</div>
      <div data-testid="pressure-val">{state.cyclone.pressureHpa}</div>
      <div data-testid="door-val">{state.general.doorStatus}</div>
      <div data-testid="callpoint-val">{state.general.callPointActive ? "ACTIVE" : "STANDBY"}</div>
      <div data-testid="fire-status">{state.fire.fireScenarioStatus}</div>
      <div data-testid="quake-status">{state.earthquake.earthquakeScenarioStatus}</div>
      <div data-testid="flood-stage">{state.flood.floodStage}</div>
      <div data-testid="cyclone-status">{state.cyclone.cycloneScenarioStatus}</div>
      <div data-testid="general-status">{state.general.emergencyScenarioStatus}</div>
      <button onClick={() => state.setFireTelemetry({ smokePpm: 320 })}>Set Fire High</button>
      <button
        onClick={() =>
          state.setEarthquakeTelemetry({ seismicAcceleration: 180, structuralTilt: 4.5 })
        }
      >
        Set Severe Quake
      </button>
      <button onClick={() => state.setFloodTelemetry({ waterLevelCm: 120, rainfallMmHr: 80 })}>
        Set Severe Flood
      </button>
      <button onClick={() => state.setCycloneTelemetry({ windSpeedKmh: 140, pressureHpa: 935 })}>
        Set Eyewall Cyclone
      </button>
      <button
        onClick={() =>
          state.setGeneralEmergencyTelemetry({
            callPointActive: true,
            doorStatus: "tampered_blocked",
          })
        }
      >
        Set General SOS
      </button>
      <button onClick={() => state.resetAllToNominal()}>Reset All</button>
    </div>
  );
}

describe("Multi-Hazard Simulation State Engine", () => {
  beforeEach(() => {
    // Reset to nominal between tests if needed
  });

  it("clamps out-of-range values strictly within educational parameters", () => {
    expect(clamp(10, 20, 500)).toBe(20);
    expect(clamp(600, 20, 500)).toBe(500);
    expect(clamp(250, 20, 500)).toBe(250);
    expect(clamp(NaN, 20, 500)).toBe(20);
  });

  it("calculates educational Modified Mercalli Intensity estimates from gal without claiming Richter conversion", () => {
    const low = galToEstimatedMmi(1.0);
    expect(low.mmi).toBe("I");
    expect(low.description).toContain("Not Felt");

    const moderate = galToEstimatedMmi(8.0);
    expect(moderate.mmi).toBe("IV");
    expect(moderate.description).toContain("Moderate Shaking");

    const strong = galToEstimatedMmi(25.0);
    expect(strong.mmi).toBe("V");

    const veryStrong = galToEstimatedMmi(55.0);
    expect(veryStrong.mmi).toBe("VI");

    const severe = galToEstimatedMmi(180.0);
    expect(severe.mmi).toBe("VIII+");
    expect(severe.description).toContain("Violent Shaking");
  });

  it("initializes with multi-hazard telemetry blocks and backward compatible properties", () => {
    render(<StateTester />);

    // Backward-compatible fire smoke & temp
    expect(screen.getByTestId("smoke-val")).toHaveTextContent(/\d+/);
    expect(screen.getByTestId("temp-val")).toHaveTextContent(/\d+/);

    // Multi-hazard blocks
    expect(screen.getByTestId("seismic-val")).toHaveTextContent(/\d+/);
    expect(screen.getByTestId("flood-val")).toHaveTextContent(/\d+/);
    expect(screen.getByTestId("wind-val")).toHaveTextContent(/\d+/);
    expect(screen.getByTestId("door-val")).toHaveTextContent(/secure|open|tampered_blocked/);
  });

  it("updates earthquake telemetry and derives appropriate scenario status", () => {
    render(<StateTester />);

    fireEvent.click(screen.getByText("Set Severe Quake"));

    expect(screen.getByTestId("seismic-val")).toHaveTextContent("180");
    expect(screen.getByTestId("tilt-val")).toHaveTextContent("4.5");
    expect(screen.getByTestId("quake-status")).toHaveTextContent("evacuate");
  });

  it("updates flood telemetry and derives severe inundation stage", () => {
    render(<StateTester />);

    fireEvent.click(screen.getByText("Set Severe Flood"));

    expect(screen.getByTestId("flood-val")).toHaveTextContent("120");
    expect(screen.getByTestId("rain-val")).toHaveTextContent("80");
    expect(screen.getByTestId("flood-stage")).toHaveTextContent("severe_inundation");
  });

  it("updates cyclone telemetry and derives eyewall active status", () => {
    render(<StateTester />);

    fireEvent.click(screen.getByText("Set Eyewall Cyclone"));

    expect(screen.getByTestId("wind-val")).toHaveTextContent("140");
    expect(screen.getByTestId("pressure-val")).toHaveTextContent("935");
    expect(screen.getByTestId("cyclone-status")).toHaveTextContent("eyewall_active");
  });

  it("updates general emergency telemetry and derives SOS dispatch status", () => {
    render(<StateTester />);

    fireEvent.click(screen.getByText("Set General SOS"));

    expect(screen.getByTestId("callpoint-val")).toHaveTextContent("ACTIVE");
    expect(screen.getByTestId("door-val")).toHaveTextContent("tampered_blocked");
    expect(screen.getByTestId("general-status")).toHaveTextContent("sos_dispatch");
  });

  it("resets all hazard parameters back to nominal baseline values", () => {
    render(<StateTester />);

    fireEvent.click(screen.getByText("Set Severe Quake"));
    expect(screen.getByTestId("quake-status")).toHaveTextContent("evacuate");

    fireEvent.click(screen.getByText("Reset All"));
    expect(screen.getByTestId("quake-status")).toHaveTextContent("standby");
    expect(screen.getByTestId("flood-stage")).toHaveTextContent("normal");
    expect(screen.getByTestId("cyclone-status")).toHaveTextContent("standby");
  });
});

describe("Unified Virtual IoT Campus Hub Component", () => {
  it("renders all 10 virtual sensor node IDs with their proposed locations and labels", () => {
    render(<UnifiedIotHub allowControls={true} initialFilter="all" />);

    // 10 Specific Virtual Nodes
    expect(screen.getByText("IOT-FIRE-01")).toBeInTheDocument();
    expect(screen.getByText("IOT-TEMP-02")).toBeInTheDocument();
    expect(screen.getByText("IOT-SEIS-03")).toBeInTheDocument();
    expect(screen.getByText("IOT-TILT-04")).toBeInTheDocument();
    expect(screen.getByText("IOT-FLOD-05")).toBeInTheDocument();
    expect(screen.getByText("IOT-RAIN-06")).toBeInTheDocument();
    expect(screen.getByText("IOT-WIND-07")).toBeInTheDocument();
    expect(screen.getByText("IOT-BARO-08")).toBeInTheDocument();
    expect(screen.getByText("IOT-DOOR-09")).toBeInTheDocument();
    expect(screen.getByText("IOT-MCP-10")).toBeInTheDocument();
  });

  it("displays the persistent mandatory virtual demonstration disclaimer", () => {
    render(<UnifiedIotHub />);

    expect(
      screen.getByText(
        "VIRTUAL IoT DEMONSTRATION – SIMULATED TELEMETRY – NO PHYSICAL HARDWARE CONNECTED",
      ),
    ).toBeInTheDocument();

    // Verify campus location disclaimer text is rendered
    expect(
      screen.getAllByText(/Proposed illustrative campus location · Awaiting campus verification/i)
        .length,
    ).toBeGreaterThan(0);
  });

  it("filters sensor cards by disaster subsystem when filter tabs are clicked", () => {
    render(<UnifiedIotHub allowControls={true} initialFilter="all" />);

    // All 10 initially visible
    expect(screen.getByText("IOT-FIRE-01")).toBeInTheDocument();
    expect(screen.getByText("IOT-SEIS-03")).toBeInTheDocument();

    // Click "Seismic & Tilt" filter
    const seismicTab = screen.getByRole("button", { name: /Seismic & Tilt/i });
    fireEvent.click(seismicTab);

    // Only earthquake nodes remain
    expect(screen.getByText("IOT-SEIS-03")).toBeInTheDocument();
    expect(screen.getByText("IOT-TILT-04")).toBeInTheDocument();
    expect(screen.queryByText("IOT-FIRE-01")).not.toBeInTheDocument();
    expect(screen.queryByText("IOT-FLOD-05")).not.toBeInTheDocument();

    // Click "Cyclone & Barometer" filter
    const cycloneTab = screen.getByRole("button", { name: /Cyclone & Barometer/i });
    fireEvent.click(cycloneTab);

    expect(screen.getByText("IOT-WIND-07")).toBeInTheDocument();
    expect(screen.getByText("IOT-BARO-08")).toBeInTheDocument();
    expect(screen.queryByText("IOT-SEIS-03")).not.toBeInTheDocument();
  });

  it("updates live telemetry cards when instructor scenario presets are triggered", () => {
    render(<UnifiedIotHub allowControls={true} initialFilter="all" />);

    // Trigger Fire Flare-Up preset
    const firePresetBtn = screen.getByRole("button", { name: /Fire Flare-Up/i });
    fireEvent.click(firePresetBtn);

    // IOT-FIRE-01 card and slider should show updated smoke PPM and critical badge
    expect(screen.getAllByText("285 PPM").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("CRITICAL SMOKE HAZARD")).toBeInTheDocument();

    // Trigger Seismic Tremor preset
    const quakePresetBtn = screen.getByRole("button", { name: /Seismic Tremor/i });
    fireEvent.click(quakePresetBtn);

    // IOT-SEIS-03 card and slider should reflect the tremor
    expect(screen.getAllByText(/110\.0 gal/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("STRONG GROUND MOTION")).toBeInTheDocument();
  });
});
