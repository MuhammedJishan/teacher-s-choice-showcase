/**
 * ReadySphere – Post-Cyclone Hazard Egress Canvas (Stage 3 Dedicated Interface)
 * Scenario: sim-cyclone-2
 */

import React from "react";
import { Zap, ShieldAlert, CheckCircle2, Route, TriangleAlert } from "lucide-react";

interface PostCycloneEgressCanvasProps {
  powerAmps: number;
  powerStatus: "nominal" | "warning" | "critical";
  exclusionPerimeterSet: boolean;
  obstructionReported: boolean;
  onObjectClick: (objectId: string) => void;
  selectedObjectId?: string | null;
  buildingName?: string | undefined;
  compactUnifiedMode?: boolean | undefined;
}

export function PostCycloneEgressCanvas({
  powerAmps,
  powerStatus,
  exclusionPerimeterSet,
  obstructionReported,
  onObjectClick,
  selectedObjectId,
  buildingName = "Campus Perimeter Grounds",
  compactUnifiedMode = false,
}: PostCycloneEgressCanvasProps) {
  const pwrColors =
    powerStatus === "critical"
      ? "bg-red-950/80 text-red-300 border-red-700"
      : powerStatus === "warning"
        ? "bg-amber-950/80 text-amber-300 border-amber-700"
        : "bg-emerald-950/80 text-emerald-300 border-emerald-700";

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-inner select-none"
      data-testid="post-cyclone-egress-canvas"
    >
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Zap className="size-4 text-amber-400" />
          <span className="font-bold text-xs sm:text-sm tracking-tight text-slate-100">
            {buildingName} — Post-Cyclone Electrical &amp; Perimeter Controls
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${pwrColors}`}
            data-testid="cyclone-power-badge"
          >
            <Zap className="size-3.5" />
            <span>IOT-PWR-01: {powerAmps} Amps</span>
          </div>

          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              exclusionPerimeterSet
                ? "border-emerald-700 bg-emerald-950/70 text-emerald-300"
                : "border-red-700 bg-red-950/70 text-red-300"
            }`}
          >
            10m Buffer: {exclusionPerimeterSet ? "ESTABLISHED" : "UNMARKED"}
          </span>
        </div>
      </div>

      {/* Perimeter Controls (Compact Unified Chips or Standalone SVG) */}
      <div className="relative p-3 bg-slate-950">
        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onObjectClick("establish_exclusion_perimeter")}
              data-testid="interactive-exclusion-perimeter"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                exclusionPerimeterSet
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-amber-500/70 bg-amber-950/40 text-amber-200"
              }`}
            >
              10m Conductor Exclusion Buffer: {exclusionPerimeterSet ? "Active ✓" : "Unmarked"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("report_obstructions")}
              data-testid="interactive-tree-obstruction"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                obstructionReported
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              Fallen Tree / Gate Obstruction: {obstructionReported ? "Reported ✓" : "Inspect"}
            </button>
          </div>
        ) : (
          <svg
            viewBox="0 0 820 380"
          className="w-full h-auto rounded-xl border border-slate-800/80 bg-slate-900/60"
          role="img"
          aria-label="Post-Cyclone Campus Perimeter Grounds and Downed Power Line Exclusion Map"
        >
          {/* North Perimeter Road */}
          <rect
            x="40"
            y="130"
            width="740"
            height="90"
            rx="8"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="2"
          />
          <line
            x1="60"
            y1="175"
            x2="760"
            y2="175"
            stroke="#475569"
            strokeWidth="2"
            strokeDasharray="12 10"
          />
          <text x="55" y="120" fill="#94a3b8" fontSize="11" fontWeight="bold">
            CAMPUS PERIMETER ROAD (NORTH GATE CORRIDOR)
          </text>

          {/* Safe Bypass Egress Route across Athletic Field (South Side) */}
          <path
            d="M 85 200 Q 250 325 460 315 T 735 205"
            fill="none"
            stroke={obstructionReported ? "#10b981" : "#38bdf8"}
            strokeWidth={obstructionReported ? "5" : "3"}
            strokeDasharray={obstructionReported ? undefined : "8 6"}
          />
          <rect
            x="52"
            y="160"
            width="76"
            height="44"
            rx="8"
            fill="#0f172a"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          <text x="90" y="180" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="bold">
            START
          </text>
          <text x="90" y="194" textAnchor="middle" fill="#7dd3fc" fontSize="9">
            South Exit
          </text>

          <rect
            x="680"
            y="156"
            width="102"
            height="50"
            rx="8"
            fill={obstructionReported ? "#064e3b" : "#0f172a"}
            stroke={obstructionReported ? "#10b981" : "#64748b"}
            strokeWidth="2"
          />
          <text x="731" y="178" textAnchor="middle" fill="#a7f3d0" fontSize="10" fontWeight="bold">
            SAFE EGRESS
          </text>
          <text x="731" y="194" textAnchor="middle" fill="#cbd5e1" fontSize="9">
            {obstructionReported ? "CORRIDOR OPEN" : "PENDING LOG"}
          </text>

          {/* 10m Safety Exclusion Perimeter around Downed Electrical Conductor */}
          <g
            onClick={() => onObjectClick("establish_exclusion_perimeter")}
            className="cursor-pointer"
            data-testid="interactive-exclusion-perimeter"
          >
            <circle
              cx="295"
              cy="168"
              r="102"
              fill={exclusionPerimeterSet ? "#78350f" : "#450a0a"}
              fillOpacity="0.45"
              stroke={
                selectedObjectId === "establish_exclusion_perimeter"
                  ? "#fbbf24"
                  : exclusionPerimeterSet
                    ? "#f59e0b"
                    : "#ef4444"
              }
              strokeWidth="3"
              strokeDasharray={exclusionPerimeterSet ? "10 5" : "5 5"}
            />
            <text
              x="295"
              y="84"
              textAnchor="middle"
              fill={exclusionPerimeterSet ? "#fde68a" : "#fca5a5"}
              fontSize="11"
              fontWeight="bold"
            >
              {exclusionPerimeterSet
                ? "✓ 10m EXCLUSION PERIMETER SET"
                : "10m LIVE CONDUCTOR HAZARD ZONE"}
            </text>

            {/* Snapped Utility Pole + Downed Conductor */}
            <line x1="255" y1="125" x2="335" y2="200" stroke="#facc15" strokeWidth="4" />
            <circle cx="295" cy="162" r="9" fill="#ef4444" />
            <text
              x="295"
              y="218"
              textAnchor="middle"
              fill="#fef08a"
              fontSize="10"
              fontWeight="bold"
            >
              DOWNED CABLE ({powerAmps}A)
            </text>
          </g>

          {/* Fallen Tree & Road Debris Obstruction */}
          <g
            onClick={() => onObjectClick("report_obstructions")}
            className="cursor-pointer"
            data-testid="interactive-tree-obstruction"
          >
            <rect
              x="468"
              y="128"
              width="148"
              height="94"
              rx="10"
              fill={obstructionReported ? "#064e3b" : "#3f2e17"}
              fillOpacity="0.75"
              stroke={
                selectedObjectId === "report_obstructions"
                  ? "#38bdf8"
                  : obstructionReported
                    ? "#10b981"
                    : "#d97706"
              }
              strokeWidth="2.5"
            />
            <text
              x="542"
              y="156"
              textAnchor="middle"
              fill="#fde68a"
              fontSize="11"
              fontWeight="bold"
            >
              FALLEN TREE OBSTRUCTION
            </text>
            <text x="542" y="176" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
              Perimeter Road Blocked
            </text>
            <text
              x="542"
              y="204"
              textAnchor="middle"
              fill={obstructionReported ? "#6ee7b7" : "#fbbf24"}
              fontSize="10"
              fontWeight="bold"
            >
              {obstructionReported ? "✓ REPORTED TO DISPATCH" : "Click to Log Road Obstruction"}
            </text>
          </g>

          {/* Athletic Field Safe Bypass Label */}
          <text
            x="410"
            y="346"
            textAnchor="middle"
            fill={obstructionReported ? "#6ee7b7" : "#7dd3fc"}
            fontSize="11"
            fontWeight="bold"
          >
            {obstructionReported
              ? "✓ VERIFIED BYPASS ROUTE: Athletic Field Clear of 10m Live Conductor & Debris"
              : "Designated Safe Bypass Route via Athletic Field (>10m Clear of Conductor)"}
          </text>
          </svg>
        )}

        {/* Footer Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onObjectClick("establish_exclusion_perimeter")}
              data-testid="button-set-exclusion-perimeter"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                exclusionPerimeterSet
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : "bg-amber-600 border-amber-500 text-white hover:bg-amber-500"
              }`}
            >
              <ShieldAlert className="size-3.5" />
              <span>
                {exclusionPerimeterSet
                  ? "10m Exclusion Perimeter Active"
                  : "Establish 10m Exclusion Perimeter"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onObjectClick("report_obstructions")}
              data-testid="button-report-obstructions"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                obstructionReported
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : exclusionPerimeterSet
                    ? "bg-blue-600 border-blue-500 text-white hover:bg-blue-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {obstructionReported ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <Route className="size-3.5" />
              )}
              <span>
                {obstructionReported
                  ? "Obstructions Logged & Bypass Open"
                  : "Log Fallen Tree & Open Bypass"}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onObjectClick("unsafe_approach_conductor")}
            data-testid="unsafe-approach-conductor"
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-700/80 bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-900/70 transition-colors"
          >
            <TriangleAlert className="size-3.5 text-red-400" />
            <span>Step Near Downed Cable (&lt;10m)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
