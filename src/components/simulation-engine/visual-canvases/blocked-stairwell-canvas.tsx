/**
 * ReadySphere – Blocked Stairwell & Dynamic Graph Routing Canvas
 * Milestone 7.2 – From Theory-Based Drills to Actual Interactive Simulations
 */

import React, { useMemo } from "react";
import {
  Route,
  ShieldAlert,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Footprints,
  Sparkles,
  Info,
} from "lucide-react";

import {
  computeDijkstraShortestPath,
  type EvacuationGraphEdge,
  type EvacuationGraphNode,
} from "../dijkstra";

export type GraphNode = EvacuationGraphNode;
export type GraphEdge = EvacuationGraphEdge;

interface BlockedStairwellCanvasProps {
  stairwellABlocked: boolean;
  onToggleStairwellABlock: () => void;
  selectedNodeId?: string | null;
  onNodeClick?: (nodeId: string) => void;
  studentCurrentNode?: string;
  onEvacuateStep?: () => void;
  variant?: "stairwell" | "library_atrium" | undefined;
  smokePpm?: number | undefined;
  compactUnifiedMode?: boolean | undefined;
  startingRoom?: string | undefined;
  primaryStairName?: string | undefined;
  bypassStairName?: string | undefined;
  musterPointName?: string | undefined;
}

export function BlockedStairwellCanvas({
  stairwellABlocked,
  onToggleStairwellABlock,
  selectedNodeId,
  onNodeClick,
  studentCurrentNode = "node_lab304",
  variant = "stairwell",
  smokePpm = 380,
  compactUnifiedMode = false,
  startingRoom,
  primaryStairName,
  bypassStairName,
  musterPointName,
}: BlockedStairwellCanvasProps) {
  const isLibrary = variant === "library_atrium";
  const resolvedOrigin = startingRoom ?? (isLibrary ? "Atrium" : "Lab 304");
  const resolvedPrimaryStair = primaryStairName ?? (isLibrary ? "Central Open Stair" : "North Stairwell A");
  const resolvedBypassStair = bypassStairName ?? (isLibrary ? "Isolated Fire Stair" : "South Stairwell B");
  const resolvedMuster = musterPointName ?? (isLibrary ? "East Courtyard" : "Central Lawn Safe Zone");

  // Demonstration nodes for either Lab Stairwell (sim-3) or Library Atrium (sim-4)
  const nodes: GraphNode[] = useMemo(
    () =>
      isLibrary
        ? [
            {
              id: "node_library_atrium",
              label: resolvedOrigin,
              sublabel: "2nd Floor Origin",
              x: 120,
              y: 220,
              isOrigin: true,
              sensorId: "IOT-MQ2-LIB",
              sensorStatus: "critical",
            },
            {
              id: "node_central_open_stair",
              label: resolvedPrimaryStair,
              sublabel: stairwellABlocked ? "BYPASSED (Smoked Chimney)" : "Smoked Open Stair",
              x: 370,
              y: 125,
              blocked: stairwellABlocked,
              sensorId: "IOT-MQ2-LIB",
              sensorStatus: "critical",
            },
            {
              id: "node_isolated_fire_stair",
              label: resolvedBypassStair,
              sublabel: "Protected Fire Exit Stair",
              x: 370,
              y: 330,
              blocked: false,
              sensorStatus: "nominal",
            },
            {
              id: "node_ground_reading_room",
              label: startingRoom ? "Ground Exit Concourse" : "Ground Reading Room",
              sublabel: "Emergency Exit Door",
              x: 640,
              y: 225,
              sensorStatus: "nominal",
            },
            {
              id: "node_east_courtyard",
              label: resolvedMuster,
              sublabel: "Assembly Point",
              x: 830,
              y: 225,
              isDestination: true,
            },
          ]
        : [
            {
              id: "node_lab304",
              label: "Lab 304",
              sublabel: "3rd Floor Origin",
              x: 120,
              y: 220,
              isOrigin: true,
              sensorId: "IOT-SMK-304",
              sensorStatus: "warning",
            },
            {
              id: "node_corridor_east",
              label: "East Corridor",
              sublabel: "Primary Route",
              x: 320,
              y: 130,
              sensorId: "IOT-PIR-301",
              sensorStatus: stairwellABlocked ? "warning" : "nominal",
            },
            {
              id: "node_corridor_west",
              label: "West Corridor",
              sublabel: "Secondary Route",
              x: 320,
              y: 330,
              sensorId: "IOT-PIR-302",
              sensorStatus: "nominal",
            },
            {
              id: "node_stairwell_a",
              label: "Stairwell A",
              sublabel: stairwellABlocked ? "BLOCKED by Smoke/Debris" : "North Staircase",
              x: 520,
              y: 130,
              blocked: stairwellABlocked,
              sensorId: "IOT-MQ2-STA",
              sensorStatus: stairwellABlocked ? "critical" : "nominal",
            },
            {
              id: "node_stairwell_b",
              label: "Stairwell B",
              sublabel: "South Fire Exit Stair",
              x: 520,
              y: 330,
              blocked: false,
              sensorId: "IOT-MQ2-STB",
              sensorStatus: "nominal",
            },
            {
              id: "node_lobby",
              label: "Ground Lobby",
              sublabel: "Floor Exit Concourse",
              x: 700,
              y: 230,
              sensorId: "IOT-DOOR-G01",
              sensorStatus: "nominal",
            },
            {
              id: "node_muster",
              label: resolvedMuster,
              sublabel: "Assembly Safe Zone",
              x: 840,
              y: 230,
              isDestination: true,
            },
          ],
    [stairwellABlocked, isLibrary, resolvedOrigin, resolvedPrimaryStair, resolvedBypassStair, resolvedMuster],
  );

  const edges: GraphEdge[] = useMemo(
    () =>
      isLibrary
        ? [
            {
              from: "node_library_atrium",
              to: "node_central_open_stair",
              weight: 12,
              label: "12m",
            },
            {
              from: "node_central_open_stair",
              to: "node_ground_reading_room",
              weight: 16,
              label: "16m",
            },
            {
              from: "node_library_atrium",
              to: "node_isolated_fire_stair",
              weight: 18,
              label: "18m",
            },
            {
              from: "node_isolated_fire_stair",
              to: "node_ground_reading_room",
              weight: 15,
              label: "15m",
            },
            {
              from: "node_ground_reading_room",
              to: "node_east_courtyard",
              weight: 14,
              label: "14m",
            },
          ]
        : [
            { from: "node_lab304", to: "node_corridor_east", weight: 10, label: "10m" },
            { from: "node_lab304", to: "node_corridor_west", weight: 14, label: "14m" },
            { from: "node_corridor_east", to: "node_stairwell_a", weight: 12, label: "12m" },
            { from: "node_corridor_west", to: "node_stairwell_b", weight: 15, label: "15m" },
            { from: "node_stairwell_a", to: "node_lobby", weight: 20, label: "20m" },
            { from: "node_stairwell_b", to: "node_lobby", weight: 24, label: "24m" },
            { from: "node_lobby", to: "node_muster", weight: 15, label: "15m" },
          ],
    [isLibrary],
  );

  const startNodeId = isLibrary ? "node_library_atrium" : "node_lab304";
  const endNodeId = isLibrary ? "node_east_courtyard" : "node_muster";
  const blockedNodeId = isLibrary ? "node_central_open_stair" : "node_stairwell_a";

  // Compute active optimal path with shared Dijkstra solver
  const blockedSet = useMemo(() => {
    const s = new Set<string>();
    if (stairwellABlocked) s.add(blockedNodeId);
    return s;
  }, [stairwellABlocked, blockedNodeId]);

  const shortest = useMemo(() => {
    return computeDijkstraShortestPath(nodes, edges, startNodeId, endNodeId, blockedSet);
  }, [nodes, edges, startNodeId, endNodeId, blockedSet]);

  const activePathSet = useMemo(() => new Set(shortest.path), [shortest]);

  // Check if edge is part of active shortest path
  const isEdgeInPath = (e: GraphEdge) => {
    for (let i = 0; i < shortest.path.length - 1; i++) {
      const u = shortest.path[i];
      const v = shortest.path[i + 1];
      if ((e.from === u && e.to === v) || (e.from === v && e.to === u)) {
        return true;
      }
    }
    return false;
  };

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 text-white shadow-inner select-none"
      data-testid={isLibrary ? "library-atrium-canvas" : "blocked-stairwell-canvas"}
    >
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Route className="size-4 text-emerald-400" />
          <span className="font-semibold text-sm text-slate-100">
            {isLibrary ? "Library Atrium Smoke Escape Routing" : "Dynamic Graph Evacuation Routing"}
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            {isLibrary
              ? `[IOT-MQ2-LIB: ${Math.round(smokePpm)} PPM]`
              : "[Dijkstra Re-routing Algorithm]"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleStairwellABlock}
            data-testid={isLibrary ? "toggle-atrium-stair" : "toggle-stairwell-a"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              stairwellABlocked
                ? "bg-red-500/20 text-red-300 border border-red-500/50 hover:bg-red-500/30"
                : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500/30"
            }`}
          >
            {stairwellABlocked ? (
              <>
                <ShieldAlert className="size-3.5 text-red-400" />
                <span>
                  {isLibrary
                    ? "Central Open Stair: BYPASSED (Click to Reset)"
                    : "Stairwell A: BLOCKED (Click to Clear)"}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="size-3.5 text-emerald-400" />
                <span>
                  {isLibrary
                    ? "Central Open Stair: SMOKED (Click to Bypass)"
                    : "Stairwell A: CLEAR (Click to Block)"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Graph / Corridor Nodes Controls (Unified compact strip or Standalone SVG) */}
      <div className="relative w-full bg-slate-950 p-3">
        {compactUnifiedMode ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {nodes.map((node) => {
              const blockedId = isLibrary ? "node_central_open_stair" : "node_stairwell_a";
              const isSelected = selectedNodeId === node.id || studentCurrentNode === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    if (node.id === blockedId) {
                      onToggleStairwellABlock();
                    }
                    onNodeClick?.(node.id);
                  }}
                  data-testid={`graph-node-${node.id}`}
                  className={`rounded-lg border px-2.5 py-1 text-left font-semibold transition-colors ${
                    node.blocked
                      ? "border-red-500/70 bg-red-950/60 text-red-200"
                      : isSelected
                        ? "border-blue-500 bg-blue-950/60 text-blue-200"
                        : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>
        ) : (
          <svg viewBox="0 0 920 440" className="w-full h-auto min-h-[340px] max-h-[480px]">
          <defs>
            {/* Grid pattern */}
            <pattern id="graph-grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#1e293b" strokeWidth="0.8" />
            </pattern>
            {/* Flow marker */}
            <marker
              id="flow-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#10b981" />
            </marker>
          </defs>

          {/* Background grid */}
          <rect width="920" height="440" fill="url(#graph-grid)" />

          {/* Floor boundary badges */}
          <g opacity="0.6">
            <rect
              x="20"
              y="20"
              width="180"
              height="400"
              rx="12"
              fill="#0f172a"
              stroke="#334155"
              strokeDasharray="4 4"
            />
            <text x="35" y="45" fill="#64748b" fontSize="11" fontWeight="bold">
              {isLibrary ? "ZONE 3 · ATRIUM" : "ZONE 3 · 3RD FLOOR"}
            </text>

            <rect
              x="220"
              y="20"
              width="340"
              height="400"
              rx="12"
              fill="#0f172a"
              stroke="#334155"
              strokeDasharray="4 4"
            />
            <text x="235" y="45" fill="#64748b" fontSize="11" fontWeight="bold">
              {isLibrary ? "ZONE 2 · STAIRWELL CORE" : "ZONE 2 · STAIRWELL CORE"}
            </text>

            <rect
              x="580"
              y="20"
              width="320"
              height="400"
              rx="12"
              fill="#0f172a"
              stroke="#334155"
              strokeDasharray="4 4"
            />
            <text x="595" y="45" fill="#64748b" fontSize="11" fontWeight="bold">
              {isLibrary ? "ZONE 1 · GROUND & COURTYARD" : "ZONE 1 · GROUND SAFE ZONE"}
            </text>
          </g>

          {/* Edges */}
          {edges.map((edge) => {
            const u = nodes.find((n) => n.id === edge.from)!;
            const v = nodes.find((n) => n.id === edge.to)!;
            const inPath = isEdgeInPath(edge);
            const isBlockedPath =
              (edge.from === blockedNodeId || edge.to === blockedNodeId) && stairwellABlocked;

            const midX = (u.x + v.x) / 2;
            const midY = (u.y + v.y) / 2;

            return (
              <g key={`${edge.from}-${edge.to}`}>
                <line
                  x1={u.x}
                  y1={u.y}
                  x2={v.x}
                  y2={v.y}
                  stroke={isBlockedPath ? "#ef4444" : inPath ? "#10b981" : "#334155"}
                  strokeWidth={inPath ? "4" : "2"}
                  strokeDasharray={isBlockedPath ? "6 6" : undefined}
                  className={inPath && !isBlockedPath ? "transition-all" : ""}
                />
                {/* Flow particle animation along active shortest path */}
                {inPath && !isBlockedPath && (
                  <circle r="4" fill="#6ee7b7">
                    <animateMotion
                      path={`M ${u.x} ${u.y} L ${v.x} ${v.y}`}
                      dur="2.4s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}
                {/* Edge weight badge */}
                <rect
                  x={midX - 18}
                  y={midY - 10}
                  width="36"
                  height="20"
                  rx="6"
                  fill="#020617"
                  stroke={inPath ? "#10b981" : "#475569"}
                  strokeWidth="1"
                />
                <text
                  x={midX}
                  y={midY + 4}
                  fill={inPath ? "#a7f3d0" : "#94a3b8"}
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {edge.label}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isInPath = activePathSet.has(node.id);
            const isStudentHere = studentCurrentNode === node.id;
            const isSelected = selectedNodeId === node.id;

            let fillColor = "#1e293b";
            let strokeColor = "#475569";
            if (node.isOrigin) {
              fillColor = "#0369a1";
              strokeColor = "#38bdf8";
            } else if (node.isDestination) {
              fillColor = "#065f46";
              strokeColor = "#34d399";
            } else if (node.blocked) {
              fillColor = "#7f1d1d";
              strokeColor = "#ef4444";
            } else if (isInPath) {
              fillColor = "#064e3b";
              strokeColor = "#10b981";
            }

            return (
              <g
                key={node.id}
                onClick={() => {
                  if (node.id === blockedNodeId) {
                    onToggleStairwellABlock();
                  }
                  onNodeClick?.(node.id);
                }}
                className="cursor-pointer group"
                data-testid={`graph-node-${node.id}`}
              >
                {/* Node halo if selected or active */}
                {isInPath && !node.blocked && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="34"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="1"
                    opacity="0.3"
                    className="animate-pulse"
                  />
                )}

                {node.blocked && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="34"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    className="animate-spin"
                    style={{ animationDuration: "8s" }}
                  />
                )}

                {/* Main Node Circle */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="26"
                  fill={fillColor}
                  stroke={isSelected ? "#f59e0b" : strokeColor}
                  strokeWidth={isSelected ? "3" : "2"}
                  className="transition-colors duration-200 group-hover:stroke-amber-400"
                />

                {/* Node icon or status */}
                {node.blocked ? (
                  <text
                    x={node.x}
                    y={node.y + 5}
                    textAnchor="middle"
                    fill="#fca5a5"
                    fontSize="18"
                    fontWeight="bold"
                  >
                    ✕
                  </text>
                ) : node.isOrigin ? (
                  <text
                    x={node.x}
                    y={node.y + 5}
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="12"
                    fontWeight="bold"
                  >
                    START
                  </text>
                ) : node.isDestination ? (
                  <text
                    x={node.x}
                    y={node.y + 5}
                    textAnchor="middle"
                    fill="#a7f3d0"
                    fontSize="12"
                    fontWeight="bold"
                  >
                    EXIT
                  </text>
                ) : (
                  <text
                    x={node.x}
                    y={node.y + 5}
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    {node.sensorId ? "IoT" : "NODE"}
                  </text>
                )}

                {/* Node Label Text */}
                <text
                  x={node.x}
                  y={node.y + 44}
                  textAnchor="middle"
                  fill={node.blocked ? "#f87171" : "#f1f5f9"}
                  fontSize="12"
                  fontWeight="bold"
                >
                  {node.label}
                </text>

                {/* Node Sublabel */}
                <text
                  x={node.x}
                  y={node.y + 58}
                  textAnchor="middle"
                  fill={node.blocked ? "#fca5a5" : "#94a3b8"}
                  fontSize="10"
                >
                  {node.sublabel}
                </text>

                {/* Student Avatar indicator if here */}
                {isStudentHere && (
                  <g>
                    <circle
                      cx={node.x}
                      cy={node.y - 32}
                      r="10"
                      fill="#3b82f6"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={node.x}
                      y={node.y - 28}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="bold"
                    >
                      YOU
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          </svg>
        )}
      </div>

      {/* Bottom Path Calculation Info Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-300">Active Evacuation Route:</span>
          {shortest.path.length > 0 ? (
            <div
              className="flex flex-wrap items-center gap-1.5 font-mono text-emerald-400"
              data-testid="active-route-display"
            >
              {shortest.path.map((nodeId, idx) => {
                const node = nodes.find((n) => n.id === nodeId);
                return (
                  <React.Fragment key={nodeId}>
                    <span className="rounded bg-emerald-950/60 border border-emerald-800/80 px-2 py-0.5 text-[11px] font-bold">
                      {node?.label || nodeId}
                    </span>
                    {idx < shortest.path.length - 1 && (
                      <ArrowRight className="size-3 text-slate-500" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <span className="text-red-400 font-bold">
              NO SAFE PATH FOUND — ALL EXITS COMPROMISED
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="text-slate-400">
            Path Length:{" "}
            <span className="font-mono font-bold text-slate-200">
              {shortest.totalDistance === Infinity ? "N/A" : `${shortest.totalDistance}m`}
            </span>
          </div>

          <div
            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
              stairwellABlocked
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
            }`}
            data-testid="route-status-badge"
          >
            {stairwellABlocked
              ? isLibrary
                ? "Bypass via Isolated Fire Stair"
                : "Recalculated via West Wing"
              : "Optimal Primary Route"}
          </div>
        </div>
      </div>
    </div>
  );
}
