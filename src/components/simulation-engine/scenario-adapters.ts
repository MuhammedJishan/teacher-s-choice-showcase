/**
 * ReadySphere – Scenario Interaction Adapters & Telemetry Evaluators
 * Phase 2B Stage 1 – Core Simulation Engine Refactor
 *
 * Centralizes:
 * - Generic per-scenario interaction state initialization
 * - Scenario-specific canvas object interaction handlers
 * - Dynamic sensor lookup by unit / ID from active scenario config
 * - Unit-aware sensor status & display formatting across all 9 sensor units
 * - Scoped 2D flow-field physics & auto-muster behavior
 * - Scenario-specific educational debrief feedback
 */

import type {
  InteractiveScenarioConfig,
  ScenarioInteractionState,
  SimulatedSensorReading,
} from "./types";

export interface AdapterLogEntry {
  source: string;
  message: string;
  severity: "info" | "warning" | "alert" | "success";
}

export interface AdapterInteractionResult {
  statePatch?: ScenarioInteractionState;
  completedObjectiveIds?: string[];
  sensorUpdates?: Array<{
    matcher: { sensorId?: string; unit?: string };
    value: number;
  }>;
  logs?: AdapterLogEntry[];
  toggleStairwellBlock?: boolean;
  evacuateLabCohortToMuster?: boolean;
  triggerFailure?: {
    reason: string;
    correctiveFeedback: string[];
  };
}

export interface ScenarioAdapter {
  scenarioId: string;
  usesFlowField: boolean;
  autoMusterObjectiveId?: string;
  initialState: ScenarioInteractionState;
  onObjectClick: (
    objectId: string,
    state: ScenarioInteractionState,
    sensors: SimulatedSensorReading[],
  ) => AdapterInteractionResult;
  onStairwellToggle?: (
    nextBlocked: boolean,
    state: ScenarioInteractionState,
  ) => AdapterInteractionResult;
  tickSensors?: (
    sensors: SimulatedSensorReading[],
    state: ScenarioInteractionState,
  ) => SimulatedSensorReading[];
  educationalFeedback: string[];
}

/**
 * Evaluates sensor status ("nominal" | "warning" | "critical") based on
 * explicit per-sensor thresholds or canonical unit-aware thresholds.
 */
export function evaluateSensorStatus(
  sensor: Pick<SimulatedSensorReading, "sensorId" | "unit" | "thresholds">,
  value: number,
): "nominal" | "warning" | "critical" {
  if (sensor.thresholds) {
    const { warning, critical, invert } = sensor.thresholds;
    if (invert) {
      if (value < critical) return "critical";
      if (value < warning) return "warning";
      return "nominal";
    }
    if (value > critical) return "critical";
    if (value > warning) return "warning";
    return "nominal";
  }

  switch (sensor.unit) {
    case "PPM":
      if (sensor.sensorId === "IOT-MQ2-304B") {
        return value > 150 ? "critical" : value > 50 ? "warning" : "nominal";
      }
      return value > 250 ? "critical" : value > 90 ? "warning" : "nominal";
    case "°C":
      return value > 50 ? "critical" : value > 35 ? "warning" : "nominal";
    case "g":
      return value > 0.3 ? "critical" : value > 0.1 ? "warning" : "nominal";
    case "cm":
      return value > 75 ? "critical" : value > 30 ? "warning" : "nominal";
    case "mm/hr":
      return value > 60 ? "critical" : value > 20 ? "warning" : "nominal";
    case "km/h":
      return value > 118 ? "critical" : value > 62 ? "warning" : "nominal";
    case "Amps":
      return value > 30 ? "critical" : value > 0 ? "warning" : "nominal";
    case "% Link":
      return value < 40 ? "critical" : value < 75 ? "warning" : "nominal";
    case "Binary":
      return value >= 1 ? "nominal" : "warning";
    case "State":
      return value >= 1 ? "nominal" : "warning";
    default:
      return "nominal";
  }
}

/**
 * Formats a sensor reading for UI badges consistently across discrete and continuous units.
 */
export function formatSensorDisplay(
  sensor: Pick<SimulatedSensorReading, "unit" | "sensorId">,
  value: number,
): string {
  if (sensor.unit === "State") {
    return value >= 1 ? "CLOSED (Latched)" : "OPEN (Ajar)";
  }
  if (sensor.unit === "Binary") {
    return value >= 1 ? "CLEAR / ACTIVE" : "BLOCKED / INACTIVE";
  }
  if (sensor.unit === "g") {
    return `${value.toFixed(3)} g`;
  }
  return `${value} ${sensor.unit}`;
}

/**
 * Resolves a sensor ID dynamically from the active scenario configuration by ID or unit.
 */
export function resolveSensorId(
  sensors: SimulatedSensorReading[],
  matcher: { sensorId?: string; unit?: string },
): string | undefined {
  if (matcher.sensorId) {
    const exact = sensors.find((s) => s.sensorId === matcher.sensorId);
    if (exact) return exact.sensorId;
  }
  if (matcher.unit) {
    const byUnit = sensors.find((s) => s.unit === matcher.unit);
    if (byUnit) return byUnit.sensorId;
  }
  return undefined;
}

/**
 * Applies a reading update to a matching sensor and recomputes displayReading, status, and history.
 */
export function applySensorReadingUpdate(
  sensors: SimulatedSensorReading[],
  matcher: { sensorId?: string; unit?: string },
  newVal: number,
): { sensors: SimulatedSensorReading[]; updatedSensorId?: string } {
  const targetId = resolveSensorId(sensors, matcher);
  if (!targetId) return { sensors };

  const updated = sensors.map((s) => {
    if (s.sensorId !== targetId) return s;
    const status = evaluateSensorStatus(s, newVal);
    return {
      ...s,
      currentReading: newVal,
      displayReading: formatSensorDisplay(s, newVal),
      status,
      history: [...s.history.slice(-10), newVal],
    };
  });

  return { sensors: updated, updatedSensorId: targetId };
}

/**
 * Default tick progression for fire/smoke thermal scenarios using PPM and °C sensors.
 */
function tickFireSmokeSensors(
  sensors: SimulatedSensorReading[],
  state: ScenarioInteractionState,
): SimulatedSensorReading[] {
  const burnerIsolated = Boolean(state["burnerIsolated"]);
  const fumeHoodOn = Boolean(state["fumeHoodOn"]);

  return sensors.map((s) => {
    let reading = s.currentReading;
    if (s.unit === "PPM") {
      if (!burnerIsolated) {
        reading = Math.min(450, reading + 1.5);
      } else if (fumeHoodOn) {
        reading = Math.max(40, reading - 4.0);
      }
    } else if (s.unit === "°C") {
      if (!burnerIsolated) {
        reading = Math.min(65, reading + 0.2);
      } else {
        reading = Math.max(25, reading - 0.3);
      }
    } else {
      return s;
    }

    const rounded = Math.round(reading * 10) / 10;
    return {
      ...s,
      currentReading: rounded,
      displayReading: formatSensorDisplay(s, rounded),
      status: evaluateSensorStatus(s, rounded),
    };
  });
}

const SCENARIO_ADAPTERS: Record<string, ScenarioAdapter> = {
  "sim-2": {
    scenarioId: "sim-2",
    usesFlowField: true,
    autoMusterObjectiveId: "obj_evacuate_muster",
    initialState: {
      burnerIsolated: false,
      fumeHoodOn: false,
      doorClosed: false,
      mcpActive: false,
      extinguisherReady: false,
      labStudentEvacuated: false,
      stairwellABlocked: false,
    },
    onObjectClick: (objectId) => {
      if (objectId === "solvent_burner") {
        return {
          statePatch: { burnerIsolated: true },
          completedObjectiveIds: ["obj_isolate_burner"],
          sensorUpdates: [{ matcher: { unit: "°C" }, value: 34.0 }],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Ignition source isolated: Solvent burner valve shut off.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "fume_hood") {
        return {
          statePatch: { fumeHoodOn: true },
          completedObjectiveIds: ["obj_hood_draft"],
          sensorUpdates: [{ matcher: { unit: "PPM" }, value: 65 }],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Fume hood exhaust activated. Negative pressure draft engaged.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "lab_door") {
        return {
          statePatch: { doorClosed: true },
          completedObjectiveIds: ["obj_close_door"],
          sensorUpdates: [{ matcher: { unit: "State" }, value: 1 }],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Egress door latched closed. Smoke migration barrier established.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "corridor_mcp" || objectId === "mcp_switch") {
        return {
          statePatch: { mcpActive: true },
          completedObjectiveIds: ["obj_pull_mcp"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Manual Call Point (MCP) pulled! Building-wide siren broadcasting.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "muster_point" || objectId === "muster_point_exit") {
        return {
          statePatch: { labStudentEvacuated: true },
          completedObjectiveIds: ["obj_evacuate_muster"],
          evacuateLabCohortToMuster: true,
          logs: [
            {
              source: "OBJECTIVE",
              message: "Student cohort successfully assembled at Central Lawn Muster Point.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "fire_extinguisher") {
        return {
          statePatch: { extinguisherReady: true },
          logs: [
            {
              source: "TOOL",
              message: "Class B/C CO2 Extinguisher primed (Pull, Aim, Squeeze, Sweep).",
              severity: "info",
            },
          ],
        };
      }
      if (objectId === "toggle_stairwell_a") {
        return { toggleStairwellBlock: true };
      }
      return {};
    },
    onStairwellToggle: (nextBlocked) => ({
      statePatch: { stairwellABlocked: nextBlocked },
      logs: [
        nextBlocked
          ? {
              source: "ROUTING",
              message:
                "Hazard detected in North Stairwell A: Heavy smoke barrier. Dijkstra engine recalculated alternate egress via West Corridor & South Stairwell B.",
              severity: "warning",
            }
          : {
              source: "ROUTING",
              message:
                "Stairwell A obstruction cleared. Dijkstra engine restored optimal primary egress route.",
              severity: "info",
            },
      ],
    }),
    tickSensors: tickFireSmokeSensors,
    educationalFeedback: [
      "Rapid isolation of solvent ignition sources prevents thermal runaway and flashover.",
      "Latching laboratory fire doors contains toxic smoke within the room of origin.",
      "Dynamic route recalculation around smoke-logged stairwells prevents crowd entrapment.",
    ],
  },

  "sim-3": {
    scenarioId: "sim-3",
    usesFlowField: false,
    initialState: {
      stairwellABlocked: false,
      studentGraphNode: "node_lab304",
    },
    onObjectClick: (objectId) => {
      if (objectId === "toggle_stairwell_a_canvas") {
        return { toggleStairwellBlock: true };
      }
      if (objectId === "node_muster" || objectId === "node_lobby") {
        return {
          statePatch: { studentGraphNode: objectId },
          completedObjectiveIds: ["obj_walk_alternate_route"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Egress pathway traversed safely to Ground Assembly Area.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    onStairwellToggle: (nextBlocked) =>
      nextBlocked
        ? {
            statePatch: { stairwellABlocked: true },
            completedObjectiveIds: ["obj_detect_stairwell_block", "obj_recalculate_graph"],
            logs: [
              {
                source: "ROUTING",
                message:
                  "Hazard detected in North Stairwell A: Heavy smoke barrier. Dijkstra engine recalculated alternate egress via West Corridor & South Stairwell B.",
                severity: "warning",
              },
              {
                source: "OBJECTIVE",
                message: "Stairwell A obstruction verified on telemetry.",
                severity: "success",
              },
              {
                source: "OBJECTIVE",
                message: "Dijkstra engine recalculated alternate route via Stairwell B.",
                severity: "success",
              },
            ],
          }
        : {
            statePatch: { stairwellABlocked: false },
            logs: [
              {
                source: "ROUTING",
                message:
                  "Stairwell A obstruction cleared. Dijkstra engine restored optimal primary egress route.",
                severity: "info",
              },
            ],
          },
    tickSensors: tickFireSmokeSensors,
    educationalFeedback: [
      "Never enter a smoke-logged stairwell; smoke rises rapidly through vertical shafts.",
      "Use secondary pressurized fire stairs and crawl low beneath buoyant toxic gases.",
      "Confirm headcounts at the ground concourse assembly point after rerouting.",
    ],
  },

  "sim-quake-1": {
    scenarioId: "sim-quake-1",
    usesFlowField: false,
    initialState: {
      studentDCHProtected: false,
      doorWedgedOpen: false,
      quakePowerIsolated: false,
      evacuatedToField: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "student_desk") {
        const nextDCH = !state["studentDCHProtected"];
        return {
          statePatch: { studentDCHProtected: nextDCH },
          completedObjectiveIds: nextDCH ? ["obj_drop_cover_hold"] : [],
          logs: nextDCH
            ? [
                {
                  source: "OBJECTIVE",
                  message: "Drop, Cover & Hold On executed under sturdy laboratory desk.",
                  severity: "success",
                },
              ]
            : [],
        };
      }
      if (objectId === "power_isolation") {
        return {
          statePatch: { quakePowerIsolated: true },
          completedObjectiveIds: ["obj_isolate_power"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Power and gas mains safely isolated.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "door_wedge") {
        return {
          statePatch: { doorWedgedOpen: true },
          completedObjectiveIds: ["obj_wedge_door"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Classroom door wedged open to prevent structural jamming.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "outdoor_field") {
        return {
          statePatch: { evacuatedToField: true },
          completedObjectiveIds: ["obj_evacuate_open_field"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Cohort arrived at open sports field clear of overhangs.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "Drop, Cover and Hold On is the internationally validated seismic survival posture.",
      "Wedging doors open prevents building shear deformation from trapping occupants.",
      "Wait until shaking ceases completely before evacuating to open ground away from glass.",
    ],
  },

  "sim-flood-1": {
    scenarioId: "sim-flood-1",
    usesFlowField: false,
    initialState: {
      sandbagsDeployed: false,
      basementPowerIsolated: false,
      drainCleared: false,
      studentAtRefuge: false,
    },
    onObjectClick: (objectId) => {
      if (objectId === "sandbags") {
        return {
          statePatch: { sandbagsDeployed: true },
          completedObjectiveIds: ["obj_sandbag_wall"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Sandbag barrier constructed at entrance threshold.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "basement_power") {
        return {
          statePatch: { basementPowerIsolated: true },
          completedObjectiveIds: ["obj_isolate_basement_power"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Basement electrical breaker isolated before submergence.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "storm_drain") {
        return {
          statePatch: { drainCleared: true },
          completedObjectiveIds: ["obj_clear_storm_drain"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Storm drainage inlet cleared and sump pump active.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "refuge_zone") {
        return {
          statePatch: { studentAtRefuge: true },
          completedObjectiveIds: ["obj_vertical_evac"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Vertical evacuation to Level 2 Safe Refuge completed.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "As little as 15 cm of moving water can sweep pedestrians off their feet.",
      "Isolating electrical mains prevents lethal electrocution in inundated basements.",
      "Vertical evacuation to upper floors provides immediate refuge when roads flood.",
    ],
  },

  "sim-1": {
    scenarioId: "sim-1",
    usesFlowField: false,
    initialState: {
      roomSealed: false,
      sportsFieldMustered: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "classroom_windows_door") {
        return {
          statePatch: { roomSealed: true },
          completedObjectiveIds: ["obj_seal_room"],
          sensorUpdates: [{ matcher: { unit: "PPM" }, value: 85 }],
          logs: [
            {
              source: "OBJECTIVE",
              message: "Room 101 windows and corridor door sealed to contain smoke draft.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "sports_field_muster") {
        if (!state["roomSealed"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Seal Room 101 windows and door first before departing to the Sports Field.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { sportsFieldMustered: true },
          completedObjectiveIds: ["obj_muster_headcount"],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Room 101 cohort assembled at Sports Field Muster Zone and roll call verified.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    tickSensors: (sensors, state) => {
      const roomSealed = Boolean(state["roomSealed"]);
      return sensors.map((s) => {
        let reading = s.currentReading;
        if (s.unit === "PPM") {
          reading = roomSealed ? Math.max(45, reading - 2.5) : Math.min(320, reading + 1.2);
        } else if (s.unit === "°C") {
          reading = roomSealed ? Math.max(24, reading - 0.1) : Math.min(48, reading + 0.15);
        } else {
          return s;
        }
        const rounded = Math.round(reading * 10) / 10;
        return {
          ...s,
          currentReading: rounded,
          displayReading: formatSensorDisplay(s, rounded),
          status: evaluateSensorStatus(s, rounded),
        };
      });
    },
    educationalFeedback: [
      "Closing classroom windows and doors slows oxygen supply and smoke migration into stairwells.",
      "Always conduct a complete student roll call at the Sports Field muster point.",
    ],
  },

  "sim-4": {
    scenarioId: "sim-4",
    usesFlowField: false,
    initialState: {
      stairwellABlocked: false,
      studentGraphNode: "node_library_atrium",
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "toggle_atrium_stair_canvas") {
        return { toggleStairwellBlock: true };
      }
      if (objectId === "node_isolated_fire_stair" || objectId === "node_ground_reading_room") {
        if (!state["stairwellABlocked"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Central Open Stair is smoke-logged! Flag the Atrium Stair as compromised first to activate the Isolated Fire Stair bypass.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { studentGraphNode: objectId },
          logs: [
            {
              source: "ROUTING",
              message: `Moved via protected route to ${
                objectId === "node_isolated_fire_stair"
                  ? "Isolated Fire Stair"
                  : "Ground Reading Room"
              }.`,
              severity: "info",
            },
          ],
        };
      }
      if (objectId === "node_east_courtyard") {
        if (!state["stairwellABlocked"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Cannot muster via smoked Central Open Stair. Bypass the Atrium Stair first.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { studentGraphNode: "node_east_courtyard" },
          completedObjectiveIds: ["obj_library_muster"],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Library occupants safely exited via Ground Reading Room and mustered at East Courtyard.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    onStairwellToggle: (nextBlocked) =>
      nextBlocked
        ? {
            statePatch: { stairwellABlocked: true },
            completedObjectiveIds: ["obj_avoid_atrium"],
            logs: [
              {
                source: "ROUTING",
                message:
                  "Central Open Stair marked smoked (IOT-MQ2-LIB). Route recalculated via Isolated Fire Stair and Ground Reading Room.",
                severity: "warning",
              },
              {
                source: "OBJECTIVE",
                message: "Atrium Central Stair bypassed to protected fire stairwell.",
                severity: "success",
              },
            ],
          }
        : {
            statePatch: { stairwellABlocked: false },
            logs: [
              {
                source: "ROUTING",
                message: "Atrium Central Stair status cleared.",
                severity: "info",
              },
            ],
          },
    tickSensors: tickFireSmokeSensors,
    educationalFeedback: [
      "Avoid open multi-story library atriums where buoyant smoke concentrates rapidly.",
      "Follow illuminated low-level egress markers through enclosed fire stairs to the East Courtyard.",
    ],
  },

  "sim-quake-2": {
    scenarioId: "sim-quake-2",
    usesFlowField: false,
    initialState: {
      facadeInspected: false,
      centerGroundMustered: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "inspect_facade_perimeter") {
        return {
          statePatch: { facadeInspected: true },
          completedObjectiveIds: ["obj_inspect_facade"],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Building overhangs, brick parapets, and downed cables flagged. 1.5x height safety perimeter established.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "center_ground_muster") {
        if (!state["facadeInspected"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Unsafe egress path! Complete exterior facade & overhang perimeter inspection before moving to Center Ground.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { centerGroundMustered: true },
          completedObjectiveIds: ["obj_quake_open_field"],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Cohort safely assembled on Center Ground Athletic Field clear of overhangs and utility poles.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "Maintain at least a 1.5x building-height perimeter from brick parapets and glass facades.",
      "Watch for fallen overhead conductors and assemble on open athletic grounds.",
    ],
  },

  "sim-flood-2": {
    scenarioId: "sim-flood-2",
    usesFlowField: false,
    initialState: {
      machineryPowerIsolated: false,
      firstFloorReached: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "machinery_breaker") {
        return {
          statePatch: { machineryPowerIsolated: true },
          completedObjectiveIds: ["obj_base_power"],
          logs: [
            {
              source: "OBJECTIVE",
              message: "3-phase basement machinery power de-energized at main workshop isolator.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "first_floor_corridor") {
        if (!state["machineryPowerIsolated"]) {
          return {
            logs: [
              {
                source: "ALERT",
                message:
                  "ELECTROCUTION RISK: Cut 3-phase machinery power before ascending from the flooded basement workshop!",
                severity: "alert",
              },
            ],
          };
        }
        return {
          statePatch: { firstFloorReached: true },
          completedObjectiveIds: ["obj_ascend_first_floor"],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Personnel ascended fire escape stairs safely to the 1st Floor Dry Corridor.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "De-energize 3-phase basement machinery before rising water contacts live circuits.",
      "Ascend immediately via fire escape stairs to dry upper-level corridors without wading through energized floodwater.",
    ],
  },

  "sim-cyclone-1": {
    scenarioId: "sim-cyclone-1",
    usesFlowField: false,
    initialState: {
      shuttersSecured: false,
      glassPerimeterFlagged: false,
      interiorSheltered: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "glass_perimeter_zone") {
        return {
          statePatch: { glassPerimeterFlagged: true },
          logs: [
            {
              source: "SAFETY",
              message:
                "Exposed West/South Glass Perimeter flagged — maintain standoff distance from exterior glazing during gale-force gusts.",
              severity: "warning",
            },
          ],
        };
      }
      if (objectId === "storm_shutters") {
        return {
          statePatch: { shuttersSecured: true },
          completedObjectiveIds: ["obj_secure_shutters"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-WIND-01", unit: "km/h" }, value: 85 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Heavy steel storm shutters locked across exterior auditorium glazing; interior wind-pressure load stabilized.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "interior_shelter_core") {
        if (!state["shuttersSecured"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Secure all heavy exterior storm shutters before moving occupants across the perimeter into the Windowless Interior Core.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { interiorSheltered: true },
          completedObjectiveIds: ["obj_shelter_interior"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-WIND-01", unit: "km/h" }, value: 55 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "All occupants sheltered inside Windowless Reinforced Core away from perimeter glass; battery weather radio active.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "Secure heavy storm shutters to prevent wind-borne projectile breach and internal pressurization.",
      "Shelter in windowless interior cores and remain sheltered through the deceptive calm of the eye.",
    ],
  },

  "sim-cyclone-2": {
    scenarioId: "sim-cyclone-2",
    usesFlowField: false,
    initialState: {
      exclusionPerimeterSet: false,
      obstructionReported: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "unsafe_approach_conductor") {
        return {
          sensorUpdates: [{ matcher: { sensorId: "IOT-PWR-01", unit: "Amps" }, value: 85 }],
          logs: [
            {
              source: "ALERT",
              message:
                "CRITICAL ELECTROCUTION HAZARD: Occupant entered the 10-meter live downed conductor arc zone!",
              severity: "alert",
            },
          ],
          triggerFailure: {
            reason: "Entered 10-meter energized downed electrical conductor hazard zone.",
            correctiveFeedback: [
              "Always treat every downed power line as live and lethal, even if no sparks are visible.",
              "Establish at least a 10-meter exclusion perimeter around fallen cables and wait for utility lockout confirmation.",
              "Never attempt to step over, touch, or move downed conductors with sticks or debris.",
            ],
          },
        };
      }
      if (objectId === "establish_exclusion_perimeter") {
        return {
          statePatch: { exclusionPerimeterSet: true },
          completedObjectiveIds: ["obj_avoid_downed_lines"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-PWR-01", unit: "Amps" }, value: 15 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "10-meter exclusion perimeter established around downed perimeter conductor; utility lockout requested.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "report_obstructions") {
        if (!state["exclusionPerimeterSet"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Establish the 10-meter exclusion perimeter around the live downed conductor before surveying or clearing road obstructions.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { obstructionReported: true },
          completedObjectiveIds: ["obj_clear_perimeter"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-PWR-01", unit: "Amps" }, value: 0 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Fallen-tree road obstructions logged to Campus Dispatch; feeder lockout verified at 0 Amps and cleared egress lane opened.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "Maintain at least a 10-meter buffer from all downed power lines; treat every line as energized.",
      "Document and report blocked perimeter roads to campus safety dispatch before moving groups.",
    ],
  },

  "sim-med-1": {
    scenarioId: "sim-med-1",
    usesFlowField: false,
    initialState: {
      vaporSourceIsolated: false,
      eyewashActivated: false,
      eyewashMinutes: 0,
      eyewashCompleted: false,
      casualtyInFreshAir: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "isolate_vapor_source") {
        return {
          statePatch: { vaporSourceIsolated: true },
          sensorUpdates: [{ matcher: { sensorId: "IOT-MQ2-304B", unit: "PPM" }, value: 110 }],
          logs: [
            {
              source: "SAFETY",
              message:
                "Chemical solvent vapor cylinder/vessel isolated and local exhaust purge opened (IOT-MQ2-304B reduced to 110 PPM).",
              severity: "info",
            },
          ],
        };
      }
      if (objectId === "activate_eyewash") {
        if (!state["vaporSourceIsolated"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Isolate the active chemical vapor source first so toxic fumes do not accumulate over the eyewash station.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { eyewashActivated: true },
          logs: [
            {
              source: "SAFETY",
              message:
                "Saline eyewash station activated (0 / 15 min completed). Maintain continuous 15-minute simulated flush before moving casualty.",
              severity: "info",
            },
          ],
        };
      }
      if (objectId === "advance_eyewash_flush") {
        if (!state["eyewashActivated"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Activate the eyewash station first to begin the simulated 15-minute saline flush.",
                severity: "warning",
              },
            ],
          };
        }
        const currentMins = Number(state["eyewashMinutes"] ?? 0);
        const nextMins = Math.min(15, currentMins + 5);
        const finished = nextMins >= 15;
        return {
          statePatch: {
            eyewashMinutes: nextMins,
            eyewashCompleted: finished,
          },
          ...(finished ? { completedObjectiveIds: ["obj_eyewash_flush"] } : {}),
          logs: [
            {
              source: finished ? "OBJECTIVE" : "SIMULATION",
              message: finished
                ? "Simulated 15-minute continuous saline eyewash protocol completed (15 / 15 min)."
                : `Continuous saline eyewash flush progressing: ${nextMins} / 15 simulated minutes completed.`,
              severity: finished ? "success" : "info",
            },
          ],
        };
      }
      if (objectId === "move_to_fresh_air") {
        if (!state["vaporSourceIsolated"] || !state["eyewashCompleted"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Complete vapor source isolation and the full 15-minute simulated eyewash flush before relocating the casualty to Fresh-Air Triage.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { casualtyInFreshAir: true },
          completedObjectiveIds: ["obj_fresh_air"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-MQ2-304B", unit: "PPM" }, value: 35 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Casualty relocated upwind to Fresh-Air Triage Area (35 PPM ambient) pending medical responder assessment.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "Continuous 15-minute eyewash flushing is standard educational first-aid guidance for chemical splashes; this simulation is not a substitute for professional medical care or real emergency protocols.",
      "Relocate inhalation casualties upwind into fresh air and report exposure details (SDS) to responders.",
    ],
  },

  "sim-med-2": {
    scenarioId: "sim-med-2",
    usesFlowField: false,
    initialState: {
      dispatchFieldsValid: false,
      dispatchSubmitted: false,
      gate1EscortAssigned: false,
    },
    onObjectClick: (objectId, state) => {
      if (objectId === "dispatch_fields_valid") {
        return {
          statePatch: { dispatchFieldsValid: true },
        };
      }
      if (objectId === "dispatch_fields_invalid") {
        return {
          statePatch: { dispatchFieldsValid: false },
        };
      }
      if (objectId === "submit_dispatch_report") {
        if (!state["dispatchFieldsValid"]) {
          return {
            logs: [
              {
                source: "VALIDATION",
                message:
                  "Dispatch blocked: validate all 5 structured report fields (What, Where, Who, Hazards, Assistance Needed) before transmitting.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { dispatchSubmitted: true },
          completedObjectiveIds: ["obj_call_dispatch"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-COMMS-01", unit: "% Link" }, value: 92 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "5-point emergency dispatch report validated, reviewed, and transmitted to simulated 112 Control.",
              severity: "success",
            },
          ],
        };
      }
      if (objectId === "assign_gate1_escort") {
        if (!state["dispatchSubmitted"]) {
          return {
            logs: [
              {
                source: "SAFETY",
                message:
                  "Transmit the validated 5-point emergency report to dispatch before stationing the responder escort at Main Gate 1.",
                severity: "warning",
              },
            ],
          };
        }
        return {
          statePatch: { gate1EscortAssigned: true },
          completedObjectiveIds: ["obj_guide_responders"],
          sensorUpdates: [{ matcher: { sensorId: "IOT-COMMS-01", unit: "% Link" }, value: 99 }],
          logs: [
            {
              source: "OBJECTIVE",
              message:
                "Campus security staff stationed at Main Gate 1 with repeater radio (99 % Link) to guide arriving emergency vehicles.",
              severity: "success",
            },
          ],
        };
      }
      return {};
    },
    educationalFeedback: [
      "Structured 5-point reports (What, Where, Who, Hazards, Needs) eliminate dispatch delays.",
      "Positioning a staff guide at Main Gate 1 helps emergency vehicles reach the exact block rapidly.",
    ],
  },
};

const SCENARIO_EDUCATIONAL_FEEDBACK: Record<string, string[]> = {
  "sim-1": [
    "Closing classroom windows and doors slows oxygen supply and smoke spread.",
    "Maintain disciplined line-of-sight movement and verify roll-call at the sports field.",
  ],
  "sim-4": [
    "Avoid open multi-story library atriums where buoyant smoke concentrates rapidly.",
    "Follow illuminated low-level egress markers to enclosed fire stairs and courtyard muster.",
  ],
  "sim-quake-2": [
    "Maintain at least a 1.5x building-height perimeter from brick parapets and glass facades.",
    "Watch for fallen overhead conductors and assemble on open athletic grounds.",
  ],
  "sim-flood-2": [
    "De-energize 3-phase basement machinery before rising water contacts live circuits.",
    "Ascend immediately to dry upper-level corridors without wading through submerged zones.",
  ],
  "sim-cyclone-1": [
    "Secure heavy storm shutters to prevent wind-borne projectile breach and internal pressurization.",
    "Shelter in windowless interior cores and remain sheltered through the deceptive calm of the eye.",
  ],
  "sim-cyclone-2": [
    "Maintain at least a 10-meter buffer from all downed power lines; treat every line as energized.",
    "Document and report blocked perimeter roads to campus safety dispatch before moving groups.",
  ],
  "sim-med-1": [
    "Continuous 15-minute eyewash flushing is standard educational first-aid guidance for chemical splashes; always follow campus medical and emergency protocols.",
    "Relocate inhalation casualties upwind into fresh air and report exposure details to responders.",
  ],
  "sim-med-2": [
    "Structured 5-point reports (What, Where, Who, Hazards, Needs) eliminate dispatch delays.",
    "Positioning a staff guide at Main Gate 1 helps emergency vehicles reach the exact block rapidly.",
  ],
};

export function getScenarioAdapter(scenarioId: string): ScenarioAdapter {
  const existing = SCENARIO_ADAPTERS[scenarioId];
  if (existing) return existing;

  return {
    scenarioId,
    usesFlowField: false,
    initialState: {},
    onObjectClick: () => ({}),
    educationalFeedback: SCENARIO_EDUCATIONAL_FEEDBACK[scenarioId] ?? [
      "Situational awareness and adherence to structured SOPs preserve life safety.",
    ],
  };
}

export function getInitialInteractionState(scenarioId: string): ScenarioInteractionState {
  return { ...getScenarioAdapter(scenarioId).initialState };
}

export function getScenarioEducationalFeedback(scenario: InteractiveScenarioConfig): string[] {
  const scenarioSpecific = SCENARIO_EDUCATIONAL_FEEDBACK[scenario.id];
  if (scenarioSpecific && scenarioSpecific.length > 0) {
    return scenarioSpecific;
  }

  const adapter = SCENARIO_ADAPTERS[scenario.id];
  if (adapter && adapter.educationalFeedback.length > 0) {
    return adapter.educationalFeedback;
  }

  if (scenario.subsystem === "fire") {
    return [
      "Rapid isolation of fuel and ignition sources prevents flashover events.",
      "Closing doors behind you creates vital compartmentation, starving fires of oxygen.",
      "Always verify headcount at the designated assembly area.",
    ];
  }
  if (scenario.subsystem === "earthquake") {
    return [
      "Drop, Cover and Hold On is the internationally validated survival posture.",
      "Wedges prevent door frames from sticking due to building shear deformation.",
      "Wait until shaking stops completely before evacuating.",
    ];
  }
  if (scenario.subsystem === "flood") {
    return [
      "Water depth exceeding 15 cm can sweep people away; avoid submerged routes.",
      "Isolating electrical mains prevents lethal current leakage in flooded structures.",
      "Vertical evacuation to upper levels offers safe shelter when egress paths are underwater.",
    ];
  }
  if (scenario.subsystem === "cyclone") {
    return [
      "Reinforced windowless interior rooms protect occupants from shattered glass and debris.",
      "Never leave shelter during the temporary calm of the cyclone eye.",
      "Stay clear of downed electrical conductors and unstable trees post-landfall.",
    ];
  }

  return [
    "Deliver structured 5-point emergency reports (What, Where, Who, Hazards, Needs).",
    "Guide arriving emergency responders to the exact campus gate and incident block.",
  ];
}
