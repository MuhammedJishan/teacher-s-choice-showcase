/**
 * ReadySphere – Severe Cyclonic Storm Shelter Canvas (Stage 3 Dedicated Interface)
 * Scenario: sim-cyclone-1
 */

import React from "react";
import { Wind, ShieldCheck, AlertTriangle, Radio, Lock } from "lucide-react";

interface CycloneShelterCanvasProps {
  windKmh: number;
  windStatus: "nominal" | "warning" | "critical";
  shuttersSecured: boolean;
  glassPerimeterFlagged: boolean;
  interiorSheltered: boolean;
  onObjectClick: (objectId: string) => void;
  selectedObjectId?: string | null;
  buildingName?: string | undefined;
  compactUnifiedMode?: boolean | undefined;
}

export function CycloneShelterCanvas({
  windKmh,
  windStatus,
  shuttersSecured,
  glassPerimeterFlagged,
  interiorSheltered,
  onObjectClick,
  selectedObjectId,
  buildingName = "Building Shelter Core",
  compactUnifiedMode = false,
}: CycloneShelterCanvasProps) {
  const statusColors =
    windStatus === "critical"
      ? "bg-red-950/80 text-red-300 border-red-700"
      : windStatus === "warning"
        ? "bg-amber-950/80 text-amber-300 border-amber-700"
        : "bg-emerald-950/80 text-emerald-300 border-emerald-700";

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-white shadow-inner select-none"
      data-testid="cyclone-shelter-canvas"
    >
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Wind className="size-4 text-cyan-400" />
          <span className="font-bold text-xs sm:text-sm tracking-tight text-slate-100">
            {buildingName} — Cyclone Shelter Hazard Controls
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${statusColors}`}
            data-testid="cyclone-wind-badge"
          >
            <Wind className="size-3.5" />
            <span>IOT-WIND-01: {windKmh} km/h</span>
          </div>

          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              shuttersSecured
                ? "border-emerald-700 bg-emerald-950/70 text-emerald-300"
                : "border-amber-700 bg-amber-950/70 text-amber-300"
            }`}
          >
            Shutters: {shuttersSecured ? "LOCKED" : "UNSECURED"}
          </span>
        </div>
      </div>

      {/* Interactive Hazard Triggers (Unified compact chips or standalone SVG) */}
      <div className="relative p-3 bg-slate-950">
        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onObjectClick("glass_perimeter_zone")}
              data-testid="interactive-glass-perimeter"
              className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                glassPerimeterFlagged
                  ? "border-amber-500 bg-amber-950/60 text-amber-200"
                  : "border-red-500/70 bg-red-950/50 text-red-200 hover:bg-red-900/60"
              }`}
            >
              Glass Perimeter Zone: {glassPerimeterFlagged ? "Hazard Flagged ✓" : "Exposed Glass"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("storm_shutters")}
              data-testid="interactive-storm-shutters"
              className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                shuttersSecured
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-amber-500/70 bg-slate-900 text-amber-200 hover:bg-slate-800"
              }`}
            >
              Storm Shutters: {shuttersSecured ? "Locked ✓" : "Unsecured"}
            </button>
            <button
              type="button"
              onClick={() => onObjectClick("interior_shelter_core")}
              data-testid="interactive-interior-shelter"
              className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                interiorSheltered
                  ? "border-emerald-500 bg-emerald-950/60 text-emerald-200"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
            >
              Windowless Core: {interiorSheltered ? "Sheltered ✓" : "Standby"}
            </button>
            {interiorSheltered ? (
              <span
                data-testid="cyclone-cohort-sheltered"
                className="rounded-full border border-emerald-500/60 bg-emerald-950/60 px-2.5 py-0.5 font-semibold text-emerald-300"
              >
                Cohort Sheltered in Interior Core ✓
              </span>
            ) : (
              <span
                data-testid="cyclone-cohort-exposed"
                className="rounded-full border border-amber-500/40 bg-amber-950/40 px-2.5 py-0.5 font-semibold text-amber-300"
              >
                Cohort Staging Near Perimeter
              </span>
            )}
          </div>
        ) : (
          <svg
            viewBox="0 0 820 380"
          className="w-full h-auto rounded-xl border border-slate-800/80 bg-slate-900/60"
          role="img"
          aria-label="Academic Quad Auditorium Cyclone Shelter Diagram"
        >
          {/* Exterior Wind Pressure Vectors */}
          <g opacity={shuttersSecured ? 0.4 : 0.85}>
            <line
              x1="20"
              y1="90"
              x2="95"
              y2="90"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <polygon points="95,84 108,90 95,96" fill="#38bdf8" />
            <line
              x1="20"
              y1="185"
              x2="95"
              y2="185"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <polygon points="95,179 108,185 95,191" fill="#38bdf8" />
            <line
              x1="20"
              y1="280"
              x2="95"
              y2="280"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <polygon points="95,274 108,280 95,286" fill="#38bdf8" />
            <text x="20" y="55" fill="#7dd3fc" fontSize="11" fontWeight="bold">
              GALE-FORCE WIND ({windKmh} km/h)
            </text>
          </g>

          {/* Exposed Glass Perimeter Hazard Zone */}
          <g
            onClick={() => onObjectClick("glass_perimeter_zone")}
            className="cursor-pointer"
            data-testid="interactive-glass-perimeter"
          >
            <rect
              x="120"
              y="45"
              width="210"
              height="290"
              rx="10"
              fill={glassPerimeterFlagged ? "#451a03" : "#450a0a"}
              fillOpacity="0.65"
              stroke={
                selectedObjectId === "glass_perimeter_zone"
                  ? "#fbbf24"
                  : glassPerimeterFlagged
                    ? "#f59e0b"
                    : "#ef4444"
              }
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
            <text x="138" y="75" fill="#fca5a5" fontSize="12" fontWeight="bold">
              EXPOSED GLASS PERIMETER
            </text>
            <text x="138" y="95" fill="#fed7aa" fontSize="10">
              High shattering &amp; wind-borne debris risk
            </text>
            <text x="138" y="318" fill="#fcd34d" fontSize="10" fontWeight="bold">
              {glassPerimeterFlagged
                ? "✓ HAZARD ZONE FLAGGED — KEEP CLEAR"
                : "Click to Flag Glass Hazard Perimeter"}
            </text>
          </g>

          {/* Heavy Steel Storm Shutters along West Glass Wall */}
          <g
            onClick={() => onObjectClick("storm_shutters")}
            className="cursor-pointer"
            data-testid="interactive-storm-shutters"
          >
            <rect
              x="108"
              y="60"
              width="28"
              height="260"
              rx="6"
              fill={shuttersSecured ? "#065f46" : "#7c2d12"}
              stroke={shuttersSecured ? "#34d399" : "#fb923c"}
              strokeWidth="2.5"
            />
            {[90, 145, 200, 255].map((yPos) => (
              <line
                key={yPos}
                x1="112"
                y1={yPos}
                x2="132"
                y2={yPos}
                stroke={shuttersSecured ? "#a7f3d0" : "#fdba74"}
                strokeWidth="3"
              />
            ))}
            <text
              x="122"
              y="346"
              textAnchor="middle"
              fill={shuttersSecured ? "#6ee7b7" : "#fdba74"}
              fontSize="10"
              fontWeight="bold"
            >
              {shuttersSecured ? "SHUTTERS LOCKED" : "STORM SHUTTERS"}
            </text>
          </g>

          {/* Corridor Separation Wall */}
          <rect x="345" y="45" width="16" height="115" fill="#475569" rx="2" />
          <rect x="345" y="220" width="16" height="115" fill="#475569" rx="2" />
          <text x="353" y="195" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="bold">
            FIRE DOOR
          </text>

          {/* Safe Windowless Interior Core Shelter */}
          <g
            onClick={() => onObjectClick("interior_shelter_core")}
            className="cursor-pointer"
            data-testid="interactive-interior-shelter"
          >
            <rect
              x="380"
              y="45"
              width="405"
              height="290"
              rx="14"
              fill={interiorSheltered ? "#064e3b" : "#0f172a"}
              fillOpacity="0.88"
              stroke={interiorSheltered ? "#10b981" : shuttersSecured ? "#38bdf8" : "#475569"}
              strokeWidth="3"
            />
            <text x="405" y="76" fill="#6ee7b7" fontSize="13" fontWeight="bold">
              WINDOWLESS REINFORCED INTERIOR CORE
            </text>
            <text x="405" y="96" fill="#94a3b8" fontSize="10">
              Load-bearing concrete walls · Zero exterior glazing · Weather Radio Desk
            </text>

            {/* Weather Radio Desk */}
            <rect
              x="655"
              y="70"
              width="110"
              height="58"
              rx="8"
              fill="#1e293b"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />
            <text x="710" y="95" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="bold">
              IMD WEATHER RADIO
            </text>
            <text x="710" y="112" textAnchor="middle" fill="#cbd5e1" fontSize="9">
              {interiorSheltered ? "MONITORING EYEWALL" : "STANDBY"}
            </text>

            {/* Cohort Occupant Tokens */}
            {interiorSheltered ? (
              <g data-testid="cyclone-cohort-sheltered">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <circle
                    key={idx}
                    cx={435 + (idx % 3) * 48}
                    cy={175 + Math.floor(idx / 3) * 52}
                    r="14"
                    fill="#10b981"
                    stroke="#ecfdf5"
                    strokeWidth="2"
                  />
                ))}
                <text x="430" y="280" fill="#a7f3d0" fontSize="12" fontWeight="bold">
                  ✓ COHORT SHELTERED IN WINDOWLESS CORE
                </text>
              </g>
            ) : (
              <g data-testid="cyclone-cohort-exposed">
                <text x="415" y="210" fill="#cbd5e1" fontSize="11">
                  {shuttersSecured
                    ? "Shutters locked — click here to assemble cohort in Windowless Core"
                    : "Lock exterior storm shutters first before entering Interior Core"}
                </text>
              </g>
            )}
          </g>

          {/* Initial waiting cohort indicators in glass perimeter corridor before sheltering */}
          {!interiorSheltered && (
            <g>
              {[0, 1, 2].map((idx) => (
                <circle
                  key={idx}
                  cx={210 + idx * 35}
                  cy={190}
                  r="11"
                  fill="#f59e0b"
                  stroke="#fef3c7"
                  strokeWidth="2"
                />
              ))}
              <text x="170" y="228" fill="#fde68a" fontSize="10" fontWeight="bold">
                Cohort staging (exposed)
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
              onClick={() => onObjectClick("glass_perimeter_zone")}
              data-testid="button-flag-glass-perimeter"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                glassPerimeterFlagged
                  ? "bg-amber-950/70 border-amber-600 text-amber-200"
                  : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
              }`}
            >
              <AlertTriangle className="size-3.5" />
              <span>
                {glassPerimeterFlagged ? "Glass Perimeter Flagged" : "Flag Glass Perimeter"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onObjectClick("storm_shutters")}
              data-testid="button-secure-shutters"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                shuttersSecured
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : "bg-blue-600 border-blue-500 text-white hover:bg-blue-500"
              }`}
            >
              <Lock className="size-3.5" />
              <span>{shuttersSecured ? "Storm Shutters Locked" : "Lock Heavy Storm Shutters"}</span>
            </button>

            <button
              type="button"
              onClick={() => onObjectClick("interior_shelter_core")}
              data-testid="button-shelter-interior"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                interiorSheltered
                  ? "bg-emerald-950/70 border-emerald-600 text-emerald-200"
                  : shuttersSecured
                    ? "bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500"
                    : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <ShieldCheck className="size-3.5" />
              <span>
                {interiorSheltered ? "Sheltered in Windowless Core" : "Retreat to Windowless Core"}
              </span>
            </button>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Radio className="size-3.5 text-cyan-400" />
            <span>Complete weather-radio checkpoint below before finalizing</span>
          </span>
        </div>
      </div>
    </div>
  );
}
