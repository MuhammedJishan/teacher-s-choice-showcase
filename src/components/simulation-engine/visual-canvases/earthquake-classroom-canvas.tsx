/**
 * ReadySphere – Earthquake Classroom Interactive Simulation Canvas
 * Milestone 7.2 – From Theory-Based Drills to Actual Interactive Simulations
 */

import React from "react";
import {
  Activity,
  ShieldAlert,
  ShieldCheck,
  DoorOpen,
  PowerOff,
  Flame,
  AlertTriangle,
  Sparkles,
  Info,
} from "lucide-react";

interface EarthquakeClassroomCanvasProps {
  pgaG: number; // Peak Ground Acceleration in g (0.00 to 0.85g)
  isShaking: boolean;
  studentDCHProtected: boolean;
  doorWedgedOpen: boolean;
  powerIsolated: boolean;
  evacuatedToField: boolean;
  onObjectClick: (objectId: string) => void;
  selectedObjectId?: string | null;
  // Stage 2 Parameterized Exterior Campus Seismic Mode (sim-quake-2)
  variant?: "classroom" | "campus_exterior" | undefined;
  facadeInspected?: boolean | undefined;
  centerGroundMustered?: boolean | undefined;
  buildingName?: string | undefined;
  startingRoom?: string | undefined;
  musterPointName?: string | undefined;
  compactUnifiedMode?: boolean | undefined;
}

export function EarthquakeClassroomCanvas({
  pgaG,
  isShaking,
  studentDCHProtected,
  doorWedgedOpen,
  powerIsolated,
  evacuatedToField,
  onObjectClick,
  selectedObjectId,
  variant = "classroom",
  facadeInspected = false,
  centerGroundMustered = false,
  buildingName = "Building Seismic Zone",
  startingRoom = "Classroom 202",
  musterPointName = "Open Assembly Ground",
  compactUnifiedMode = false,
}: EarthquakeClassroomCanvasProps) {
  // Seismic intensity category based on PGA
  const getIntensityCategory = (g: number) => {
    if (g < 0.05)
      return { label: "Nominal / Light", color: "text-emerald-400", bg: "bg-emerald-950/40" };
    if (g < 0.2)
      return { label: "Moderate Shaking (IV-V)", color: "text-amber-300", bg: "bg-amber-950/40" };
    if (g < 0.45)
      return { label: "Strong Shaking (VI-VII)", color: "text-orange-400", bg: "bg-orange-950/40" };
    return { label: "Severe Tremors (VIII+)", color: "text-red-400", bg: "bg-red-950/40" };
  };

  const intensity = getIntensityCategory(pgaG);

  // Tremor shake class for CSS animation
  const shakeClass = isShaking && pgaG > 0.1 ? "animate-pulse" : "";

  if (variant === "campus_exterior") {
    return (
      <div
        className="relative w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 text-white shadow-inner select-none"
        data-testid="campus-seismic-exterior-canvas"
      >
        {/* Top Exterior Telemetry HUD */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-amber-400 animate-pulse" />
            <span className="font-semibold text-sm text-slate-100">
              {buildingName} Exterior · Seismic Perimeter &amp; Muster Controls
            </span>
            <span className="text-[11px] font-mono text-slate-400">[IOT-ADXL-ATH Telemetry]</span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <div
              className={`px-2.5 py-1 rounded font-bold border border-slate-700 ${intensity.bg} ${intensity.color}`}
            >
              PGA: {pgaG.toFixed(3)}g · {intensity.label}
            </div>
            <div
              className={`px-2 py-1 rounded font-bold border ${
                facadeInspected
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-amber-500/20 text-amber-300 border-amber-500/40"
              }`}
            >
              {facadeInspected ? "1.5x PERIMETER VERIFIED ✓" : "OVERHANG HAZARD UNCHECKED"}
            </div>
          </div>
        </div>

        {/* Exterior Seismic Controls */}
        <div className="relative w-full bg-slate-950 p-3">
          {compactUnifiedMode ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onObjectClick("inspect_facade_perimeter")}
                data-testid="interactive-facade-perimeter"
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  facadeInspected
                    ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                    : "border-amber-500/70 bg-amber-950/40 text-amber-200"
                }`}
              >
                1.5x Facade Overhang Buffer: {facadeInspected ? "Cleared ✓" : "Inspect"}
              </button>
              <button
                type="button"
                onClick={() => onObjectClick("center_ground_muster")}
                data-testid="interactive-center-ground"
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  centerGroundMustered
                    ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                    : "border-blue-500/60 bg-slate-900 text-blue-200"
                }`}
              >
                {musterPointName}: {centerGroundMustered ? "Mustered ✓" : "Proceed"}
              </button>
            </div>
          ) : (
            <svg
              viewBox="0 0 900 480"
              className={`w-full h-auto min-h-[360px] max-h-[500px] ${shakeClass}`}
            >
            <defs>
              <pattern
                id="campus-grounds-grid"
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <rect width="40" height="40" fill="#0b1220" />
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.8" />
              </pattern>
            </defs>

            <rect width="900" height="480" fill="url(#campus-grounds-grid)" />

            {/* Multi-story Academic Block Building Exterior */}
            <rect
              x="40"
              y="30"
              width="380"
              height="110"
              rx="8"
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="2"
            />
            <text x="230" y="65" fill="#e2e8f0" fontSize="13" fontWeight="bold" textAnchor="middle">
              MULTI-STORY ACADEMIC BLOCK FACADE
            </text>
            <text x="230" y="88" fill="#fca5a5" fontSize="10" fontWeight="bold" textAnchor="middle">
              Brick Parapets · Glass Overhangs · Falling Masonry Zone
            </text>
            <text x="230" y="108" fill="#94a3b8" fontSize="9" textAnchor="middle">
              Exit Point: Ground Portal → Evacuate Outside 1.5x Height Buffer
            </text>

            {/* 1.5x Building Height Collapse Hazard Perimeter */}
            <g
              onClick={() => onObjectClick("inspect_facade_perimeter")}
              className="cursor-pointer group"
              data-testid="interactive-facade-perimeter"
            >
              <rect
                x="40"
                y="150"
                width="380"
                height="135"
                rx="10"
                fill={facadeInspected ? "#451a03" : "#450a0a"}
                fillOpacity="0.55"
                stroke={facadeInspected ? "#10b981" : "#ef4444"}
                strokeWidth="2.5"
                strokeDasharray="8 5"
              />
              <text
                x="230"
                y="195"
                fill={facadeInspected ? "#6ee7b7" : "#fca5a5"}
                fontSize="12"
                fontWeight="bold"
                textAnchor="middle"
              >
                {facadeInspected
                  ? "1.5x FACADE COLLAPSE BUFFER ESTABLISHED ✓"
                  : "⚠ FACADE & OVERHANG FALL ZONE (CLICK TO INSPECT)"}
              </text>
              <text x="230" y="218" fill="#cbd5e1" fontSize="10" textAnchor="middle">
                {facadeInspected
                  ? "Safe perimeter detour routed clear of masonry & overhead utility lines"
                  : "Inspect brick parapets, shattered glass, and fallen power cables"}
              </text>
              <rect
                x="130"
                y="236"
                width="200"
                height="30"
                rx="6"
                fill={facadeInspected ? "#065f46" : "#b91c1c"}
              />
              <text
                x="230"
                y="255"
                fill="#ffffff"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                {facadeInspected ? "PERIMETER INSPECTED ✓" : "VERIFY 1.5x SAFETY BUFFER"}
              </text>
            </g>

            {/* Overhead Utility Cables & Light Poles Hazard */}
            <g>
              <rect
                x="460"
                y="45"
                width="170"
                height="120"
                rx="8"
                fill="#1e293b"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <text
                x="545"
                y="85"
                fill="#fcd34d"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                OVERHEAD POWER LINES
              </text>
              <text x="545" y="106" fill="#cbd5e1" fontSize="9" textAnchor="middle">
                &amp; High Stadium Light Poles
              </text>
              <text
                x="545"
                y="128"
                fill="#fca5a5"
                fontSize="9"
                fontWeight="bold"
                textAnchor="middle"
              >
                Keep Clear During Aftershocks
              </text>
            </g>

            {/* Safe Bypass Route Path around 1.5x Perimeter */}
            <polyline
              points="230,140 80,140 80,350 480,350 560,350"
              fill="none"
              stroke={facadeInspected ? "#10b981" : "#64748b"}
              strokeWidth="4"
              strokeDasharray="8 6"
              className={facadeInspected ? "animate-pulse" : ""}
            />

            {/* Center Ground Open Athletic Field Muster Zone */}
            <g
              onClick={() => onObjectClick("center_ground_muster")}
              className="cursor-pointer group"
              data-testid="interactive-center-ground"
            >
              <rect
                x="530"
                y="215"
                width="330"
                height="220"
                rx="14"
                fill={centerGroundMustered ? "#064e3b" : "#0f172a"}
                stroke={centerGroundMustered ? "#10b981" : facadeInspected ? "#38bdf8" : "#475569"}
                strokeWidth="3"
              />
              <text
                x="695"
                y="275"
                fill="#6ee7b7"
                fontSize="14"
                fontWeight="bold"
                textAnchor="middle"
              >
                CENTER GROUND ATHLETIC FIELD
              </text>
              <text x="695" y="302" fill="#cbd5e1" fontSize="10" textAnchor="middle">
                Open Safe Zone · Clear of Overhangs &amp; Poles
              </text>
              <circle
                cx="695"
                cy="355"
                r="26"
                fill={centerGroundMustered ? "#10b981" : "#1e293b"}
                stroke="#34d399"
                strokeWidth="2"
              />
              <text
                x="695"
                y="360"
                fill="#ffffff"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {centerGroundMustered ? "SAFE ✓" : "MUSTER"}
              </text>
              <text
                x="695"
                y="410"
                fill={centerGroundMustered ? "#6ee7b7" : "#94a3b8"}
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                {centerGroundMustered
                  ? "ASSEMBLED ON CENTER GROUND ✓"
                  : facadeInspected
                    ? "Click to assemble cohort on Center Ground"
                    : "Inspect 1.5x facade perimeter first"}
              </text>
            </g>
            </svg>
          )}
        </div>

        {/* Exterior Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Info className="size-4 text-amber-400" />
            <span className="text-slate-300">
              {centerGroundMustered
                ? "Cohort safely assembled on Center Ground away from building facades and power lines."
                : facadeInspected
                  ? "1.5x height safety buffer active. Route cohort onto Center Ground Athletic Field."
                  : "Inspect exterior facade overhangs and establish the 1.5x perimeter buffer before mustering."}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onObjectClick("inspect_facade_perimeter")}
              data-testid="button-inspect-facade"
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                facadeInspected
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-amber-600 text-white hover:bg-amber-500"
              }`}
            >
              {facadeInspected ? "Perimeter Verified ✓" : "Inspect Facade Perimeter"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("center_ground_muster")}
              data-testid="button-center-ground"
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                centerGroundMustered
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-blue-600 text-white hover:bg-blue-500"
              }`}
            >
              {centerGroundMustered ? "Center Ground Mustered ✓" : "Assemble on Center Ground"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 text-white shadow-inner select-none">
      {/* Top Telemetry HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Activity className="size-4 text-amber-400 animate-pulse" />
          <span className="font-semibold text-sm text-slate-100">
            {startingRoom} · Seismic Shake &amp; Shelter Canvas
          </span>
          <span className="text-[11px] font-mono text-slate-400">[ADXL345 Telemetry]</span>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <div
            className={`px-2.5 py-1 rounded font-bold border border-slate-700 ${intensity.bg} ${intensity.color}`}
          >
            PGA: {pgaG.toFixed(3)}g · {intensity.label}
          </div>
          <div
            className={`px-2 py-1 rounded font-bold border ${
              studentDCHProtected
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                : "bg-red-500/20 text-red-300 border-red-500/40 animate-pulse"
            }`}
          >
            {studentDCHProtected ? "PROTECTED (D.C.H.)" : "EXPOSED (UNSHELTERED)"}
          </div>
        </div>
      </div>

      {/* Classroom Seismic Controls (Unified compact chips or standalone SVG) */}
      <div className="relative w-full bg-slate-950 p-3">
        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onObjectClick("student_desk")}
              data-testid="interactive-desk-desk-student"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                studentDCHProtected
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-red-500/70 bg-red-950/50 text-red-200"
              }`}
            >
              Student Desk Cover: {studentDCHProtected ? "Protected (D.C.H.) ✓" : "Exposed"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("window_hazard")}
              data-testid="interactive-window-hazard"
              className="rounded-lg border border-amber-500/70 bg-amber-950/40 px-2.5 py-1 font-semibold text-amber-200"
            >
              Flag Glass Window Shatter Zone
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("power_isolation")}
              data-testid="interactive-power-switch"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                powerIsolated
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              Mains Power Switch: {powerIsolated ? "Cut Off ✓" : "Live"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("door_wedge")}
              data-testid="interactive-door-wedge"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                doorWedgedOpen
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              Exit Door Frame: {doorWedgedOpen ? "Wedged Open ✓" : "Wedge Open"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("outdoor_field")}
              data-testid="interactive-safe-field"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                evacuatedToField
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-blue-500/60 bg-slate-900 text-blue-200"
              }`}
            >
              Open Ground Assembly: {evacuatedToField ? "Mustered ✓" : "Evacuate After Tremors"}
            </button>
          </div>
        ) : (
          <svg
            viewBox="0 0 900 480"
            className={`w-full h-auto min-h-[360px] max-h-[500px] ${shakeClass}`}
          >
          <defs>
            <pattern id="classroom-tile" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#1e293b" strokeWidth="0.8" />
            </pattern>
            {/* Shaking vibration filter if active */}
            <filter id="tremor-displacement">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.04"
                numOctaves="2"
                result="noise"
              />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale={isShaking ? 4 : 0} />
            </filter>
          </defs>

          {/* Floor grid */}
          <rect width="900" height="480" fill="url(#classroom-tile)" />

          {/* Blackboard / Presentation Screen at front */}
          <g>
            <rect
              x="250"
              y="20"
              width="400"
              height="50"
              rx="6"
              fill="#064e3b"
              stroke="#047857"
              strokeWidth="3"
            />
            <text x="450" y="45" fill="#a7f3d0" fontSize="13" fontWeight="bold" textAnchor="middle">
              EARTHQUAKE PROTOCOL: DROP, COVER, HOLD ON
            </text>
            <text x="450" y="60" fill="#6ee7b7" fontSize="10" textAnchor="middle">
              Stay away from windows · Do NOT rush for stairs while shaking
            </text>
          </g>

          {/* Left Wall Windows (Hazard Zone with potential falling glass) */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("window_hazard")}
            data-testid="interactive-window-hazard"
          >
            <rect
              x="20"
              y="100"
              width="40"
              height="280"
              rx="4"
              fill="#0369a1"
              stroke={selectedObjectId === "window_hazard" ? "#f59e0b" : "#38bdf8"}
              strokeWidth="2"
              opacity="0.8"
            />
            <line x1="20" y1="170" x2="60" y2="170" stroke="#bae6fd" strokeWidth="2" />
            <line x1="20" y1="240" x2="60" y2="240" stroke="#bae6fd" strokeWidth="2" />
            <line x1="20" y1="310" x2="60" y2="310" stroke="#bae6fd" strokeWidth="2" />
            <text x="35" y="395" fill="#bae6fd" fontSize="9" fontWeight="bold">
              WINDOW
            </text>
            <text x="35" y="408" fill="#f87171" fontSize="9" fontWeight="bold">
              [SHATTER HAZARD]
            </text>
          </g>

          {/* Main Power & Gas Isolation Panel */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("power_isolation")}
            data-testid="interactive-power-switch"
          >
            <rect
              x="120"
              y="30"
              width="80"
              height="65"
              rx="8"
              fill={powerIsolated ? "#064e3b" : "#7f1d1d"}
              stroke={powerIsolated ? "#10b981" : "#ef4444"}
              strokeWidth="2"
            />
            <PowerOff className="size-4" />
            <text x="160" y="55" fill="#ffffff" fontSize="10" fontWeight="bold" textAnchor="middle">
              POWER / GAS
            </text>
            <text
              x="160"
              y="75"
              fill={powerIsolated ? "#a7f3d0" : "#fca5a5"}
              fontSize="9"
              fontWeight="bold"
              textAnchor="middle"
            >
              {powerIsolated ? "ISOLATED ✓" : "ACTIVE (CLICK)"}
            </text>
          </g>

          {/* Classroom Door (Right Wall) */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("door_wedge")}
            data-testid="interactive-door-wedge"
          >
            <rect
              x="820"
              y="160"
              width="50"
              height="140"
              rx="6"
              fill={doorWedgedOpen ? "#064e3b" : "#334155"}
              stroke={doorWedgedOpen ? "#10b981" : "#64748b"}
              strokeWidth="2"
            />
            <text
              x="845"
              y="220"
              fill="#ffffff"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
            >
              DOOR
            </text>
            <text
              x="845"
              y="245"
              fill={doorWedgedOpen ? "#a7f3d0" : "#cbd5e1"}
              fontSize="9"
              fontWeight="bold"
              textAnchor="middle"
            >
              {doorWedgedOpen ? "WEDGED OPEN ✓" : "CLOSED (CLICK)"}
            </text>
            <text x="845" y="260" fill="#94a3b8" fontSize="8" textAnchor="middle">
              (Prevents Jamming)
            </text>
          </g>

          {/* Student Desks Row 1 & 2 */}
          {[
            { id: "desk_row1_1", x: 180, y: 150 },
            { id: "desk_row1_2", x: 380, y: 150 },
            { id: "desk_row1_3", x: 580, y: 150 },
            { id: "desk_row2_1", x: 180, y: 280 },
            { id: "desk_row2_2", x: 380, y: 280, isStudentDesk: true },
            { id: "desk_row2_3", x: 580, y: 280 },
          ].map((desk) => {
            const isStudentHere = desk.isStudentDesk && !evacuatedToField;
            return (
              <g
                key={desk.id}
                className="cursor-pointer group"
                onClick={() => onObjectClick(desk.isStudentDesk ? "student_desk" : desk.id)}
                data-testid={`interactive-desk-${desk.id}`}
              >
                {/* Desk Surface */}
                <rect
                  x={desk.x}
                  y={desk.y}
                  width="140"
                  height="70"
                  rx="8"
                  fill="#1e293b"
                  stroke={desk.isStudentDesk && studentDCHProtected ? "#10b981" : "#475569"}
                  strokeWidth={desk.isStudentDesk ? "3" : "1.5"}
                  className="transition-colors group-hover:stroke-amber-400"
                />
                {/* Desk Legs */}
                <line
                  x1={desk.x + 10}
                  y1={desk.y + 70}
                  x2={desk.x + 10}
                  y2={desk.y + 85}
                  stroke="#334155"
                  strokeWidth="4"
                />
                <line
                  x1={desk.x + 130}
                  y1={desk.y + 70}
                  x2={desk.x + 130}
                  y2={desk.y + 85}
                  stroke="#334155"
                  strokeWidth="4"
                />

                <text
                  x={desk.x + 70}
                  y={desk.y + 35}
                  fill="#94a3b8"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {desk.isStudentDesk ? "YOUR WORK DESK" : "STUDENT DESK"}
                </text>

                {/* Drop Cover Hold shelter indicator */}
                {isStudentHere && (
                  <g>
                    {studentDCHProtected ? (
                      <g>
                        {/* Shield around desk */}
                        <rect
                          x={desk.x - 6}
                          y={desk.y - 6}
                          width="152"
                          height="82"
                          rx="12"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2"
                          strokeDasharray="4 4"
                          className="animate-pulse"
                        />
                        <circle
                          cx={desk.x + 70}
                          cy={desk.y + 52}
                          r="12"
                          fill="#047857"
                          stroke="#34d399"
                          strokeWidth="2"
                        />
                        <text
                          x={desk.x + 70}
                          y={desk.y + 56}
                          fill="#ffffff"
                          fontSize="9"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          DCH
                        </text>
                      </g>
                    ) : (
                      <g>
                        {/* Student standing upright (exposed) */}
                        <circle
                          cx={desk.x + 70}
                          cy={desk.y - 15}
                          r="14"
                          fill="#ef4444"
                          stroke="#ffffff"
                          strokeWidth="2"
                          className="animate-bounce"
                        />
                        <text
                          x={desk.x + 70}
                          y={desk.y - 11}
                          fill="#ffffff"
                          fontSize="10"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          STAND
                        </text>
                        <text
                          x={desk.x + 70}
                          y={desk.y - 32}
                          fill="#fca5a5"
                          fontSize="9"
                          fontWeight="bold"
                          textAnchor="middle"
                        >
                          CLICK DESK TO DCH!
                        </text>
                      </g>
                    )}
                  </g>
                )}
              </g>
            );
          })}

          {/* Outdoor Safe Assembly Field (Bottom egress zone) */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("outdoor_field")}
            data-testid="interactive-safe-field"
          >
            <rect
              x="250"
              y="400"
              width="400"
              height="60"
              rx="12"
              fill={evacuatedToField ? "#064e3b" : "#0f172a"}
              stroke={evacuatedToField ? "#10b981" : "#334155"}
              strokeWidth="2"
            />
            <text
              x="450"
              y="426"
              fill="#a7f3d0"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
            >
              {evacuatedToField
                ? "ASSEMBLED ON OPEN CAMPUS GROUND ✓"
                : "OPEN CAMPUS ASSEMBLY AREA (POST-SHAKING)"}
            </text>
            <text x="450" y="444" fill="#94a3b8" fontSize="10" textAnchor="middle">
              {isShaking
                ? "WAIT FOR TREMORS TO STOP BEFORE MOVING OUT"
                : "Tremors halted · Safe to proceed via wedged exit door"}
            </text>
          </g>
          </svg>
        )}
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Info className="size-4 text-amber-400" />
          <span className="text-slate-300">
            {isShaking
              ? "EARTHQUAKE IN PROGRESS: Drop to your hands and knees, take cover under desk, hold on firmly!"
              : "Tremors have subsided. Check surroundings for hazards, verify wedged door, and exit to open ground."}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onObjectClick("student_desk")}
            data-testid="button-toggle-dch"
            className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
              studentDCHProtected
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "bg-red-500 text-white font-bold animate-pulse hover:bg-red-600"
            }`}
          >
            {studentDCHProtected ? "Sheltered Under Desk (D.C.H.)" : "Drop, Cover & Hold On!"}
          </button>
        </div>
      </div>
    </div>
  );
}
