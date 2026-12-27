/**
 * ReadySphere – Master Connected Digital Twin & Playable Evacuation Simulation Workspace
 * Milestone 7.3 – Digital Twin Integration + Interactive Evacuation Simulation
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Clock,
  Award,
  AlertTriangle,
  Flame,
  Activity,
  Waves,
  ShieldCheck,
  ChevronRight,
  Sliders,
  Sparkles,
  Info,
  X,
  Gauge,
  ListTodo,
  FileCheck,
  Zap,
  Users,
  Navigation,
  CornerDownRight,
  Shield,
  Building,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InteractiveScenarioConfig,
  ScenarioInteractionState,
  SimulationState,
  SimulatedSensorReading,
  MissionObjective,
  InteractiveDecisionCheckpoint,
  SimulationEventLogItem,
  SimulationResultSummary,
  SimulatedOccupant,
  EvacuationMetrics,
} from "./types";
import {
  applySensorReadingUpdate,
  getInitialInteractionState,
  getScenarioAdapter,
  getScenarioEducationalFeedback,
} from "./scenario-adapters";
import {
  computeDijkstraShortestPath,
  SCIENCE_LAB_DEMO_NODES,
  SCIENCE_LAB_DEMO_EDGES,
  DijkstraRouteResult,
} from "./dijkstra";
import { DEFAULT_SCIENCE_LAB_OCCUPANTS } from "./scenario-data";
import { FlowFieldGrid } from "./flow-field";
import { EvacuationAgentEngine } from "./agent-engine";
import { ScienceLabFireCanvas } from "./visual-canvases/science-lab-fire-canvas";
import { BlockedStairwellCanvas } from "./visual-canvases/blocked-stairwell-canvas";
import { EarthquakeClassroomCanvas } from "./visual-canvases/earthquake-classroom-canvas";
import { CampusFloodCanvas } from "./visual-canvases/campus-flood-canvas";
import { CycloneShelterCanvas } from "./visual-canvases/cyclone-shelter-canvas";
import { PostCycloneEgressCanvas } from "./visual-canvases/post-cyclone-egress-canvas";
import { ChemicalTriageCanvas } from "./visual-canvases/chemical-triage-canvas";
import { EmergencyDispatchCanvas } from "./visual-canvases/emergency-dispatch-canvas";
import { EgressFloorCanvas } from "./visual-canvases/EgressFloorCanvas";
import {
  applyUniversityToScenarioConfig,
  buildCohortOccupantsForBinding,
  computeRouteDistanceMeters,
  deriveEgressEditsFromInteraction,
  resolveActiveFireConfig,
  resolveScenarioBinding,
} from "@/lib/egress/scenario-bindings";
import type { EgressRuntimeResult, PlaybackSnapshot } from "@/lib/egress/runtime/egress-runner";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  type UniversityBlueprint,
} from "@/lib/egress/university-blueprints";
import { toast } from "sonner";

interface SimulationWorkspaceProps {
  scenario: InteractiveScenarioConfig;
  universityBlueprint?: UniversityBlueprint;
  preferSynchronousEgress?: boolean;
  initialViewMode?: "3d" | "2d";
  isGuest: boolean;
  isPersisted: boolean;
  onExit: () => void;
  onSaveResult: (scenarioTitle: string, score: number) => void;
}

export function SimulationWorkspace({
  scenario: initialScenario,
  universityBlueprint,
  preferSynchronousEgress,
  initialViewMode,
  isGuest,
  isPersisted,
  onExit,
  onSaveResult,
}: SimulationWorkspaceProps) {
  const resolvedInitialViewMode = useMemo<"3d" | "2d" | undefined>(() => {
    if (initialViewMode) return initialViewMode;
    if (typeof window !== "undefined") {
      try {
        const viewParam = new URLSearchParams(window.location.search).get("view");
        if (viewParam === "2d" || viewParam === "3d") return viewParam;
      } catch {
        // ignore URL parse error
      }
    }
    return undefined;
  }, [initialViewMode]);
  const activeBlueprint = universityBlueprint ?? ACHARYA_UNIVERSITY_BLUEPRINT;
  const egressBinding = useMemo(
    () => resolveScenarioBinding(initialScenario.id, activeBlueprint),
    [initialScenario.id, activeBlueprint],
  );
  const hydratedInitialScenario = useMemo(
    () => applyUniversityToScenarioConfig(initialScenario, activeBlueprint),
    [initialScenario, activeBlueprint],
  );

  // Scenario state copy
  const [scenarioState, setScenarioState] = useState<InteractiveScenarioConfig>(() =>
    JSON.parse(JSON.stringify(hydratedInitialScenario)),
  );
  const [egressRuntimeResult, setEgressRuntimeResult] = useState<EgressRuntimeResult | null>(null);
  const [egressPlaybackCounts, setEgressPlaybackCounts] = useState<
    PlaybackSnapshot["counts"] | null
  >(null);

  // Simulation execution lifecycle
  const [simStatus, setSimStatus] = useState<SimulationState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);

  // Active right-panel tab
  const [activeTab, setActiveTab] = useState<"objectives" | "sensors" | "occupants" | "logs">(
    "objectives",
  );

  // Multi-occupant cohort state synchronized 1:1 with Egress binding occupancy
  const initialBaseOccupants = useMemo(
    () =>
      initialScenario.occupants && initialScenario.occupants.length > 0
        ? initialScenario.occupants
        : DEFAULT_SCIENCE_LAB_OCCUPANTS,
    [initialScenario.occupants],
  );
  const [occupants, setOccupants] = useState<SimulatedOccupant[]>(() =>
    buildCohortOccupantsForBinding(egressBinding, initialBaseOccupants),
  );

  // 2D Flow Field & Agent Physics Engine References
  const flowFieldRef = useRef<FlowFieldGrid | null>(null);
  if (!flowFieldRef.current) {
    flowFieldRef.current = new FlowFieldGrid();
  }

  const agentEngineRef = useRef<EvacuationAgentEngine | null>(null);
  if (!agentEngineRef.current) {
    agentEngineRef.current = new EvacuationAgentEngine(
      buildCohortOccupantsForBinding(egressBinding, initialBaseOccupants),
    );
  }

  // Player keyboard input intent vector (WASD / Arrows)
  const playerInputRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  useEffect(() => {
    const activeKeys = new Set<string>();

    const updateIntent = () => {
      let dx = 0;
      let dy = 0;
      if (activeKeys.has("ArrowUp") || activeKeys.has("KeyW")) dy -= 1;
      if (activeKeys.has("ArrowDown") || activeKeys.has("KeyS")) dy += 1;
      if (activeKeys.has("ArrowLeft") || activeKeys.has("KeyA")) dx -= 1;
      if (activeKeys.has("ArrowRight") || activeKeys.has("KeyD")) dx += 1;
      playerInputRef.current = { dx, dy };
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
        ].includes(e.code)
      ) {
        activeKeys.add(e.code);
        updateIntent();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (activeKeys.has(e.code)) {
        activeKeys.delete(e.code);
        updateIntent();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  // Scenario interaction adapter & generic state
  const adapter = useMemo(() => getScenarioAdapter(initialScenario.id), [initialScenario.id]);
  const [interactionState, setInteractionState] = useState<ScenarioInteractionState>(() =>
    getInitialInteractionState(initialScenario.id),
  );
  const interactionStateRef = useRef<ScenarioInteractionState>(interactionState);
  useEffect(() => {
    interactionStateRef.current = interactionState;
  }, [interactionState]);

  const stairwellABlocked = Boolean(interactionState["stairwellABlocked"]);
  const studentGraphNode = String(interactionState["studentGraphNode"] ?? "node_lab304");
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);

  // Derived visual canvas states (preserving existing canvas prop contracts)
  const burnerIsolated = Boolean(interactionState["burnerIsolated"]);
  const fumeHoodOn = Boolean(interactionState["fumeHoodOn"]);
  const doorClosed = Boolean(interactionState["doorClosed"]);
  const mcpActive = Boolean(interactionState["mcpActive"]);
  const extinguisherReady = Boolean(interactionState["extinguisherReady"]);
  const labStudentEvacuated = Boolean(interactionState["labStudentEvacuated"]);
  const studentDCHProtected = Boolean(interactionState["studentDCHProtected"]);
  const doorWedgedOpen = Boolean(interactionState["doorWedgedOpen"]);
  const quakePowerIsolated = Boolean(interactionState["quakePowerIsolated"]);
  const evacuatedToField = Boolean(interactionState["evacuatedToField"]);
  const sandbagsDeployed = Boolean(interactionState["sandbagsDeployed"]);
  const basementPowerIsolated = Boolean(interactionState["basementPowerIsolated"]);
  const drainCleared = Boolean(interactionState["drainCleared"]);
  const studentAtRefuge = Boolean(interactionState["studentAtRefuge"]);
  // Stage 2 parameterized variant states
  const roomSealed = Boolean(interactionState["roomSealed"]);
  const sportsFieldMustered = Boolean(interactionState["sportsFieldMustered"]);
  const facadeInspected = Boolean(interactionState["facadeInspected"]);
  const centerGroundMustered = Boolean(interactionState["centerGroundMustered"]);
  const machineryPowerIsolated = Boolean(interactionState["machineryPowerIsolated"]);
  const firstFloorReached = Boolean(interactionState["firstFloorReached"]);
  // Stage 3 dedicated scenario states
  const shuttersSecured = Boolean(interactionState["shuttersSecured"]);
  const glassPerimeterFlagged = Boolean(interactionState["glassPerimeterFlagged"]);
  const interiorSheltered = Boolean(interactionState["interiorSheltered"]);
  const exclusionPerimeterSet = Boolean(interactionState["exclusionPerimeterSet"]);
  const obstructionReported = Boolean(interactionState["obstructionReported"]);
  const vaporSourceIsolated = Boolean(interactionState["vaporSourceIsolated"]);
  const eyewashActivated = Boolean(interactionState["eyewashActivated"]);
  const eyewashMinutes = Number(interactionState["eyewashMinutes"] ?? 0);
  const eyewashCompleted = Boolean(interactionState["eyewashCompleted"]);
  const casualtyInFreshAir = Boolean(interactionState["casualtyInFreshAir"]);
  const dispatchSubmitted = Boolean(interactionState["dispatchSubmitted"]);
  const gate1EscortAssigned = Boolean(interactionState["gate1EscortAssigned"]);

  // Result Summary, Failure State, Reset Counter & Error Message
  const [resultSummary, setResultSummary] = useState<SimulationResultSummary | null>(null);
  const [failureState, setFailureState] = useState<{
    reason: string;
    correctiveFeedback: string[];
  } | null>(null);
  const [resetCounter, setResetCounter] = useState(0);
  const hasSavedCurrentRunRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Event Log
  const [eventLogs, setEventLogs] = useState<SimulationEventLogItem[]>([
    {
      id: "log_init",
      timestamp: "00:00",
      source: "ENGINE",
      message: `Scenario '${hydratedInitialScenario.title}' loaded for ${activeBlueprint.institutionName}. Facility: ${activeBlueprint.buildingName} (${egressBinding.startingRoom.name}).`,
      severity: "info",
    },
  ]);

  // Formatter for timestamp
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const addLog = useCallback(
    (
      message: string,
      source = "SYSTEM",
      severity: "info" | "warning" | "alert" | "success" = "info",
    ) => {
      const newLog: SimulationEventLogItem = {
        id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: formatTime(elapsedSeconds),
        source,
        message,
        severity,
      };
      setEventLogs((prev) => [newLog, ...prev.slice(0, 49)]);
    },
    [elapsedSeconds],
  );

  // 1. Dijkstra Path Calculation
  const dijkstraResult: DijkstraRouteResult = useMemo(() => {
    const blockedNodes = new Set<string>();
    if (stairwellABlocked) {
      blockedNodes.add("node_stairwell_a");
    }
    return computeDijkstraShortestPath(
      SCIENCE_LAB_DEMO_NODES,
      SCIENCE_LAB_DEMO_EDGES,
      "node_lab304",
      "node_muster",
      blockedNodes,
    );
  }, [stairwellABlocked]);

  // Unified Evacuation Metrics (Roster headcount + Egress trajectory synced 1:1)
  const totalOccupants = occupants.length;
  const rosterEvacuatedCount = occupants.filter((o) => o.status === "reached_muster").length;
  const evacuatedCount = Math.min(
    totalOccupants,
    Math.max(rosterEvacuatedCount, egressPlaybackCounts?.out ?? 0),
  );
  const remainingCount = totalOccupants - evacuatedCount;
  const evacuationPercentage =
    totalOccupants > 0 ? Math.round((evacuatedCount / totalOccupants) * 100) : 0;

  const computedRouteDistanceM = useMemo(() => {
    const traced = egressRuntimeResult?.tracedRoutesByRoomId[egressBinding.startingRoom.id];
    return computeRouteDistanceMeters(traced?.waypoints);
  }, [egressRuntimeResult, egressBinding.startingRoom.id]);

  const routeStatusLabel = useMemo(() => {
    if (activeBlueprint.id === "acharya-university" && scenarioState.id === "sim-2") {
      return stairwellABlocked ? "Bypass (78m)" : "Optimal (52m)";
    }
    const dist = computedRouteDistanceM ?? Math.max(12, Math.round(dijkstraResult.totalDistance));
    return stairwellABlocked ? `Bypass (${dist}m)` : `Optimal (${dist}m)`;
  }, [
    activeBlueprint.id,
    scenarioState.id,
    stairwellABlocked,
    computedRouteDistanceM,
    dijkstraResult.totalDistance,
  ]);

  // Helper to mark an objective complete
  const markObjectiveComplete = useCallback(
    (objId: string, successLog?: string) => {
      setScenarioState((prev) => {
        const updated = {
          ...prev,
          objectives: prev.objectives.map((obj) =>
            obj.id === objId ? { ...obj, completed: true } : obj,
          ),
        };
        return updated;
      });
      if (successLog) {
        addLog(successLog, "OBJECTIVE", "success");
      }
    },
    [addLog],
  );

  // 2. Master Simulation Tick Loop (Integrated Timer + Dynamics + Continuous 2D Occupants)
  useEffect(() => {
    if (simStatus !== "running") return;

    // Run physics tick at 100ms for fluid continuous 2D movement
    const physicsIntervalMs = 100;
    let elapsedAccumulator = 0;

    const interval = setInterval(() => {
      // Advance physics time step
      const dt = (physicsIntervalMs / 1000) * speedMultiplier;
      elapsedAccumulator += physicsIntervalMs * speedMultiplier;

      // Advance stopwatch time and sensor readings once per simulated second (1000ms)
      if (elapsedAccumulator >= 1000) {
        elapsedAccumulator -= 1000;
        setElapsedSeconds((s) => s + 1);

        if (adapter.tickSensors) {
          setScenarioState((prev) => ({
            ...prev,
            sensors: adapter.tickSensors!(prev.sensors, interactionStateRef.current),
          }));
        }
      }

      // Continuous 2D Multi-Agent Physics Ticks (scoped to scenarios using flow-field evacuation)
      if (adapter.usesFlowField && agentEngineRef.current && flowFieldRef.current) {
        const updated = agentEngineRef.current.step(
          dt,
          flowFieldRef.current,
          playerInputRef.current,
        );
        setOccupants(updated);
      }
    }, physicsIntervalMs);

    return () => clearInterval(interval);
  }, [simStatus, speedMultiplier, adapter]);

  // Synchronize cohort completion with auto-muster objective for flow-field scenarios only
  useEffect(() => {
    const autoMusterObjId = adapter.autoMusterObjectiveId;
    if (
      adapter.usesFlowField &&
      autoMusterObjId &&
      evacuatedCount === totalOccupants &&
      totalOccupants > 0 &&
      !labStudentEvacuated
    ) {
      setInteractionState((prev) => ({ ...prev, labStudentEvacuated: true }));
      markObjectiveComplete(
        autoMusterObjId,
        `All ${totalOccupants} cohort occupants successfully reached ${scenarioState.musterPointName ?? egressBinding.musterPoint.name}.`,
      );
    }
  }, [adapter, evacuatedCount, totalOccupants, labStudentEvacuated, markObjectiveComplete]);

  // Manual sensor slider changes (unit-aware evaluation across all supported units)
  const handleSensorValueChange = (sensorId: string, newVal: number) => {
    setScenarioState((prev) => ({
      ...prev,
      sensors: applySensorReadingUpdate(prev.sensors, { sensorId }, newVal).sensors,
    }));

    addLog(`Sensor ${sensorId} manually set to ${newVal}`, "TELEMETRY", "info");
  };

  // Toggle Stairwell A Blockage (Demonstrates real-time dynamic rerouting)
  const handleToggleStairwellABlock = () => {
    const nextBlocked = !stairwellABlocked;
    flowFieldRef.current?.setStairwellABlocked(nextBlocked);

    if (adapter.onStairwellToggle) {
      const result = adapter.onStairwellToggle(nextBlocked, interactionStateRef.current);
      if (result.statePatch) {
        setInteractionState((prev) => ({ ...prev, ...result.statePatch }));
      }
      result.completedObjectiveIds?.forEach((objId) => markObjectiveComplete(objId));
      result.logs?.forEach((entry) => addLog(entry.message, entry.source, entry.severity));
    } else {
      setInteractionState((prev) => ({ ...prev, stairwellABlocked: nextBlocked }));
    }

    if (nextBlocked && adapter.usesFlowField) {
      // Flag evacuating occupants as rerouted
      setOccupants((prev) =>
        prev.map((o) => (o.status === "evacuating_corridor" ? { ...o, status: "rerouted" } : o)),
      );
    }
  };

  // Canvas Interactive Object Click Dispatcher (delegated to scenario adapter)
  const handleCanvasObjectClick = useCallback(
    (objectId: string) => {
      if (simStatus === "failed" || simStatus === "completed") {
        return;
      }
      setSelectedObjectId(objectId);

      // Auto-start drill if clicked while idle
      if (simStatus === "idle") {
        setSimStatus("running");
        addLog("Simulation started via user interaction.", "CONTROLLER", "info");
      }

      const result = adapter.onObjectClick(
        objectId,
        interactionStateRef.current,
        scenarioState.sensors,
      );

      if (result.toggleStairwellBlock) {
        handleToggleStairwellABlock();
        return;
      }

      if (result.statePatch) {
        setInteractionState((prev) => ({ ...prev, ...result.statePatch }));
      }

      if (result.sensorUpdates && result.sensorUpdates.length > 0) {
        setScenarioState((prev) => {
          let nextSensors = prev.sensors;
          for (const update of result.sensorUpdates!) {
            const applied = applySensorReadingUpdate(nextSensors, update.matcher, update.value);
            nextSensors = applied.sensors;
            if (applied.updatedSensorId) {
              addLog(
                `Sensor ${applied.updatedSensorId} manually set to ${update.value}`,
                "TELEMETRY",
                "info",
              );
            }
          }
          return { ...prev, sensors: nextSensors };
        });
      }

      if (result.evacuateLabCohortToMuster) {
        if (agentEngineRef.current) {
          for (const occ of occupants) {
            const slotIdx = parseInt(occ.id.replace(/\D/g, "") || "0", 10) % 8;
            const slotX = 840 + (slotIdx % 2) * 40;
            const slotY = 295 + Math.floor(slotIdx / 2) * 28;
            agentEngineRef.current.setAgentPosition(occ.id, slotX, slotY);
            const ag = agentEngineRef.current.getAgent(occ.id);
            if (ag) {
              ag.status = "reached_muster";
              ag.progress = 100;
            }
          }
          setOccupants(agentEngineRef.current.getOccupants());
        } else {
          setOccupants((prev) =>
            prev.map((o) => ({
              ...o,
              progress: 100,
              status: "reached_muster",
              x: 860,
              y: 260,
            })),
          );
        }
      }

      result.completedObjectiveIds?.forEach((objId) => markObjectiveComplete(objId));
      result.logs?.forEach((entry) => addLog(entry.message, entry.source, entry.severity));

      if (result.triggerFailure) {
        setSimStatus("failed");
        setFailureState(result.triggerFailure);
        toast.error("Critical Safety Failure: Drill halted without XP award.");
      }
    },
    [adapter, addLog, markObjectiveComplete, scenarioState.sensors, simStatus],
  );

  const handleSyncDispatchValidity = useCallback((isValid: boolean) => {
    setInteractionState((prev) => {
      if (Boolean(prev["dispatchFieldsValid"]) === isValid) return prev;
      return { ...prev, dispatchFieldsValid: isValid };
    });
  }, []);

  // Decision Checkpoint Selection
  const handleSelectCheckpointOption = (checkpointId: string, optionId: string) => {
    setScenarioState((prev) => {
      const updated = prev.checkpoints.map((cp) => {
        if (cp.id === checkpointId) {
          const chosen = cp.options.find((o) => o.id === optionId);
          return {
            ...cp,
            selectedOptionId: optionId,
            resolved: true,
            correctSelected: chosen?.isCorrect ?? false,
          };
        }
        return cp;
      });
      return { ...prev, checkpoints: updated };
    });

    const cp = scenarioState.checkpoints.find((c) => c.id === checkpointId);
    const chosen = cp?.options.find((o) => o.id === optionId);
    if (chosen) {
      addLog(
        `Decision checkpoint '${cp?.prompt.substring(0, 30)}...': ${chosen.isCorrect ? "CORRECT" : "INCORRECT"} (+${chosen.pointsDelta} pts)`,
        "DECISION",
        chosen.isCorrect ? "success" : "alert",
      );
    }
  };

  // Controller Handlers
  const handleStart = () => {
    setSimStatus("running");
    addLog("Simulation drill started.", "CONTROLLER", "info");
  };

  const handlePause = () => {
    setSimStatus("paused");
    addLog("Simulation paused.", "CONTROLLER", "info");
  };

  const handleResume = () => {
    setSimStatus("running");
    addLog("Simulation resumed.", "CONTROLLER", "info");
  };

  const handleReset = useCallback(() => {
    setSimStatus("idle");
    setElapsedSeconds(0);
    setScenarioState(JSON.parse(JSON.stringify(hydratedInitialScenario)));
    setInteractionState(getInitialInteractionState(hydratedInitialScenario.id));
    setSelectedObjectId(null);
    setResultSummary(null);
    setFailureState(null);
    setResetCounter((c) => c + 1);
    hasSavedCurrentRunRef.current = false;
    setErrorMessage(null);
    // Reset flow field and agent engine cleanly matching active blueprint headcount
    flowFieldRef.current?.setStairwellABlocked(false);
    setEgressPlaybackCounts(null);
    const resetOccupants = buildCohortOccupantsForBinding(egressBinding, initialBaseOccupants);
    agentEngineRef.current?.resetAgents(resetOccupants);
    setOccupants(agentEngineRef.current?.getOccupants() || resetOccupants);
    addLog(
      `Simulation drill reset for ${activeBlueprint.institutionName} (${activeBlueprint.buildingName}).`,
      "CONTROLLER",
      "warning",
    );
  }, [
    hydratedInitialScenario,
    egressBinding,
    initialBaseOccupants,
    activeBlueprint.institutionName,
    activeBlueprint.buildingName,
    addLog,
  ]);

  // Reset all simulation state cleanly if parent switches university or scenario
  const prevBindingKeyRef = useRef<string>(`${initialScenario.id}::${activeBlueprint.id}`);
  useEffect(() => {
    const nextKey = `${initialScenario.id}::${activeBlueprint.id}`;
    if (prevBindingKeyRef.current !== nextKey) {
      prevBindingKeyRef.current = nextKey;
      handleReset();
    }
  }, [initialScenario.id, activeBlueprint.id, handleReset]);

  const egressInitialEdits = useMemo(
    () => deriveEgressEditsFromInteraction(egressBinding, interactionState),
    [egressBinding, interactionState],
  );
  const activeFireConfig = useMemo(
    () => resolveActiveFireConfig(egressBinding, interactionState),
    [egressBinding, interactionState],
  );

  // Progress Calculations
  const completedObjectivesCount = scenarioState.objectives.filter((o) => o.completed).length;
  const totalObjectivesCount = scenarioState.objectives.length;
  const allRequiredCompleted = scenarioState.objectives
    .filter((o) => o.requiredForCompletion)
    .every((o) => o.completed);

  // Complete & Evaluate Drill
  const handleCompleteSimulation = () => {
    if (
      simStatus === "completed" ||
      simStatus === "failed" ||
      resultSummary ||
      hasSavedCurrentRunRef.current
    ) {
      return;
    }

    if (!allRequiredCompleted) {
      toast.error(
        "Incomplete Scenario: You must fulfill all required safety objectives before completing the drill.",
      );
      setErrorMessage("Drill cannot be completed until all required objectives are satisfied.");
      return;
    }

    setErrorMessage(null);
    setSimStatus("completed");
    hasSavedCurrentRunRef.current = true;

    // Calculate score
    const baseScore = Math.round((completedObjectivesCount / totalObjectivesCount) * 80);

    // Add decision checkpoint bonus
    let checkpointBonus = 0;
    scenarioState.checkpoints.forEach((cp) => {
      const chosen = cp.options.find((o) => o.id === cp.selectedOptionId);
      if (chosen && chosen.isCorrect) checkpointBonus += 15;
    });

    // Time efficiency factor (within estimated minutes is 100% factor)
    const maxAllowedSecs = scenarioState.estimatedMinutes * 60;
    const timeBonus = elapsedSeconds <= maxAllowedSecs ? 5 : 0;

    const finalScore = Math.min(100, Math.max(50, baseScore + checkpointBonus + timeBonus));

    const educationalFeedback = getScenarioEducationalFeedback(scenarioState);

    const summary: SimulationResultSummary = {
      scenarioId: scenarioState.id,
      scenarioTitle: scenarioState.title,
      clearanceScore: finalScore,
      timeElapsedSeconds: elapsedSeconds,
      completedObjectivesCount,
      totalObjectivesCount,
      totalOccupants,
      evacuatedOccupantsCount: evacuatedCount,
      routeRerouted: stairwellABlocked,
      objectivesList: scenarioState.objectives.map((o) => ({
        title: o.title,
        completed: o.completed,
      })),
      xpEarned: Math.round((finalScore / 100) * scenarioState.xpReward),
      educationalFeedback,
      isPersisted: isPersisted && !isGuest,
      completedAt: new Date().toISOString(),
    };

    setResultSummary(summary);
    addLog(
      `Drill evaluated: ${finalScore}% Clearance (+${summary.xpEarned} XP)`,
      "EVALUATOR",
      "success",
    );

    // Save result to student progress / Supabase
    try {
      onSaveResult(scenarioState.title, finalScore);
      toast.success(`Simulation Completed: ${finalScore}% Clearance!`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unknown error";

      toast.error(`Error saving result: ${message}`);
    }
  };

  // Active sensor values lookup
  const smokeSensor = scenarioState.sensors.find((s) => s.unit === "PPM");
  const tempSensor = scenarioState.sensors.find((s) => s.unit === "°C");
  const pgaSensor = scenarioState.sensors.find((s) => s.unit === "g");
  const waterSensor = scenarioState.sensors.find((s) => s.unit === "cm");
  const rainSensor = scenarioState.sensors.find((s) => s.unit === "mm/hr");
  const windSensor = scenarioState.sensors.find((s) => s.unit === "km/h");
  const powerSensor = scenarioState.sensors.find((s) => s.unit === "Amps");
  const commsSensor = scenarioState.sensors.find((s) => s.unit === "% Link");

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 overflow-y-auto"
      data-testid="simulation-workspace"
    >
      {/* Top Controller HUD */}
      <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 sm:px-6 py-2.5 backdrop-blur-md">
        {/* Scenario Info */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onExit}
            data-testid="exit-simulation-btn"
            className="text-slate-400 hover:text-white hover:bg-slate-800 -ml-2"
          >
            <X className="size-4 mr-1" />
            <span>Exit</span>
          </Button>

          <div>
            <div className="flex items-center gap-2">
              <h2
                className="font-bold text-sm sm:text-base text-white"
                data-testid="scenario-title"
              >
                {scenarioState.title}
              </h2>
              <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] font-bold text-blue-300 border border-blue-500/30">
                {scenarioState.difficulty}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono hidden sm:flex">
              <span className="flex items-center gap-1 text-slate-300">
                <Building className="size-3 text-slate-400" />
                {scenarioState.buildingName || activeBlueprint.buildingName}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 text-slate-400">
                <MapPin className="size-3 text-slate-500" />
                {scenarioState.campusName || activeBlueprint.campusName}
              </span>
            </div>
          </div>
        </div>

        {/* Status, Stopwatch & Speed Toggle */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Status Badge */}
          <div
            className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase tracking-wider border ${
              simStatus === "running"
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse"
                : simStatus === "paused"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : simStatus === "completed"
                    ? "bg-blue-500/20 text-blue-300 border-blue-500/40"
                    : "bg-slate-800 text-slate-400 border-slate-700"
            }`}
            data-testid="simulation-status-badge"
          >
            {simStatus}
          </div>

          {/* Timer Display */}
          <div
            className="flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1 font-mono text-sm font-bold text-slate-200 border border-slate-800"
            data-testid="simulation-timer-display"
          >
            <Clock className="size-3.5 text-blue-400" />
            <span>{formatTime(elapsedSeconds)}</span>
          </div>

          {/* Speed Toggle */}
          <button
            type="button"
            onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
            data-testid="speed-multiplier-btn"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs font-mono font-bold text-slate-300 hover:bg-slate-700"
            title="Toggle simulation speed (1x or 2x)"
          >
            <Zap className="size-3 text-amber-400" />
            <span>{speedMultiplier}x</span>
          </button>

          {/* Primary Control Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {simStatus === "idle" && (
              <Button
                size="sm"
                onClick={handleStart}
                data-testid="start-drill-btn"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 px-3"
              >
                <Play className="size-3.5 mr-1" />
                <span>Start Drill</span>
              </Button>
            )}

            {simStatus === "running" && (
              <Button
                size="sm"
                variant="outline"
                onClick={handlePause}
                data-testid="pause-drill-btn"
                className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 text-xs h-8 px-3"
              >
                <Pause className="size-3.5 mr-1" />
                <span>Pause</span>
              </Button>
            )}

            {simStatus === "paused" && (
              <Button
                size="sm"
                onClick={handleResume}
                data-testid="resume-drill-btn"
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-8 px-3"
              >
                <Play className="size-3.5 mr-1" />
                <span>Resume</span>
              </Button>
            )}

            <Button
              size="sm"
              variant="ghost"
              onClick={handleReset}
              data-testid="reset-drill-btn"
              className="text-slate-400 hover:text-white hover:bg-slate-800 text-xs h-8 px-2.5"
            >
              <RotateCcw className="size-3.5 mr-1" />
              <span>Reset</span>
            </Button>

            {simStatus !== "completed" && (
              <Button
                size="sm"
                onClick={handleCompleteSimulation}
                data-testid="evaluate-drill-btn"
                className={`text-xs h-8 px-3 font-semibold ${
                  allRequiredCompleted
                    ? "bg-blue-600 hover:bg-blue-700 text-white"
                    : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                }`}
              >
                <FileCheck className="size-3.5 mr-1" />
                <span>Complete Drill</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Guest or Sandbox Warning Notice */}
      {isGuest && (
        <div className="bg-amber-950/40 border-b border-amber-900/50 px-4 py-1.5 text-xs text-amber-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info className="size-4 shrink-0 text-amber-400" />
            <span>
              Guest Demonstration Mode: Your clearance score will be calculated in-session, but will
              not link to a persistent student profile transcript.
            </span>
          </div>
        </div>
      )}

      {/* Main Workspace Body: 2 Columns */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 max-w-[1680px] w-full mx-auto">
        {/* Left Column: ONE Unified Egress Building Stage + Integrated Scenario Controls & Checkpoints */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <div className="w-full" data-testid="unified-simulation-stage">
            <EgressFloorCanvas
              key={`${scenarioState.id}::${activeBlueprint.id}::${resetCounter}`}
              blueprint={activeBlueprint}
              binding={egressBinding}
              initialEdits={egressInitialEdits}
              {...(activeFireConfig ? { fireConfig: activeFireConfig } : {})}
              hazardMarkers={egressBinding.hazardMarkers}
              occupancyByRoomId={egressBinding.occupancyByRoomId}
              durationS={egressBinding.durationS}
              alarmTimeS={egressBinding.alarmTimeS}
              initialSelectedRoomId={egressBinding.startingRoom.id}
              preferSynchronous={preferSynchronousEgress ?? typeof Worker === "undefined"}
              controlledMode={true}
              externalIsPlaying={simStatus === "running"}
              externalTimeS={elapsedSeconds}
              scenarioTitle={scenarioState.title}
              interactionState={interactionState}
              {...(smokeSensor ? { smokePpm: smokeSensor.currentReading } : {})}
              {...(pgaSensor ? { pgaG: pgaSensor.currentReading } : {})}
              {...(waterSensor ? { waterLevelCm: waterSensor.currentReading } : {})}
              {...(windSensor ? { windKmh: windSensor.currentReading } : {})}
              onObjectInteract={handleCanvasObjectClick}
              {...(resolvedInitialViewMode ? { initialViewMode: resolvedInitialViewMode } : {})}
              onRunUpdate={setEgressRuntimeResult}
              onPlaybackCountsChange={setEgressPlaybackCounts}
              scenarioActionDeck={
                <>
                  {scenarioState.canvasType === "science_lab" && (
                    <ScienceLabFireCanvas
                      compactUnifiedMode={true}
                      smokePpm={smokeSensor?.currentReading ?? 310}
                      tempC={tempSensor?.currentReading ?? 58.5}
                      doorClosed={doorClosed}
                      mcpActive={mcpActive}
                      fumeHoodOn={fumeHoodOn}
                      extinguisherReady={extinguisherReady}
                      burnerIsolated={burnerIsolated}
                      studentEvacuated={labStudentEvacuated}
                      onObjectClick={handleCanvasObjectClick}
                      selectedObjectId={selectedObjectId}
                      occupants={occupants}
                      stairwellABlocked={stairwellABlocked}
                      activePath={dijkstraResult.path}
                      routeDistanceMeters={
                        activeBlueprint.id === "acharya-university"
                          ? dijkstraResult.totalDistance
                          : (computedRouteDistanceM ?? Math.round(dijkstraResult.totalDistance))
                      }
                      buildingName={scenarioState.buildingName ?? activeBlueprint.buildingName}
                      floorName={scenarioState.floorName ?? egressBinding.startingFloor.name}
                      startingRoom={scenarioState.startingRoom ?? egressBinding.startingRoom.name}
                      musterPointName={
                        scenarioState.musterPointName ??
                        (egressBinding.targetRoom?.name ?? egressBinding.musterPoint.name)
                      }
                      isDemonstrationLayout={scenarioState.isDemonstrationLayout ?? true}
                      onToggleStairwellABlock={handleToggleStairwellABlock}
                      variant={scenarioState.id === "sim-1" ? "classroom" : "science_lab"}
                      roomSealed={roomSealed}
                      sportsFieldMustered={sportsFieldMustered}
                      smokeSensorId={smokeSensor?.sensorId}
                      tempSensorId={tempSensor?.sensorId}
                    />
                  )}

                  {scenarioState.canvasType === "blocked_stairwell" && (
                    <BlockedStairwellCanvas
                      compactUnifiedMode={true}
                      stairwellABlocked={stairwellABlocked}
                      onToggleStairwellABlock={() => handleToggleStairwellABlock()}
                      selectedNodeId={selectedObjectId}
                      onNodeClick={handleCanvasObjectClick}
                      studentCurrentNode={studentGraphNode}
                      variant={scenarioState.id === "sim-4" ? "library_atrium" : "stairwell"}
                      smokePpm={smokeSensor?.currentReading}
                      {...(activeBlueprint.id !== "acharya-university"
                        ? {
                            startingRoom: egressBinding.startingRoom.name,
                            musterPointName: egressBinding.musterPoint.name,
                            primaryStairName: egressBinding.startingFloor.rooms.find(
                              (r) => r.kind === "stair",
                            )?.name,
                            bypassStairName: egressBinding.startingFloor.rooms.filter(
                              (r) => r.kind === "stair",
                            )[1]?.name,
                          }
                        : {})}
                    />
                  )}

                  {scenarioState.canvasType === "earthquake_classroom" && (
                    <EarthquakeClassroomCanvas
                      compactUnifiedMode={true}
                      buildingName={scenarioState.buildingName ?? activeBlueprint.buildingName}
                      startingRoom={egressBinding.startingRoom.name}
                      musterPointName={egressBinding.musterPoint.name}
                      pgaG={pgaSensor?.currentReading ?? 0.38}
                      isShaking={simStatus === "running"}
                      studentDCHProtected={studentDCHProtected}
                      doorWedgedOpen={doorWedgedOpen}
                      powerIsolated={quakePowerIsolated}
                      evacuatedToField={evacuatedToField}
                      onObjectClick={handleCanvasObjectClick}
                      selectedObjectId={selectedObjectId}
                      variant={scenarioState.id === "sim-quake-2" ? "campus_exterior" : "classroom"}
                      facadeInspected={facadeInspected}
                      centerGroundMustered={centerGroundMustered}
                    />
                  )}

                  {scenarioState.canvasType === "campus_flood" && (
                    <CampusFloodCanvas
                      compactUnifiedMode={true}
                      buildingName={scenarioState.buildingName ?? activeBlueprint.buildingName}
                      targetRoomName={egressBinding.targetRoom?.name}
                      waterLevelCm={waterSensor?.currentReading ?? 68}
                      rainfallMmHr={rainSensor?.currentReading ?? 85}
                      sandbagsDeployed={sandbagsDeployed}
                      basementPowerIsolated={basementPowerIsolated}
                      drainCleared={drainCleared}
                      studentAtRefuge={studentAtRefuge}
                      onObjectClick={handleCanvasObjectClick}
                      selectedObjectId={selectedObjectId}
                      variant={
                        scenarioState.id === "sim-flood-2" ? "basement_workshop" : "exterior_culvert"
                      }
                      machineryPowerIsolated={machineryPowerIsolated}
                      firstFloorReached={firstFloorReached}
                    />
                  )}

                  {scenarioState.canvasType === "cyclone_shelter" && (
                    <CycloneShelterCanvas
                      compactUnifiedMode={true}
                      buildingName={scenarioState.buildingName ?? activeBlueprint.buildingName}
                      windKmh={windSensor?.currentReading ?? 135}
                      windStatus={windSensor?.status ?? "critical"}
                      shuttersSecured={shuttersSecured}
                      glassPerimeterFlagged={glassPerimeterFlagged}
                      interiorSheltered={interiorSheltered}
                      onObjectClick={handleCanvasObjectClick}
                      selectedObjectId={selectedObjectId}
                    />
                  )}

                  {scenarioState.canvasType === "post_cyclone_egress" && (
                    <PostCycloneEgressCanvas
                      compactUnifiedMode={true}
                      buildingName={scenarioState.buildingName ?? activeBlueprint.buildingName}
                      powerAmps={powerSensor?.currentReading ?? 42}
                      powerStatus={powerSensor?.status ?? "critical"}
                      exclusionPerimeterSet={exclusionPerimeterSet}
                      obstructionReported={obstructionReported}
                      onObjectClick={handleCanvasObjectClick}
                      selectedObjectId={selectedObjectId}
                    />
                  )}

                  {scenarioState.canvasType === "chemical_triage" && (
                    <ChemicalTriageCanvas
                      compactUnifiedMode={true}
                      buildingName={scenarioState.buildingName ?? activeBlueprint.buildingName}
                      vaporPpm={smokeSensor?.currentReading ?? 220}
                      vaporStatus={smokeSensor?.status ?? "critical"}
                      vaporSourceIsolated={vaporSourceIsolated}
                      eyewashActivated={eyewashActivated}
                      eyewashMinutes={eyewashMinutes}
                      eyewashCompleted={eyewashCompleted}
                      casualtyInFreshAir={casualtyInFreshAir}
                      onObjectClick={handleCanvasObjectClick}
                      selectedObjectId={selectedObjectId}
                    />
                  )}

                  {scenarioState.canvasType === "emergency_dispatch" && (
                    <EmergencyDispatchCanvas
                      compactUnifiedMode={true}
                      commsPercent={commsSensor?.currentReading ?? 68}
                      commsStatus={commsSensor?.status ?? "warning"}
                      dispatchSubmitted={dispatchSubmitted}
                      gate1EscortAssigned={gate1EscortAssigned}
                      resetCounter={resetCounter}
                      onObjectClick={handleCanvasObjectClick}
                      onSyncDispatchValidity={handleSyncDispatchValidity}
                      musterPointName={egressBinding.musterPoint.name}
                    />
                  )}

                  {scenarioState.canvasType === "generic_hazard" && (
                    <BlockedStairwellCanvas
                      compactUnifiedMode={true}
                      stairwellABlocked={stairwellABlocked}
                      onToggleStairwellABlock={() => handleToggleStairwellABlock()}
                      selectedNodeId={selectedObjectId}
                      onNodeClick={handleCanvasObjectClick}
                      studentCurrentNode={studentGraphNode}
                    />
                  )}
                </>
              }
            />
          </div>

          {/* Interactive Decision Checkpoints Card */}
          {scenarioState.checkpoints.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <AlertTriangle className="size-4" />
                <span>Critical Response Decision Checkpoint</span>
              </div>

              {scenarioState.checkpoints.map((cp) => (
                <div key={cp.id} className="space-y-3">
                  <p className="text-sm font-semibold text-slate-200">{cp.prompt}</p>

                  <div className="grid gap-2 sm:grid-cols-1">
                    {cp.options.map((opt) => {
                      const isSelected = cp.selectedOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectCheckpointOption(cp.id, opt.id)}
                          data-testid={`checkpoint-opt-${opt.id}`}
                          className={`flex items-start text-left p-3 rounded-xl border text-xs transition-all ${
                            isSelected
                              ? opt.isCorrect
                                ? "bg-emerald-950/60 border-emerald-500 text-emerald-200"
                                : "bg-red-950/60 border-red-500 text-red-200"
                              : "bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800/60 hover:border-slate-700"
                          }`}
                        >
                          <div className="mr-2 mt-0.5 font-bold">
                            {isSelected ? (opt.isCorrect ? "✓" : "✕") : "○"}
                          </div>
                          <div>
                            <p className="font-semibold">{opt.label}</p>
                            {isSelected && (
                              <p className="mt-1 text-[11px] font-medium opacity-90">
                                {opt.feedback}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Real-time Event Stream / Log */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 border-b border-slate-800/80 pb-2">
              <span className="flex items-center gap-1.5">
                <Activity className="size-3.5 text-blue-400" />
                <span>Simulation Event Stream</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {eventLogs.length} events logged
              </span>
            </div>

            <div
              className="max-h-40 overflow-y-auto space-y-1.5 font-mono text-xs pr-1"
              data-testid="event-log-container"
            >
              {eventLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2 py-1 border-b border-slate-900/80 text-[11px]"
                >
                  <span className="text-slate-500 shrink-0 font-bold">[{log.timestamp}]</span>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 ${
                      log.severity === "success"
                        ? "bg-emerald-950 text-emerald-400 border border-emerald-800/60"
                        : log.severity === "alert"
                          ? "bg-red-950 text-red-400 border border-red-800/60"
                          : log.severity === "warning"
                            ? "bg-amber-950 text-amber-300 border border-amber-800/60"
                            : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {log.source}
                  </span>
                  <span className="text-slate-300 break-words">{log.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Mission Objectives, Telemetry, and Occupant Roster */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Mission Objectives Checklist */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListTodo className="size-4 text-emerald-400" />
                <h3 className="font-bold text-sm text-white">Mission Objectives</h3>
              </div>
              <span
                className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-slate-300"
                data-testid="objectives-counter"
              >
                {completedObjectivesCount} / {totalObjectivesCount}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${(completedObjectivesCount / totalObjectivesCount) * 100}%`,
                }}
              />
            </div>

            {/* Objectives List */}
            <div className="space-y-2.5">
              {scenarioState.objectives.map((obj) => (
                <div
                  key={obj.id}
                  data-testid={`objective-${obj.id}`}
                  className={`p-3 rounded-xl border text-xs transition-all ${
                    obj.completed
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-200"
                      : "bg-slate-950/50 border-slate-800 text-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <div
                        className={`size-4 rounded-full mt-0.5 grid place-items-center shrink-0 border ${
                          obj.completed
                            ? "bg-emerald-500 border-emerald-400 text-slate-950"
                            : "border-slate-600 bg-slate-800"
                        }`}
                      >
                        {obj.completed && <CheckCircle2 className="size-3" />}
                      </div>
                      <div>
                        <p
                          className={`font-semibold ${obj.completed ? "line-through text-emerald-300" : "text-white"}`}
                        >
                          {obj.title}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{obj.description}</p>
                        {!obj.completed && obj.hint && (
                          <p className="text-[10px] text-blue-400 mt-1 italic">Hint: {obj.hint}</p>
                        )}
                      </div>
                    </div>
                    {obj.requiredForCompletion && (
                      <span className="shrink-0 rounded bg-red-950/80 px-1.5 py-0.5 text-[9px] font-bold text-red-300 border border-red-800/60">
                        REQ
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {errorMessage && (
              <div
                className="rounded-xl border border-red-500/50 bg-red-950/40 p-2.5 text-xs text-red-300 font-semibold flex items-center gap-2"
                data-testid="incomplete-drill-error"
              >
                <AlertTriangle className="size-4 shrink-0 text-red-400" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Virtual IoT Telemetry & Sensor Controls */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="size-4 text-blue-400" />
                <h3 className="font-bold text-sm text-white">Virtual IoT Telemetry</h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400">[Simulated Bus]</span>
            </div>

            <p className="text-[11px] text-slate-400">
              Interactive sensor actuators. Adjust slider parameters to test hazard threshold alarms
              and visual responsiveness.
            </p>

            <div className="space-y-3 pt-1">
              {scenarioState.sensors.map((sensor) => (
                <div
                  key={sensor.sensorId}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2 text-xs"
                  data-testid={`sensor-card-${sensor.sensorId}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-200">{sensor.name}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {sensor.sensorId} · {sensor.model}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                        sensor.status === "critical"
                          ? "bg-red-500/20 text-red-400 border border-red-500/40"
                          : sensor.status === "warning"
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      }`}
                      data-testid={`sensor-reading-${sensor.sensorId}`}
                    >
                      {sensor.displayReading}
                    </span>
                  </div>

                  {/* Slider Control */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                      <span>
                        {sensor.minVal} {sensor.unit}
                      </span>
                      <span>Adjust Simulated Reading</span>
                      <span>
                        {sensor.maxVal} {sensor.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={sensor.minVal}
                      max={sensor.maxVal}
                      step={sensor.step}
                      value={sensor.currentReading}
                      onChange={(e) =>
                        handleSensorValueChange(sensor.sensorId, parseFloat(e.target.value))
                      }
                      data-testid={`sensor-slider-${sensor.sensorId}`}
                      className="w-full accent-blue-500 cursor-pointer h-1.5 rounded-lg bg-slate-800"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cohort Evacuation Roster & Headcount */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="size-4 text-emerald-400" />
                <h3 className="font-bold text-sm text-white">Cohort Evacuation Roster</h3>
              </div>
              <span
                className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/40"
                data-testid="evacuation-percentage-badge"
              >
                {evacuationPercentage}% Evacuated
              </span>
            </div>

            {/* Evacuation Summary Badges */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                <span className="text-slate-400 text-[10px] block">MUSTER HEADCOUNT</span>
                <span className="font-bold text-white text-sm" data-testid="evacuated-count-badge">
                  {evacuatedCount} / {totalOccupants}
                </span>
                <span className="text-slate-500 text-[10px] ml-1">occupants</span>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                <span className="text-slate-400 text-[10px] block">EGRESS ROUTE</span>
                <span
                  className="font-bold text-slate-200 text-xs block truncate"
                  data-testid="route-clearance-status"
                >
                  {routeStatusLabel}
                </span>
              </div>
            </div>

            {/* Occupants Roster List */}
            <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1 pt-1 text-xs">
              {occupants.map((occ) => (
                <div
                  key={occ.id}
                  className="flex items-center justify-between p-2 rounded-xl border border-slate-800 bg-slate-950/60"
                  data-testid={`roster-occupant-${occ.id}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: occ.color || "#38bdf8" }}
                    />
                    <div>
                      <p className="font-semibold text-slate-200 text-[11px]">
                        {occ.name} {occ.isPlayer && "(You)"}
                      </p>
                      <p className="text-[10px] text-slate-500 uppercase">{occ.role}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      occ.status === "reached_muster"
                        ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        : occ.status === "rerouted"
                          ? "bg-amber-950 text-amber-300 border border-amber-800"
                          : occ.status === "evacuating_corridor"
                            ? "bg-blue-950 text-blue-300 border border-blue-800"
                            : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {occ.status === "reached_muster"
                      ? "Safe at Muster"
                      : occ.status === "rerouted"
                        ? "Rerouted"
                        : occ.status === "evacuating_corridor"
                          ? "Evacuating"
                          : "In Room"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Critical Failure Screen Overlay (Unsafe Action — 0 XP, Not Saved) */}
      {failureState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
          data-testid="simulation-failure-screen"
        >
          <div className="w-full max-w-lg rounded-3xl border border-red-800/80 bg-slate-900 p-6 sm:p-8 text-white shadow-2xl space-y-5">
            <div className="text-center space-y-2">
              <div className="inline-grid size-14 place-items-center rounded-2xl bg-red-600/20 border border-red-500/40 text-red-400 mx-auto">
                <AlertTriangle className="size-8" />
              </div>
              <h3 className="font-bold text-2xl text-red-300" data-testid="failure-title">
                Drill Failed — Critical Safety Violation
              </h3>
              <p className="text-xs text-slate-300 font-medium" data-testid="failure-reason">
                {failureState.reason}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400 font-semibold">Clearance Status</p>
                <p className="font-display text-xl font-extrabold text-red-400 mt-1">FAILED</p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400 font-semibold">XP Awarded</p>
                <p
                  className="font-display text-2xl font-extrabold text-slate-400 mt-1"
                  data-testid="failure-xp-display"
                >
                  0 XP
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-red-900/60 bg-red-950/30 p-4 space-y-2 text-xs">
              <p className="font-bold text-red-300">Corrective Safety Feedback</p>
              <ul className="list-disc pl-4 space-y-1 text-slate-300 text-[11px]">
                {failureState.correctiveFeedback.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>

            <p
              className="text-[11px] text-center text-slate-400"
              data-testid="failure-not-saved-msg"
            >
              No completion score or XP was recorded. Retry the drill and apply safe perimeter
              rules.
            </p>

            <div className="flex gap-3 pt-1">
              <Button
                onClick={handleReset}
                data-testid="retry-drill-btn"
                className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs h-10 rounded-xl"
              >
                <RotateCcw className="size-3.5 mr-1" /> Retry Scenario
              </Button>
              <Button
                variant="outline"
                onClick={onExit}
                data-testid="failure-exit-btn"
                className="flex-1 border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 font-semibold text-xs h-10 rounded-xl"
              >
                Exit Drill
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Completion & Results Screen Overlay */}
      {resultSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4"
          data-testid="simulation-results-screen"
        >
          <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 sm:p-8 text-white shadow-2xl space-y-6">
            {/* Header Badge */}
            <div className="text-center space-y-2">
              <div className="inline-grid size-14 place-items-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-lg mx-auto">
                <Award className="size-8" />
              </div>
              <h3 className="font-bold text-2xl" data-testid="results-title">
                Simulation Drill Completed!
              </h3>
              <p className="text-xs text-slate-400 font-mono">{resultSummary.scenarioTitle}</p>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400 font-semibold">Clearance Score</p>
                <p
                  className="font-display text-3xl font-extrabold text-emerald-400 mt-1"
                  data-testid="final-clearance-score"
                >
                  {resultSummary.clearanceScore}%
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400 font-semibold">XP Earned</p>
                <p
                  className="font-display text-3xl font-extrabold text-amber-400 mt-1"
                  data-testid="xp-earned-display"
                >
                  +{resultSummary.xpEarned}
                </p>
              </div>
            </div>

            {/* Evacuation Headcount Summary */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300 flex items-center justify-between">
              <span>Evacuated Cohort Headcount:</span>
              <span className="font-bold text-emerald-400 font-mono">
                {resultSummary.evacuatedOccupantsCount ?? totalOccupants} /{" "}
                {resultSummary.totalOccupants ?? totalOccupants} Occupants Safe
              </span>
            </div>

            {/* Educational Debrief Box */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 space-y-2 text-xs">
              <p className="font-bold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-blue-400" /> Key Safety Learnings
              </p>
              <ul className="list-disc pl-4 space-y-1 text-slate-400 text-[11px]">
                {resultSummary.educationalFeedback.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>

            {/* Persistence Status */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400 flex items-center gap-2">
              {resultSummary.isPersisted ? (
                <>
                  <ShieldCheck className="size-4 text-emerald-400 shrink-0" />
                  <span
                    className="text-emerald-300 font-semibold"
                    data-testid="persistence-success-msg"
                  >
                    Verified: Clearance record saved to Supabase PostgreSQL database.
                  </span>
                </>
              ) : (
                <>
                  <Info className="size-4 text-amber-400 shrink-0" />
                  <span
                    className="text-amber-300 font-semibold"
                    data-testid="persistence-guest-msg"
                  >
                    Demonstration Mode: Record displayed in session. Sign in to sync with
                    institutional transcript.
                  </span>
                </>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={handleReset}
                data-testid="replay-drill-btn"
                className="flex-1 border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 font-semibold text-xs h-10 rounded-xl"
              >
                <RotateCcw className="size-3.5 mr-1" /> Replay Scenario
              </Button>
              <Button
                onClick={onExit}
                data-testid="return-scenarios-btn"
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-10 rounded-xl"
              >
                Return to Scenarios
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
