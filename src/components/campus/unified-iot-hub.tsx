// ReadySphere Unified Virtual IoT Campus Hub
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// 10-Node Multi-Hazard Virtual IoT Telemetry & Interactive Instructor Simulation Engine

import React, { useState } from "react";
import {
  Flame,
  Activity,
  Waves,
  Wind,
  ShieldAlert,
  AlertTriangle,
  RotateCcw,
  Radio,
  Sliders,
  CheckCircle2,
  Info,
  Building,
  Layers,
  Thermometer,
  CloudRain,
  Gauge,
  DoorClosed,
  BellRing,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useCampusSafety, galToEstimatedMmi, DoorStatus } from "@/lib/campus-safety-state";
import { Button } from "@/components/ui/button";

export type DisasterFilter = "all" | "fire" | "earthquake" | "flood" | "cyclone" | "general";

interface VirtualDeviceDef {
  id: string;
  name: string;
  category: "fire" | "earthquake" | "flood" | "cyclone" | "general";
  categoryLabel: string;
  hardwareModel: string;
  metricLabel: string;
  readingDisplay: string;
  rawUnit: string;
  status: "nominal" | "advisory" | "warning" | "critical";
  statusBadge: string;
  location: string;
  purpose: string;
  technicalNote: string;
}

export interface UnifiedIotHubProps {
  allowControls?: boolean;
  initialFilter?: DisasterFilter;
  compactMode?: boolean;
}

export function UnifiedIotHub({
  allowControls = true,
  initialFilter = "all",
  compactMode = false,
}: UnifiedIotHubProps) {
  const {
    fire,
    earthquake,
    flood,
    cyclone,
    general,
    setFireTelemetry,
    setEarthquakeTelemetry,
    setFloodTelemetry,
    setCycloneTelemetry,
    setGeneralEmergencyTelemetry,
    resetAllToNominal,
  } = useCampusSafety();

  const [activeFilter, setActiveFilter] = useState<DisasterFilter>(initialFilter);
  const [showControls, setShowControls] = useState<boolean>(allowControls);

  // Compute live readings and statuses for all 10 virtual IoT nodes
  const mmiEstimate = galToEstimatedMmi(earthquake.seismicAcceleration);

  const devices: VirtualDeviceDef[] = [
    // 1. Fire - Smoke
    {
      id: "IOT-FIRE-01",
      name: "MQ-2 Semiconductor Smoke & Gas Sensor",
      category: "fire",
      categoryLabel: "Fire & Atmospheric Safety",
      hardwareModel: "MQ-2 Tin Dioxide (SnO2) Metal-Oxide Sensor",
      metricLabel: "Simulated Smoke & Gas Density",
      readingDisplay: `${Math.round(fire.smokePpm)} PPM`,
      rawUnit: "Parts Per Million (PPM)",
      status:
        fire.smokePpm > 200
          ? "critical"
          : fire.smokePpm > 100
            ? "warning"
            : fire.smokePpm > 60
              ? "advisory"
              : "nominal",
      statusBadge:
        fire.smokePpm > 200
          ? "CRITICAL SMOKE HAZARD"
          : fire.smokePpm > 100
            ? "ELEVATED DENSITY"
            : "ATMOSPHERE NORMAL",
      location:
        "Building B · Science Wing Chemistry Prep Lab (Room 304) · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Simulates semiconductor resistance variation across an SnO2 heating coil when exposed to combustible hydrocarbon gases and smoke aerosol particles.",
      technicalNote:
        "Educational demonstration approximating gas concentration. Commercial life-safety requires UL 268/EN 54-7 certified photoelectric or ionization smoke detectors.",
    },

    // 2. Fire - Temperature & Humidity
    {
      id: "IOT-TEMP-02",
      name: "DHT22 Digital Temperature & Humidity Sensor",
      category: "fire",
      categoryLabel: "Thermal & Climate Monitoring",
      hardwareModel: "Aosong DHT22 / AM2302 Capacitive & NTC Thermistor",
      metricLabel: "Ambient Temperature / Relative Humidity",
      readingDisplay: `${fire.tempC.toFixed(1)}°C · ${Math.round(fire.humidity)}% RH`,
      rawUnit: "Degrees Celsius (°C) & % RH",
      status:
        fire.tempC > 50
          ? "critical"
          : fire.tempC > 36
            ? "warning"
            : fire.tempC > 30
              ? "advisory"
              : "nominal",
      statusBadge:
        fire.tempC > 50
          ? "HIGH THERMAL ALERT"
          : fire.tempC > 36
            ? "THERMAL ANOMALY"
            : "AMBIENT ROOM TEMP",
      location:
        "Building B · Corridor 2 Ceiling Pleno-Mount · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Monitors rapid room temperature shifts and ambient humidity dips associated with flashover combustion or localized heating in campus egress corridors.",
      technicalNote:
        "Educational thermal baseline. Life safety regulations mandate certified heat detectors with fixed (57.2°C) or rate-of-rise response under NFPA 72.",
    },

    // 3. Earthquake - ADXL345 Accelerometer
    {
      id: "IOT-SEIS-03",
      name: "ADXL345 3-Axis Digital Seismic Accelerometer",
      category: "earthquake",
      categoryLabel: "Structural & Seismic Hazard",
      hardwareModel: "Analog Devices ADXL345 I2C/SPI Digital MEMS Accelerometer",
      metricLabel: "Peak Ground Acceleration (PGA) / Est. MMI",
      readingDisplay: `${earthquake.seismicAcceleration.toFixed(1)} gal · MMI ${mmiEstimate.mmi}`,
      rawUnit: "gal (cm/s²) & Modified Mercalli Intensity",
      status:
        earthquake.seismicAcceleration >= 150
          ? "critical"
          : earthquake.seismicAcceleration >= 50
            ? "warning"
            : earthquake.seismicAcceleration >= 10
              ? "advisory"
              : "nominal",
      statusBadge:
        earthquake.seismicAcceleration >= 150
          ? "SEVERE TREMOR · EVACUATE"
          : earthquake.seismicAcceleration >= 50
            ? "STRONG GROUND MOTION"
            : earthquake.seismicAcceleration >= 10
              ? "LIGHT TREMOR DETECTED"
              : "SEISMIC STANDBY",
      location:
        "Academic Block Foundation Pillar B3 Basement · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Captures dynamic ground acceleration during seismic wave arrivals to estimate local intensity and trigger indoor Drop, Cover, and Hold On protocols.",
      technicalNote:
        "Acceleration in gal (cm/s²) is correlated to educational MMI estimates. It does NOT convert directly to Richter magnitude, which is an earthquake source energy measure.",
    },

    // 4. Earthquake - MPU-6050 Tilt Sensor
    {
      id: "IOT-TILT-04",
      name: "MPU-6050 6-DOF Structural Tilt & Inclinometer",
      category: "earthquake",
      categoryLabel: "Structural Integrity Assessment",
      hardwareModel: "InvenSense MPU-6050 3-Axis Gyroscope & Accelerometer",
      metricLabel: "Structural Column Angular Deflection",
      readingDisplay: `${earthquake.structuralTilt.toFixed(2)}° deflection`,
      rawUnit: "Angular Degrees (°)",
      status:
        earthquake.structuralTilt >= 4.0
          ? "critical"
          : earthquake.structuralTilt >= 1.5
            ? "warning"
            : earthquake.structuralTilt >= 0.5
              ? "advisory"
              : "nominal",
      statusBadge:
        earthquake.structuralTilt >= 4.0
          ? "STRUCTURAL ANOMALY DETECTED"
          : earthquake.structuralTilt >= 1.5
            ? "DEFLECTION ADVISORY"
            : "STRUCTURAL PLUMB NORMAL",
      location:
        "Central Academic Block Primary Structural Shear Wall · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Evaluates whether load-bearing structural columns have sustained permanent angular deformation or tilt following severe seismic shaking.",
      technicalNote:
        "Demonstration telemetry only. Does NOT certify structural building safety; official clearance requires formal post-disaster civil structural engineering inspection.",
    },

    // 5. Flood - HC-SR04 Ultrasonic Water Level
    {
      id: "IOT-FLOD-05",
      name: "HC-SR04 Ultrasonic Water-Level Rangefinder",
      category: "flood",
      categoryLabel: "Hydrological & Flood Hazard",
      hardwareModel: "HC-SR04 40kHz Ultrasonic Transducer Sensor",
      metricLabel: "Retention Basin / Culvert Water Height",
      readingDisplay: `${Math.round(flood.waterLevelCm)} cm inundation`,
      rawUnit: "Centimeters (cm)",
      status:
        flood.waterLevelCm >= 100
          ? "critical"
          : flood.waterLevelCm >= 50
            ? "warning"
            : flood.waterLevelCm >= 20
              ? "advisory"
              : "nominal",
      statusBadge:
        flood.waterLevelCm >= 100
          ? "SEVERE INUNDATION HAZARD"
          : flood.waterLevelCm >= 50
            ? "FLOOD WARNING STAGE"
            : flood.waterLevelCm >= 20
              ? "DRAINAGE ADVISORY"
              : "CULVERT LEVEL NOMINAL",
      location:
        "Campus Low-Lying Stormwater Retention Basin & North Gate Culvert · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Measures acoustic time-of-flight to the rising water surface, warning of basement inundation and blocked campus culverts during heavy monsoon rain.",
      technicalNote:
        "Ultrasonic distance to liquid level calibrated for educational staging (0-200 cm). Certified municipal hydrology uses hydrostatic pressure or radar gauges.",
    },

    // 6. Flood - Tipping-Bucket Rain Gauge
    {
      id: "IOT-RAIN-06",
      name: "Tipping-Bucket Pulse Rain Gauge Demonstrator",
      category: "flood",
      categoryLabel: "Precipitation & Flash-Flood Alert",
      hardwareModel: "Dual-Chamber 0.2mm Reed-Switch Tipping-Bucket Gauge",
      metricLabel: "Precipitation Intensity Rate",
      readingDisplay: `${flood.rainfallMmHr.toFixed(1)} mm/hr`,
      rawUnit: "Millimeters Per Hour (mm/hr)",
      status:
        flood.rainfallMmHr >= 70
          ? "critical"
          : flood.rainfallMmHr >= 40
            ? "warning"
            : flood.rainfallMmHr >= 15
              ? "advisory"
              : "nominal",
      statusBadge:
        flood.rainfallMmHr >= 70
          ? "TORRENTIAL CLOUDBURST ALERT"
          : flood.rainfallMmHr >= 40
            ? "HEAVY PRECIPITATION"
            : flood.rainfallMmHr >= 15
              ? "MODERATE RAINFALL"
              : "NO SIGNIFICANT RAIN",
      location:
        "Engineering Library Rooftop Weather Observation Platform · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Translates bucket tips into instantaneous hourly rainfall rates to calculate runoff volume and predict surface water accumulation on campus pathways.",
      technicalNote:
        "Standard IMD (India Meteorological Department) thresholds classify rainfall >64.5 mm/day as heavy, and intense bursts >50 mm/hr as potential flash-flood triggers.",
    },

    // 7. Cyclone - Digital Cup Anemometer
    {
      id: "IOT-WIND-07",
      name: "Digital 3-Cup Optical Anemometer",
      category: "cyclone",
      categoryLabel: "Meteorological & Cyclone Hazard",
      hardwareModel: "Davis-Compatible Pulse-Output 3-Cup Anemometer",
      metricLabel: "10-Meter Sustained Wind Velocity",
      readingDisplay: `${Math.round(cyclone.windSpeedKmh)} km/h`,
      rawUnit: "Kilometers Per Hour (km/h)",
      status:
        cyclone.windSpeedKmh >= 120
          ? "critical"
          : cyclone.windSpeedKmh >= 65
            ? "warning"
            : cyclone.windSpeedKmh >= 40
              ? "advisory"
              : "nominal",
      statusBadge:
        cyclone.windSpeedKmh >= 120
          ? "CYCLONIC EYEWALL GALE"
          : cyclone.windSpeedKmh >= 65
            ? "GALE FORCE WINDS"
            : cyclone.windSpeedKmh >= 40
              ? "HIGH WIND ADVISORY"
              : "BREEZE STANDBY",
      location:
        "Athletic Ground Mast Tower (10m Elevation) · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Monitors sustained wind speeds and sudden gusts to classify storm severity according to IMD tropical cyclone categories and enforce window shuttering.",
      technicalNote:
        "IMD classifications: Depression (31-49 km/h), Deep Depression (50-61 km/h), Cyclonic Storm (62-88 km/h), Severe Cyclonic Storm (89-117 km/h), Very Severe (118+ km/h).",
    },

    // 8. Cyclone - BMP280 Barometer
    {
      id: "IOT-BARO-08",
      name: "BMP280 Digital Barometric Pressure Sensor",
      category: "cyclone",
      categoryLabel: "Atmospheric Depression Tracking",
      hardwareModel: "Bosch Sensortec BMP280 Piezoresistive Digital Barometer",
      metricLabel: "Atmospheric Barometric Pressure",
      readingDisplay: `${Math.round(cyclone.pressureHpa)} hPa`,
      rawUnit: "Hectopascals (hPa)",
      status:
        cyclone.pressureHpa <= 950
          ? "critical"
          : cyclone.pressureHpa <= 985
            ? "warning"
            : cyclone.pressureHpa <= 1005
              ? "advisory"
              : "nominal",
      statusBadge:
        cyclone.pressureHpa <= 950
          ? "DEEP CYCLONIC CORE"
          : cyclone.pressureHpa <= 985
            ? "RAPID BAROMETRIC DROP"
            : cyclone.pressureHpa <= 1005
              ? "LOW PRESSURE SYSTEM"
              : "STANDARD BAROMETER",
      location:
        "Central Campus Meteorological Mast · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Detects sharp barometric pressure drops characteristic of approaching tropical storm eyes and severe atmospheric depression systems.",
      technicalNote:
        "Standard sea-level atmospheric pressure is ~1013.25 hPa. Intense tropical cyclonic systems may produce central drops below 960 hPa.",
    },

    // 9. General Emergency - Magnetic Reed Contact
    {
      id: "IOT-DOOR-09",
      name: "Magnetic Reed Emergency Door Contact",
      category: "general",
      categoryLabel: "Access & Emergency Evacuation",
      hardwareModel: "Honeywell-Compatible Surface-Mount NC/NO Magnetic Reed Switch",
      metricLabel: "Emergency Egress Door Clearance Status",
      readingDisplay:
        general.doorStatus === "secure"
          ? "CLOSED & SECURE"
          : general.doorStatus === "open"
            ? "EGRESS UNLATCHED (OPEN)"
            : "TAMPERED / BLOCKED HAZARD",
      rawUnit: "Discrete Digital Contact Loop",
      status:
        general.doorStatus === "tampered_blocked"
          ? "critical"
          : general.doorStatus === "open"
            ? "advisory"
            : "nominal",
      statusBadge:
        general.doorStatus === "tampered_blocked"
          ? "EXIT OBSTRUCTED"
          : general.doorStatus === "open"
            ? "DOOR OPEN FOR EGRESS"
            : "NORMAL CLOSED",
      location:
        "Building B North Stairwell Exit Door 15 · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Verifies that designated fire exits, stairwell fire doors, and emergency egress corridors remain unblocked and operational during emergencies.",
      technicalNote:
        "Educational digital reed contact demonstration. In certified systems, egress doors must feature panic push-bars and fail-safe electromagnetic release under NFPA 101.",
    },

    // 10. General Emergency - Manual Call Point
    {
      id: "IOT-MCP-10",
      name: "Break-Glass Manual Call Point (MCP) Loop",
      category: "general",
      categoryLabel: "General Emergency Alert & Dispatch",
      hardwareModel: "Conventional EN54-11 Resettable Manual Call Point with Microswitch",
      metricLabel: "Emergency Alarm Circuit State",
      readingDisplay: general.callPointActive ? "ALARM LATCHED ACTIVE" : "STANDBY ARMED",
      rawUnit: "Supervised Closed-Circuit Loop",
      status: general.callPointActive ? "critical" : "nominal",
      statusBadge: general.callPointActive ? "MANUAL ALARM TRIPPED" : "CIRCUIT SUPERVISED",
      location:
        "Central Administration Lobby Primary Egress · Proposed illustrative campus location · Awaiting campus verification",
      purpose:
        "Allows any building occupant to manually trip the campus-wide evacuation alarm upon visual or physical confirmation of an uncontained emergency.",
      technicalNote:
        "Demonstration break-glass logic. Physical call-points are hardwired to supervised fire alarm control panels (FACP) initiating building-wide sounders and fire brigade alerts.",
    },
  ];

  const filteredDevices =
    activeFilter === "all" ? devices : devices.filter((d) => d.category === activeFilter);

  // Status color mapper
  const getStatusClasses = (status: VirtualDeviceDef["status"]) => {
    switch (status) {
      case "critical":
        return {
          cardBorder: "border-red-300 bg-red-50/40",
          badge: "bg-red-100 text-red-800 border-red-200 animate-pulse",
          text: "text-red-700",
          iconBg: "bg-red-100 text-red-700",
        };
      case "warning":
        return {
          cardBorder: "border-amber-300 bg-amber-50/40",
          badge: "bg-amber-100 text-amber-800 border-amber-200",
          text: "text-amber-700",
          iconBg: "bg-amber-100 text-amber-700",
        };
      case "advisory":
        return {
          cardBorder: "border-blue-300 bg-blue-50/30",
          badge: "bg-blue-100 text-blue-800 border-blue-200",
          text: "text-blue-700",
          iconBg: "bg-blue-100 text-blue-700",
        };
      default:
        return {
          cardBorder: "border-slate-200 bg-white",
          badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
          text: "text-emerald-700",
          iconBg: "bg-emerald-50 text-emerald-700",
        };
    }
  };

  // Preset Scenario Handlers
  const handlePresetFire = () => {
    setFireTelemetry({ smokePpm: 285, tempC: 56.4, humidity: 40 });
  };

  const handlePresetEarthquake = () => {
    setEarthquakeTelemetry({
      seismicAcceleration: 110,
      structuralTilt: 2.8,
      isShaking: true,
    });
  };

  const handlePresetFlood = () => {
    setFloodTelemetry({ waterLevelCm: 115, rainfallMmHr: 82 });
  };

  const handlePresetCyclone = () => {
    setCycloneTelemetry({
      windSpeedKmh: 135,
      pressureHpa: 948,
      cycloneRainfallMmHr: 95,
    });
  };

  const handlePresetEmergency = () => {
    setGeneralEmergencyTelemetry({
      callPointActive: true,
      doorStatus: "tampered_blocked",
      emergencyAlarmActive: true,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. MANDATORY PERSISTENT DISCLAIMER BANNER */}
      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="size-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <p className="text-xs font-black tracking-wide text-amber-900 uppercase">
                VIRTUAL IoT DEMONSTRATION – SIMULATED TELEMETRY – NO PHYSICAL HARDWARE CONNECTED
              </p>
              <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                ReadySphere Educational Simulation Engine · Alliance University – Central Campus
                capstone demonstration. Sensor readings, analog curves, and triggering thresholds
                are software models for academic instruction.
              </p>
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/80 px-2.5 py-1 text-[10px] font-bold text-amber-900">
              <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />
              10 Virtual Nodes Online
            </span>
          </div>
        </div>
      </div>

      {/* 2. HUB HEADER & CONTROLS TOGGLE */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
              Unified Virtual IoT Campus Hub
            </h2>
            <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
              Multi-Hazard Telemetry
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time multi-hazard telemetry across Fire, Earthquake, Flood, Cyclone, and General
            Safety subsystems.
          </p>
        </div>

        {allowControls && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowControls(!showControls)}
              className="text-xs font-semibold gap-1.5 border-slate-300"
            >
              <Sliders className="size-3.5" />
              {showControls ? "Hide Instructor Controls" : "Show Instructor Controls"}
              {showControls ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetAllToNominal}
              className="text-xs font-semibold gap-1.5 border-slate-300 hover:bg-slate-100"
            >
              <RotateCcw className="size-3.5" />
              Reset All to Nominal
            </Button>
          </div>
        )}
      </div>

      {/* 3. INTERACTIVE INSTRUCTOR CONTROLS PANEL (COLLAPSIBLE) */}
      {showControls && allowControls && (
        <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-5 sm:p-6 text-white shadow-xl space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[11px] font-bold text-blue-300 border border-blue-400/30">
                INSTRUCTOR TELEMETRY INJECTOR
              </span>
              <span className="text-xs text-slate-400">
                Adjust multi-hazard variables to evaluate student awareness and UI responses
              </span>
            </div>

            {/* Quick Scenario Preset Buttons */}
            <div className="flex flex-wrap gap-1.5">
              <span className="text-[11px] text-slate-400 font-semibold self-center mr-1">
                Inject Presets:
              </span>
              <Button
                size="sm"
                onClick={handlePresetFire}
                className="bg-red-600/90 hover:bg-red-600 text-white text-[11px] h-7 px-2.5 rounded-lg"
              >
                <Flame className="size-3 mr-1" /> Fire Flare-Up
              </Button>
              <Button
                size="sm"
                onClick={handlePresetEarthquake}
                className="bg-amber-600/90 hover:bg-amber-600 text-white text-[11px] h-7 px-2.5 rounded-lg"
              >
                <Activity className="size-3 mr-1" /> Seismic Tremor
              </Button>
              <Button
                size="sm"
                onClick={handlePresetFlood}
                className="bg-blue-600/90 hover:bg-blue-600 text-white text-[11px] h-7 px-2.5 rounded-lg"
              >
                <Waves className="size-3 mr-1" /> Flash Flood
              </Button>
              <Button
                size="sm"
                onClick={handlePresetCyclone}
                className="bg-indigo-600/90 hover:bg-indigo-600 text-white text-[11px] h-7 px-2.5 rounded-lg"
              >
                <Wind className="size-3 mr-1" /> Cyclonic Gale
              </Button>
              <Button
                size="sm"
                onClick={handlePresetEmergency}
                className="bg-rose-600/90 hover:bg-rose-600 text-white text-[11px] h-7 px-2.5 rounded-lg"
              >
                <BellRing className="size-3 mr-1" /> Manual SOS
              </Button>
            </div>
          </div>

          {/* 5 Hazard Slider Columns */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
            {/* 1. Fire Controls */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-red-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <Flame className="size-4" /> Fire Telemetry
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {fire.fireScenarioStatus}
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Smoke (MQ-2)</span>
                    <span className="font-bold text-white">{Math.round(fire.smokePpm)} PPM</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="500"
                    value={fire.smokePpm}
                    onChange={(e) => setFireTelemetry({ smokePpm: Number(e.target.value) })}
                    className="w-full accent-red-500 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Temp (DHT22)</span>
                    <span className="font-bold text-white">{fire.tempC.toFixed(1)}°C</span>
                  </div>
                  <input
                    type="range"
                    min="18"
                    max="80"
                    step="0.5"
                    value={fire.tempC}
                    onChange={(e) => setFireTelemetry({ tempC: Number(e.target.value) })}
                    className="w-full accent-red-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 2. Earthquake Controls */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-amber-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <Activity className="size-4" /> Seismic Telemetry
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {earthquake.earthquakeScenarioStatus}
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Acceleration (PGA)</span>
                    <span className="font-bold text-white">
                      {earthquake.seismicAcceleration.toFixed(1)} gal
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="250"
                    step="1"
                    value={earthquake.seismicAcceleration}
                    onChange={(e) =>
                      setEarthquakeTelemetry({
                        seismicAcceleration: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Structural Tilt</span>
                    <span className="font-bold text-white">
                      {earthquake.structuralTilt.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.1"
                    value={earthquake.structuralTilt}
                    onChange={(e) =>
                      setEarthquakeTelemetry({ structuralTilt: Number(e.target.value) })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 3. Flood Controls */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-blue-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <Waves className="size-4" /> Flood Telemetry
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {flood.floodStage}
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Water Level (HC-SR04)</span>
                    <span className="font-bold text-white">
                      {Math.round(flood.waterLevelCm)} cm
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="200"
                    value={flood.waterLevelCm}
                    onChange={(e) => setFloodTelemetry({ waterLevelCm: Number(e.target.value) })}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Rainfall Rate</span>
                    <span className="font-bold text-white">
                      {flood.rainfallMmHr.toFixed(0)} mm/hr
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="120"
                    value={flood.rainfallMmHr}
                    onChange={(e) => setFloodTelemetry({ rainfallMmHr: Number(e.target.value) })}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 4. Cyclone Controls */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-indigo-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <Wind className="size-4" /> Cyclone Telemetry
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {cyclone.cycloneScenarioStatus}
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Wind Velocity</span>
                    <span className="font-bold text-white">
                      {Math.round(cyclone.windSpeedKmh)} km/h
                    </span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="180"
                    value={cyclone.windSpeedKmh}
                    onChange={(e) => setCycloneTelemetry({ windSpeedKmh: Number(e.target.value) })}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Pressure (BMP280)</span>
                    <span className="font-bold text-white">
                      {Math.round(cyclone.pressureHpa)} hPa
                    </span>
                  </div>
                  <input
                    type="range"
                    min="920"
                    max="1025"
                    value={cyclone.pressureHpa}
                    onChange={(e) => setCycloneTelemetry({ pressureHpa: Number(e.target.value) })}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 5. General Safety Controls */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-teal-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="size-4" /> Egress & SOS
                </span>
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {general.emergencyScenarioStatus}
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <span className="text-[11px] text-slate-300 block mb-1">Stairwell Door 15</span>
                  <select
                    value={general.doorStatus}
                    onChange={(e) =>
                      setGeneralEmergencyTelemetry({
                        doorStatus: e.target.value as DoorStatus,
                      })
                    }
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-white"
                  >
                    <option value="secure">Secure Closed</option>
                    <option value="open">Egress Open</option>
                    <option value="tampered_blocked">Tampered / Blocked Hazard</option>
                  </select>
                </div>
                <div>
                  <span className="text-[11px] text-slate-300 block mb-1">Manual Call Point</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setGeneralEmergencyTelemetry({
                        callPointActive: !general.callPointActive,
                      })
                    }
                    className={`w-full text-xs h-7 font-bold rounded-lg ${
                      general.callPointActive
                        ? "bg-red-600 text-white border-red-500"
                        : "bg-slate-800 text-slate-300 border-slate-700"
                    }`}
                  >
                    {general.callPointActive ? "Trip Active (Reset)" : "Trip Manual Call Point"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. DISASTER CATEGORY FILTER PILLS */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 mr-1">Filter Subsystems:</span>
        {[
          { key: "all" as DisasterFilter, label: "All 10 Virtual Nodes", count: 10, icon: Layers },
          { key: "fire" as DisasterFilter, label: "Fire & Atmospheric", count: 2, icon: Flame },
          {
            key: "earthquake" as DisasterFilter,
            label: "Seismic & Tilt",
            count: 2,
            icon: Activity,
          },
          { key: "flood" as DisasterFilter, label: "Flood & Rain", count: 2, icon: Waves },
          { key: "cyclone" as DisasterFilter, label: "Cyclone & Barometer", count: 2, icon: Wind },
          {
            key: "general" as DisasterFilter,
            label: "Access & Emergency",
            count: 2,
            icon: ShieldAlert,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                isActive
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
              <span
                className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] ${
                  isActive ? "bg-slate-800 text-slate-300" : "bg-slate-200 text-slate-700"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 5. 10 VIRTUAL IOT SENSOR CARDS GRID */}
      <div
        className={`grid gap-4 ${
          compactMode ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3"
        }`}
      >
        {filteredDevices.map((device) => {
          const style = getStatusClasses(device.status);
          return (
            <div
              key={device.id}
              className={`flex flex-col justify-between rounded-3xl border ${style.cardBorder} p-5 shadow-sm transition-all hover:shadow-md`}
            >
              {/* Card Top: Header & Device Badge */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                        {device.id}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {device.categoryLabel}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5 leading-snug">
                      {device.name}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500">
                      Model: {device.hardwareModel}
                    </p>
                  </div>
                  <span
                    className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold tracking-wide text-center shrink-0 ${style.badge}`}
                  >
                    {device.statusBadge}
                  </span>
                </div>

                {/* Primary Reading Display */}
                <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
                  <span className="text-[11px] font-semibold text-slate-500 block">
                    {device.metricLabel}
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className={`text-2xl font-black tracking-tight ${style.text}`}>
                      {device.readingDisplay}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Unit: {device.rawUnit}
                  </span>
                </div>

                {/* Proposed Campus Location */}
                <div className="rounded-xl bg-slate-50/80 p-2.5 border border-slate-200/60 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <Building className="size-3.5 text-slate-500 shrink-0" />
                    <span>Proposed Campus Location:</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed pl-5">
                    {device.location}
                  </p>
                </div>

                {/* Purpose & Technical Note */}
                <div className="space-y-1 text-xs">
                  <p className="text-slate-700 text-[11px] leading-relaxed">
                    <span className="font-bold text-slate-900">Demonstration Purpose: </span>
                    {device.purpose}
                  </p>
                  <p className="text-slate-500 text-[10px] leading-relaxed italic">
                    <span className="font-semibold not-italic">Technical Note: </span>
                    {device.technicalNote}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[10px] text-slate-500">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="size-3 text-emerald-600" /> Virtual Node Active
                </span>
                <span className="font-mono text-slate-400">ReadySphere · Telemetry Bus</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
