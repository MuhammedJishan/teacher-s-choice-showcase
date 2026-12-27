import React, { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  Building2,
  DoorClosed,
  DoorOpen,
  Flame,
  Info,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Route as RouteIcon,
  ShieldAlert,
  Users,
} from "lucide-react";
import type { Edit } from "@/lib/egress/core/plan/types";
import {
  computeRoomOccupanciesAt,
  getToggleableDoors,
  runEgressAsync,
  runEgressSynchronously,
  samplePlaybackAt,
  validateEditsForBlueprint,
  type CancellableRun,
  type EgressRuntimeResult,
  type EgressWorkerFactory,
  type PlaybackSnapshot,
} from "@/lib/egress/runtime/egress-runner";
import {
  AGENT_FILL,
  AGENT_LABEL,
  canvasSizeFor,
  cellIndexAt,
  drawFloor,
  geometryFor,
  roomLabelsFor,
  SMOKE_ABOVE_HEAD,
  SMOKE_FILL,
  SMOKE_LABEL,
  type Geometry,
  type SmokeBand,
} from "@/lib/egress/runtime/plan-renderer";
import {
  SHOW_INCAPACITATED,
  SHOW_MOVING,
  SHOW_QUEUED,
  SHOW_WAITING,
} from "@/lib/egress/runtime/trajectory";
import type { FireScenarioOption } from "@/lib/egress/runtime/worker-protocol";
import type { ScenarioEgressBinding } from "@/lib/egress/scenario-bindings";
import type { RectRoomSpec, UniversityBlueprint } from "@/lib/egress/university-blueprints";
import type { RenderQualityTier } from "@/lib/egress/runtime/render-quality";

const LazyEgress3DGameCanvas = lazy(() =>
  import("./Egress3DGameCanvas").then((mod) => ({ default: mod.Egress3DGameCanvas })),
);

const ThreeLoadingFallback: React.FC<{ onFallbackTo2D: () => void }> = ({ onFallbackTo2D }) => (
  <div
    data-testid="egress-3d-loading-fallback"
    className="flex min-h-[380px] sm:min-h-[430px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-center text-slate-200"
  >
    <Loader2 className="size-7 animate-spin text-sky-400" />
    <p className="text-sm font-semibold">Loading Interactive 3D Building...</p>
    <p className="text-xs text-slate-400 max-w-sm">
      Downloading Three.js WebGL scene engine and compiling floor geometry.
    </p>
    <button
      type="button"
      onClick={onFallbackTo2D}
      data-testid="fallback-2d-btn"
      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-800"
    >
      <MapIcon className="size-3.5" />
      Use 2D Blueprint Instead
    </button>
  </div>
);

interface ThreeBoundaryState {
  hasError: boolean;
}

class ThreeChunkErrorBoundary extends Component<
  { children: React.ReactNode; onFallbackTo2D: () => void; onRetry: () => void },
  ThreeBoundaryState
> {
  override state: ThreeBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ThreeBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          data-testid="egress-3d-load-error"
          className="flex min-h-[380px] sm:min-h-[430px] flex-col items-center justify-center gap-3 rounded-2xl border border-rose-800 bg-slate-950 p-6 text-center text-slate-200"
        >
          <AlertTriangle className="size-8 text-rose-400" />
          <p className="text-sm font-bold text-rose-200">
            Unable to Load 3D Simulation Renderer
          </p>
          <p className="text-xs text-slate-400 max-w-md">
            The 3D module could not initialize on this browser. Switch to the 2D Blueprint view to
            continue completing all evacuation objectives.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onRetry();
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
            >
              Retry 3D View
            </button>
            <button
              type="button"
              onClick={this.props.onFallbackTo2D}
              data-testid="fallback-2d-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <MapIcon className="size-3.5" />
              Use 2D Building Fallback
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface HazardMarker {
  id: string;
  floorId: string;
  label: string;
  kind: "fire" | "seismic" | "flood" | "cyclone" | "chemical" | "electrical";
}

export interface EgressFloorCanvasProps {
  blueprint: UniversityBlueprint;
  /** Optional explicit edits controlled by parent or seeded initially; merges cleanly with user toggles. */
  initialEdits?: readonly Edit[];
  /** Optional scenario-controlled fire origin. Omit completely for non-fire hazards (earthquake/flood/cyclone). */
  fireConfig?: FireScenarioOption;
  /** Optional non-fire hazard annotations displayed on the relevant floor without introducing combustion/smoke. */
  hazardMarkers?: readonly HazardMarker[];
  /** Optional custom occupancy map; defaults to each room's `defaultOccupants`. */
  occupancyByRoomId?: Readonly<Record<string, number>>;
  /** Simulation duration in seconds (default 90s). */
  durationS?: number;
  /** Alarm trigger time in seconds (default 3s). */
  alarmTimeS?: number;
  /** Initial room selected on mount/reset (e.g. scenario starting room). */
  initialSelectedRoomId?: string;
  /** Synchronous execution override (true in Vitest / headless runs; false/omitted prefers Web Worker). */
  preferSynchronous?: boolean;
  /** Optional worker factory injection for testing worker error/cancellation handling. */
  workerFactory?: EgressWorkerFactory;
  /** Optional callback when a room is clicked on the floor plan or roster. */
  onRoomSelect?: (room: RectRoomSpec) => void;
  /** Optional callback whenever a dynamic door edit changes. */
  onEditsChange?: (edits: readonly Edit[]) => void;
  /** Optional callback reporting runtime metrics when simulation completes/recomputes. */
  onRunUpdate?: (result: EgressRuntimeResult) => void;
  /** Controlled unified-workspace mode: hides EgressFloorCanvas's own Play/Reset/Timeline controls so parent owns one timeline. */
  controlledMode?: boolean;
  /** Parent playback playing flag when controlledMode is enabled. */
  externalIsPlaying?: boolean;
  /** Parent elapsed simulation time in seconds when controlledMode is enabled. */
  externalTimeS?: number;
  /** Active scenario title rendered in the unified workspace header. */
  scenarioTitle?: string;
  /** Compact scenario-specific hazard & response actions docked inside this shared building stage. */
  scenarioActionDeck?: React.ReactNode;
  /** Scenario binding enabling interactive 3D Avatar Game Controller mode alongside 2D blueprint. */
  binding?: ScenarioEgressBinding;
  /** Live scenario interaction flags passed down to the 3D scene & avatar stations. */
  interactionState?: Readonly<Record<string, unknown>>;
  /** Live scenario telemetry readings for 3D hazard effects. */
  smokePpm?: number;
  pgaG?: number;
  waterLevelCm?: number;
  windKmh?: number;
  /** Callback when user interacts with a 3D prop or presses [E] in the 3D avatar view. */
  onObjectInteract?: (objectId: string) => void;
  /** Optional initial viewport mode; setting "2d" keeps Three.js unloaded until user enters 3D mode. */
  initialViewMode?: "3d" | "2d";
  /** Optional explicit WebGL quality tier override passed to 3D viewport. */
  qualityTier?: RenderQualityTier;
  /** Callback notifying parent workspace whenever simulated evacuation headcounts update. */
  onPlaybackCountsChange?: (counts: PlaybackSnapshot["counts"]) => void;
}

const EMPTY_EDITS: readonly Edit[] = [];
const EMPTY_HAZARDS: readonly HazardMarker[] = [];

export const EgressFloorCanvas: React.FC<EgressFloorCanvasProps> = ({
  blueprint,
  initialEdits = EMPTY_EDITS,
  fireConfig,
  hazardMarkers = EMPTY_HAZARDS,
  occupancyByRoomId,
  durationS = 90,
  alarmTimeS = 3,
  initialSelectedRoomId,
  preferSynchronous = false,
  workerFactory,
  onRoomSelect,
  onEditsChange,
  onRunUpdate,
  controlledMode = false,
  externalIsPlaying,
  externalTimeS,
  scenarioTitle,
  scenarioActionDeck,
  binding,
  interactionState,
  smokePpm,
  pgaG,
  waterLevelCm,
  windKmh,
  onObjectInteract,
  initialViewMode,
  qualityTier,
  onPlaybackCountsChange,
}) => {
  const defaultFloorId = useMemo(() => {
    if (initialSelectedRoomId) {
      const ownerFloor = blueprint.floors.find((f) =>
        f.rooms.some((r) => r.id === initialSelectedRoomId),
      );
      if (ownerFloor) return ownerFloor.floorId;
    }
    const ground = blueprint.floors.find((f) => f.floorNumber === 0);
    return ground?.floorId ?? blueprint.floors[0]?.floorId ?? "";
  }, [blueprint, initialSelectedRoomId]);

  const defaultSelectedRoomId = useMemo(() => {
    if (
      initialSelectedRoomId &&
      blueprint.floors.some((f) => f.rooms.some((r) => r.id === initialSelectedRoomId))
    ) {
      return initialSelectedRoomId;
    }
    const ground = blueprint.floors.find((f) => f.floorId === defaultFloorId);
    return ground?.rooms.find((r) => r.kind === "room")?.id ?? null;
  }, [blueprint, defaultFloorId, initialSelectedRoomId]);

  const [activeFloorId, setActiveFloorId] = useState<string>(defaultFloorId);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(defaultSelectedRoomId);
  const [edits, setEdits] = useState<readonly Edit[]>(initialEdits);
  const [runResult, setRunResult] = useState<EgressRuntimeResult | null>(null);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentTimeS, setCurrentTimeS] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"3d" | "2d">(
    initialViewMode ?? (binding && onObjectInteract ? "3d" : "2d"),
  );
  const [clientReady, setClientReady] = useState<boolean>(false);
  const [threeRetryNonce, setThreeRetryNonce] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastGeoRef = useRef<Geometry | null>(null);
  const activeTaskRef = useRef<CancellableRun | null>(null);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    setClientReady(true);
    return () => {
      mountedRef.current = false;
      activeTaskRef.current?.cancel();
      activeTaskRef.current = null;
    };
  }, []);

  const initialEditsKey = useMemo(() => JSON.stringify(initialEdits), [initialEdits]);
  const editsKey = useMemo(() => JSON.stringify(edits), [edits]);
  const fireConfigKey = useMemo(() => JSON.stringify(fireConfig ?? null), [fireConfig]);
  const occupancyKey = useMemo(() => JSON.stringify(occupancyByRoomId ?? null), [occupancyByRoomId]);

  const onRunUpdateRef = useRef(onRunUpdate);
  onRunUpdateRef.current = onRunUpdate;

  // Strict state reset whenever blueprint or initialEdits content changes so zero previous university state leaks
  useEffect(() => {
    activeTaskRef.current?.cancel();
    activeTaskRef.current = null;
    setActiveFloorId(defaultFloorId);
    setSelectedRoomId(defaultSelectedRoomId);
    setEdits(initialEdits);
    setCurrentTimeS(0);
    setIsPlaying(false);
    setErrorMessage(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprint.id, defaultFloorId, defaultSelectedRoomId, initialEditsKey]);

  // Execute or recompute Egress simulation cleanly on blueprint / edits / fireConfig / occupancy change
  useEffect(() => {
    activeTaskRef.current?.cancel();
    activeTaskRef.current = null;
    setErrorMessage(null);

    const request = {
      blueprint,
      edits,
      durationS,
      alarmTimeS,
      ...(occupancyByRoomId ? { occupancyByRoomId } : {}),
      ...(fireConfig ? { fireConfig } : {}),
    };

    if (preferSynchronous) {
      try {
        const res = runEgressSynchronously(request);
        if (!mountedRef.current) return;
        setRunResult(res);
        setIsComputing(false);
        onRunUpdateRef.current?.(res);
      } catch (err) {
        if (!mountedRef.current) return;
        setRunResult(null);
        setIsComputing(false);
        setErrorMessage(err instanceof Error ? err.message : String(err));
      }
      return;
    }

    setIsComputing(true);
    const task = runEgressAsync(request, {
      useWorker: true,
      ...(workerFactory ? { workerFactory } : {}),
    });
    activeTaskRef.current = task;

    task.promise
      .then((res) => {
        if (!mountedRef.current || activeTaskRef.current !== task) return;
        setRunResult(res);
        setIsComputing(false);
        onRunUpdateRef.current?.(res);
      })
      .catch((err) => {
        if (!mountedRef.current || activeTaskRef.current !== task) return;
        setRunResult(null);
        setIsComputing(false);
        setErrorMessage(err instanceof Error ? err.message : String(err));
      });

    return () => {
      task.cancel();
      if (activeTaskRef.current === task) activeTaskRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    blueprint,
    editsKey,
    fireConfigKey,
    occupancyKey,
    durationS,
    alarmTimeS,
    preferSynchronous,
    workerFactory,
  ]);

  const effectiveIsPlaying =
    controlledMode && externalIsPlaying !== undefined ? externalIsPlaying : isPlaying;
  const effectiveTimeS =
    controlledMode && externalTimeS !== undefined
      ? Math.min(durationS, Math.max(0, externalTimeS))
      : currentTimeS;

  // Smooth playback clock loop when playing in standalone mode
  useEffect(() => {
    if (controlledMode || !isPlaying || !runResult) return;
    const stepMs = 250;
    const timer = setInterval(() => {
      setCurrentTimeS((prev) => {
        const next = Math.min(durationS, prev + 0.5);
        if (next >= durationS) setIsPlaying(false);
        return next;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [controlledMode, isPlaying, runResult, durationS]);

  const activeFloorIds = useMemo(
    () => blueprint.floors.map((f) => f.floorId),
    [blueprint],
  );

  const playback = useMemo(() => {
    if (!runResult) return null;
    return samplePlaybackAt(runResult, effectiveTimeS, activeFloorIds);
  }, [runResult, effectiveTimeS, activeFloorIds]);

  const onPlaybackCountsChangeRef = useRef(onPlaybackCountsChange);
  onPlaybackCountsChangeRef.current = onPlaybackCountsChange;
  useEffect(() => {
    if (playback?.counts) {
      onPlaybackCountsChangeRef.current?.(playback.counts);
    }
  }, [playback]);

  const roomOccupancies = useMemo(() => {
    if (!runResult) return [];
    return computeRoomOccupanciesAt(runResult, effectiveTimeS);
  }, [runResult, effectiveTimeS]);

  const activeFloorSpec = useMemo(
    () => blueprint.floors.find((f) => f.floorId === activeFloorId) ?? blueprint.floors[0]!,
    [blueprint, activeFloorId],
  );

  const floorDoors = useMemo(
    () => getToggleableDoors(blueprint, activeFloorSpec.floorId),
    [blueprint, activeFloorSpec.floorId],
  );

  const isDoorOpen = useCallback(
    (doorId: string): boolean => {
      let open =
        blueprint.floors
          .flatMap((f) => f.doors)
          .find((d) => d.id === doorId)?.open ?? true;
      for (const e of edits) {
        if (e.kind === "setDoorOpen" && e.doorId === doorId) open = e.open;
      }
      return open;
    },
    [blueprint, edits],
  );

  const handleToggleDoor = useCallback(
    (doorId: string) => {
      const nextOpen = !isDoorOpen(doorId);
      const nextEdits: Edit[] = [
        ...edits.filter((e) => !(e.kind === "setDoorOpen" && e.doorId === doorId)),
        { kind: "setDoorOpen", doorId, open: nextOpen },
      ];
      const check = validateEditsForBlueprint(blueprint, nextEdits);
      if (!check.valid) {
        setErrorMessage(check.errors.join(" "));
        return;
      }
      setErrorMessage(null);
      setEdits(nextEdits);
      onEditsChange?.(nextEdits);
    },
    [blueprint, edits, isDoorOpen, onEditsChange],
  );

  const handleResetSimulation = useCallback(() => {
    setIsPlaying(false);
    setCurrentTimeS(0);
    setEdits(initialEdits);
    setErrorMessage(null);
    onEditsChange?.(initialEdits);
  }, [initialEdits, onEditsChange]);

  const selectedRoute = useMemo(() => {
    if (!runResult || !selectedRoomId) return null;
    return runResult.tracedRoutesByRoomId[selectedRoomId] ?? null;
  }, [runResult, selectedRoomId]);

  const activeFloorRouteWaypoints = useMemo(() => {
    if (!selectedRoute) return [];
    return selectedRoute.waypoints
      .filter((pt) => pt.floorId === activeFloorSpec.floorId)
      .map((pt) => ({ xM: pt.xM, yM: pt.yM }));
  }, [selectedRoute, activeFloorSpec.floorId]);

  // Draw active floor on HTML5 Canvas via Egress `drawFloor`
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !runResult || !playback) return;
    const planFloor = runResult.compiled.planInput.floors.find(
      (f) => f.id === activeFloorSpec.floorId,
    );
    if (!planFloor) return;

    const sized = canvasSizeFor(planFloor, 760, 440);
    canvas.width = sized.w;
    canvas.height = sized.h;

    const fireSite =
      fireConfig && fireConfig.floorId === activeFloorSpec.floorId
        ? (() => {
            const r = activeFloorSpec.rooms.find((rm) => rm.id === fireConfig.compartmentId);
            if (!r) return null;
            return {
              xM: fireConfig.xM ?? ((r.x0 + r.x1 + 1) / 2) * 0.25,
              yM: fireConfig.yM ?? ((r.y0 + r.y1 + 1) / 2) * 0.25,
              size: Math.min(1, Math.max(0.25, effectiveTimeS / Math.max(20, durationS * 0.5))),
            };
          })()
        : null;

    if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
      lastGeoRef.current = geometryFor(planFloor, canvas.width, canvas.height);
      return;
    }

    lastGeoRef.current = drawFloor(canvas, {
      floor: planFloor,
      doors: runResult.compiled.model.doors.filter((d) => d.floorId === activeFloorSpec.floorId),
      roomLabels: roomLabelsFor(runResult.compiled.model, activeFloorSpec.floorId),
      fillOf: (compId) => playback.smokeByRoomId[compId]?.fill,
      selectedRoomId,
      fireSite,
      agents: playback.agentsByFloor[activeFloorSpec.floorId] ?? [],
      routeWaypoints: activeFloorRouteWaypoints,
    });
  }, [
    runResult,
    playback,
    activeFloorSpec,
    selectedRoomId,
    fireConfig,
    effectiveTimeS,
    durationS,
    activeFloorRouteWaypoints,
  ]);

  const handleCanvasClick = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const geo = lastGeoRef.current;
    if (!canvas || !geo || !runResult?.compiled.planInput) return;
    const planFloor = runResult.compiled.planInput.floors.find(
      (f) => f.id === activeFloorSpec.floorId,
    );
    if (!planFloor) return;

    const rect = canvas.getBoundingClientRect();
    const sx = rect.width > 0 ? canvas.width / rect.width : 1;
    const sy = rect.height > 0 ? canvas.height / rect.height : 1;
    const c = cellIndexAt(planFloor, geo, (ev.clientX - rect.left) * sx, (ev.clientY - rect.top) * sy);
    if (c === null) return;

    const room = activeFloorSpec.rooms.find((r) => {
      const x = c % activeFloorSpec.widthCells;
      const y = Math.floor(c / activeFloorSpec.widthCells);
      return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
    });
    if (room) {
      setSelectedRoomId(room.id);
      onRoomSelect?.(room);
    }
  };

  const floorHazardMarkers = hazardMarkers.filter((h) => h.floorId === activeFloorSpec.floorId);
  const floorRoomOccupancies = roomOccupancies.filter((r) => r.floorId === activeFloorSpec.floorId);
  const floorExits = blueprint.floors
    .find((f) => f.floorId === activeFloorSpec.floorId)
    ?.doors.filter((d) => d.isExit) ?? [];

  return (
    <div
      className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs space-y-3 overflow-hidden"
      data-testid="egress-floor-canvas-root"
      data-university-id={blueprint.id}
    >
      {/* Top Bar: Institution / Building Identity + Playback Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 border border-blue-200">
            <Building2 className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900" data-testid="egress-building-heading">
              {blueprint.institutionName} · {blueprint.buildingName}
            </h3>
            <p className="text-xs text-slate-500">
              {blueprint.campusName} · Code {blueprint.buildingCode}
              {scenarioTitle ? ` · ${scenarioTitle}` : ""} ·{" "}
              {fireConfig ? "CFAST Two-Zone Fire + Crowd Mode" : "Ambient Crowd Egress Mode (No Fire)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {binding && onObjectInteract && (
            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs"
              data-testid="egress-view-mode-toggle"
            >
              <button
                type="button"
                onClick={() => setViewMode("3d")}
                data-testid="view-mode-3d-btn"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                  viewMode === "3d"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Box className="size-3.5" />
                3D Avatar Game
              </button>
              <button
                type="button"
                onClick={() => setViewMode("2d")}
                data-testid="view-mode-2d-btn"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                  viewMode === "2d"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <MapIcon className="size-3.5" />
                2D Blueprint
              </button>
            </div>
          )}

          {!controlledMode && (
            <>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                disabled={!runResult || isComputing}
                data-testid="egress-play-toggle"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {effectiveIsPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                {effectiveIsPlaying ? "Pause" : "Play Egress"}
              </button>

              <button
                type="button"
                onClick={handleResetSimulation}
                data-testid="egress-reset-btn"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="size-3.5" />
                Reset
              </button>
            </>
          )}

          <span
            className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700"
            data-testid="egress-time-display"
          >
            t = {effectiveTimeS.toFixed(1)}s / {durationS}s
          </span>
        </div>
      </div>

      {/* Time Scrubber (standalone mode only — parent owns single timeline in controlledMode) */}
      {!controlledMode && (
        <div className="flex items-center gap-3 text-xs">
          <label htmlFor="egress-time-scrubber" className="font-semibold text-slate-600 shrink-0">
            Timeline:
          </label>
          <input
            id="egress-time-scrubber"
            data-testid="egress-time-scrubber"
            type="range"
            min={0}
            max={durationS}
            step={0.5}
            value={effectiveTimeS}
            disabled={!runResult}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentTimeS(Number(e.target.value));
            }}
            className="w-full accent-blue-600"
          />
        </div>
      )}

      {/* Floor Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Building Floors">
          {blueprint.floors
            .slice()
            .sort((a, b) => a.floorNumber - b.floorNumber)
            .map((fl) => {
              const active = fl.floorId === activeFloorSpec.floorId;
              return (
                <button
                  key={fl.floorId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`egress-floor-tab-${fl.floorId}`}
                  onClick={() => setActiveFloorId(fl.floorId)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {fl.name}
                </button>
              );
            })}
        </div>

        {isComputing && (
          <span className="text-xs font-medium text-blue-600" data-testid="egress-computing-indicator">
            Computing Egress flow fields...
          </span>
        )}
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="egress-error-banner"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
        >
          <AlertTriangle className="size-4 shrink-0 mt-0.5 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPI Metrics Row */}
      {playback && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs" data-testid="egress-kpi-grid">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <p className="text-[11px] text-slate-500 font-medium">Total Occupants</p>
            <p className="text-base font-bold text-slate-900" data-testid="kpi-total">
              {playback.counts.total}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
            <p className="text-[11px] text-emerald-700 font-medium">Evacuated</p>
            <p className="text-base font-bold text-emerald-800" data-testid="kpi-out">
              {playback.counts.out}
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-2.5">
            <p className="text-[11px] text-blue-700 font-medium">Moving / Stair</p>
            <p className="text-base font-bold text-blue-800" data-testid="kpi-moving">
              {playback.counts.moving}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
            <p className="text-[11px] text-amber-700 font-medium">Queued / Waiting</p>
            <p className="text-base font-bold text-amber-800" data-testid="kpi-queued">
              {playback.counts.queued + playback.counts.waiting}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5">
            <p className="text-[11px] text-rose-700 font-medium">Trapped / Isolated</p>
            <p className="text-base font-bold text-rose-800" data-testid="kpi-trapped">
              {playback.counts.trapped}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            <p className="text-[11px] text-slate-500 font-medium">Clearance Time</p>
            <p className="text-base font-bold text-slate-900" data-testid="kpi-evac-time">
              {runResult?.crowdResult.summary?.evacuationTimeS != null
                ? `${runResult.crowdResult.summary.evacuationTimeS.toFixed(1)}s`
                : "Incomplete"}
            </p>
          </div>
        </div>
      )}

      {/* Main Split: 3D Game Controller / 2D Blueprint Left + Inspector / Controls Right */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Interactive Viewport (3D Avatar Game Mode OR 2D Floor Plan) */}
        <div className="lg:col-span-8 min-w-0 space-y-2.5">
          {viewMode === "3d" && binding && onObjectInteract ? (
            clientReady ? (
              <ThreeChunkErrorBoundary
                onFallbackTo2D={() => setViewMode("2d")}
                onRetry={() => setThreeRetryNonce((n) => n + 1)}
              >
                <Suspense fallback={<ThreeLoadingFallback onFallbackTo2D={() => setViewMode("2d")} />}>
                  <LazyEgress3DGameCanvas
                    key={`egress-3d-${threeRetryNonce}`}
                    blueprint={blueprint}
                    binding={binding}
                    edits={edits}
                    activeFloorId={activeFloorSpec.floorId}
                    onActiveFloorChange={(flId) => setActiveFloorId(flId)}
                    playback={playback}
                    {...(runResult?.tracedRoutesByRoomId
                      ? { tracedRoutesByRoomId: runResult.tracedRoutesByRoomId }
                      : {})}
                    {...(fireConfig ? { fireConfig } : {})}
                    interactionState={interactionState ?? {}}
                    {...(smokePpm !== undefined ? { smokePpm } : {})}
                    {...(pgaG !== undefined ? { pgaG } : {})}
                    {...(waterLevelCm !== undefined ? { waterLevelCm } : {})}
                    {...(windKmh !== undefined ? { windKmh } : {})}
                    {...(qualityTier ? { qualityTier } : {})}
                    isPlaying={effectiveIsPlaying}
                    onObjectInteract={onObjectInteract}
                    onRequestFallbackTo2D={() => setViewMode("2d")}
                  />
                </Suspense>
              </ThreeChunkErrorBoundary>
            ) : (
              <ThreeLoadingFallback onFallbackTo2D={() => setViewMode("2d")} />
            )
          ) : (
            <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 flex items-center justify-center min-h-[300px]">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                data-testid="egress-2d-canvas"
                className="max-w-full h-auto cursor-pointer rounded-lg"
              />
            </div>
          )}

          {/* Unified Scenario Hazard & Action Controls Docked Directly Under Interactive Stage */}
          {scenarioActionDeck && (
            <div
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 min-w-0 overflow-hidden"
              data-testid="unified-scenario-action-deck"
            >
              {scenarioActionDeck}
            </div>
          )}

          {/* Route Summary + Floor Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600 min-w-0">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              {[SHOW_WAITING, SHOW_MOVING, SHOW_QUEUED, SHOW_INCAPACITATED].map((code) => (
                <span key={code} className="inline-flex items-center gap-1">
                  <i
                    className="inline-block size-2.5 rounded-full"
                    style={{ background: AGENT_FILL[code] }}
                  />
                  {AGENT_LABEL[code]}
                </span>
              ))}
              {fireConfig && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <i
                      className="inline-block size-2.5 rounded-xs border border-slate-300"
                      style={{ background: SMOKE_ABOVE_HEAD }}
                    />
                    Smoke above 1.6m
                  </span>
                  {(["light", "dense", "untenable"] as SmokeBand[]).map((b) => (
                    <span key={b} className="inline-flex items-center gap-1">
                      <i
                        className="inline-block size-2.5 rounded-xs border border-slate-300"
                        style={{ background: SMOKE_FILL[b] }}
                      />
                      {SMOKE_LABEL[b]}
                    </span>
                  ))}
                </>
              )}
            </div>

            {selectedRoomId && (
              <div
                className="inline-flex items-center gap-1.5 font-semibold text-blue-700 break-all max-w-full"
                data-testid="egress-selected-route"
              >
                <RouteIcon className="size-3.5 shrink-0" />
                <span className="break-all">
                  {selectedRoute ? (
                    <>
                      Route from {selectedRoomId} -&gt; Exit {selectedRoute.targetExitId} (~
                      {selectedRoute.costSecondsApprox.toFixed(1)}s)
                    </>
                  ) : (
                    <span className="text-rose-600">No reachable exit route (Trapped)</span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Passage Toggles, Hazards, Rooms & Assembly Zones */}
        <div className="lg:col-span-4 min-w-0 space-y-3 text-xs">
          {/* Dynamic Passage Blockage Controls */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <DoorOpen className="size-3.5 text-blue-600" />
              Floor Passages &amp; Stair Doors ({activeFloorSpec.name})
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {floorDoors.map((door) => {
                const open = isDoorOpen(door.id);
                return (
                  <button
                    key={door.id}
                    type="button"
                    onClick={() => handleToggleDoor(door.id)}
                    data-testid={`egress-door-toggle-${door.id}`}
                    className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                      open
                        ? "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        : "border-amber-300 bg-amber-50 text-amber-900 font-semibold"
                    }`}
                  >
                    <span className="truncate pr-2">
                      {door.id} ({door.roomIdA} &lt;-&gt; {door.roomIdB})
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      {open ? (
                        <>
                          <DoorOpen className="size-3.5 text-emerald-600" /> Open
                        </>
                      ) : (
                        <>
                          <DoorClosed className="size-3.5 text-amber-700" /> Blocked
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Room Occupancy & Connectivity */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="size-3.5 text-indigo-600" />
              Floor Rooms &amp; Capacities
            </p>
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
              {floorRoomOccupancies.map((rm) => {
                const roomObj = activeFloorSpec.rooms.find((r) => r.id === rm.roomId);
                const selected = selectedRoomId === rm.roomId;
                const smokeInfo = playback?.smokeByRoomId[rm.roomId];
                return (
                  <button
                    key={rm.roomId}
                    type="button"
                    onClick={() => {
                      setSelectedRoomId(rm.roomId);
                      if (roomObj) onRoomSelect?.(roomObj);
                    }}
                    data-testid={`egress-room-item-${rm.roomId}`}
                    className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                      selected
                        ? "border-blue-400 bg-blue-50/70"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-slate-800 truncate">{rm.roomName}</p>
                      <p className="text-[10px] text-slate-500">
                        Cap {rm.capacity} · Init {rm.initialCount} · Now {rm.currentCount}
                        {fireConfig && smokeInfo && smokeInfo.band !== "clear"
                          ? ` · Smoke: ${smokeInfo.band}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        rm.reachable
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {rm.reachable ? "Reachable" : "Trapped"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Floor Exits, Hazards & Assembly Areas */}
          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <MapPin className="size-3.5 text-emerald-600" />
              Exits, Hazards &amp; Assembly Areas
            </p>
            {fireConfig && fireConfig.floorId === activeFloorSpec.floorId && (
              <div className="flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-red-800 font-medium">
                <Flame className="size-3.5 shrink-0 text-red-600" />
                Fire Origin: {fireConfig.compartmentId} ({fireConfig.peakKW ?? 450} kW{" "}
                {fireConfig.growth ?? "medium"})
              </div>
            )}
            {floorHazardMarkers.map((hm) => (
              <div
                key={hm.id}
                className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-amber-900 font-medium"
              >
                <ShieldAlert className="size-3.5 shrink-0 text-amber-600" />
                {hm.label}
              </div>
            ))}
            <div className="space-y-1 text-[11px] text-slate-600">
              {floorExits.length > 0 ? (
                floorExits.map((ex) => (
                  <p key={ex.id}>
                    Exit <b className="text-emerald-700">{ex.id}</b> ({ex.roomIdA} -&gt; Exterior
                    {ex.isAccessible ? ", Accessible" : ""})
                  </p>
                ))
              ) : (
                <p className="text-slate-500">
                  No direct exterior exits on this level — descend/ascend via stairwell shafts.
                </p>
              )}
              <div className="pt-1 border-t border-slate-100">
                <span className="font-semibold text-slate-700">Assembly Zones: </span>
                {blueprint.assemblyPoints.map((a) => a.name).join(" · ")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Attribution & Educational Simulation Disclaimer */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500"
        data-testid="egress-disclaimer-footer"
      >
        <span className="inline-flex items-center gap-1.5">
          <Info className="size-3.5 shrink-0 text-slate-400" />
          Educational emergency preparedness simulation only; not a certified fire-safety,
          smoke-dynamics, or evacuation-engineering system.
        </span>
        <span className="shrink-0 font-medium">
          Core powered by tsang326/egress (MIT, © 2026 Sang Vo)
        </span>
      </div>
    </div>
  );
};
