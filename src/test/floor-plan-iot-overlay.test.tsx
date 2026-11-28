import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { SchoolFloorPlan } from "@/components/campus/school-floor-plan";
import { useCampusSafety } from "@/lib/campus-safety-state";

// Helper component to reset and trigger state changes
function StateTrigger({ onMount }: { onMount?: (s: ReturnType<typeof useCampusSafety>) => void }) {
  const safety = useCampusSafety();
  safety.resetAllToNominal;
  return null;
}

describe("ReadySphere Milestone 5: Interactive Campus Floor Plan & Virtual IoT Sensor Overlay", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("renders the interactive floor plan with header, verification disclaimer, and legend", () => {
    render(<SchoolFloorPlan />);

    expect(
      screen.getByText("Interactive Campus Blueprint & 10-Node Virtual IoT Sensor Overlay"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Educational Demonstration CAD Layout & Telemetry:/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Blueprint Symbols & Legend")).toBeInTheDocument();
    expect(screen.getByText("10 Nodes Online")).toBeInTheDocument();
  });

  it("renders all 10 virtual IoT sensor node markers on the SVG canvas", () => {
    render(<SchoolFloorPlan />);

    const expectedNodes = [
      "IOT-FIRE-01",
      "IOT-TEMP-02",
      "IOT-SEIS-03",
      "IOT-TILT-04",
      "IOT-FLOD-05",
      "IOT-RAIN-06",
      "IOT-WIND-07",
      "IOT-BARO-08",
      "IOT-DOOR-09",
      "IOT-MCP-10",
    ];

    for (const nodeId of expectedNodes) {
      const marker = screen.getByTestId(`sensor-marker-${nodeId}`);
      expect(marker).toBeInTheDocument();
    }
  });

  it("filters sensor markers by hazard subsystem using filter tabs", async () => {
    render(<SchoolFloorPlan />);

    // Initial state: all markers have opacity 1
    const fireMarker1 = screen.getByTestId("sensor-marker-IOT-FIRE-01");
    const seisMarker = screen.getByTestId("sensor-marker-IOT-SEIS-03");
    expect(fireMarker1).toHaveStyle({ opacity: "1" });
    expect(seisMarker).toHaveStyle({ opacity: "1" });

    // Filter to Fire Safety
    const fireTab = screen.getByTestId("sensor-filter-fire");
    await act(async () => {
      fireEvent.click(fireTab);
    });

    expect(fireMarker1).toHaveStyle({ opacity: "1" });
    expect(seisMarker).toHaveStyle({ opacity: "0.2" });

    // Filter to Earthquake
    const eqTab = screen.getByTestId("sensor-filter-earthquake");
    await act(async () => {
      fireEvent.click(eqTab);
    });

    expect(fireMarker1).toHaveStyle({ opacity: "0.2" });
    expect(seisMarker).toHaveStyle({ opacity: "1" });

    // Filter to Flood
    const floodTab = screen.getByTestId("sensor-filter-flood");
    await act(async () => {
      fireEvent.click(floodTab);
    });

    const floodMarker = screen.getByTestId("sensor-marker-IOT-FLOD-05");
    expect(floodMarker).toHaveStyle({ opacity: "1" });
    expect(fireMarker1).toHaveStyle({ opacity: "0.2" });

    // Filter to Cyclone
    const cycloneTab = screen.getByTestId("sensor-filter-cyclone");
    await act(async () => {
      fireEvent.click(cycloneTab);
    });

    const windMarker = screen.getByTestId("sensor-marker-IOT-WIND-07");
    expect(windMarker).toHaveStyle({ opacity: "1" });
    expect(seisMarker).toHaveStyle({ opacity: "0.2" });

    // Filter to General Emergency
    const generalTab = screen.getByTestId("sensor-filter-general");
    await act(async () => {
      fireEvent.click(generalTab);
    });

    const doorMarker = screen.getByTestId("sensor-marker-IOT-DOOR-09");
    expect(doorMarker).toHaveStyle({ opacity: "1" });
    expect(windMarker).toHaveStyle({ opacity: "0.2" });
  });

  it("displays detailed specifications and telemetry when clicking a sensor marker", async () => {
    render(<SchoolFloorPlan />);

    // Click on IOT-SEIS-03 (Seismic Accelerometer)
    const seisMarker = screen.getByTestId("sensor-marker-IOT-SEIS-03");
    await act(async () => {
      fireEvent.click(seisMarker);
    });

    const detailsPanel = screen.getByTestId("selected-sensor-details");
    expect(detailsPanel).toBeInTheDocument();

    expect(screen.getByText("IOT-SEIS-03")).toBeInTheDocument();
    expect(screen.getByText("ADXL345 3-Axis Digital Seismic Accelerometer")).toBeInTheDocument();
    expect(
      screen.getByText("Analog Devices ADXL345 I2C/SPI Digital MEMS Accelerometer"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Academic Block Foundation Pillar B3 Basement · Proposed illustrative campus location · Awaiting campus verification",
      ),
    ).toBeInTheDocument();
  });

  it("updates sensor telemetry and status dynamically when multi-hazard state changes", async () => {
    function TestController() {
      const {
        setFireTelemetry,
        setEarthquakeTelemetry,
        setFloodTelemetry,
        setCycloneTelemetry,
        setGeneralEmergencyTelemetry,
      } = useCampusSafety();

      return (
        <div>
          <button onClick={() => setFireTelemetry({ smokePpm: 380, tempC: 62, humidity: 22 })}>
            Trigger Severe Fire
          </button>
          <button
            onClick={() =>
              setEarthquakeTelemetry({
                seismicAcceleration: 180,
                structuralTilt: 4.8,
              })
            }
          >
            Trigger Major Quake
          </button>
          <button onClick={() => setFloodTelemetry({ waterLevelCm: 140, rainfallMmHr: 85 })}>
            Trigger Flash Flood
          </button>
          <button onClick={() => setCycloneTelemetry({ windSpeedKmh: 145, pressureHpa: 940 })}>
            Trigger Super Cyclone
          </button>
          <button
            onClick={() =>
              setGeneralEmergencyTelemetry({
                doorStatus: "tampered_blocked",
                callPointActive: true,
              })
            }
          >
            Trigger Door Tamper
          </button>
        </div>
      );
    }

    render(
      <div>
        <TestController />
        <SchoolFloorPlan />
      </div>,
    );

    // Trigger severe fire
    await act(async () => {
      screen.getByText("Trigger Severe Fire").click();
    });

    // Check IOT-FIRE-01 details
    await act(async () => {
      fireEvent.click(screen.getByTestId("sensor-marker-IOT-FIRE-01"));
    });

    expect(screen.getByText("380 PPM")).toBeInTheDocument();
    expect(screen.getByText("CRITICAL SMOKE HAZARD")).toBeInTheDocument();

    // Trigger major quake
    await act(async () => {
      screen.getByText("Trigger Major Quake").click();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("sensor-marker-IOT-SEIS-03"));
    });

    expect(screen.getByText(/180\.0 gal/i)).toBeInTheDocument();
    expect(screen.getByText("SEVERE TREMOR · EVACUATE")).toBeInTheDocument();

    // Check MPU-6050 structural tilt sensor
    await act(async () => {
      fireEvent.click(screen.getByTestId("sensor-marker-IOT-TILT-04"));
    });

    expect(screen.getByText(/4\.80° deflection/i)).toBeInTheDocument();
    expect(screen.getByText("STRUCTURAL ANOMALY DETECTED")).toBeInTheDocument();

    // Trigger flood
    await act(async () => {
      screen.getByText("Trigger Flash Flood").click();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("sensor-marker-IOT-FLOD-05"));
    });

    expect(screen.getByText("140 cm inundation")).toBeInTheDocument();
    expect(screen.getByText("SEVERE INUNDATION HAZARD")).toBeInTheDocument();

    // Trigger cyclone
    await act(async () => {
      screen.getByText("Trigger Super Cyclone").click();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("sensor-marker-IOT-WIND-07"));
    });

    expect(screen.getByText("145 km/h")).toBeInTheDocument();
    expect(screen.getByText("CYCLONIC EYEWALL GALE")).toBeInTheDocument();

    // Trigger door tamper
    await act(async () => {
      screen.getByText("Trigger Door Tamper").click();
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("sensor-marker-IOT-DOOR-09"));
    });

    expect(screen.getByText("TAMPERED / BLOCKED HAZARD")).toBeInTheDocument();
    expect(screen.getByText("EXIT OBSTRUCTED")).toBeInTheDocument();
  });

  it("handles zoom in, zoom out, and reset controls smoothly", async () => {
    render(<SchoolFloorPlan />);

    expect(screen.getByText("100%")).toBeInTheDocument();

    // Zoom in
    const zoomInBtn = screen.getByRole("button", { name: "Zoom In" });
    await act(async () => {
      fireEvent.click(zoomInBtn);
    });

    expect(screen.getByText("115%")).toBeInTheDocument();

    // Zoom out
    const zoomOutBtn = screen.getByRole("button", { name: "Zoom Out" });
    await act(async () => {
      fireEvent.click(zoomOutBtn);
    });

    expect(screen.getByText("100%")).toBeInTheDocument();

    // Reset zoom
    const resetZoomBtn = screen.getByRole("button", { name: "Reset Zoom" });
    await act(async () => {
      fireEvent.click(resetZoomBtn);
    });

    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("renders mini preview mode with compact dimensions and click trigger", async () => {
    const onOpenMock = vi.fn();
    render(<SchoolFloorPlan isMiniPreview onOpenFullModal={onOpenMock} />);

    expect(screen.getByText("10 Virtual IoT Nodes Active")).toBeInTheDocument();

    // Click container
    const previewContainer = screen.getByTitle("Click to view full interactive floor map");
    await act(async () => {
      fireEvent.click(previewContainer);
    });

    expect(onOpenMock).toHaveBeenCalledTimes(1);
  });
});
