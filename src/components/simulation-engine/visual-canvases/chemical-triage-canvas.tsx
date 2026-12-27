/**
 * ReadySphere – Science Lab Chemical Smoke Triage Canvas (Stage 3 Dedicated Interface)
 * Scenario: sim-med-1
 */

import React from "react";
import { FlaskConical, Droplets, Wind, Info, CheckCircle2, Clock } from "lucide-react";

interface ChemicalTriageCanvasProps {
  vaporPpm: number;
  vaporStatus: "nominal" | "warning" | "critical";
  vaporSourceIsolated: boolean;
  eyewashActivated: boolean;
  eyewashMinutes: number;
  eyewashCompleted: boolean;
  casualtyInFreshAir: boolean;
  onObjectClick: (objectId: string) => void;
  selectedObjectId?: string | null;
  buildingName?: string | undefined;
  compactUnifiedMode?: boolean | undefined;
}

export function ChemicalTriageCanvas({
  vaporPpm,
  vaporStatus,
  vaporSourceIsolated,
  eyewashActivated,
  eyewashMinutes,
  eyewashCompleted,
  casualtyInFreshAir,
  onObjectClick,
  selectedObjectId,
  buildingName = "Chemistry Laboratory Corridor",
  compactUnifiedMode = false,
}: ChemicalTriageCanvasProps) {
  const statusColors =
    vaporStatus === "critical"
      ? "bg-red-950/80 text-red-300 border-red-700"
      : vaporStatus === "warning"
        ? "bg-amber-950/80 text-amber-300 border-amber-700"
        : "bg-emerald-950/80 text-emerald-300 border-emerald-700";

  const flushPct = Math.round((Math.min(15, eyewashMinutes) / 15) * 100);

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-inner select-none"
      data-testid="chemical-triage-canvas"
    >
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <FlaskConical className="size-4 text-emerald-400" />
          <span className="font-bold text-xs sm:text-sm tracking-tight text-slate-100">
            {buildingName} — Chemical Inhalation &amp; Eyewash Triage
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${statusColors}`}
            data-testid="chemical-vapor-badge"
          >
            <FlaskConical className="size-3.5" />
            <span>IOT-MQ2-304B: {vaporPpm} PPM</span>
          </div>

          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              eyewashCompleted
                ? "border-emerald-700 bg-emerald-950/70 text-emerald-300"
                : "border-cyan-700 bg-cyan-950/70 text-cyan-300"
            }`}
            data-testid="eyewash-timer-badge"
          >
            Eyewash: {eyewashMinutes} / 15 min
          </span>
        </div>
      </div>

      {/* Educational Medical Disclaimer */}
      <div
        className="flex items-center gap-2 border-b border-amber-900/50 bg-amber-950/35 px-4 py-2 text-[11px] text-amber-200"
        data-testid="chemical-triage-disclaimer"
      >
        <Info className="size-3.5 shrink-0 text-amber-400" />
        <span>
          Educational First-Aid Simulation Only: Not a substitute for professional medical
          evaluation, SDS decontamination protocols, or emergency services (112/911).
        </span>
      </div>

      {/* Triage Zone Controls (Compact Unified Chips or Standalone SVG) */}
      <div className="relative p-3 bg-slate-950">
        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onObjectClick("isolate_vapor_source")}
              data-testid="interactive-vapor-source"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                vaporSourceIsolated
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-red-500/70 bg-red-950/50 text-red-200"
              }`}
            >
              Vapor Source: {vaporSourceIsolated ? "Sealed ✓" : "Leaking"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("activate_eyewash")}
              data-testid="interactive-eyewash-station"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                eyewashActivated
                  ? "border-cyan-500 bg-cyan-950/60 text-cyan-200"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              Eyewash Bay: {eyewashMinutes}/15 min
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("move_to_fresh_air")}
              data-testid="interactive-fresh-air-zone"
              className={`rounded-lg border px-2.5 py-1 font-semibold ${
                casualtyInFreshAir
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              Upwind Fresh-Air Zone
            </button>
            {casualtyInFreshAir ? (
              <span
                data-testid="casualty-in-fresh-air"
                className="rounded-full border border-emerald-500/60 bg-emerald-950/60 px-2.5 py-0.5 font-semibold text-emerald-300"
              >
                Casualty in Fresh Air ✓
              </span>
            ) : (
              <span
                data-testid="casualty-in-eyewash-bay"
                className="rounded-full border border-cyan-500/40 bg-cyan-950/40 px-2.5 py-0.5 font-semibold text-cyan-300"
              >
                Casualty at Eyewash Station
              </span>
            )}
          </div>
        ) : (
          <svg
            viewBox="0 0 820 350"
          className="w-full h-auto rounded-xl border border-slate-800/80 bg-slate-900/60"
          role="img"
          aria-label="Chemistry Corridor Vapor Isolation, Eyewash Station, and Upwind Fresh Air Triage Map"
        >
          {/* Vapor Source Isolation Zone (Left) */}
          <g
            onClick={() => onObjectClick("isolate_vapor_source")}
            className="cursor-pointer"
            data-testid="interactive-vapor-source"
          >
            <rect
              x="35"
              y="55"
              width="215"
              height="240"
              rx="12"
              fill={vaporSourceIsolated ? "#0f172a" : "#450a0a"}
              fillOpacity="0.82"
              stroke={
                selectedObjectId === "isolate_vapor_source"
                  ? "#fbbf24"
                  : vaporSourceIsolated
                    ? "#10b981"
                    : "#ef4444"
              }
              strokeWidth="2.5"
            />
            <text x="142" y="88" textAnchor="middle" fill="#fca5a5" fontSize="12" fontWeight="bold">
              SOLVENT VAPOR SOURCE
            </text>
            <text x="142" y="108" textAnchor="middle" fill="#cbd5e1" fontSize="10">
              {vaporSourceIsolated
                ? "Vent Valve Isolated (110 PPM)"
                : "Active Chemical Plume (220 PPM)"}
            </text>
            <rect
              x="72"
              y="140"
              width="140"
              height="52"
              rx="8"
              fill={vaporSourceIsolated ? "#064e3b" : "#7f1d1d"}
              stroke={vaporSourceIsolated ? "#34d399" : "#f87171"}
              strokeWidth="2"
            />
            <text
              x="142"
              y="170"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="11"
              fontWeight="bold"
            >
              {vaporSourceIsolated ? "✓ VALVE ISOLATED" : "ISOLATE VAPOR SOURCE"}
            </text>
          </g>

          {/* Corridor Eyewash Station (Center) */}
          <g
            onClick={() => onObjectClick("activate_eyewash")}
            className="cursor-pointer"
            data-testid="interactive-eyewash-station"
          >
            <rect
              x="290"
              y="55"
              width="235"
              height="240"
              rx="12"
              fill={eyewashCompleted ? "#064e3b" : eyewashActivated ? "#083344" : "#0f172a"}
              fillOpacity="0.88"
              stroke={eyewashCompleted ? "#10b981" : eyewashActivated ? "#22d3ee" : "#475569"}
              strokeWidth="2.5"
            />
            <text x="407" y="88" textAnchor="middle" fill="#67e8f9" fontSize="12" fontWeight="bold">
              EMERGENCY EYEWASH BAY
            </text>
            <text x="407" y="108" textAnchor="middle" fill="#cbd5e1" fontSize="10">
              Simulated 15-Minute Continuous Saline Flush
            </text>

            {/* Flush progress bar inside SVG */}
            <rect x="320" y="128" width="175" height="16" rx="8" fill="#1e293b" stroke="#334155" />
            <rect
              x="320"
              y="128"
              width={Math.round((175 * flushPct) / 100)}
              height="16"
              rx="8"
              fill={eyewashCompleted ? "#10b981" : "#06b6d4"}
            />
            <text
              x="407"
              y="164"
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="11"
              fontWeight="bold"
            >
              {eyewashCompleted
                ? "✓ 15 / 15 MIN FLUSH COMPLETE"
                : eyewashActivated
                  ? `FLUSHING: ${eyewashMinutes} / 15 MIN`
                  : "CLICK TO START EYEWASH"}
            </text>
          </g>

          {/* Upwind Fresh-Air Triage Area (Right) */}
          <g
            onClick={() => onObjectClick("move_to_fresh_air")}
            className="cursor-pointer"
            data-testid="interactive-fresh-air-zone"
          >
            <rect
              x="565"
              y="55"
              width="220"
              height="240"
              rx="12"
              fill={casualtyInFreshAir ? "#064e3b" : "#0f172a"}
              fillOpacity="0.88"
              stroke={casualtyInFreshAir ? "#10b981" : "#38bdf8"}
              strokeWidth="2.5"
              strokeDasharray={casualtyInFreshAir ? undefined : "6 4"}
            />
            <text x="675" y="88" textAnchor="middle" fill="#6ee7b7" fontSize="12" fontWeight="bold">
              UPWIND FRESH-AIR TRIAGE
            </text>
            <text x="675" y="108" textAnchor="middle" fill="#94a3b8" fontSize="10">
              Clean ambient airflow · EMS handoff
            </text>

            {casualtyInFreshAir ? (
              <g data-testid="casualty-in-fresh-air">
                <circle
                  cx="675"
                  cy="185"
                  r="20"
                  fill="#10b981"
                  stroke="#ecfdf5"
                  strokeWidth="2.5"
                />
                <text
                  x="675"
                  y="190"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="bold"
                >
                  PT
                </text>
                <text
                  x="675"
                  y="234"
                  textAnchor="middle"
                  fill="#a7f3d0"
                  fontSize="11"
                  fontWeight="bold"
                >
                  ✓ CASUALTY IN FRESH AIR
                </text>
              </g>
            ) : (
              <text x="675" y="205" textAnchor="middle" fill="#7dd3fc" fontSize="10.5">
                {eyewashCompleted ? "Click to Move Casualty Upwind" : "Complete 15-min flush first"}
              </text>
            )}
          </g>

          {/* Casualty Marker in Eyewash Bay prior to relocation */}
          {!casualtyInFreshAir && (
            <g data-testid="casualty-in-eyewash-bay">
              <circle cx="407" cy="222" r="18" fill="#f59e0b" stroke="#fef3c7" strokeWidth="2.5" />
              <text
                x="407"
                y="227"
                textAnchor="middle"
                fill="#0f172a"
                fontSize="11"
                fontWeight="bold"
              >
                PT
              </text>
              <text x="407" y="258" textAnchor="middle" fill="#fde68a" fontSize="10">
                Patient at Eyewash Bay
              </text>
            </g>
          )}
        </svg>
        )}

        {/* Action Controls Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onObjectClick("isolate_vapor_source")}
              data-testid="button-isolate-vapor"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                vaporSourceIsolated
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : "bg-red-600 border-red-500 text-white hover:bg-red-500"
              }`}
            >
              <FlaskConical className="size-3.5" />
              <span>
                {vaporSourceIsolated ? "Vapor Source Isolated" : "1. Isolate Vapor Source"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onObjectClick("activate_eyewash")}
              data-testid="button-activate-eyewash"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                eyewashActivated
                  ? "bg-cyan-950/70 border-cyan-600 text-cyan-200"
                  : vaporSourceIsolated
                    ? "bg-cyan-600 border-cyan-500 text-white hover:bg-cyan-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <Droplets className="size-3.5" />
              <span>{eyewashActivated ? "Eyewash Active" : "2. Activate Eyewash"}</span>
            </button>

            <button
              type="button"
              onClick={() => onObjectClick("advance_eyewash_flush")}
              data-testid="button-advance-eyewash"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                eyewashCompleted
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : eyewashActivated
                    ? "bg-blue-600 border-blue-500 text-white hover:bg-blue-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <Clock className="size-3.5" />
              <span>
                {eyewashCompleted
                  ? "15-Min Flush Completed"
                  : `3. Simulate Flush +5 Min (${eyewashMinutes}/15m)`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onObjectClick("move_to_fresh_air")}
              data-testid="button-move-fresh-air"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                casualtyInFreshAir
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : eyewashCompleted
                    ? "bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {casualtyInFreshAir ? (
                <CheckCircle2 className="size-3.5" />
              ) : (
                <Wind className="size-3.5" />
              )}
              <span>{casualtyInFreshAir ? "In Fresh-Air Triage" : "4. Relocate to Fresh Air"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
