// Shared Multi-Hazard State for ReadySphere Campus Emergency & Disaster Safety System
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// Multi-Hazard Demonstration Scenarios & Simulated IoT Telemetry

import { useState, useEffect } from "react";

export type CampusScenarioKey = "room-304" | "cafeteria" | "normal";

export interface CampusScenario {
  key: CampusScenarioKey;
  title: string;
  location: string;
  building: string;
  floor: string;
  description: string;
  riskLevel: "High Risk" | "Medium Risk" | "Normal";
  smokePpm: number;
  tempC: number;
  reportedTime: string;
  priority: string;
  affectedRooms: string[];
  blockedExits: string[];
  safeExits: string[];
  evacuationAssembly: string;
  isDemonstrationData: boolean;
}

export const SCENARIOS: Record<CampusScenarioKey, CampusScenario> = {
  "room-304": {
    key: "room-304",
    title: "Simulated Incident: Engineering Chemistry Lab (Demonstration Scenario)",
    location: "Room 304 · Awaiting campus verification of physical room mapping",
    building: "Alliance University – Central Campus · Engineering Block (Demonstration Layout)",
    floor: "Floor 2 · Demonstration Blueprint",
    description:
      "Simulated localized chemical solvent smoke condition for fire safety training at Alliance University – Central Campus. All building occupants initiate R.A.C.E. protocol. Note: CAD layout is an educational demonstration; physical campus blueprint mapping is awaiting campus verification.",
    riskLevel: "High Risk",
    smokePpm: 245,
    tempC: 43.5,
    reportedTime: "Demonstration Drill · 10:15 AM",
    priority: "Priority 1 Response (Simulated)",
    affectedRooms: ["304", "303", "Corridor B (Demonstration Layout)"],
    blockedExits: ["Door 15 (Simulated Smoke Hazard · Awaiting campus verification)"],
    safeExits: ["Door 1 (Main Egress)", "Door 6 (Stairwell Exit)", "Door 9 (Courtyard Exit)"],
    evacuationAssembly: "Campus Athletic Ground Muster Area (Awaiting campus verification)",
    isDemonstrationData: true,
  },
  cafeteria: {
    key: "cafeteria",
    title: "Simulated Incident: Campus Dining Hall Kitchen Fire (Demonstration Scenario)",
    location: "Central Dining Hall Kitchen · Awaiting campus verification",
    building:
      "Alliance University – Central Campus · Student Amenities Block (Demonstration Layout)",
    floor: "Ground Level",
    description:
      "Simulated commercial cooking oil hazard demonstration for campus fire safety training at Alliance University – Central Campus. Occupants evacuate via designated perimeter exits to open grounds.",
    riskLevel: "High Risk",
    smokePpm: 310,
    tempC: 51.2,
    reportedTime: "Demonstration Drill · 11:40 AM",
    priority: "Priority 1 Response (Simulated)",
    affectedRooms: ["Dining Hall", "Kitchen", "Commons (Demonstration Layout)"],
    blockedExits: ["Main Dining Corridor (Demonstration Layout)"],
    safeExits: ["Door 1 (Main Entrance)", "Door 9 (East Plaza)", "Door 6 (West Gate)"],
    evacuationAssembly: "Open Ground Assembly Point (Awaiting campus verification)",
    isDemonstrationData: true,
  },
  normal: {
    key: "normal",
    title: "Alliance University Campus Safety Monitor · All Zones Clear (Demonstration Mode)",
    location: "Central Campus, Anekal, Bengaluru",
    building: "Alliance University – Central Campus · All Academic Blocks",
    floor: "All Levels",
    description:
      "All simulated environmental sensor telemetry reporting nominal baseline values. Physical campus hardware integration and sensor mapping: Awaiting campus verification.",
    riskLevel: "Normal",
    smokePpm: 35,
    tempC: 22.4,
    reportedTime: "Simulated Baseline Telemetry",
    priority: "Standard Standby (Demonstration)",
    affectedRooms: [],
    blockedExits: [],
    safeExits: ["Door 1", "Door 6", "Door 9", "Door 15 (Demonstration Layout)"],
    evacuationAssembly: "Standard Campus Operation (Awaiting campus verification)",
    isDemonstrationData: true,
  },
};

// ============================================================================
// Multi-Hazard Typed Telemetry Specifications
// ============================================================================

export type FireScenarioStatus = "normal" | "warning" | "evacuate" | "drill";
export type EarthquakeScenarioStatus = "standby" | "minor_tremor" | "severe_quake" | "evacuate";
export type FloodStage = "normal" | "advisory" | "warning" | "severe_inundation";
export type CycloneScenarioStatus =
  "standby" | "cyclone_watch" | "gale_warning" | "eyewall_active" | "all_clear";
export type DoorStatus = "secure" | "open" | "tampered_blocked";
export type EmergencyScenarioStatus = "normal" | "alert" | "lockdown" | "sos_dispatch";

export interface FireTelemetry {
  smokePpm: number; // 20 - 500 PPM (MQ-2 demonstration)
  tempC: number; // 15 - 85 °C (DHT22 demonstration)
  humidity: number; // 10 - 95 % (DHT22 demonstration)
  fireScenarioStatus: FireScenarioStatus;
}

export interface EarthquakeTelemetry {
  seismicAcceleration: number; // 0 - 300 gal (cm/s², ADXL345 demonstration)
  structuralTilt: number; // 0 - 10° deflection (MPU-6050 demonstration)
  isShaking: boolean;
  earthquakeScenarioStatus: EarthquakeScenarioStatus;
}

export interface FloodTelemetry {
  waterLevelCm: number; // 0 - 200 cm (HC-SR04 demonstration)
  rainfallMmHr: number; // 0 - 120 mm/hr (Tipping-bucket demonstration)
  floodStage: FloodStage;
}

export interface CycloneTelemetry {
  windSpeedKmh: number; // 0 - 180 km/h (Anemometer demonstration)
  pressureHpa: number; // 920 - 1020 hPa (BMP280 demonstration)
  cycloneRainfallMmHr: number; // 0 - 150 mm/hr
  cycloneScenarioStatus: CycloneScenarioStatus;
}

export interface GeneralEmergencyTelemetry {
  emergencyAlarmActive: boolean;
  doorStatus: DoorStatus;
  callPointActive: boolean;
  emergencyScenarioStatus: EmergencyScenarioStatus;
}

export interface MultiHazardTelemetryState {
  scenarioKey: CampusScenarioKey;
  drillActive: boolean;
  fire: FireTelemetry;
  earthquake: EarthquakeTelemetry;
  flood: FloodTelemetry;
  cyclone: CycloneTelemetry;
  general: GeneralEmergencyTelemetry;
}

// Full interface exposed by useCampusSafety hook
export interface CampusSafetyState {
  // Backward compatibility properties for existing fire simulation & floor plan
  scenarioKey: CampusScenarioKey;
  activeScenario: CampusScenario;
  drillActive: boolean;
  smokePpm: number;
  tempC: number;
  setScenario: (key: CampusScenarioKey) => void;
  setDrillActive: (active: boolean) => void;
  setSmokePpm: (ppm: number) => void;
  setTempC: (temp: number) => void;

  // Multi-hazard telemetry models
  fire: FireTelemetry;
  earthquake: EarthquakeTelemetry;
  flood: FloodTelemetry;
  cyclone: CycloneTelemetry;
  general: GeneralEmergencyTelemetry;

  // Controlled hazard setters with bounds checking & validation
  setFireTelemetry: (partial: Partial<FireTelemetry>) => void;
  setEarthquakeTelemetry: (partial: Partial<EarthquakeTelemetry>) => void;
  setFloodTelemetry: (partial: Partial<FloodTelemetry>) => void;
  setCycloneTelemetry: (partial: Partial<CycloneTelemetry>) => void;
  setGeneralEmergencyTelemetry: (partial: Partial<GeneralEmergencyTelemetry>) => void;
  resetAllToNominal: () => void;
}

// Helper to clamp values strictly within educational ranges
export function clamp(val: number, min: number, max: number): number {
  if (isNaN(val)) return min;
  return Math.min(Math.max(val, min), max);
}

// Compute Modified Mercalli Intensity educational estimate from gal (cm/s²)
export function galToEstimatedMmi(gal: number): {
  mmi: string;
  description: string;
  tone: "emerald" | "blue" | "amber" | "orange" | "red";
} {
  if (gal < 1.4) {
    return { mmi: "I", description: "Not Felt (Instrumental Only)", tone: "emerald" };
  } else if (gal < 3.9) {
    return { mmi: "II - III", description: "Weak / Light Tremor", tone: "blue" };
  } else if (gal < 9.2) {
    return { mmi: "IV", description: "Moderate Shaking (Dishes Rattle)", tone: "amber" };
  } else if (gal < 34) {
    return { mmi: "V", description: "Strong Shaking (Felt by All)", tone: "orange" };
  } else if (gal < 65) {
    return { mmi: "VI", description: "Very Strong (Minor Wall Plaster Cracks)", tone: "orange" };
  } else if (gal < 124) {
    return { mmi: "VII", description: "Severe (Moderate Structural Damage)", tone: "red" };
  } else {
    return { mmi: "VIII+", description: "Violent Shaking (Major Structural Risk)", tone: "red" };
  }
}

// Global in-memory broadcast bus for campus state across components in same browser session
const NOMINAL_FIRE: FireTelemetry = {
  smokePpm: 35,
  tempC: 22.4,
  humidity: 48,
  fireScenarioStatus: "normal",
};

const NOMINAL_EARTHQUAKE: EarthquakeTelemetry = {
  seismicAcceleration: 1.2,
  structuralTilt: 0.05,
  isShaking: false,
  earthquakeScenarioStatus: "standby",
};

const NOMINAL_FLOOD: FloodTelemetry = {
  waterLevelCm: 4,
  rainfallMmHr: 0,
  floodStage: "normal",
};

const NOMINAL_CYCLONE: CycloneTelemetry = {
  windSpeedKmh: 12,
  pressureHpa: 1013,
  cycloneRainfallMmHr: 0,
  cycloneScenarioStatus: "standby",
};

const NOMINAL_GENERAL: GeneralEmergencyTelemetry = {
  emergencyAlarmActive: false,
  doorStatus: "secure",
  callPointActive: false,
  emergencyScenarioStatus: "normal",
};

// Initial state starts with room-304 active drill to preserve existing demonstration setup
let globalState: MultiHazardTelemetryState = {
  scenarioKey: "room-304",
  drillActive: true,
  fire: {
    smokePpm: 245,
    tempC: 43.5,
    humidity: 55,
    fireScenarioStatus: "drill",
  },
  earthquake: { ...NOMINAL_EARTHQUAKE },
  flood: { ...NOMINAL_FLOOD },
  cyclone: { ...NOMINAL_CYCLONE },
  general: { ...NOMINAL_GENERAL },
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

export function resetCampusSafetyState() {
  globalState = {
    scenarioKey: "normal",
    drillActive: false,
    fire: { ...NOMINAL_FIRE },
    earthquake: { ...NOMINAL_EARTHQUAKE },
    flood: { ...NOMINAL_FLOOD },
    cyclone: { ...NOMINAL_CYCLONE },
    general: { ...NOMINAL_GENERAL },
  };
  notify();
}

export function useCampusSafety(): CampusSafetyState {
  const [state, setState] = useState<MultiHazardTelemetryState>(globalState);

  useEffect(() => {
    const listener = () => setState({ ...globalState });
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Backward compatible fire scenario switch
  const setScenario = (key: CampusScenarioKey) => {
    const sc = SCENARIOS[key];
    const isNormal = key === "normal";
    globalState = {
      ...globalState,
      scenarioKey: key,
      drillActive: !isNormal,
      fire: {
        smokePpm: sc.smokePpm,
        tempC: sc.tempC,
        humidity: isNormal ? 48 : 58,
        fireScenarioStatus: isNormal ? "normal" : "drill",
      },
    };
    notify();
  };

  const setDrillActive = (active: boolean) => {
    globalState = {
      ...globalState,
      drillActive: active,
      fire: {
        ...globalState.fire,
        smokePpm: active ? Math.max(180, globalState.fire.smokePpm) : 38,
        tempC: active ? Math.max(38, globalState.fire.tempC) : 22.5,
        fireScenarioStatus: active ? "drill" : "normal",
      },
    };
    notify();
  };

  const setSmokePpm = (smokePpm: number) => {
    const clamped = clamp(smokePpm, 20, 500);
    const fireStatus: FireScenarioStatus =
      clamped > 200 ? "evacuate" : clamped > 100 ? "warning" : "normal";
    globalState = {
      ...globalState,
      fire: {
        ...globalState.fire,
        smokePpm: clamped,
        fireScenarioStatus: globalState.drillActive ? "drill" : fireStatus,
      },
    };
    notify();
  };

  const setTempC = (tempC: number) => {
    const clamped = clamp(tempC, 15, 85);
    const fireStatus: FireScenarioStatus =
      clamped > 50 ? "evacuate" : clamped > 35 ? "warning" : "normal";
    globalState = {
      ...globalState,
      fire: {
        ...globalState.fire,
        tempC: clamped,
        fireScenarioStatus: globalState.drillActive ? "drill" : fireStatus,
      },
    };
    notify();
  };

  // Multi-hazard controlled setters
  const setFireTelemetry = (partial: Partial<FireTelemetry>) => {
    const smokePpm =
      partial.smokePpm !== undefined ? clamp(partial.smokePpm, 20, 500) : globalState.fire.smokePpm;
    const tempC =
      partial.tempC !== undefined ? clamp(partial.tempC, 15, 85) : globalState.fire.tempC;
    const humidity =
      partial.humidity !== undefined ? clamp(partial.humidity, 10, 95) : globalState.fire.humidity;

    let fireScenarioStatus = partial.fireScenarioStatus;
    if (!fireScenarioStatus) {
      if (globalState.drillActive) {
        fireScenarioStatus = "drill";
      } else if (smokePpm > 200 || tempC > 50) {
        fireScenarioStatus = "evacuate";
      } else if (smokePpm > 100 || tempC > 35) {
        fireScenarioStatus = "warning";
      } else {
        fireScenarioStatus = "normal";
      }
    }

    globalState = {
      ...globalState,
      fire: { smokePpm, tempC, humidity, fireScenarioStatus },
    };
    notify();
  };

  const setEarthquakeTelemetry = (partial: Partial<EarthquakeTelemetry>) => {
    const seismicAcceleration =
      partial.seismicAcceleration !== undefined
        ? clamp(partial.seismicAcceleration, 0, 300)
        : globalState.earthquake.seismicAcceleration;
    const structuralTilt =
      partial.structuralTilt !== undefined
        ? clamp(partial.structuralTilt, 0, 15)
        : globalState.earthquake.structuralTilt;
    const isShaking =
      partial.isShaking !== undefined ? partial.isShaking : seismicAcceleration > 5.0;

    let earthquakeScenarioStatus = partial.earthquakeScenarioStatus;
    if (!earthquakeScenarioStatus) {
      if (seismicAcceleration >= 150 || structuralTilt >= 4.0) {
        earthquakeScenarioStatus = "evacuate";
      } else if (seismicAcceleration >= 50 || structuralTilt >= 1.5) {
        earthquakeScenarioStatus = "severe_quake";
      } else if (seismicAcceleration >= 10 || isShaking) {
        earthquakeScenarioStatus = "minor_tremor";
      } else {
        earthquakeScenarioStatus = "standby";
      }
    }

    globalState = {
      ...globalState,
      earthquake: {
        seismicAcceleration,
        structuralTilt,
        isShaking,
        earthquakeScenarioStatus,
      },
    };
    notify();
  };

  const setFloodTelemetry = (partial: Partial<FloodTelemetry>) => {
    const waterLevelCm =
      partial.waterLevelCm !== undefined
        ? clamp(partial.waterLevelCm, 0, 250)
        : globalState.flood.waterLevelCm;
    const rainfallMmHr =
      partial.rainfallMmHr !== undefined
        ? clamp(partial.rainfallMmHr, 0, 150)
        : globalState.flood.rainfallMmHr;

    let floodStage = partial.floodStage;
    if (!floodStage) {
      if (waterLevelCm >= 100 || rainfallMmHr >= 70) {
        floodStage = "severe_inundation";
      } else if (waterLevelCm >= 50 || rainfallMmHr >= 40) {
        floodStage = "warning";
      } else if (waterLevelCm >= 20 || rainfallMmHr >= 15) {
        floodStage = "advisory";
      } else {
        floodStage = "normal";
      }
    }

    globalState = {
      ...globalState,
      flood: { waterLevelCm, rainfallMmHr, floodStage },
    };
    notify();
  };

  const setCycloneTelemetry = (partial: Partial<CycloneTelemetry>) => {
    const windSpeedKmh =
      partial.windSpeedKmh !== undefined
        ? clamp(partial.windSpeedKmh, 0, 220)
        : globalState.cyclone.windSpeedKmh;
    const pressureHpa =
      partial.pressureHpa !== undefined
        ? clamp(partial.pressureHpa, 900, 1030)
        : globalState.cyclone.pressureHpa;
    const cycloneRainfallMmHr =
      partial.cycloneRainfallMmHr !== undefined
        ? clamp(partial.cycloneRainfallMmHr, 0, 180)
        : globalState.cyclone.cycloneRainfallMmHr;

    let cycloneScenarioStatus = partial.cycloneScenarioStatus;
    if (!cycloneScenarioStatus) {
      if (windSpeedKmh >= 120 || pressureHpa <= 940) {
        cycloneScenarioStatus = "eyewall_active";
      } else if (windSpeedKmh >= 65 || pressureHpa <= 980) {
        cycloneScenarioStatus = "gale_warning";
      } else if (windSpeedKmh >= 40 || pressureHpa <= 1000) {
        cycloneScenarioStatus = "cyclone_watch";
      } else {
        cycloneScenarioStatus = "standby";
      }
    }

    globalState = {
      ...globalState,
      cyclone: {
        windSpeedKmh,
        pressureHpa,
        cycloneRainfallMmHr,
        cycloneScenarioStatus,
      },
    };
    notify();
  };

  const setGeneralEmergencyTelemetry = (partial: Partial<GeneralEmergencyTelemetry>) => {
    const doorStatus = partial.doorStatus ?? globalState.general.doorStatus;
    const callPointActive =
      partial.callPointActive !== undefined
        ? partial.callPointActive
        : globalState.general.callPointActive;
    const emergencyAlarmActive =
      partial.emergencyAlarmActive !== undefined
        ? partial.emergencyAlarmActive
        : globalState.general.emergencyAlarmActive;

    let emergencyScenarioStatus = partial.emergencyScenarioStatus;
    if (!emergencyScenarioStatus) {
      if (callPointActive || emergencyAlarmActive) {
        emergencyScenarioStatus = "sos_dispatch";
      } else if (doorStatus === "tampered_blocked") {
        emergencyScenarioStatus = "alert";
      } else {
        emergencyScenarioStatus = "normal";
      }
    }

    globalState = {
      ...globalState,
      general: {
        emergencyAlarmActive,
        doorStatus,
        callPointActive,
        emergencyScenarioStatus,
      },
    };
    notify();
  };

  const resetAllToNominal = () => {
    globalState = {
      scenarioKey: "normal",
      drillActive: false,
      fire: { ...NOMINAL_FIRE },
      earthquake: { ...NOMINAL_EARTHQUAKE },
      flood: { ...NOMINAL_FLOOD },
      cyclone: { ...NOMINAL_CYCLONE },
      general: { ...NOMINAL_GENERAL },
    };
    notify();
  };

  return {
    // Backward-compatible properties
    scenarioKey: state.scenarioKey,
    activeScenario: SCENARIOS[state.scenarioKey],
    drillActive: state.drillActive,
    smokePpm: state.fire.smokePpm,
    tempC: state.fire.tempC,
    setScenario,
    setDrillActive,
    setSmokePpm,
    setTempC,

    // Multi-hazard state blocks
    fire: state.fire,
    earthquake: state.earthquake,
    flood: state.flood,
    cyclone: state.cyclone,
    general: state.general,

    // Multi-hazard updater methods
    setFireTelemetry,
    setEarthquakeTelemetry,
    setFloodTelemetry,
    setCycloneTelemetry,
    setGeneralEmergencyTelemetry,
    resetAllToNominal,
  };
}
