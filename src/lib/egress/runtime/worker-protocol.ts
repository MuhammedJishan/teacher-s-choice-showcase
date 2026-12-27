// Source: https://github.com/tsang326/egress (MIT License, Copyright (c) 2026 Sang Vo)
// Adapted worker protocol types for ReadySphere combined fire/ambient + crowd Egress execution.
import type { ProgressEvent, Result as FireResult } from "../core/fire/types";
import type { CrowdResult } from "../core/people/types";
import type { Edit } from "../core/plan/types";
import type { UniversityBlueprint } from "../university-blueprints";
import type { Trajectory } from "./trajectory";

export interface FireScenarioOption {
  compartmentId: string;
  floorId: string;
  growth?: "slow" | "medium" | "fast";
  peakKW?: number;
  xM?: number;
  yM?: number;
  scope?: "affected_floor" | "full_building";
}

export interface EgressExecutionRequest {
  blueprint: UniversityBlueprint;
  edits: readonly Edit[];
  occupancyByRoomId?: Readonly<Record<string, number>>;
  durationS: number;
  seed?: number;
  alarmTimeS?: number;
  fireConfig?: FireScenarioOption;
}

export interface EgressWorkerPayloadResult {
  fireResult: FireResult;
  crowdResult: CrowdResult;
  trajectory: Trajectory;
}

export type ToEgressWorker = {
  type: "run";
  id: number;
  request: EgressExecutionRequest;
};

export type FromEgressWorker =
  | { type: "progress"; id: number; stage: "compiling" | "fire" | "crowd"; event: ProgressEvent }
  | { type: "result"; id: number; payload: EgressWorkerPayloadResult }
  | { type: "error"; id: number; message: string };
