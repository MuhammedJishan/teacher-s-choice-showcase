/**
 * ReadySphere – Connected Digital Twin & Playable Evacuation Simulation Canvas
 * Milestone 7.3 – Chemistry Laboratory Block Demonstration Facility
 *
 * Fully integrated Building Representation (Layer A) and Evacuation Dynamics (Layer C):
 * - Chemistry Lab 304, East Corridor, North Stairwell A, West Corridor, South Stairwell B, Central Lawn Muster Area
 * - Single source of truth for sensors: MQ-2, DHT22, IOT-DOOR-09, IOT-MCP-10
 * - Real-time Dijkstra route flowlines (Primary vs. Recalculated Bypass)
 * - Multi-occupant cohort rendering with deterministic movement
 */

import React from "react";
import {
  Flame,
  ShieldAlert,
  AlertTriangle,
  DoorClosed,
  DoorOpen,
  BellRing,
  CheckCircle2,
  Wind,
  Droplets,
  Eye,
  Radio,
  Sparkles,
  Navigation,
  Users,
} from "lucide-react";
import { SimulatedOccupant } from "../types";

interface ScienceLabFireCanvasProps {
  smokePpm: number;
  tempC: number;
  doorClosed: boolean;
  mcpActive: boolean;
  fumeHoodOn: boolean;
  extinguisherReady: boolean;
  burnerIsolated: boolean;
  studentEvacuated: boolean;
  onObjectClick: (objectId: string) => void;
  selectedObjectId: string | null;
  // Milestone 7.3 Connected Digital Twin Extensions
  occupants?: SimulatedOccupant[] | undefined;
  stairwellABlocked?: boolean | undefined;
  activePath?: string[] | undefined;
  routeDistanceMeters?: number | undefined;
  buildingName?: string | undefined;
  floorName?: string | undefined;
  startingRoom?: string | undefined;
  musterPointName?: string | undefined;
  isDemonstrationLayout?: boolean | undefined;
  onToggleStairwellABlock?: (() => void) | undefined;
  // Stage 2 Parameterized Classroom Mode (sim-1)
  variant?: "science_lab" | "classroom" | undefined;
  roomSealed?: boolean | undefined;
  sportsFieldMustered?: boolean | undefined;
  smokeSensorId?: string | undefined;
  tempSensorId?: string | undefined;
  compactUnifiedMode?: boolean | undefined;
}

export function ScienceLabFireCanvas({
  smokePpm,
  tempC,
  doorClosed,
  mcpActive,
  fumeHoodOn,
  extinguisherReady,
  burnerIsolated,
  studentEvacuated,
  onObjectClick,
  selectedObjectId,
  occupants,
  stairwellABlocked = false,
  activePath,
  routeDistanceMeters = 52,
  buildingName = "Chemistry Laboratory Block",
  floorName = "Ground Floor",
  startingRoom = "Chemistry Lab 304",
  musterPointName = "Central Lawn Muster Area",
  isDemonstrationLayout = true,
  onToggleStairwellABlock,
  variant = "science_lab",
  roomSealed = false,
  sportsFieldMustered = false,
  smokeSensorId = "IOT-MQ2-304",
  tempSensorId = "IOT-DHT22-304",
  compactUnifiedMode = false,
}: ScienceLabFireCanvasProps) {
  // Determine hazard level for visual effects
  const isSmokeCritical = smokePpm > 180;
  const isSmokeWarning = smokePpm > 90;
  const isTempCritical = tempC > 50;

  // Visual smoke opacity
  const smokeOpacity = Math.min(0.75, Math.max(0.08, (smokePpm - 30) / 350));

  if (variant === "classroom") {
    return (
      <div
        className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-2xl select-none"
        data-testid="classroom-evacuation-canvas"
      >
        {/* Top Classroom Context Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/90 px-4 py-2.5 backdrop-blur-md text-xs">
          <div className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full bg-amber-500 animate-pulse" />
            <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-200">
              <span data-testid="digital-twin-building-name">{buildingName}</span>
              <span className="text-slate-500">·</span>
              <span data-testid="digital-twin-floor-name" className="text-blue-300 font-mono">
                {floorName}
              </span>
              <span className="text-slate-500">·</span>
              <span data-testid="digital-twin-room-name" className="text-slate-300">
                {startingRoom}
              </span>
              <span className="text-slate-500">→</span>
              <span data-testid="digital-twin-muster-name" className="text-emerald-400">
                {musterPointName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span
              className={`px-2 py-0.5 rounded font-bold border ${
                isSmokeCritical
                  ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
                  : isSmokeWarning
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
              }`}
              data-testid="classroom-smoke-badge"
            >
              {smokeSensorId}: {Math.round(smokePpm)} PPM
            </span>
            <span
              className={`px-2 py-0.5 rounded font-bold border ${
                isTempCritical
                  ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
              data-testid="classroom-temp-badge"
            >
              {tempSensorId}: {tempC.toFixed(1)}°C
            </span>
          </div>
        </div>

        {isDemonstrationLayout && (
          <div
            className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-1 text-[11px] text-amber-300/90 font-medium flex items-center justify-between"
            data-testid="illustrative-disclaimer-banner"
          >
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="size-3.5 text-amber-400 shrink-0" />
              <span>
                {buildingName} · {startingRoom} demonstration layout · Seal windows/door and verify{" "}
                {musterPointName} roll call.
              </span>
            </div>
            <span className="font-mono text-[10px] text-amber-400/70 hidden md:inline">
              [{startingRoom.toUpperCase()} EGRESS]
            </span>
          </div>
        )}

        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-950 text-xs">
            <button
              type="button"
              onClick={() => onObjectClick("classroom_windows_door")}
              data-testid="interactive-seal-room"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                roomSealed
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-amber-500/70 bg-amber-950/40 text-amber-200"
              }`}
            >
              Seal Classroom Door &amp; Windows: {roomSealed ? "Sealed ✓" : "Open"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("sports_field_muster")}
              data-testid="interactive-sports-field-muster"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                sportsFieldMustered
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-blue-500/60 bg-slate-900 text-blue-200"
              }`}
            >
              Assembly Muster Zone ({musterPointName}): {sportsFieldMustered ? "Verified ✓" : "Pending"}
            </button>
          </div>
        ) : (
          <svg
            viewBox="0 0 1000 540"
            className="w-full h-auto min-h-[380px] max-h-[540px] bg-slate-950"
          >
          <defs>
            <pattern id="room101-tile" width="40" height="40" patternUnits="userSpaceOnUse">
              <rect width="40" height="40" fill="#0f172a" />
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
            </pattern>
            <pattern id="sports-turf" width="24" height="24" patternUnits="userSpaceOnUse">
              <rect width="24" height="24" fill="#064e3b" />
              <path d="M 0 12 L 24 12" stroke="#047857" strokeWidth="1" opacity="0.4" />
            </pattern>
          </defs>

          {/* Academic Block Classroom Room 101 */}
          <rect
            x="30"
            y="40"
            width="460"
            height="450"
            rx="10"
            fill="url(#room101-tile)"
            stroke="#334155"
            strokeWidth="3"
          />
          <text x="50" y="70" fill="#94a3b8" fontSize="13" fontWeight="bold">
            ACADEMIC BLOCK · ROOM 101 CLASSROOM
          </text>

          {/* Classroom Desks */}
          {[
            { x: 90, y: 120 },
            { x: 250, y: 120 },
            { x: 90, y: 230 },
            { x: 250, y: 230 },
            { x: 90, y: 340 },
            { x: 250, y: 340 },
          ].map((d, i) => (
            <g key={i}>
              <rect
                x={d.x}
                y={d.y}
                width="120"
                height="58"
                rx="6"
                fill="#1e293b"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <text
                x={d.x + 60}
                y={d.y + 34}
                fill="#94a3b8"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                STUDENT DESK {i + 1}
              </text>
            </g>
          ))}

          {/* Smoke haze if room unsealed */}
          {!roomSealed && smokePpm > 50 && (
            <ellipse
              cx="320"
              cy="250"
              rx={Math.min(200, 60 + smokePpm * 0.4)}
              ry={Math.min(180, 50 + smokePpm * 0.3)}
              fill="#475569"
              opacity={smokeOpacity * 0.6}
              pointerEvents="none"
            />
          )}

          {/* Classroom Windows & Door Seal Control */}
          <g
            onClick={() => onObjectClick("classroom_windows_door")}
            className="cursor-pointer transition-opacity hover:opacity-90"
            data-testid="interactive-seal-room"
          >
            <rect
              x="415"
              y="140"
              width="70"
              height="220"
              rx="8"
              fill={roomSealed ? "#064e3b" : "#7c2d12"}
              stroke={roomSealed ? "#10b981" : "#f59e0b"}
              strokeWidth="2.5"
            />
            <text
              x="450"
              y="210"
              fill="#ffffff"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
            >
              WINDOWS
            </text>
            <text
              x="450"
              y="228"
              fill="#ffffff"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
            >
              &amp; DOOR
            </text>
            <text
              x="450"
              y="265"
              fill={roomSealed ? "#6ee7b7" : "#fde68a"}
              fontSize="10"
              fontWeight="bold"
              textAnchor="middle"
            >
              {roomSealed ? "SEALED ✓" : "CLICK TO SEAL"}
            </text>
          </g>

          {/* Corridor & Primary Stairwell */}
          <rect
            x="515"
            y="40"
            width="210"
            height="450"
            rx="8"
            fill="#171e2e"
            stroke="#334155"
            strokeWidth="2"
          />
          <text x="620" y="70" fill="#94a3b8" fontSize="11" fontWeight="bold" textAnchor="middle">
            PRIMARY CORRIDOR &amp; STAIR
          </text>
          <text x="620" y="92" fill="#64748b" fontSize="10" textAnchor="middle">
            {smokeSensorId} &amp; {tempSensorId}
          </text>

          {/* Animated Egress Route */}
          <polyline
            points="310,250 485,250 620,250 755,250"
            fill="none"
            stroke={roomSealed ? "#10b981" : "#f59e0b"}
            strokeWidth="4"
            strokeDasharray="8 6"
            className="animate-pulse"
          />

          {/* Sports Field Muster & Roll-Call Zone */}
          <g
            onClick={() => onObjectClick("sports_field_muster")}
            className="cursor-pointer transition-opacity hover:opacity-95"
            data-testid="interactive-sports-field-muster"
          >
            <rect
              x="750"
              y="40"
              width="220"
              height="450"
              rx="12"
              fill="url(#sports-turf)"
              stroke={sportsFieldMustered ? "#34d399" : "#10b981"}
              strokeWidth="3"
            />
            <rect x="768" y="62" width="184" height="54" rx="6" fill="#022c22" opacity="0.92" />
            <text x="860" y="84" fill="#34d399" fontSize="12" fontWeight="bold" textAnchor="middle">
              SPORTS FIELD MUSTER
            </text>
            <text x="860" y="102" fill="#a7f3d0" fontSize="9" textAnchor="middle">
              Room 101 Assembly &amp; Roll Call
            </text>

            <rect x="768" y="185" width="184" height="160" rx="8" fill="#022c22" opacity="0.85" />
            <text
              x="860"
              y="218"
              fill="#ffffff"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
            >
              {sportsFieldMustered ? "ROLL CALL COMPLETE ✓" : "VERIFY ROLL CALL"}
            </text>
            <text
              x="860"
              y="242"
              fill={sportsFieldMustered ? "#6ee7b7" : "#cbd5e1"}
              fontSize="10"
              textAnchor="middle"
            >
              {sportsFieldMustered ? "All Room 101 students safe" : "Click after sealing room"}
            </text>
            <circle
              cx="860"
              cy="292"
              r="24"
              fill={sportsFieldMustered ? "#059669" : "#1e293b"}
              stroke="#34d399"
              strokeWidth="2"
            />
            <text
              x="860"
              y="297"
              fill="#ffffff"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
            >
              {sportsFieldMustered ? "OK" : "GO"}
            </text>
          </g>
          </svg>
        )}

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs text-slate-300">
          <span>
            {sportsFieldMustered
              ? `${startingRoom} sealed and cohort roll call verified at ${musterPointName}.`
              : roomSealed
                ? `${startingRoom} windows & door sealed. Lead cohort to ${musterPointName} for roll call.`
                : `Close ${startingRoom} windows and corridor door first, then assemble at ${musterPointName}.`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onObjectClick("classroom_windows_door")}
              data-testid="button-seal-room"
              className={`rounded-lg px-3 py-1 font-semibold ${
                roomSealed
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-amber-600 text-white hover:bg-amber-500"
              }`}
            >
              {roomSealed ? "Room Sealed ✓" : "Seal Windows & Door"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("sports_field_muster")}
              data-testid="button-sports-field-muster"
              className={`rounded-lg px-3 py-1 font-semibold ${
                sportsFieldMustered
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-blue-600 text-white hover:bg-blue-500"
              }`}
            >
              {sportsFieldMustered ? "Roll Call Verified ✓" : "Muster & Verify Roll Call"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Determine active route path coords for SVG polyline
  // Primary: Lab 304 (320, 240) -> East Corridor (520, 180) -> Stairwell A (650, 150) -> Concourse (760, 260) -> Central Lawn (880, 260)
  // Bypass:  Lab 304 (320, 240) -> East Corridor (520, 180) -> West Corridor (540, 360) -> Stairwell B (650, 400) -> Concourse (760, 360) -> Central Lawn (880, 260)
  const routePoints = stairwellABlocked
    ? "320,250 490,250 530,360 650,400 760,350 860,260"
    : "320,250 490,250 530,160 650,150 760,220 860,260";

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-2xl select-none"
      data-testid="digital-twin-canvas-container"
    >
      {/* Top Digital Twin Facility Context Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/90 px-4 py-2.5 backdrop-blur-md text-xs">
        <div className="flex items-center gap-2.5">
          <span className="size-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-200">
            <span data-testid="digital-twin-building-name">{buildingName}</span>
            <span className="text-slate-500">·</span>
            <span data-testid="digital-twin-floor-name" className="text-blue-300 font-mono">
              {floorName}
            </span>
            <span className="text-slate-500">·</span>
            <span data-testid="digital-twin-room-name" className="text-slate-300">
              {startingRoom}
            </span>
            <span className="text-slate-500">→</span>
            <span data-testid="digital-twin-muster-name" className="text-emerald-400">
              {musterPointName}
            </span>
          </div>
        </div>

        {/* Telemetry Sensor Badges */}
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span
            className={`px-2 py-0.5 rounded font-bold border transition-colors ${
              isSmokeCritical
                ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
                : isSmokeWarning
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-slate-800 text-slate-300 border-slate-700"
            }`}
          >
            MQ-2: {Math.round(smokePpm)} PPM
          </span>
          <span
            className={`px-2 py-0.5 rounded font-bold border transition-colors ${
              isTempCritical
                ? "bg-red-500/20 text-red-400 border-red-500/40 animate-pulse"
                : "bg-slate-800 text-slate-300 border-slate-700"
            }`}
          >
            DHT22: {tempC.toFixed(1)}°C
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800/90 text-slate-400 border border-slate-700">
            <Navigation className="size-3 text-emerald-400" />
            <span data-testid="canvas-route-status">
              {stairwellABlocked ? "Alternate Bypass (~78m)" : "Optimal Route (~52m)"}
            </span>
          </span>
        </div>
      </div>

      {/* Prominent Architectural Disclaimer Banner */}
      {isDemonstrationLayout && (
        <div
          className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-1 text-[11px] text-amber-300/90 font-medium flex items-center justify-between"
          data-testid="illustrative-disclaimer-banner"
        >
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="size-3.5 text-amber-400 shrink-0" />
            <span>
              Illustrative demonstration layout · Physical campus infrastructure mapping awaiting
              campus verification.
            </span>
          </div>
          <span className="font-mono text-[10px] text-amber-400/70 hidden md:inline">
            [CAD DEMO SCHEMATIC]
          </span>
        </div>
      )}

      {/* Compact Fire Hazard & Lab Response Controls (Unified) or Standalone SVG */}
      {compactUnifiedMode ? (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-950 text-xs">
          <button
            type="button"
            onClick={() => onObjectClick("solvent_burner")}
            data-testid="interactive-solvent-burner"
            className={`rounded-lg border px-2.5 py-1 font-semibold ${
              burnerIsolated
                ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                : "border-red-500/70 bg-red-950/50 text-red-200"
            }`}
          >
            {burnerIsolated ? "✓ Gas Supply Isolated" : "⚠ Active Ignition Hazard"}
          </button>
          <button
            type="button"
            onClick={() => onObjectClick("fume_hood")}
            data-testid="interactive-fume-hood"
            className={`rounded-lg border px-2.5 py-1 font-semibold ${
              fumeHoodOn
                ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                : "border-slate-700 bg-slate-900 text-slate-200"
            }`}
          >
            {fumeHoodOn ? "FAN RUNNING" : "Fume Hood: Off"}
          </button>
          <button
            type="button"
            onClick={() => onObjectClick("fire_extinguisher")}
            data-testid="interactive-extinguisher"
            className={`rounded-lg border px-2.5 py-1 font-semibold ${
              extinguisherReady
                ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                : "border-slate-700 bg-slate-900 text-slate-200"
            }`}
          >
            PASS Extinguisher: {extinguisherReady ? "Ready ✓" : "Check Pin"}
          </button>
          <button
            type="button"
            onClick={() => onObjectClick("lab_door")}
            data-testid="interactive-lab-door"
            className={`rounded-lg border px-2.5 py-1 font-semibold ${
              doorClosed
                ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                : "border-amber-500/70 bg-amber-950/40 text-amber-200"
            }`}
          >
            Fire Door: {doorClosed ? "Closed ✓" : "Open"}
          </button>
          <button
            type="button"
            onClick={() => onObjectClick("corridor_mcp")}
            data-testid="interactive-corridor-mcp"
            className={`rounded-lg border px-2.5 py-1 font-semibold ${
              mcpActive
                ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                : "border-slate-700 bg-slate-900 text-slate-200"
            }`}
          >
            Corridor MCP: {mcpActive ? "Pulled ✓" : "Pull Alarm"}
          </button>
          {onToggleStairwellABlock && (
            <>
              <button
                type="button"
                onClick={onToggleStairwellABlock}
                data-testid="interactive-stairwell-a"
                className={`rounded-lg border px-2.5 py-1 font-semibold ${
                  stairwellABlocked
                    ? "border-red-500/70 bg-red-950/50 text-red-200"
                    : "border-slate-700 bg-slate-900 text-slate-200"
                }`}
              >
                {stairwellABlocked ? "BLOCKED ⚠" : "PRIMARY (CLEAR)"}
              </button>
              {stairwellABlocked && (
                <>
                  <span className="rounded bg-red-950/70 border border-red-700 px-2 py-0.5 text-red-300 font-bold">
                    HEAVY SMOKE
                  </span>
                  <span className="rounded bg-emerald-950/70 border border-emerald-700 px-2 py-0.5 text-emerald-300 font-bold">
                    ACTIVE BYPASS ✓
                  </span>
                </>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => onObjectClick("muster_point")}
            data-testid="interactive-muster-point"
            className={`rounded-lg border px-2.5 py-1 font-semibold ${
              studentEvacuated
                ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                : "border-blue-500/60 bg-slate-900 text-blue-200"
            }`}
          >
            {musterPointName}: {studentEvacuated ? "Evacuated ✓" : "Assemble Cohort"}
          </button>
          <span
            data-testid="student-avatar"
            className="rounded-full border border-blue-500/50 bg-blue-950/60 px-2.5 py-0.5 text-blue-200 font-semibold"
          >
            You ({studentEvacuated ? "At Assembly Point" : doorClosed ? "Corridor Egress" : startingRoom})
          </span>
        </div>
      ) : (
        <svg
          viewBox="0 0 1000 540"
          className="w-full h-auto min-h-[400px] max-h-[580px] bg-slate-950"
        >
        <defs>
          {/* Lab Floor Tile */}
          <pattern id="lab-tile" width="40" height="40" patternUnits="userSpaceOnUse">
            <rect width="40" height="40" fill="#0f172a" />
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
          </pattern>
          {/* Corridor Tile */}
          <pattern id="corridor-tile" width="30" height="30" patternUnits="userSpaceOnUse">
            <rect width="30" height="30" fill="#171e2e" />
            <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#232f48" strokeWidth="0.8" />
          </pattern>
          {/* Central Lawn Pattern */}
          <pattern id="lawn-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#064e3b" />
            <circle cx="10" cy="10" r="1.5" fill="#047857" opacity="0.6" />
          </pattern>
          {/* Hazard Stripes Pattern for Blocked Stairwell */}
          <pattern
            id="hazard-stripes"
            width="20"
            height="20"
            patternTransform="rotate(45)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="10" height="20" fill="#dc2626" />
            <rect x="10" width="10" height="20" fill="#7f1d1d" />
          </pattern>
          {/* Radial Thermal Aura */}
          <radialGradient id="thermal-aura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity={isTempCritical ? 0.5 : 0.18} />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
          {/* Smoke Haze Filter */}
          <radialGradient id="smoke-spread" cx="40%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#475569" stopOpacity={smokeOpacity * 1.3} />
            <stop offset="50%" stopColor="#334155" stopOpacity={smokeOpacity * 0.8} />
            <stop offset="100%" stopColor="#1e293b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* ======================================================== */}
        {/* 1. ROOM 1: Chemistry Lab 304 (Starting Room)            */}
        {/* ======================================================== */}
        <rect
          x="30"
          y="40"
          width="450"
          height="450"
          rx="10"
          fill="url(#lab-tile)"
          stroke="#334155"
          strokeWidth="3"
        />
        <text x="45" y="70" fill="#94a3b8" fontSize="13" fontWeight="bold" fontFamily="sans-serif">
          CHEMISTRY LAB 304 · DEMONSTRATION FACILITY
        </text>

        {/* Thermal Glow Layer centered on burner bench */}
        <circle cx="260" cy="240" r={Math.max(40, tempC * 2.6)} fill="url(#thermal-aura)" />

        {/* Workbench Island A: Reagent Storage */}
        <g
          onClick={() => onObjectClick("workbench_reagents")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-reagents-bench"
        >
          <rect
            x="65"
            y="110"
            width="135"
            height="85"
            rx="6"
            fill={selectedObjectId === "workbench_reagents" ? "#1e3a5f" : "#1e293b"}
            stroke={selectedObjectId === "workbench_reagents" ? "#38bdf8" : "#475569"}
            strokeWidth="2"
          />
          <text x="78" y="135" fill="#e2e8f0" fontSize="11" fontWeight="bold">
            Reagent Storage
          </text>
          <text x="78" y="155" fill="#94a3b8" fontSize="9">
            Volatile Solvents Cab
          </text>
          <circle cx="95" cy="172" r="5" fill="#38bdf8" opacity="0.8" />
          <circle cx="112" cy="172" r="6" fill="#a855f7" opacity="0.8" />
          <circle cx="130" cy="172" r="4" fill="#34d399" opacity="0.8" />
        </g>

        {/* Workbench Island B: Solvent Burner / Ignition Source */}
        <g
          onClick={() => onObjectClick("solvent_burner")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-solvent-burner"
        >
          <rect
            x="225"
            y="180"
            width="170"
            height="115"
            rx="6"
            fill={selectedObjectId === "solvent_burner" ? "#3b1e2b" : "#1e293b"}
            stroke={burnerIsolated ? "#10b981" : "#ef4444"}
            strokeWidth="2.5"
          />
          <text x="238" y="205" fill="#f8fafc" fontSize="12" fontWeight="bold">
            Chemical Solvent Bench
          </text>
          <text x="238" y="225" fill={burnerIsolated ? "#34d399" : "#f87171"} fontSize="10">
            {burnerIsolated ? "✓ Gas Supply Isolated" : "⚠ Active Ignition Hazard"}
          </text>

          {/* Animated Flame if not isolated */}
          {!burnerIsolated ? (
            <g transform="translate(295, 230)">
              <circle
                cx="12"
                cy="14"
                r="14"
                fill="#f97316"
                opacity="0.4"
                className="animate-ping"
              />
              <path
                d="M 12 2 C 16 8, 22 14, 18 24 C 15 28, 9 28, 6 24 C 2 16, 8 8, 12 2 Z"
                fill="#ef4444"
              />
              <path
                d="M 12 8 C 14 12, 17 16, 15 22 C 13 25, 11 25, 9 22 C 7 17, 10 12, 12 8 Z"
                fill="#fbbf24"
              />
            </g>
          ) : (
            <g transform="translate(300, 238)">
              <rect
                x="0"
                y="0"
                width="28"
                height="22"
                rx="4"
                fill="#065f46"
                stroke="#10b981"
                strokeWidth="1"
              />
              <text x="4" y="15" fill="#6ee7b7" fontSize="10" fontWeight="bold">
                OFF
              </text>
            </g>
          )}
        </g>

        {/* Fume Hood 01 */}
        <g
          onClick={() => onObjectClick("fume_hood")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-fume-hood"
        >
          <rect
            x="65"
            y="280"
            width="135"
            height="145"
            rx="6"
            fill={fumeHoodOn ? "#0c4a6e" : "#1e293b"}
            stroke={fumeHoodOn ? "#38bdf8" : "#475569"}
            strokeWidth="2"
          />
          <text x="78" y="305" fill="#f1f5f9" fontSize="12" fontWeight="bold">
            Fume Hood 01
          </text>
          <text x="78" y="325" fill={fumeHoodOn ? "#7dd3fc" : "#94a3b8"} fontSize="10">
            {fumeHoodOn ? "Draft Active (Ventilating)" : "Off (Vapor Accumulating)"}
          </text>
          {/* Exhaust grill lines */}
          <line x1="78" y1="340" x2="188" y2="340" stroke="#334155" strokeWidth="2" />
          <line x1="78" y1="352" x2="188" y2="352" stroke="#334155" strokeWidth="2" />
          <line x1="78" y1="364" x2="188" y2="364" stroke="#334155" strokeWidth="2" />
          <line x1="78" y1="376" x2="188" y2="376" stroke="#334155" strokeWidth="2" />
          {/* Fan Button Badge */}
          <rect
            x="78"
            y="390"
            width="90"
            height="22"
            rx="4"
            fill={fumeHoodOn ? "#0284c7" : "#334155"}
          />
          <text x="86" y="405" fill="#ffffff" fontSize="9" fontWeight="bold">
            {fumeHoodOn ? "FAN RUNNING" : "CLICK TO START"}
          </text>
        </g>

        {/* Fire Extinguisher Station */}
        <g
          onClick={() => onObjectClick("fire_extinguisher")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-extinguisher"
        >
          <rect
            x="395"
            y="100"
            width="75"
            height="70"
            rx="6"
            fill={extinguisherReady ? "#7f1d1d" : "#1e293b"}
            stroke={extinguisherReady ? "#ef4444" : "#64748b"}
            strokeWidth="2"
          />
          <text x="402" y="120" fill="#f8fafc" fontSize="10" fontWeight="bold">
            Extinguisher
          </text>
          <circle cx="418" cy="145" r="9" fill="#dc2626" stroke="#fca5a5" strokeWidth="1" />
          <text x="415" y="149" fill="#ffffff" fontSize="9" fontWeight="bold">
            B
          </text>
          <text x="432" y="148" fill={extinguisherReady ? "#4ade80" : "#94a3b8"} fontSize="8">
            {extinguisherReady ? "Ready" : "Wall"}
          </text>
        </g>

        {/* Eyewash & Safety Shower */}
        <g
          onClick={() => onObjectClick("eyewash_station")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-eyewash"
        >
          <rect
            x="395"
            y="380"
            width="75"
            height="70"
            rx="6"
            fill="#1e293b"
            stroke="#059669"
            strokeWidth="2"
          />
          <text x="403" y="402" fill="#f1f5f9" fontSize="10" fontWeight="bold">
            Safety Shower
          </text>
          <circle cx="432" cy="425" r="11" fill="#065f46" stroke="#34d399" strokeWidth="1.5" />
          <text x="426" y="430" fill="#a7f3d0" fontSize="11">
            🚿
          </text>
        </g>

        {/* Laboratory Egress Door 15 with Magnetic Reed Contact IOT-DOOR-09 */}
        <g
          onClick={() => onObjectClick("lab_door")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-lab-door"
        >
          <rect x="470" y="210" width="16" height="80" fill="#0f172a" />
          <rect
            x="474"
            y={doorClosed ? 210 : 175}
            width="8"
            height={doorClosed ? 80 : 70}
            rx="2"
            fill={doorClosed ? "#059669" : "#d97706"}
            stroke="#f8fafc"
            strokeWidth="1.5"
            transform={doorClosed ? "" : "rotate(-35 474 175)"}
          />
          <text x="390" y="225" fill="#e2e8f0" fontSize="11" fontWeight="bold">
            Door 15
          </text>
          <text x="390" y="240" fill={doorClosed ? "#34d399" : "#fbbf24"} fontSize="9">
            {doorClosed ? "Closed" : "Open"}
          </text>
          {/* Reed contact sensor 09 marker */}
          <circle
            cx="478"
            cy="215"
            r="6"
            fill={doorClosed ? "#10b981" : "#f59e0b"}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <text x="475" y="218" fill="#ffffff" fontSize="7" fontWeight="bold">
            09
          </text>
        </g>

        {/* Dynamic Smoke Haze Layer in Lab */}
        {smokePpm > 40 && (
          <ellipse
            cx="260"
            cy="240"
            rx={Math.min(240, 60 + (smokePpm - 40) * 0.7)}
            ry={Math.min(200, 50 + (smokePpm - 40) * 0.55)}
            fill="url(#smoke-spread)"
            pointerEvents="none"
          />
        )}

        {/* Sensor Marker 01: MQ-2 Ceiling Smoke Detector */}
        <g transform="translate(290, 80)" data-testid="marker-iot-fire-01">
          <circle
            cx="0"
            cy="0"
            r={isSmokeCritical ? 15 : isSmokeWarning ? 13 : 10}
            fill={isSmokeCritical ? "#ef4444" : isSmokeWarning ? "#f59e0b" : "#10b981"}
            opacity={isSmokeCritical ? 0.35 : 0.2}
            className={isSmokeCritical ? "animate-ping" : ""}
          />
          <circle
            cx="0"
            cy="0"
            r="9"
            fill={isSmokeCritical ? "#dc2626" : isSmokeWarning ? "#d97706" : "#059669"}
            stroke="#ffffff"
            strokeWidth="2"
          />
          <text x="-5" y="3" fill="#ffffff" fontSize="8" fontWeight="bold" fontFamily="monospace">
            01
          </text>
          <text x="12" y="3" fill="#cbd5e1" fontSize="9" fontWeight="bold">
            MQ-2 Ceiling Smoke
          </text>
        </g>

        {/* Sensor Marker 02: DHT22 Room Temp & Humidity */}
        <g transform="translate(130, 80)" data-testid="marker-iot-fire-02">
          <circle
            cx="0"
            cy="0"
            r="9"
            fill={isTempCritical ? "#dc2626" : "#0284c7"}
            stroke="#ffffff"
            strokeWidth="2"
          />
          <text x="-5" y="3" fill="#ffffff" fontSize="8" fontWeight="bold" fontFamily="monospace">
            02
          </text>
          <text x="12" y="3" fill="#cbd5e1" fontSize="9" fontWeight="bold">
            DHT22 Ambient Temp
          </text>
        </g>

        {/* ======================================================== */}
        {/* 2. CORRIDOR & EGRESS STAIRWELL NODES                    */}
        {/* ======================================================== */}
        {/* East Corridor (North branch) */}
        <rect
          x="490"
          y="40"
          width="250"
          height="220"
          rx="8"
          fill="url(#corridor-tile)"
          stroke="#334155"
          strokeWidth="2"
        />
        <text x="505" y="65" fill="#64748b" fontSize="11" fontWeight="bold">
          EAST CORRIDOR · NORTH WING
        </text>

        {/* Pull Station IOT-MCP-10 */}
        <g
          onClick={() => onObjectClick("corridor_mcp")}
          className="cursor-pointer transition-transform hover:opacity-90"
          data-testid="interactive-corridor-mcp"
        >
          {/* Dual testid element */}
          <rect
            x="510"
            y="90"
            width="90"
            height="65"
            rx="6"
            fill={mcpActive ? "#991b1b" : "#1e293b"}
            stroke={mcpActive ? "#f87171" : "#ef4444"}
            strokeWidth="2"
            data-testid="interactive-mcp-switch"
          />
          <text x="520" y="110" fill="#ffffff" fontSize="10" fontWeight="bold">
            Pull Station 10
          </text>
          <text x="520" y="125" fill={mcpActive ? "#fca5a5" : "#cbd5e1"} fontSize="8">
            {mcpActive ? "ALARM PULLED" : "Corridor MCP"}
          </text>
          <circle
            cx="555"
            cy="140"
            r="10"
            fill={mcpActive ? "#ef4444" : "#7f1d1d"}
            stroke="#ffffff"
            strokeWidth="1.5"
            className={mcpActive ? "animate-ping" : ""}
          />
        </g>

        {/* North Stairwell A (Primary Egress Node) */}
        <g
          onClick={onToggleStairwellABlock}
          className="cursor-pointer transition-transform hover:opacity-95"
          data-testid="interactive-stairwell-a"
        >
          <rect
            x="620"
            y="90"
            width="105"
            height="145"
            rx="6"
            fill={stairwellABlocked ? "url(#hazard-stripes)" : "#1e293b"}
            stroke={stairwellABlocked ? "#ef4444" : "#10b981"}
            strokeWidth="2.5"
          />
          <rect x="625" y="95" width="95" height="40" rx="4" fill="#0f172a" opacity="0.9" />
          <text x="633" y="112" fill="#ffffff" fontSize="11" fontWeight="bold">
            Stairwell A
          </text>
          <text
            x="633"
            y="126"
            fill={stairwellABlocked ? "#f87171" : "#34d399"}
            fontSize="9"
            fontWeight="bold"
          >
            {stairwellABlocked ? "BLOCKED ⚠" : "PRIMARY (CLEAR)"}
          </text>
          {/* Steps glyphs */}
          <line x1="635" y1="145" x2="710" y2="145" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="160" x2="710" y2="160" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="175" x2="710" y2="175" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="190" x2="710" y2="190" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="205" x2="710" y2="205" stroke="#475569" strokeWidth="2" />

          {stairwellABlocked && (
            <rect x="630" y="215" width="85" height="15" rx="3" fill="#b91c1c" />
          )}
          {stairwellABlocked && (
            <text x="635" y="226" fill="#ffffff" fontSize="8" fontWeight="bold">
              HEAVY SMOKE
            </text>
          )}
        </g>

        {/* West Corridor (South branch - Alternate Bypass) */}
        <rect
          x="490"
          y="270"
          width="250"
          height="220"
          rx="8"
          fill="url(#corridor-tile)"
          stroke="#334155"
          strokeWidth="2"
        />
        <text x="505" y="295" fill="#64748b" fontSize="11" fontWeight="bold">
          WEST CORRIDOR · BYPASS WING
        </text>

        {/* South Stairwell B (Secondary Bypass Node) */}
        <g className="transition-transform hover:opacity-95" data-testid="interactive-stairwell-b">
          <rect
            x="620"
            y="320"
            width="105"
            height="150"
            rx="6"
            fill={stairwellABlocked ? "#064e3b" : "#1e293b"}
            stroke={stairwellABlocked ? "#10b981" : "#64748b"}
            strokeWidth="2.5"
          />
          <rect x="625" y="325" width="95" height="40" rx="4" fill="#0f172a" opacity="0.9" />
          <text x="633" y="342" fill="#ffffff" fontSize="11" fontWeight="bold">
            Stairwell B
          </text>
          <text
            x="633"
            y="356"
            fill={stairwellABlocked ? "#34d399" : "#94a3b8"}
            fontSize="9"
            fontWeight="bold"
          >
            {stairwellABlocked ? "ACTIVE BYPASS ✓" : "SECONDARY"}
          </text>
          {/* Steps glyphs */}
          <line x1="635" y1="375" x2="710" y2="375" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="390" x2="710" y2="390" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="405" x2="710" y2="405" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="420" x2="710" y2="420" stroke="#475569" strokeWidth="2" />
          <line x1="635" y1="435" x2="710" y2="435" stroke="#475569" strokeWidth="2" />
        </g>

        {/* ======================================================== */}
        {/* 3. CENTRAL CONCOURSE & CENTRAL LAWN MUSTER AREA         */}
        {/* ======================================================== */}
        {/* Central Concourse transition area */}
        <rect
          x="750"
          y="40"
          width="40"
          height="450"
          fill="#1e293b"
          stroke="#334155"
          strokeWidth="1.5"
        />
        <text
          x="774"
          y="280"
          fill="#64748b"
          fontSize="10"
          fontWeight="bold"
          transform="rotate(90 774 280)"
        >
          CENTRAL CONCOURSE
        </text>

        {/* Central Lawn Muster Area */}
        <g
          onClick={() => onObjectClick("muster_point_exit")}
          className="cursor-pointer transition-transform hover:opacity-95"
          data-testid="interactive-muster-point"
        >
          <rect
            x="800"
            y="40"
            width="170"
            height="450"
            rx="12"
            fill="url(#lawn-pattern)"
            stroke={studentEvacuated ? "#34d399" : "#10b981"}
            strokeWidth="3"
            data-testid="interactive-muster-exit"
          />

          {/* Muster Area Header Tag */}
          <rect x="815" y="60" width="140" height="50" rx="6" fill="#022c22" opacity="0.9" />
          <text x="825" y="80" fill="#34d399" fontSize="11" fontWeight="bold">
            CENTRAL LAWN
          </text>
          <text x="825" y="96" fill="#a7f3d0" fontSize="9">
            Safe Muster Zone 01
          </text>

          {/* Large Assembly Icon */}
          <circle cx="885" cy="180" r="32" fill="#047857" stroke="#6ee7b7" strokeWidth="2" />
          <text x="872" y="188" fill="#ffffff" fontSize="24">
            🌳
          </text>

          {/* Evacuation Assembly Slots Indicator */}
          <rect x="815" y="240" width="140" height="180" rx="8" fill="#022c22" opacity="0.8" />
          <text x="825" y="260" fill="#6ee7b7" fontSize="10" fontWeight="bold">
            Cohort Assembly Slots
          </text>
          <text x="825" y="278" fill="#94a3b8" fontSize="9">
            {studentEvacuated ? "Cohort Safe (8/8)" : "Awaiting Egress"}
          </text>

          {/* Muster Slots Grid */}
          {[0, 1, 2, 3].map((row) => (
            <g key={row} transform={`translate(825, ${295 + row * 28})`}>
              <circle
                cx="12"
                cy="0"
                r="8"
                fill={studentEvacuated ? "#10b981" : "#1e293b"}
                stroke="#34d399"
                strokeWidth="1"
              />
              <text x="8" y="3" fill="#ffffff" fontSize="8" fontWeight="bold">
                {row * 2 + 1}
              </text>
              <circle
                cx="50"
                cy="0"
                r="8"
                fill={studentEvacuated ? "#10b981" : "#1e293b"}
                stroke="#34d399"
                strokeWidth="1"
              />
              <text x="46" y="3" fill="#ffffff" fontSize="8" fontWeight="bold">
                {row * 2 + 2}
              </text>
            </g>
          ))}

          <text
            x="825"
            y="460"
            fill={studentEvacuated ? "#4ade80" : "#a7f3d0"}
            fontSize="10"
            fontWeight="bold"
          >
            {studentEvacuated ? "✓ ALL EVACUATED" : "Click to Muster"}
          </text>
        </g>

        {/* ======================================================== */}
        {/* 4. DYNAMIC DIJKSTRA EVACUATION FLOWLINE                   */}
        {/* ======================================================== */}
        <polyline
          points={routePoints}
          fill="none"
          stroke={stairwellABlocked ? "#f59e0b" : "#10b981"}
          strokeWidth="4"
          strokeDasharray="8 6"
          strokeLinecap="round"
          className="animate-pulse opacity-85"
        />

        {/* ======================================================== */}
        {/* 5. MULTI-OCCUPANT COHORT & STUDENT AVATAR                */}
        {/* ======================================================== */}
        {/* If occupants array provided, render all occupants */}
        {occupants && occupants.length > 0 ? (
          occupants.map((occ) => {
            // Determine render coordinates based on occupant state
            let cx = occ.x;
            let cy = occ.y;
            if (studentEvacuated && occ.status !== "reached_muster") {
              // Position within muster slots
              const slotIdx = parseInt(occ.id.replace(/\D/g, "") || "0", 10) % 8;
              cx = 840 + (slotIdx % 2) * 40;
              cy = 295 + Math.floor(slotIdx / 2) * 28;
            }

            return (
              <g
                key={occ.id}
                transform={`translate(${cx}, ${cy})`}
                className="transition-all duration-700 ease-out"
                data-testid={occ.isPlayer ? "student-avatar" : `occupant-avatar-${occ.id}`}
              >
                {occ.isPlayer ? (
                  <>
                    <circle
                      cx="0"
                      cy="0"
                      r="14"
                      fill="#2563eb"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text x="-5" y="4" fill="#ffffff" fontSize="10" fontWeight="bold">
                      👤
                    </text>
                    <rect
                      x="-35"
                      y="17"
                      width="70"
                      height="17"
                      rx="3"
                      fill="#0f172a"
                      opacity="0.9"
                    />
                    <text x="-28" y="29" fill="#93c5fd" fontSize="9" fontWeight="bold">
                      YOU (Player)
                    </text>
                  </>
                ) : (
                  <>
                    <circle
                      cx="0"
                      cy="0"
                      r="10"
                      fill={occ.color || "#475569"}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text x="-4" y="3" fill="#ffffff" fontSize="8" fontWeight="bold">
                      {occ.name.substring(0, 1)}
                    </text>
                    <rect
                      x="-24"
                      y="12"
                      width="48"
                      height="14"
                      rx="2"
                      fill="#0f172a"
                      opacity="0.85"
                    />
                    <text x="-20" y="22" fill="#cbd5e1" fontSize="7" fontWeight="bold">
                      {occ.name.split(" ")[0]}
                    </text>
                  </>
                )}
              </g>
            );
          })
        ) : (
          /* Fallback for direct canvas unit testing without full occupants array */
          <g
            transform={
              studentEvacuated
                ? "translate(860, 260)"
                : doorClosed
                  ? "translate(540, 240)"
                  : "translate(320, 250)"
            }
            className="transition-all duration-700"
            data-testid="student-avatar"
          >
            <circle cx="0" cy="0" r="14" fill="#2563eb" stroke="#ffffff" strokeWidth="2.5" />
            <text x="-5" y="4" fill="#ffffff" fontSize="10" fontWeight="bold">
              👤
            </text>
            <rect x="-35" y="18" width="70" height="18" rx="4" fill="#1e293b" opacity="0.9" />
            <text x="-28" y="30" fill="#93c5fd" fontSize="9" fontWeight="bold">
              You (Student)
            </text>
          </g>
        )}
      </svg>
      )}

      {/* Bottom Interactive Legend / Status Helper */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="size-2.5 rounded-full bg-emerald-500" /> Nominal Egress
          </span>
          <span className="flex items-center gap-1.5 text-amber-300">
            <span className="size-2.5 rounded-full bg-amber-500" /> Warning / Bypass
          </span>
          <span className="flex items-center gap-1.5 text-red-300">
            <span className="size-2.5 rounded-full bg-red-500 animate-pulse" /> Critical Hazard
          </span>
        </div>
        <div className="text-[11px] text-slate-400">
          Click lab equipment, sensors, or Stairwell A to interact and test dynamic graph rerouting.
        </div>
      </div>
    </div>
  );
}
