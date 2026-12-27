/**
 * ReadySphere – Campus Flood Inundation & Vertical Refuge Canvas
 * Milestone 7.2 – From Theory-Based Drills to Actual Interactive Simulations
 */

import React from "react";
import {
  Waves,
  ShieldAlert,
  ArrowUpCircle,
  PowerOff,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";

interface CampusFloodCanvasProps {
  waterLevelCm: number; // 0 to 180 cm
  rainfallMmHr: number;
  sandbagsDeployed: boolean;
  basementPowerIsolated: boolean;
  drainCleared: boolean;
  studentAtRefuge: boolean;
  onObjectClick: (objectId: string) => void;
  selectedObjectId?: string | null;
  // Stage 2 Parameterized Basement Workshop Mode (sim-flood-2)
  variant?: "exterior_culvert" | "basement_workshop" | undefined;
  machineryPowerIsolated?: boolean | undefined;
  firstFloorReached?: boolean | undefined;
  buildingName?: string | undefined;
  targetRoomName?: string | undefined;
  compactUnifiedMode?: boolean | undefined;
}

export function CampusFloodCanvas({
  waterLevelCm,
  rainfallMmHr,
  sandbagsDeployed,
  basementPowerIsolated,
  drainCleared,
  studentAtRefuge,
  onObjectClick,
  selectedObjectId,
  variant = "exterior_culvert",
  machineryPowerIsolated = false,
  firstFloorReached = false,
  buildingName = "Building Flood Response",
  targetRoomName,
  compactUnifiedMode = false,
}: CampusFloodCanvasProps) {
  // Flood hazard severity
  const isFloodCritical = waterLevelCm > 80;
  const isFloodWarning = waterLevelCm > 30;

  // Water fill height on SVG (ground level is around y=360)
  // Max water 180cm maps to 120px height
  const waterHeightPx = Math.min(140, (waterLevelCm / 180) * 140);
  const waterSurfaceY = 380 - waterHeightPx;

  if (variant === "basement_workshop") {
    const basementWaterHeight = Math.min(130, (waterLevelCm / 200) * 130);
    const basementWaterTop = 435 - basementWaterHeight;

    return (
      <div
        className="relative w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 text-white shadow-inner select-none"
        data-testid="basement-flood-canvas"
      >
        {/* Top Basement HUD */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Waves className="size-4 text-cyan-400 animate-pulse" />
            <span className="font-semibold text-sm text-slate-100">
              {buildingName} · Sub-Level B1 Vertical Egress
            </span>
            <span className="text-[11px] font-mono text-slate-400">[IOT-US-BASE Telemetry]</span>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <div
              className={`px-2.5 py-1 rounded font-bold border ${
                isFloodCritical
                  ? "bg-red-500/20 text-red-300 border-red-500/40 animate-pulse"
                  : isFloodWarning
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
              }`}
              data-testid="basement-water-badge"
            >
              Sump Depth: {Math.round(waterLevelCm)} cm
            </div>
            <div
              className={`px-2.5 py-1 rounded font-bold border ${
                machineryPowerIsolated
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-red-500/20 text-red-300 border-red-500/40 animate-pulse"
              }`}
            >
              {machineryPowerIsolated ? "3-PHASE POWER OFF ✓" : "3-PHASE LIVE ⚡"}
            </div>
          </div>
        </div>

        {/* Subterranean Workshop Controls */}
        <div className="relative w-full bg-slate-950 p-3">
          {compactUnifiedMode ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onObjectClick("machinery_breaker")}
                data-testid="interactive-machinery-breaker"
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  machineryPowerIsolated
                    ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                    : "border-red-500/70 bg-red-950/50 text-red-200"
                }`}
              >
                3-Phase Breaker: {machineryPowerIsolated ? "Off ✓" : "Live ⚡"}
              </button>
              <button
                type="button"
                onClick={() => onObjectClick("first_floor_corridor")}
                data-testid="interactive-first-floor-corridor"
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  firstFloorReached
                    ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                    : "border-cyan-500/60 bg-slate-900 text-cyan-200"
                }`}
              >
                {targetRoomName ?? "1st Floor Dry Corridor"}: {firstFloorReached ? "Reached ✓" : "Ascend"}
              </button>
            </div>
          ) : (
            <svg viewBox="0 0 920 480" className="w-full h-auto min-h-[360px] max-h-[500px]">
            <defs>
              <linearGradient id="basement-water-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#082f49" stopOpacity="0.95" />
              </linearGradient>
            </defs>

            {/* 1st Floor Dry Corridor (Safe Upper Elevation) */}
            <rect
              x="60"
              y="35"
              width="800"
              height="140"
              rx="10"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="2"
            />
            <text x="85" y="62" fill="#38bdf8" fontSize="13" fontWeight="bold">
              1ST FLOOR DRY CORRIDOR (+3.5m HIGH GROUND)
            </text>
            <text x="85" y="82" fill="#94a3b8" fontSize="10">
              Above flood elevation · Fire escape exit landing &amp; dry muster staging
            </text>

            <g
              onClick={() => onObjectClick("first_floor_corridor")}
              className="cursor-pointer group"
              data-testid="interactive-first-floor-corridor"
            >
              <rect
                x="520"
                y="55"
                width="310"
                height="100"
                rx="8"
                fill={firstFloorReached ? "#064e3b" : "#1e293b"}
                stroke={
                  firstFloorReached ? "#10b981" : machineryPowerIsolated ? "#38bdf8" : "#64748b"
                }
                strokeWidth="2.5"
              />
              <text
                x="675"
                y="96"
                fill="#ffffff"
                fontSize="12"
                fontWeight="bold"
                textAnchor="middle"
              >
                {firstFloorReached
                  ? "1ST FLOOR DRY CORRIDOR REACHED ✓"
                  : "ASCEND TO 1ST FLOOR CORRIDOR"}
              </text>
              <text
                x="675"
                y="118"
                fill={firstFloorReached ? "#a7f3d0" : "#cbd5e1"}
                fontSize="10"
                textAnchor="middle"
              >
                {firstFloorReached
                  ? "Personnel safely above basement inundation"
                  : machineryPowerIsolated
                    ? "Power isolated — safe to climb fire escape stairs"
                    : "Isolate 3-phase machinery power first"}
              </text>
            </g>

            {/* Fire Escape Staircase Shaft */}
            <g>
              <rect
                x="660"
                y="175"
                width="110"
                height="90"
                fill="#172033"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              <text
                x="715"
                y="216"
                fill="#fbbf24"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                FIRE ESCAPE
              </text>
              <text
                x="715"
                y="232"
                fill="#fbbf24"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                STAIRS ▲
              </text>
            </g>

            {/* Basement Mechanical Workshop (Sub-Level B1) */}
            <rect
              x="60"
              y="255"
              width="800"
              height="190"
              rx="10"
              fill="#0b0f19"
              stroke="#334155"
              strokeWidth="2.5"
            />
            <text x="85" y="282" fill="#f87171" fontSize="12" fontWeight="bold">
              ENGINEERING BASEMENT MECHANICAL WORKSHOP (SUB-LEVEL B1)
            </text>

            {/* 3-Phase Workshop Lathes & Electrical Outlets */}
            <rect
              x="330"
              y="325"
              width="150"
              height="75"
              rx="6"
              fill="#1e293b"
              stroke={machineryPowerIsolated ? "#10b981" : "#ef4444"}
              strokeWidth="2"
            />
            <text
              x="405"
              y="355"
              fill="#e2e8f0"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
            >
              3-PHASE LATHE BAY
            </text>
            <text
              x="405"
              y="375"
              fill={machineryPowerIsolated ? "#6ee7b7" : "#fca5a5"}
              fontSize="9"
              fontWeight="bold"
              textAnchor="middle"
            >
              {machineryPowerIsolated ? "DE-ENERGIZED ✓" : "⚠ LIVE HIGH-VOLTAGE"}
            </text>

            {/* Interactive 3-Phase Machinery Breaker Panel */}
            <g
              onClick={() => onObjectClick("machinery_breaker")}
              className="cursor-pointer group"
              data-testid="interactive-machinery-breaker"
            >
              <rect
                x="85"
                y="310"
                width="210"
                height="95"
                rx="8"
                fill={machineryPowerIsolated ? "#064e3b" : "#7f1d1d"}
                stroke={machineryPowerIsolated ? "#10b981" : "#ef4444"}
                strokeWidth="2.5"
              />
              <text
                x="190"
                y="344"
                fill="#ffffff"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                3-PHASE MACHINERY ISOLATOR
              </text>
              <text
                x="190"
                y="366"
                fill={machineryPowerIsolated ? "#a7f3d0" : "#fecaca"}
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                {machineryPowerIsolated ? "POWER CUT (SAFE) ✓" : "CLICK TO CUT POWER"}
              </text>
              <text x="190" y="386" fill="#cbd5e1" fontSize="9" textAnchor="middle">
                Prevent energized floodwater shock
              </text>
            </g>

            {/* Rising Basement Floodwater Layer */}
            <rect
              x="62"
              y={basementWaterTop}
              width="796"
              height={443 - basementWaterTop}
              fill="url(#basement-water-grad)"
              pointerEvents="none"
            />
            <path
              d={`M 62 ${basementWaterTop} Q 260 ${basementWaterTop - 4} 460 ${basementWaterTop} T 858 ${basementWaterTop}`}
              fill="none"
              stroke={machineryPowerIsolated ? "#38bdf8" : "#f87171"}
              strokeWidth="3"
              pointerEvents="none"
            />
            </svg>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Info className="size-4 text-cyan-400" />
            <span className="text-slate-300">
              {firstFloorReached
                ? "Machinery de-energized and workshop cohort evacuated to 1st Floor Dry Corridor."
                : machineryPowerIsolated
                  ? "3-phase machinery isolated. Ascend the fire escape stairs to the 1st Floor Dry Corridor."
                  : "Water rising in Basement B1! Cut 3-phase machinery power before ascending."}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onObjectClick("machinery_breaker")}
              data-testid="button-isolate-machinery"
              className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
                machineryPowerIsolated
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-red-600 text-white font-bold hover:bg-red-500 animate-pulse"
              }`}
            >
              {machineryPowerIsolated ? "Machinery Isolated ✓" : "Cut Machinery Power"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("first_floor_corridor")}
              data-testid="button-ascend-first-floor"
              className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
                firstFloorReached
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-cyan-600 text-white font-bold hover:bg-cyan-500"
              }`}
            >
              {firstFloorReached ? "1st Floor Reached ✓" : "Ascend to 1st Floor"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 text-white shadow-inner select-none">
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Waves className="size-4 text-cyan-400 animate-pulse" />
          <span className="font-semibold text-sm text-slate-100">
            Campus Low-Lying Quad · Flood Elevation & Refuge Canvas
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            [HC-SR04 Ultrasonic Telemetry]
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <div
            className={`px-2.5 py-1 rounded font-bold border ${
              isFloodCritical
                ? "bg-red-500/20 text-red-300 border-red-500/40 animate-pulse"
                : isFloodWarning
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
            }`}
          >
            Water Level: {Math.round(waterLevelCm)} cm
          </div>
          <div className="px-2.5 py-1 rounded font-bold bg-slate-800 text-slate-300 border border-slate-700">
            Rainfall: {rainfallMmHr} mm/hr
          </div>
        </div>
      </div>

      {/* Exterior Flood Controls */}
      <div className="relative w-full bg-slate-950 p-3">
        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onObjectClick("sandbags")}
              data-testid="interactive-sandbags"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                sandbagsDeployed
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-amber-500/70 bg-amber-950/40 text-amber-200"
              }`}
            >
              Sandbag Barrier: {sandbagsDeployed ? "Deployed ✓" : "Deploy"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("storm_drain")}
              data-testid="interactive-storm-drain"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                drainCleared
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              Storm Drain Grate: {drainCleared ? "Cleared ✓" : "Blocked"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("basement_power")}
              data-testid="interactive-basement-power"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                basementPowerIsolated
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-red-500/70 bg-red-950/50 text-red-200"
              }`}
            >
              Basement Panel: {basementPowerIsolated ? "Cut Off ✓" : "Energized"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("refuge_zone")}
              data-testid="interactive-refuge-zone"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                studentAtRefuge
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-cyan-500/60 bg-slate-900 text-cyan-200"
              }`}
            >
              {targetRoomName ?? "Upper Refuge Floor"}: {studentAtRefuge ? "Reached ✓" : "Standby"}
            </button>
          </div>
        ) : (
          <svg viewBox="0 0 920 480" className="w-full h-auto min-h-[360px] max-h-[500px]">
          <defs>
            <linearGradient id="water-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0.95" />
            </linearGradient>
            <pattern id="concrete-brick" width="30" height="20" patternUnits="userSpaceOnUse">
              <rect width="30" height="20" fill="#1e293b" />
              <path d="M 0 20 L 30 20 M 15 0 L 15 20" stroke="#0f172a" strokeWidth="1" />
            </pattern>
          </defs>

          {/* Building Multi-Tier Structure */}
          {/* Level 2: Refuge Zone (Safe Elevation +4.0m) */}
          <rect
            x="60"
            y="40"
            width="460"
            height="120"
            rx="8"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="2"
          />
          <text x="80" y="65" fill="#38bdf8" fontSize="12" fontWeight="bold">
            LEVEL 2 · ELEVATED SAFE REFUGE (+4.0m)
          </text>
          <text x="80" y="82" fill="#94a3b8" fontSize="10">
            Emergency supplies, dry communications node, solar backup battery
          </text>

          {/* Interactive Student Refuge Area */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("refuge_zone")}
            data-testid="interactive-refuge-zone"
          >
            <rect
              x="300"
              y="55"
              width="200"
              height="90"
              rx="8"
              fill={studentAtRefuge ? "#064e3b" : "#1e293b"}
              stroke={studentAtRefuge ? "#10b981" : "#475569"}
              strokeWidth="2"
            />
            <text x="400" y="90" fill="#ffffff" fontSize="11" fontWeight="bold" textAnchor="middle">
              {studentAtRefuge ? "STUDENT SHELTERED HERE ✓" : "CLICK TO CLIMB TO REFUGE"}
            </text>
            <text
              x="400"
              y="110"
              fill={studentAtRefuge ? "#a7f3d0" : "#6ee7b7"}
              fontSize="9"
              textAnchor="middle"
            >
              {studentAtRefuge ? "Safe from rising flood waters" : "Vertical Evacuation Route"}
            </text>
            {studentAtRefuge && (
              <circle cx="400" cy="125" r="8" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
            )}
          </g>

          {/* Ground Floor (Elevation 0.0m) */}
          <rect
            x="60"
            y="190"
            width="460"
            height="150"
            rx="8"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="2"
          />
          <text x="80" y="215" fill="#cbd5e1" fontSize="12" fontWeight="bold">
            GROUND CONCOURSE & LABS (0.0m)
          </text>

          {/* Basement Level (-2.5m) */}
          <rect
            x="60"
            y="370"
            width="300"
            height="80"
            rx="6"
            fill="#0b0f19"
            stroke="#334155"
            strokeWidth="2"
          />
          <text x="80" y="395" fill="#f87171" fontSize="11" fontWeight="bold">
            BASEMENT PUMP ROOM & ELECTRICAL (-2.5m)
          </text>

          {/* Basement Power Breaker Object */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("basement_power")}
            data-testid="interactive-basement-power"
          >
            <rect
              x="80"
              y="405"
              width="180"
              height="35"
              rx="6"
              fill={basementPowerIsolated ? "#064e3b" : "#7f1d1d"}
              stroke={basementPowerIsolated ? "#10b981" : "#ef4444"}
              strokeWidth="1.5"
            />
            <text
              x="170"
              y="426"
              fill="#ffffff"
              fontSize="10"
              fontWeight="bold"
              textAnchor="middle"
            >
              {basementPowerIsolated ? "MAINS POWER CUT (SAFE) ✓" : "ISOLATE POWER BREAKER (CLICK)"}
            </text>
          </g>

          {/* Sandbag Wall at Ground Entrance */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("sandbags")}
            data-testid="interactive-sandbags"
          >
            <rect
              x="490"
              y="280"
              width="50"
              height="60"
              rx="4"
              fill={sandbagsDeployed ? "#b45309" : "#334155"}
              stroke={sandbagsDeployed ? "#f59e0b" : "#64748b"}
              strokeWidth="2"
            />
            <text x="515" y="305" fill="#ffffff" fontSize="9" fontWeight="bold" textAnchor="middle">
              SANDBAGS
            </text>
            <text
              x="515"
              y="325"
              fill={sandbagsDeployed ? "#fef08a" : "#94a3b8"}
              fontSize="8"
              fontWeight="bold"
              textAnchor="middle"
            >
              {sandbagsDeployed ? "STACKED ✓" : "DEPLOY"}
            </text>
          </g>

          {/* External Quad Basin & Drainage Sump (Right side) */}
          <rect
            x="560"
            y="240"
            width="320"
            height="210"
            fill="#0f172a"
            stroke="#1e293b"
            strokeWidth="2"
          />
          <text x="580" y="265" fill="#64748b" fontSize="11" fontWeight="bold">
            CAMPUS STORMWATER SUMP & CULVERT
          </text>

          {/* Storm Drain Grate / Pump */}
          <g
            className="cursor-pointer group"
            onClick={() => onObjectClick("storm_drain")}
            data-testid="interactive-storm-drain"
          >
            <rect
              x="720"
              y="390"
              width="140"
              height="50"
              rx="6"
              fill={drainCleared ? "#064e3b" : "#1e293b"}
              stroke={drainCleared ? "#10b981" : "#475569"}
              strokeWidth="2"
            />
            <text
              x="790"
              y="415"
              fill="#ffffff"
              fontSize="10"
              fontWeight="bold"
              textAnchor="middle"
            >
              STORM DRAIN PUMP
            </text>
            <text
              x="790"
              y="430"
              fill={drainCleared ? "#a7f3d0" : "#94a3b8"}
              fontSize="9"
              textAnchor="middle"
            >
              {drainCleared ? "RUNNING (UNCLOGGED) ✓" : "CLEAR DEBRIS (CLICK)"}
            </text>
          </g>

          {/* Dynamic Water Layer */}
          <rect
            x="560"
            y={waterSurfaceY}
            width="320"
            height={450 - waterSurfaceY}
            fill="url(#water-gradient)"
          />

          {/* Floating water surface wave animation */}
          <path
            d={`M 560 ${waterSurfaceY} Q 640 ${waterSurfaceY - 4} 720 ${waterSurfaceY} T 880 ${waterSurfaceY}`}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="3"
            opacity="0.8"
          />

          {/* Water ingress into ground building if sandbags not deployed and water > 50cm */}
          {!sandbagsDeployed && waterLevelCm > 40 && (
            <rect
              x="250"
              y="320"
              width="270"
              height="20"
              fill="#0284c7"
              opacity="0.6"
              className="animate-pulse"
            />
          )}

          {/* Vertical Evacuation Stairs (Left Wall) */}
          <g>
            <line
              x1="530"
              y1="140"
              x2="530"
              y2="280"
              stroke="#f59e0b"
              strokeWidth="4"
              strokeDasharray="6 4"
            />
            <text x="545" y="210" fill="#f59e0b" fontSize="9" fontWeight="bold">
              STAIRS ▲
            </text>
          </g>
          </svg>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Info className="size-4 text-cyan-400" />
          <span className="text-slate-300">
            {studentAtRefuge
              ? "Vertical evacuation achieved! You have safely reached Level 2 safe refuge above high water."
              : "Flood waters rising. Deploy sandbag defenses, isolate electrical hazard in basement, and ascend to Level 2."}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onObjectClick("refuge_zone")}
          data-testid="button-ascend-refuge"
          className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
            studentAtRefuge
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              : "bg-cyan-600 text-white font-bold hover:bg-cyan-500 animate-pulse"
          }`}
        >
          {studentAtRefuge ? "Refuge Reached ✓" : "Ascend to Level 2 Refuge"}
        </button>
      </div>
    </div>
  );
}
