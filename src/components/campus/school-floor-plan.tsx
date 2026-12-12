// ReadySphere Interactive Campus Floor Plan & Virtual IoT Sensor Overlay
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// Capstone Disaster Preparedness Simulation Engine · Milestone 5

import { useState, useMemo } from "react";
import {
  Flame,
  Activity,
  Waves,
  Wind,
  ShieldAlert,
  AlertTriangle,
  DoorOpen,
  MapPin,
  Maximize2,
  Info,
  Footprints,
  Compass,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2,
  Radio,
  Thermometer,
  CloudRain,
  Gauge,
  DoorClosed,
  BellRing,
  Layers,
  Sliders,
  X,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCampusSafety, galToEstimatedMmi } from "@/lib/campus-safety-state";
import { cn } from "@/lib/utils";

export type SensorDisasterCategory =
  "all" | "fire" | "earthquake" | "flood" | "cyclone" | "general";

export interface FloorPlanSensorNode {
  id: string;
  shortId: string;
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
  roomName: string;
  purpose: string;
  technicalNote: string;
  x: number;
  y: number;
}

interface SchoolFloorPlanProps {
  isMiniPreview?: boolean;
  onOpenFullModal?: () => void;
  className?: string;
}

export function SchoolFloorPlan({
  isMiniPreview = false,
  onOpenFullModal,
  className = "",
}: SchoolFloorPlanProps) {
  const { activeScenario, drillActive, fire, earthquake, flood, cyclone, general } =
    useCampusSafety();

  const [selectedSensorId, setSelectedSensorId] = useState<string | null>("IOT-FIRE-01");
  const [selectedRoom, setSelectedRoom] = useState<string | null>("304");
  const [activeHazardFilter, setActiveHazardFilter] = useState<SensorDisasterCategory>("all");
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const isRoom304Hazard = (activeScenario.key === "room-304" || fire.smokePpm > 100) && drillActive;
  const isCafeteriaHazard = activeScenario.key === "cafeteria" && drillActive;

  // Compute live readings and statuses for all 10 virtual IoT nodes
  const mmiEstimate = galToEstimatedMmi(earthquake.seismicAcceleration);

  const sensorNodes: FloorPlanSensorNode[] = useMemo(() => {
    return [
      // 1. Fire - Smoke Sensor (MQ-2)
      {
        id: "IOT-FIRE-01",
        shortId: "01",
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
        roomName: "Room 304 (Chemistry Lab)",
        purpose:
          "Simulates SnO2 resistance variation when exposed to combustible gases, aerosol particulate, and smoke in the chemistry corridor.",
        technicalNote:
          "Educational demonstration approximating gas concentration. Commercial life-safety requires UL 268/EN 54-7 certified smoke detectors.",
        x: 222,
        y: 65,
      },

      // 2. Fire - Temperature & Humidity (DHT22)
      {
        id: "IOT-TEMP-02",
        shortId: "02",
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
        roomName: "North Science Corridor (Ceiling)",
        purpose:
          "Monitors rapid temperature rise and humidity shifts associated with localized heating or flashover in egress pathways.",
        technicalNote:
          "Educational thermal baseline. Life safety regulations mandate certified heat detectors under NFPA 72.",
        x: 165,
        y: 92,
      },

      // 3. Earthquake - ADXL345 Accelerometer
      {
        id: "IOT-SEIS-03",
        shortId: "03",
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
        roomName: "Basement Structural Foundation Column B3",
        purpose:
          "Captures dynamic ground acceleration during seismic P and S wave arrivals to initiate Drop, Cover, and Hold On protocols.",
        technicalNote:
          "Acceleration in gal (cm/s²) is mapped to educational MMI estimates. It does NOT convert directly to Richter magnitude.",
        x: 72,
        y: 195,
      },

      // 4. Earthquake - MPU-6050 Tilt Sensor
      {
        id: "IOT-TILT-04",
        shortId: "04",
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
        roomName: "Central Shear Wall (Corridor Junction)",
        purpose:
          "Evaluates whether load-bearing structural columns have sustained permanent angular deformation following seismic shaking.",
        technicalNote:
          "Demonstration telemetry only. Does NOT certify structural safety; formal clearance requires civil structural inspection.",
        x: 290,
        y: 95,
      },

      // 5. Flood - HC-SR04 Ultrasonic Water Level
      {
        id: "IOT-FLOD-05",
        shortId: "05",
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
        roomName: "North Gate Culvert & Drainage Basin",
        purpose:
          "Measures acoustic time-of-flight to rising floodwater, warning of basement inundation and blocked campus culverts.",
        technicalNote:
          "Ultrasonic distance calibrated for educational staging (0-200 cm). Certified hydrology uses hydrostatic pressure or radar gauges.",
        x: 25,
        y: 70,
      },

      // 6. Flood - Tipping-Bucket Rain Gauge
      {
        id: "IOT-RAIN-06",
        shortId: "06",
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
        roomName: "Rooftop Meteorological Observation Deck",
        purpose:
          "Translates bucket tips into instantaneous hourly rainfall rates to calculate runoff volume and flash-flood risks.",
        technicalNote:
          "IMD standard thresholds classify rainfall >64.5 mm/day as heavy, and intense bursts >50 mm/hr as potential flash-flood triggers.",
        x: 312,
        y: 25,
      },

      // 7. Cyclone - Digital Cup Anemometer
      {
        id: "IOT-WIND-07",
        shortId: "07",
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
        roomName: "Perimeter Athletic Mast Tower (10m)",
        purpose:
          "Monitors sustained wind velocity and destructive gusts to classify storm intensity under IMD cyclone protocols.",
        technicalNote:
          "IMD classifications: Depression (31-49 km/h), Cyclonic Storm (62-88 km/h), Severe Cyclonic Storm (89-117 km/h), Very Severe (118+ km/h).",
        x: 550,
        y: 35,
      },

      // 8. Cyclone - BMP280 Barometer
      {
        id: "IOT-BARO-08",
        shortId: "08",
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
        roomName: "South Courtyard Meteorological Mast",
        purpose:
          "Detects rapid barometric pressure drops characteristic of approaching tropical storm eyes and atmospheric depressions.",
        technicalNote:
          "Standard sea-level atmospheric pressure is ~1013.25 hPa. Intense cyclonic systems drop below 960 hPa.",
        x: 260,
        y: 290,
      },

      // 9. General Emergency - Magnetic Reed Contact
      {
        id: "IOT-DOOR-09",
        shortId: "09",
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
        roomName: "North Stairwell Exit (Door 15 Frame)",
        purpose:
          "Verifies that designated fire exits, stairwell doors, and escape routes remain clear, latched, and unblocked.",
        technicalNote:
          "Educational digital reed contact demonstration. In certified systems, egress doors must feature panic push-bars under NFPA 101.",
        x: 560,
        y: 115,
      },

      // 10. General Emergency - Manual Call Point
      {
        id: "IOT-MCP-10",
        shortId: "10",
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
        roomName: "Main Administration Lobby (near Door 1)",
        purpose:
          "Allows any occupant to manually activate building-wide evacuation sirens upon visual confirmation of an emergency.",
        technicalNote:
          "Demonstration break-glass logic. Physical call-points are hardwired to supervised fire alarm control panels (FACP).",
        x: 347,
        y: 165,
      },
    ];
  }, [fire, earthquake, flood, cyclone, general, mmiEstimate]);

  const selectedSensor = useMemo(() => {
    return sensorNodes.find((s) => s.id === selectedSensorId) || null;
  }, [sensorNodes, selectedSensorId]);

  // Mini preview mode for compact card
  if (isMiniPreview) {
    return (
      <div
        onClick={onOpenFullModal}
        className={`group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 p-2 text-white transition-all hover:border-blue-400 hover:shadow-md ${className}`}
        style={{ width: "260px", height: "155px" }}
        title="Click to view full interactive floor map"
      >
        <svg viewBox="0 0 460 270" className="h-full w-full select-none">
          <defs>
            <pattern id="miniGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#334155" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="460" height="270" fill="#0f172a" />
          <rect width="460" height="270" fill="url(#miniGrid)" opacity="0.4" />

          {/* Rooms 301, 302, 303 */}
          <rect
            x="30"
            y="30"
            width="35"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="47" y="55" fill="#e2e8f0" fontSize="11" textAnchor="middle" fontWeight="bold">
            301
          </text>
          <rect
            x="68"
            y="30"
            width="35"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="85" y="55" fill="#e2e8f0" fontSize="11" textAnchor="middle" fontWeight="bold">
            302
          </text>
          <rect
            x="106"
            y="30"
            width="35"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="123" y="55" fill="#e2e8f0" fontSize="11" textAnchor="middle" fontWeight="bold">
            303
          </text>

          {/* Room 304 - Hazard Highlight */}
          <rect
            x="144"
            y="30"
            width="42"
            height="40"
            fill={isRoom304Hazard ? "#ef4444" : "#1e293b"}
            stroke={isRoom304Hazard ? "#f87171" : "#38bdf8"}
            strokeWidth="2"
            className={isRoom304Hazard ? "animate-pulse" : ""}
          />
          <text x="165" y="55" fill="#ffffff" fontSize="12" textAnchor="middle" fontWeight="900">
            304
          </text>

          {/* Gym */}
          <rect
            x="200"
            y="20"
            width="75"
            height="55"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="237" y="52" fill="#38bdf8" fontSize="13" textAnchor="middle" fontWeight="bold">
            Gym
          </text>

          {/* Rooms 306-309 */}
          <rect
            x="290"
            y="30"
            width="32"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="306" y="55" fill="#e2e8f0" fontSize="10" textAnchor="middle" fontWeight="bold">
            306
          </text>
          <rect
            x="325"
            y="30"
            width="32"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="341" y="55" fill="#e2e8f0" fontSize="10" textAnchor="middle" fontWeight="bold">
            307
          </text>
          <rect
            x="360"
            y="30"
            width="32"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="376" y="55" fill="#e2e8f0" fontSize="10" textAnchor="middle" fontWeight="bold">
            308
          </text>
          <rect
            x="395"
            y="30"
            width="32"
            height="40"
            fill="#1e293b"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <text x="411" y="55" fill="#e2e8f0" fontSize="10" textAnchor="middle" fontWeight="bold">
            309
          </text>

          {/* Door 15 (Red Hazard Box) */}
          <rect x="428" y="70" width="28" height="18" fill="#dc2626" rx="3" />
          <text x="442" y="82" fill="#ffffff" fontSize="8" textAnchor="middle" fontWeight="bold">
            Door 15
          </text>

          {/* Cafeteria */}
          <rect
            x="144"
            y="95"
            width="100"
            height="50"
            fill={isCafeteriaHazard ? "#ef4444" : "#1e293b"}
            stroke={isCafeteriaHazard ? "#f87171" : "#38bdf8"}
            strokeWidth="1.5"
          />
          <text x="194" y="125" fill="#38bdf8" fontSize="13" textAnchor="middle" fontWeight="bold">
            Cafeteria
          </text>

          {/* Nurse Room */}
          <rect
            x="250"
            y="95"
            width="45"
            height="50"
            fill="#1e293b"
            stroke="#10b981"
            strokeWidth="1.5"
          />
          <text x="272" y="124" fill="#34d399" fontSize="10" textAnchor="middle" fontWeight="bold">
            Nurse
          </text>

          {/* Door 1 */}
          <rect x="254" y="148" width="36" height="18" fill="#16a34a" rx="3" />
          <text x="272" y="160" fill="#ffffff" fontSize="9" textAnchor="middle" fontWeight="bold">
            Door 1
          </text>

          {/* Door 9 */}
          <rect x="2" y="98" width="25" height="18" fill="#16a34a" rx="3" />
          <text x="14" y="110" fill="#ffffff" fontSize="7" textAnchor="middle" fontWeight="bold">
            Door 9
          </text>

          {/* Animated Evacuation Path */}
          <path
            d="M 125 75 L 125 150 L 50 150 L 15 150 L 15 200"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2.5"
            strokeDasharray="5,3"
            className="animate-pulse"
          />

          {/* Mini 10-node sensor indicators */}
          {sensorNodes.map((s) => {
            const isCrit = s.status === "critical";
            const isWarn = s.status === "warning";
            const scaleX = 460 / 580;
            const scaleY = 270 / 320;
            const mx = s.x * scaleX;
            const my = s.y * scaleY;
            return (
              <circle
                key={s.id}
                cx={mx}
                cy={my}
                r={isCrit ? 4.5 : 3}
                fill={isCrit ? "#ef4444" : isWarn ? "#f59e0b" : "#38bdf8"}
                stroke="#ffffff"
                strokeWidth="1"
                className={isCrit ? "animate-ping" : ""}
              />
            );
          })}
        </svg>

        {/* Hover overlay hint */}
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 opacity-0 backdrop-blur-2xs transition-opacity group-hover:opacity-100">
          <div className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
            <Maximize2 className="size-3.5" /> Open 10-Node Floor Plan
          </div>
        </div>

        {/* Corner Tag */}
        <div className="absolute bottom-1.5 right-2 flex items-center gap-1 text-[10px] font-semibold text-slate-400">
          <span className="size-1.5 rounded-full bg-emerald-400 animate-ping" />
          <span>10 Virtual IoT Nodes Active</span>
        </div>
      </div>
    );
  }

  // Full Interactive Floor Plan
  return (
    <div
      data-testid="interactive-campus-floor-plan"
      className={`space-y-4 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm ${className}`}
    >
      {/* Blueprint Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-black text-blue-800">
              CAD FLOOR PLAN
            </span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              DEMONSTRATION LAYOUT
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Alliance University – Central Campus · Engineering Block (Demonstration CAD Layout)
            </span>
          </div>
          <h3 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
            Interactive Campus Blueprint & 10-Node Virtual IoT Sensor Overlay
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 max-w-3xl">
            Live telemetry overlay across all 5 disaster subsystems. Click any sensor node marker to
            inspect hardware model, current reading, and operational purpose.
          </p>
        </div>

        {/* Status & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom buttons */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 shadow-2xs">
            <button
              onClick={() => setZoomLevel((prev) => Math.max(0.85, prev - 0.15))}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-white"
              title="Zoom Out"
              aria-label="Zoom Out"
            >
              <ZoomOut className="size-3.5" />
            </button>
            <span className="font-mono text-xs px-2 font-bold text-slate-700">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((prev) => Math.min(1.6, prev + 0.15))}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-white"
              title="Zoom In"
              aria-label="Zoom In"
            >
              <ZoomIn className="size-3.5" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-white border-l border-slate-200 ml-1 pl-1.5"
              title="Reset Zoom"
              aria-label="Reset Zoom"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
            <Radio className="size-3.5 text-emerald-600 animate-pulse" />
            <span>10 Nodes Online</span>
          </div>
        </div>
      </div>

      {/* Campus Verification & Demonstration Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-xs text-amber-950">
        <Info className="size-4 shrink-0 text-amber-600 mt-0.5" />
        <div className="leading-relaxed">
          <b>Educational Demonstration CAD Layout & Telemetry:</b> Awaiting campus verification for
          verified architectural blueprints of Alliance University – Central Campus. Room numbers,
          floor geometry, muster pathways, and sensor mounting coordinates are simulated for
          multi-hazard disaster preparedness education.
        </div>
      </div>

      {/* Hazard Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Layers className="size-3.5 text-slate-400" /> Filter Sensors:
          </span>
          {(
            [
              { id: "all", label: "All Sensors", count: 10, icon: Radio },
              { id: "fire", label: "Fire Safety", count: 2, icon: Flame },
              { id: "earthquake", label: "Earthquake", count: 2, icon: Activity },
              { id: "flood", label: "Flood Safety", count: 2, icon: Waves },
              { id: "cyclone", label: "Cyclone", count: 2, icon: Wind },
              { id: "general", label: "First Aid & Egress", count: 2, icon: ShieldAlert },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeHazardFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveHazardFilter(tab.id)}
                data-testid={`sensor-filter-${tab.id}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
                  isSelected
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900",
                )}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.2 text-[10px]",
                    isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {selectedSensor && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedSensorId(null)}
            className="text-xs text-slate-500 hover:text-slate-800 h-8"
          >
            Clear Selection <X className="size-3.5 ml-1" />
          </Button>
        )}
      </div>

      {/* Main Blueprint Canvas with Virtual IoT Overlay */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-2 sm:p-4 text-white shadow-inner">
        <div
          className="w-full transition-transform duration-300 origin-center overflow-auto"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <svg
            viewBox="0 0 580 320"
            className="w-full select-none"
            style={{ minWidth: zoomLevel > 1 ? "680px" : "100%" }}
          >
            {/* Blueprint Grid Lines & Gradients */}
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.8" />
              </pattern>
              <radialGradient id="smokeGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.55" />
                <stop offset="70%" stopColor="#ef4444" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="alarmPulse" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width="580" height="320" fill="#090d16" />
            <rect width="580" height="320" fill="url(#grid)" />

            {/* Perimeter / Zone Labels */}
            <text x="180" y="20" fill="#64748b" fontSize="9" fontWeight="bold" letterSpacing="1.5">
              NORTH SCIENCE & LAB CORRIDOR (FLOOR 2)
            </text>
            <text x="45" y="22" fill="#475569" fontSize="8" fontWeight="bold">
              [WEST PERIMETER]
            </text>
            <text x="470" y="22" fill="#475569" fontSize="8" fontWeight="bold">
              [EAST EGRESS CORRIDOR]
            </text>

            {/* Smoke haze overlay if Room 304 or Fire Telemetry is high */}
            {isRoom304Hazard && (
              <circle cx="222" cy="65" r="75" fill="url(#smokeGlow)" className="animate-pulse" />
            )}

            {/* Door 9 (West Exit) */}
            <g>
              <rect x="5" y="115" width="30" height="24" fill="#16a34a" rx="4" />
              <text
                x="20"
                y="131"
                fill="#ffffff"
                fontSize="9"
                textAnchor="middle"
                fontWeight="bold"
              >
                Door 9
              </text>
            </g>

            {/* Door 6 (Southwest Exit) */}
            <g>
              <rect x="5" y="235" width="30" height="24" fill="#16a34a" rx="4" />
              <text
                x="20"
                y="251"
                fill="#ffffff"
                fontSize="9"
                textAnchor="middle"
                fontWeight="bold"
              >
                Door 6
              </text>
            </g>

            {/* Door 15 (East Exit - Egress Contact Supervised) */}
            <g>
              <rect
                x="545"
                y="85"
                width="30"
                height="24"
                fill={general.doorStatus === "tampered_blocked" ? "#dc2626" : "#16a34a"}
                rx="4"
              />
              <text
                x="560"
                y="101"
                fill="#ffffff"
                fontSize="8"
                textAnchor="middle"
                fontWeight="bold"
              >
                Door 15
              </text>
            </g>

            {/* Door 1 (Central Main Exit) */}
            <g>
              <rect x="325" y="175" width="45" height="24" fill="#16a34a" rx="4" />
              <text
                x="347"
                y="191"
                fill="#ffffff"
                fontSize="10"
                textAnchor="middle"
                fontWeight="bold"
              >
                Door 1
              </text>
            </g>

            {/* Rooms 301, 302, 303 */}
            {[
              { id: "301", x: 45, y: 40, w: 45, h: 50 },
              { id: "302", x: 95, y: 40, w: 45, h: 50 },
              { id: "303", x: 145, y: 40, w: 45, h: 50 },
            ].map((r) => (
              <g
                key={r.id}
                onClick={() => setSelectedRoom(r.id)}
                className="cursor-pointer transition-transform hover:opacity-90"
              >
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  fill={selectedRoom === r.id ? "#1e3a8a" : "#0f172a"}
                  stroke="#38bdf8"
                  strokeWidth={selectedRoom === r.id ? "2.5" : "1.5"}
                  rx="3"
                />
                <text
                  x={r.x + r.w / 2}
                  y={r.y + 30}
                  fill="#f8fafc"
                  fontSize="13"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {r.id}
                </text>
              </g>
            ))}

            {/* Room 304 - Chemistry Lab (Fire Sensor Hub) */}
            <g onClick={() => setSelectedRoom("304")} className="cursor-pointer">
              <rect
                x="195"
                y="40"
                width="55"
                height="50"
                fill={isRoom304Hazard ? "#dc2626" : selectedRoom === "304" ? "#1e3a8a" : "#0f172a"}
                stroke={isRoom304Hazard ? "#f87171" : "#38bdf8"}
                strokeWidth={isRoom304Hazard ? "3" : "1.5"}
                rx="3"
                className={isRoom304Hazard ? "animate-pulse" : ""}
              />
              <text
                x="222"
                y="60"
                fill="#ffffff"
                fontSize="14"
                textAnchor="middle"
                fontWeight="900"
              >
                304
              </text>
              <text
                x="222"
                y="80"
                fill={isRoom304Hazard ? "#fef08a" : "#94a3b8"}
                fontSize="8"
                textAnchor="middle"
                fontWeight="bold"
              >
                Chem Lab
              </text>
            </g>

            {/* Gymnasium / Assembly Area */}
            <g onClick={() => setSelectedRoom("Gym")} className="cursor-pointer">
              <rect
                x="265"
                y="30"
                width="95"
                height="65"
                fill={selectedRoom === "Gym" ? "#1e3a8a" : "#0f172a"}
                stroke="#38bdf8"
                strokeWidth="2"
                rx="4"
              />
              <text
                x="312"
                y="65"
                fill="#38bdf8"
                fontSize="15"
                textAnchor="middle"
                fontWeight="bold"
              >
                Gymnasium
              </text>
            </g>

            {/* Rooms 306 - 309 */}
            {[
              { id: "306", x: 375, y: 40, w: 40, h: 50 },
              { id: "307", x: 420, y: 40, w: 40, h: 50 },
              { id: "308", x: 465, y: 40, w: 40, h: 50 },
              { id: "309", x: 510, y: 40, w: 32, h: 50 },
            ].map((r) => (
              <g
                key={r.id}
                onClick={() => setSelectedRoom(r.id)}
                className="cursor-pointer transition-transform hover:opacity-90"
              >
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  fill={selectedRoom === r.id ? "#1e3a8a" : "#0f172a"}
                  stroke="#38bdf8"
                  strokeWidth={selectedRoom === r.id ? "2.5" : "1.5"}
                  rx="3"
                />
                <text
                  x={r.x + r.w / 2}
                  y={r.y + 30}
                  fill="#f8fafc"
                  fontSize="12"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {r.id}
                </text>
              </g>
            ))}

            {/* Rooms 319, 318, 317 */}
            {[
              { id: "319", x: 45, y: 110, w: 45, h: 50 },
              { id: "318", x: 95, y: 110, w: 45, h: 50 },
              { id: "317", x: 145, y: 110, w: 45, h: 50 },
            ].map((r) => (
              <g key={r.id} onClick={() => setSelectedRoom(r.id)} className="cursor-pointer">
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  fill={selectedRoom === r.id ? "#1e3a8a" : "#0f172a"}
                  stroke="#38bdf8"
                  strokeWidth={selectedRoom === r.id ? "2.5" : "1.5"}
                  rx="3"
                />
                <text
                  x={r.x + r.w / 2}
                  y={r.y + 30}
                  fill="#f8fafc"
                  fontSize="13"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {r.id}
                </text>
              </g>
            ))}

            {/* Cafeteria */}
            <g onClick={() => setSelectedRoom("Cafeteria")} className="cursor-pointer">
              <rect
                x="195"
                y="110"
                width="125"
                height="60"
                fill={
                  isCafeteriaHazard
                    ? "#ef4444"
                    : selectedRoom === "Cafeteria"
                      ? "#1e3a8a"
                      : "#0f172a"
                }
                stroke={isCafeteriaHazard ? "#f87171" : "#38bdf8"}
                strokeWidth="2"
                rx="4"
              />
              <text
                x="257"
                y="146"
                fill="#38bdf8"
                fontSize="15"
                textAnchor="middle"
                fontWeight="bold"
              >
                Cafeteria
              </text>
            </g>

            {/* Health / Nurse Centre */}
            <g onClick={() => setSelectedRoom("Nurse")} className="cursor-pointer">
              <rect
                x="325"
                y="110"
                width="55"
                height="60"
                fill={selectedRoom === "Nurse" ? "#065f46" : "#0f172a"}
                stroke="#34d399"
                strokeWidth="2"
                rx="4"
              />
              <text
                x="352"
                y="146"
                fill="#34d399"
                fontSize="12"
                textAnchor="middle"
                fontWeight="bold"
              >
                Health
              </text>
            </g>

            {/* Rooms 313, 312, 311, 310 */}
            {[
              { id: "313", x: 385, y: 120, w: 38, h: 50 },
              { id: "312", x: 428, y: 120, w: 38, h: 50 },
              { id: "311", x: 471, y: 120, w: 38, h: 50 },
              { id: "310", x: 514, y: 120, w: 30, h: 50 },
            ].map((r) => (
              <g key={r.id} onClick={() => setSelectedRoom(r.id)} className="cursor-pointer">
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  fill={selectedRoom === r.id ? "#1e3a8a" : "#0f172a"}
                  stroke="#38bdf8"
                  strokeWidth={selectedRoom === r.id ? "2.5" : "1.5"}
                  rx="3"
                />
                <text
                  x={r.x + r.w / 2}
                  y={r.y + 30}
                  fill="#f8fafc"
                  fontSize="11"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {r.id}
                </text>
              </g>
            ))}

            {/* Rooms 320, 324, 323, 322, 321 */}
            {[
              { id: "320", x: 45, y: 195, w: 55, h: 42 },
              { id: "324", x: 45, y: 245, w: 55, h: 45 },
              { id: "323", x: 105, y: 245, w: 55, h: 45 },
              { id: "322", x: 165, y: 245, w: 55, h: 45 },
              { id: "321", x: 165, y: 195, w: 55, h: 42 },
            ].map((r) => (
              <g key={r.id} onClick={() => setSelectedRoom(r.id)} className="cursor-pointer">
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.w}
                  height={r.h}
                  fill={selectedRoom === r.id ? "#1e3a8a" : "#0f172a"}
                  stroke="#38bdf8"
                  strokeWidth={selectedRoom === r.id ? "2.5" : "1.5"}
                  rx="3"
                />
                <text
                  x={r.x + r.w / 2}
                  y={r.y + 26}
                  fill="#f8fafc"
                  fontSize="12"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  {r.id}
                </text>
              </g>
            ))}

            {/* Faculty Lounge */}
            <g onClick={() => setSelectedRoom("Faculty")} className="cursor-pointer">
              <polygon
                points="235,210 285,210 260,280"
                fill={selectedRoom === "Faculty" ? "#1e3a8a" : "#0f172a"}
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <text
                x="260"
                y="235"
                fill="#38bdf8"
                fontSize="11"
                textAnchor="middle"
                fontWeight="bold"
              >
                Faculty
              </text>
            </g>

            {/* Recommended Safe Evacuation Path (Green Dotted Line) */}
            <path
              d="M 165 92 L 165 170 L 35 170 L 35 240 L 15 240"
              fill="none"
              stroke="#22c55e"
              strokeWidth="3.5"
              strokeDasharray="8,5"
              className="animate-pulse"
            />
            <path
              d="M 245 92 L 255 100 L 340 100 L 340 170"
              fill="none"
              stroke="#22c55e"
              strokeWidth="3.5"
              strokeDasharray="8,5"
              className="animate-pulse"
            />

            {/* =========================================================================
                VIRTUAL IOT SENSOR OVERLAY (ALL 10 NODES)
                ========================================================================= */}
            {sensorNodes.map((s) => {
              const isSelected = selectedSensorId === s.id;
              const matchesFilter =
                activeHazardFilter === "all" || s.category === activeHazardFilter;
              const isCrit = s.status === "critical";
              const isWarn = s.status === "warning";
              const isAdvisory = s.status === "advisory";

              // Color configuration based on sensor status & category
              const markerBg = isCrit
                ? "#ef4444"
                : isWarn
                  ? "#f59e0b"
                  : isAdvisory
                    ? "#eab308"
                    : s.category === "fire"
                      ? "#f97316"
                      : s.category === "earthquake"
                        ? "#e11d48"
                        : s.category === "flood"
                          ? "#3b82f6"
                          : s.category === "cyclone"
                            ? "#06b6d4"
                            : "#10b981";

              return (
                <g
                  key={s.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSensorId(s.id);
                  }}
                  data-testid={`sensor-marker-${s.id}`}
                  className="cursor-pointer transition-all duration-300"
                  style={{ opacity: matchesFilter ? 1 : 0.2 }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Virtual IoT Node ${s.id}: ${s.name} (${s.readingDisplay})`}
                >
                  {/* Alarm pulsing radar wave for critical alarms */}
                  {isCrit && matchesFilter && (
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r="22"
                      fill="url(#alarmPulse)"
                      className="animate-ping"
                    />
                  )}

                  {/* Highlight halo when selected */}
                  {isSelected && (
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r="16"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      strokeDasharray="3,2"
                      className="animate-spin"
                    />
                  )}

                  {/* Main Marker Circle */}
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={isSelected ? 11 : 9}
                    fill={markerBg}
                    stroke="#ffffff"
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.6))"
                  />

                  {/* Marker Short ID Label */}
                  <text
                    x={s.x}
                    y={s.y + 3.5}
                    fill="#ffffff"
                    fontSize={isSelected ? "8" : "7"}
                    fontWeight="900"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {s.shortId}
                  </text>

                  {/* Compact Marker Tag */}
                  <g pointerEvents="none">
                    <rect
                      x={s.x - 22}
                      y={s.y - 18}
                      width="44"
                      height="12"
                      fill="#0f172a"
                      fillOpacity="0.85"
                      stroke={markerBg}
                      strokeWidth="1"
                      rx="3"
                    />
                    <text
                      x={s.x}
                      y={s.y - 9}
                      fill="#f8fafc"
                      fontSize="6.5"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {s.id.replace("IOT-", "")}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* SELECTED SENSOR / ROOM DETAILS DRAWER */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left 2 Cols: Selected Virtual Sensor Node Detailed Telemetry */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4">
          {selectedSensor ? (
            <div data-testid="selected-sensor-details" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "grid size-10 place-items-center rounded-xl text-white font-black shadow-xs",
                      selectedSensor.status === "critical"
                        ? "bg-red-600 animate-pulse"
                        : selectedSensor.status === "warning"
                          ? "bg-amber-500"
                          : selectedSensor.status === "advisory"
                            ? "bg-yellow-500"
                            : selectedSensor.category === "fire"
                              ? "bg-orange-500"
                              : selectedSensor.category === "earthquake"
                                ? "bg-rose-600"
                                : selectedSensor.category === "flood"
                                  ? "bg-blue-600"
                                  : selectedSensor.category === "cyclone"
                                    ? "bg-cyan-600"
                                    : "bg-emerald-600",
                    )}
                  >
                    {selectedSensor.shortId}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-slate-900">
                        {selectedSensor.id}
                      </span>
                      <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {selectedSensor.categoryLabel}
                      </span>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[10px] font-bold border",
                          selectedSensor.status === "critical"
                            ? "bg-red-100 text-red-700 border-red-300 animate-pulse"
                            : selectedSensor.status === "warning"
                              ? "bg-amber-100 text-amber-800 border-amber-300"
                              : selectedSensor.status === "advisory"
                                ? "bg-yellow-100 text-yellow-800 border-yellow-300"
                                : "bg-emerald-100 text-emerald-800 border-emerald-300",
                        )}
                      >
                        {selectedSensor.statusBadge}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm mt-0.5">
                      {selectedSensor.name}
                    </h4>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-1.5 text-right self-start sm:self-auto shadow-2xs">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    {selectedSensor.metricLabel}
                  </div>
                  <div className="font-mono text-sm sm:text-base font-black text-blue-700">
                    {selectedSensor.readingDisplay}
                  </div>
                </div>
              </div>

              {/* Hardware Model & Placement Coordinates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-slate-400">
                    Hardware Specification
                  </div>
                  <div className="font-semibold text-slate-800">{selectedSensor.hardwareModel}</div>
                  <div className="text-[11px] text-slate-500">
                    Raw Unit: <span className="font-mono">{selectedSensor.rawUnit}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-slate-400">
                    Demonstration Campus Placement
                  </div>
                  <div className="font-semibold text-slate-800 flex items-center gap-1">
                    <MapPin className="size-3 text-blue-600" />
                    {selectedSensor.roomName}
                  </div>
                  <div
                    className="text-[11px] text-slate-500 line-clamp-1"
                    title={selectedSensor.location}
                  >
                    {selectedSensor.location}
                  </div>
                </div>
              </div>

              {/* Operational Purpose */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-blue-950 space-y-1">
                <div className="font-bold uppercase tracking-wider text-[10px] text-blue-900">
                  Operational Purpose & Sensing Logic
                </div>
                <p className="leading-relaxed">{selectedSensor.purpose}</p>
                <p className="text-[11px] text-blue-800/80 pt-1 border-t border-blue-200/60">
                  <b>Compliance & Engineering Note:</b> {selectedSensor.technicalNote}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center space-y-2">
              <Radio className="size-8 text-slate-400" />
              <p className="font-bold text-sm text-slate-700">No Sensor Selected</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Click any numbered circular marker on the floor plan to inspect live telemetry and
                assigned demonstration specifications.
              </p>
            </div>
          )}
        </div>

        {/* Right Col: Floor Plan Legend & Room Inspector */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-4">
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Compass className="size-3.5 text-blue-600" /> Blueprint Symbols & Legend
            </h4>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  Nominal / Standby
                </span>
                <span className="text-[10px] font-mono text-slate-500">Standard</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="size-2.5 rounded-full bg-amber-500" />
                  Advisory / Warning
                </span>
                <span className="text-[10px] font-mono text-slate-500">Elevated</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="size-2.5 rounded-full bg-red-600 animate-pulse" />
                  Critical Hazard Alarm
                </span>
                <span className="text-[10px] font-mono text-red-600 font-bold">ALARM</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="h-0.5 w-4 border-b-2 border-dashed border-emerald-500" />
                  Evacuation Egress Path
                </span>
                <span className="text-[10px] font-mono text-emerald-600 font-bold">
                  Safe Egress
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="rounded bg-emerald-600 px-1 text-[9px] text-white font-bold">
                    Door 1
                  </span>
                  Safe Campus Exits
                </span>
                <span className="text-[10px] font-mono text-slate-500">Doors 1, 6, 9</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span className="rounded bg-red-600 px-1 text-[9px] text-white font-bold">
                    Door 15
                  </span>
                  North Stairwell Egress
                </span>
                <span className="text-[10px] font-mono text-slate-500">IOT-DOOR-09</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 mb-2">
              Selected Space Inspector
            </h4>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1">
              <div className="font-bold text-slate-800">
                {selectedRoom === "304"
                  ? "Room 304 · Chemistry Laboratory"
                  : selectedRoom === "Cafeteria"
                    ? "Central Cafeteria & Kitchen"
                    : selectedRoom === "Gym"
                      ? "Main Gymnasium Assembly"
                      : selectedRoom === "Nurse"
                        ? "Campus Health & First Aid Centre"
                        : selectedRoom === "Faculty"
                          ? "Faculty Lounge Area"
                          : `Classroom ${selectedRoom}`}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {selectedRoom === "304"
                  ? "Simulated smoke sensor MQ-2 (IOT-FIRE-01) mounted. Primary egress routed south toward Door 1 or west toward Door 6."
                  : selectedRoom === "Nurse"
                    ? "First aid supplies, burn dressings, and emergency stretchers located here (Awaiting campus verification for equipment inventory)."
                    : "Secondary campus zone. Check corridor signage and follow illuminated green egress pathways."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
