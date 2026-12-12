import {
  INTERACTIVE_SCENARIOS,
  getInteractiveScenario,
} from "./src/components/simulation-engine/scenario-data.ts";
import { simulations } from "./src/lib/data.ts";

console.log("=== READYSPHERE SIMULATION SCENARIO AUDIT ===");
console.log(`Catalogue scenarios count: ${simulations.length}`);

const report = [];

for (const sim of simulations) {
  const config = getInteractiveScenario(sim.id);
  const existsInEngine = Boolean(INTERACTIVE_SCENARIOS[sim.id]);
  const hasSensors = config.sensors && config.sensors.length > 0;
  const hasObjectives = config.objectives && config.objectives.length > 0;
  const hasCheckpoints = config.checkpoints && config.checkpoints.length > 0;
  const canvasType = config.canvasType;

  report.push({
    id: sim.id,
    title: sim.title,
    subsystem: config.subsystem || sim.category,
    difficulty: config.difficulty || sim.difficulty,
    existsInEngine,
    canvasType,
    sensorCount: config.sensors?.length || 0,
    sensorTypes: config.sensors?.map((s) => `${s.sensorId} (${s.unit})`),
    objectiveCount: config.objectives?.length || 0,
    objectives: config.objectives?.map((o) => o.title),
    checkpointCount: config.checkpoints?.length || 0,
    occupantCount: config.occupants?.length || 0,
  });
}

console.log(JSON.stringify(report, null, 2));
