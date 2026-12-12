/**
 * ReadySphere – Interactive IoT Simulation & Digital Twin Engine Types
 * Milestone 7.3 – Digital Twin Integration + Interactive Evacuation Simulation
 */

export type SimulationState = "idle" | "running" | "paused" | "completed" | "failed";

export type DisasterSubsystem = "fire" | "earthquake" | "flood" | "cyclone" | "general";

export interface SensorThresholds {
  warning: number;
  critical: number;
  /** When true, lower values are worse (e.g. % Link signal strength). */
  invert?: boolean;
}

export type ScenarioInteractionState = Record<string, boolean | string | number>;

export interface SimulatedSensorReading {
  sensorId: string;
  name: string;
  type: string;
  model: string;
  currentReading: number;
  unit: string;
  displayReading: string;
  status: "nominal" | "warning" | "critical";
  connectionStatus: "simulated_connected" | "simulated_degraded";
  minVal: number;
  maxVal: number;
  step: number;
  description: string;
  history: number[];
  thresholds?: SensorThresholds;
}

export interface MissionObjective {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  requiredForCompletion: boolean;
  hint?: string;
}

export interface InteractiveDecisionCheckpoint {
  id: string;
  prompt: string;
  options: Array<{
    id: string;
    label: string;
    isCorrect: boolean;
    feedback: string;
    pointsDelta: number;
  }>;
  selectedOptionId?: string;
  resolved: boolean;
  correctSelected?: boolean;
}

export interface SimulationEventLogItem {
  id: string;
  timestamp: string;
  source: string;
  message: string;
  severity: "info" | "warning" | "alert" | "success";
}

export interface SimulatedOccupant {
  id: string;
  name: string;
  role: "student" | "instructor" | "lab_assistant";
  status: "in_room" | "evacuating_corridor" | "rerouted" | "reached_muster";
  x: number;
  y: number;
  progress: number; // 0 to 100 percentage towards muster point
  isPlayer: boolean;
  targetNode?: string | undefined;
  color?: string | undefined;
}

export interface EvacuationMetrics {
  totalOccupants: number;
  evacuatedCount: number;
  remainingCount: number;
  evacuationPercentage: number;
  routeStatus: "optimal_primary" | "recalculated_secondary";
  routeDistanceMeters: number;
}

export interface InteractiveScenarioConfig {
  id: string;
  title: string;
  subsystem: DisasterSubsystem;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  estimatedMinutes: number;
  xpReward: number;
  institutionName?: string;
  campusName?: string;
  buildingName?: string;
  floorName?: string;
  startingRoom?: string;
  musterPointName?: string;
  locationName: string;
  briefingSummary: string;
  isDemonstrationLayout?: boolean;
  objectives: MissionObjective[];
  sensors: SimulatedSensorReading[];
  checkpoints: InteractiveDecisionCheckpoint[];
  canvasType:
    | "science_lab"
    | "blocked_stairwell"
    | "earthquake_classroom"
    | "campus_flood"
    | "cyclone_shelter"
    | "post_cyclone_egress"
    | "chemical_triage"
    | "emergency_dispatch"
    | "generic_hazard";
  occupants?: SimulatedOccupant[];
}

export interface SimulationResultSummary {
  scenarioId: string;
  scenarioTitle: string;
  clearanceScore: number;
  timeElapsedSeconds: number;
  completedObjectivesCount: number;
  totalObjectivesCount: number;
  objectivesList: Array<{ title: string; completed: boolean }>;
  xpEarned: number;
  educationalFeedback: string[];
  isPersisted: boolean;
  completedAt: string;
  totalOccupants?: number;
  evacuatedOccupantsCount?: number;
  routeRerouted?: boolean;
}
