// ReadySphere Interactive Flood Simulation Centre
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// Capstone Disaster Preparedness Simulation Engine · Milestone 2

import React, { useState, useEffect, useRef } from "react";
import {
  Waves,
  CloudRain,
  AlertTriangle,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Clock,
  Compass,
  ArrowRight,
  HelpCircle,
  Building,
  Radio,
  Award,
  BookOpen,
  Info,
  Footprints,
  Eye,
  CheckSquare,
  ShieldAlert,
  ZapOff,
} from "lucide-react";
import { toast } from "sonner";
import { useCampusSafety, FloodStage } from "@/lib/campus-safety-state";
import { useStudentProgress, DEFAULT_FLOOD_CHECKLIST } from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export interface FloodCentreProps {
  onBackToModules?: () => void;
}

export type FloodTab =
  "simulation" | "warning-stages" | "risk-zones" | "flood-decisions" | "evacuation" | "quiz";

interface FloodScenarioPreset {
  id: string;
  name: string;
  location: string;
  waterLevelCm: number;
  rainfallMmHr: number;
  stage: FloodStage;
  description: string;
  durationSec: number;
}

const FLOOD_SCENARIOS: FloodScenarioPreset[] = [
  {
    id: "sc-advisory",
    name: "Monsoon Inflow Advisory (South Culvert Pooling)",
    location: "Campus South Stormwater Culvert & Low Retention Pond",
    waterLevelCm: 32,
    rainfallMmHr: 22,
    stage: "advisory",
    description:
      "Continuous monsoon rainfall causes surface water pooling around the perimeter road and south drainage culverts. Ground is saturated; students observe water buildup and monitor drains.",
    durationSec: 45,
  },
  {
    id: "sc-warning",
    name: "Flash-Flood Warning (Basement Lab Exposure)",
    location: "Engineering Academic Block Basement Inundation Sump",
    waterLevelCm: 72,
    rainfallMmHr: 54,
    stage: "warning",
    description:
      "Intense precipitation exceeds campus drainage capacity. Water reaches basement entrance thresholds and covers low walkways. Ground-level pathways become hazardous; basement access is sealed.",
    durationSec: 60,
  },
  {
    id: "sc-inundation",
    name: "Severe Campus Inundation (Cloudburst Drill)",
    location: "Central Campus Commons & Main Egress Gate 1",
    waterLevelCm: 135,
    rainfallMmHr: 92,
    stage: "severe_inundation",
    description:
      "Torrential cloudburst results in rapid multi-decimetre water rise. Low-lying ground corridors are submerged and impassable. Immediate vertical evacuation to Floor 1+ academic skybridges is mandated.",
    durationSec: 75,
  },
];

// Interactive Flood Risk Elements
interface FloodRiskArea {
  id: string;
  title: string;
  location: string;
  elevation: string;
  identified: boolean;
  hazardDescription: string;
  safetyAction: string;
}

// Flood Decision Scenarios
interface FloodDecisionScenario {
  id: number;
  prompt: string;
  options: {
    label: string;
    correct: boolean;
    feedback: string;
  }[];
}

const FLOOD_DECISIONS: FloodDecisionScenario[] = [
  {
    id: 1,
    prompt:
      "You need to reach the library across the quad. The pathway is covered in 20 cm of fast-moving brownish floodwater. What is your choice?",
    options: [
      {
        label: "Take off your shoes and wade quickly across the 20 cm stream.",
        correct: false,
        feedback:
          "DANGEROUS & INCORRECT: Remember 'Turn Around, Don't Drown'! Just 15 cm (6 inches) of moving water can sweep an adult off their feet. Hidden dangers like displaced manhole covers, sharp debris, and submerged live wires cannot be seen through turbid water.",
      },
      {
        label:
          "Turn around and use the covered second-floor pedestrian skybridge linking the academic blocks.",
        correct: true,
        feedback:
          "CORRECT: Never walk through moving floodwater. Rerouting across elevated skybridges or waiting for authorized escort prevents drowning and structural entrapment.",
      },
      {
        label: "Push a classmate's motorcycle or bicycle through the water to test its depth.",
        correct: false,
        feedback:
          "INCORRECT: Attempting to traverse or push equipment through floodwater risks both personal safety and equipment loss.",
      },
    ],
  },
  {
    id: 2,
    prompt:
      "Water begins seeping through basement doors where the campus computer servers and backup electrical panels are located. What should students do?",
    options: [
      {
        label:
          "Enter the basement to flip the main electrical circuit breakers and rescue laptop chargers.",
        correct: false,
        feedback:
          "STRICTLY FORBIDDEN: Unqualified students must NEVER touch electrical distribution panels or enter water-logged basements. Water conducts electricity; submerged wiring poses lethal electrocution risks.",
      },
      {
        label:
          "Immediately alert campus facilities/security from an elevated dry area and proceed upstairs.",
        correct: true,
        feedback:
          "CORRECT: Only licensed electrical engineers with rubber dielectric PPE and campus safety officers may handle electrical isolation. Students must evacuate vertically immediately.",
      },
      {
        label: "Grab sandbags from outside and stack them inside the submerged room.",
        correct: false,
        feedback:
          "INCORRECT: Entering a flooded basement to place sandbags traps occupants if water surges suddenly.",
      },
    ],
  },
  {
    id: 3,
    prompt:
      "Campus PA sounds a Severe Inundation Alert. Ground floor exit gates are submerged by 1.2 metres of storm runoff. What is the safe protocol?",
    options: [
      {
        label: "Swim toward the main campus gates to catch a public bus.",
        correct: false,
        feedback:
          "DEADLY & INCORRECT: Swimming in storm runoff exposes you to torrential drainage suction, open culverts, contaminants, and floating debris.",
      },
      {
        label:
          "Execute vertical evacuation: move calmly to Floor 2 or 3 of the reinforced academic block and await official emergency boat/personnel clearance.",
        correct: true,
        feedback:
          "CORRECT: When horizontal exit paths are flooded and impassable, vertical evacuation to upper reinforced concrete floors provides safe refuge while keeping occupants dry and accessible for rescue.",
      },
      {
        label: "Climb onto the roof of a parked car in the courtyard.",
        correct: false,
        feedback:
          "INCORRECT: Parked cars float easily in 30+ cm of water and can roll or be swept into drains.",
      },
    ],
  },
];

// Flood Quiz Questions
const FLOOD_QUIZ_QUESTIONS = [
  {
    id: 1,
    question:
      "What is the life-saving rule regarding walking or driving through moving floodwater?",
    options: [
      "Walk fast if water is below knee level.",
      "'Turn Around, Don't Drown' — never walk or drive through moving water.",
      "Always remove footwear before stepping into floodwaters.",
      "Drive fast so vehicle momentum carries you across.",
    ],
    answer: 1,
    explanation:
      "The National Weather Service and disaster management agencies emphasize 'Turn Around, Don't Drown'. Just 15 cm (6 inches) of moving floodwater can knock down an adult, and 30 cm can float most passenger cars.",
  },
  {
    id: 2,
    question: "What are the three educational demonstration flood stages used in ReadySphere?",
    options: [
      "Level 1, Level 2, Level 3",
      "Advisory, Warning, and Severe Inundation",
      "Minor Rain, Major Rain, Hurricane",
      "Drizzle, Puddle, Tsunami",
    ],
    answer: 1,
    explanation:
      "ReadySphere structures flood training into Advisory (culvert pooling), Warning (ground floor threats), and Severe Inundation (impassable ground routes requiring vertical refuge). These are educational simulation stages.",
  },
  {
    id: 3,
    question:
      "Why are flooded basements and electrical sub-stations extremely hazardous during storm events?",
    options: [
      "Because Wi-Fi signals drop when water covers cables.",
      "Because water conducts electricity, creating silent lethal electrocution risks, and sudden water surges can trap occupants beneath ground level.",
      "Because basements have lower air pressure during storms.",
      "Because computers overheat in wet conditions.",
    ],
    answer: 1,
    explanation:
      "Submerged electrical equipment can energize floodwaters with lethal voltage without any visible sparks or warning. Water entering stairwells also rapidly blocks the only egress from a basement.",
  },
  {
    id: 4,
    question: "What is 'Vertical Evacuation' in the context of campus flood preparedness?",
    options: [
      "Using a helicopter to leave campus immediately.",
      "Moving occupants upward to higher floors (Floor 2+) of a structurally sound building when ground-level escape routes are submerged.",
      "Climbing trees around the sports field.",
      "Taking an elevator straight to the rooftop.",
    ],
    answer: 1,
    explanation:
      "When surrounding campus roads and exits are inundated, vertical evacuation to upper floors of multi-story concrete structures keeps occupants safe from floodwaters until waters recede or rescue arrives.",
  },
  {
    id: 5,
    question:
      "Which simulated virtual IoT sensors in ReadySphere track flood risk and precipitation intensity?",
    options: [
      "MQ-2 and DHT22",
      "HC-SR04 ultrasonic water-level sensor and tipping-bucket rain gauge",
      "ADXL345 and MPU-6050",
      "Magnetic door contact and PIR sensor",
    ],
    answer: 1,
    explanation:
      "IOT-FLOD-05 (HC-SR04 ultrasonic rangefinder) measures water height in retention basins/culverts, while IOT-RAIN-06 (tipping-bucket rain gauge) monitors rainfall rate in mm/hour.",
  },
];

export function FloodCentre({ onBackToModules }: FloodCentreProps) {
  const { user } = useAuth();
  const { flood, setFloodTelemetry, resetAllToNominal } = useCampusSafety();

  const { completeLesson, saveQuizResult, saveSimulationResult, toggleChecklistItem, isPersisted } =
    useStudentProgress();

  const [activeTab, setActiveTab] = useState<FloodTab>("simulation");
  const [selectedScenario, setSelectedScenario] = useState<FloodScenarioPreset>(
    FLOOD_SCENARIOS[0]!,
  );
  const [isSimRunning, setIsSimRunning] = useState<boolean>(false);
  const [simTimer, setSimTimer] = useState<number>(0);
  const [simCompleted, setSimCompleted] = useState<boolean>(false);
  const [simScore, setSimScore] = useState<number>(0);

  // Dynamic animation water level (interpolated during drill)
  const [animatedWaterCm, setAnimatedWaterCm] = useState<number>(flood.waterLevelCm);

  // Risk Areas State
  const [riskAreas, setRiskAreas] = useState<FloodRiskArea[]>([
    {
      id: "ra1",
      title: "Stormwater Retention Basin & South Culvert",
      location: "Campus Perimeter South Border",
      elevation: "Lowest Campus Point (-1.5m relative elevation)",
      identified: false,
      hazardDescription:
        "Collects runoff from the entire academic quad. High risk of torrential overflow, rapid current suction, and perimeter fence collapse.",
      safetyAction:
        "Maintain 15-metre buffer zone. Never approach culvert intake grates during rainfall.",
    },
    {
      id: "ra2",
      title: "Engineering Block Basement Storage & Sump",
      location: "Building B Sub-Grade Level",
      elevation: "Below Ground Level (-3.0m elevation)",
      identified: false,
      hazardDescription:
        "Gravity runoff pools into the stairwell lightwells. Inundation risk threatens computer archives and primary electrical feeders.",
      safetyAction:
        "Deploy flood barrier gates and initiate immediate vertical evacuation to Floor 1.",
    },
    {
      id: "ra3",
      title: "Central Dining Hall Low-Lying Pathway",
      location: "Student Amenities Quad Egress",
      elevation: "Ground Level Surface Depression",
      identified: false,
      hazardDescription:
        "Pedestrian dip where water pools up to 40 cm. Murky water hides displaced concrete drainage slabs and sharp debris.",
      safetyAction:
        "Close pedestrian path and redirect foot traffic via elevated covered walkways.",
    },
    {
      id: "ra4",
      title: "Main Entrance Gate 1 Low Crossing",
      location: "Campus North Egress / Anekal Highway Junction",
      elevation: "Perimeter Inundation Zone",
      identified: false,
      hazardDescription:
        "Highway runoff backs up into the university entrance. Fast-moving stream capable of stranding two-wheelers and sedans.",
      safetyAction:
        "Halt external vehicle egress. Direct campus community to designated elevated assembly halls.",
    },
  ]);
  const [selectedRisk, setSelectedRisk] = useState<FloodRiskArea | null>(null);

  // Decision Scenarios State
  const [decisionAnswers, setDecisionAnswers] = useState<Record<number, number>>({});

  // Checklist State
  const [checklist, setChecklist] = useState(DEFAULT_FLOOD_CHECKLIST);

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);

  // Timer Ref
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync internal animated water level
  useEffect(() => {
    setAnimatedWaterCm(flood.waterLevelCm);
  }, [flood.waterLevelCm]);

  // Manage Simulation Timer
  useEffect(() => {
    if (isSimRunning) {
      timerRef.current = setInterval(() => {
        setSimTimer((prev) => {
          if (prev >= selectedScenario.durationSec) {
            handleCompleteSimulation();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isSimRunning, selectedScenario]);

  // Simulation Lifecycle Handlers
  const handleStartSimulation = () => {
    setIsSimRunning(true);
    setSimCompleted(false);

    // Update shared multi-hazard state
    setFloodTelemetry({
      waterLevelCm: selectedScenario.waterLevelCm,
      rainfallMmHr: selectedScenario.rainfallMmHr,
      floodStage: selectedScenario.stage,
    });

    toast.error(`Flood Drill Active: ${selectedScenario.name}`, {
      description: `Simulated water level rising to ${selectedScenario.waterLevelCm} cm. Rainfall: ${selectedScenario.rainfallMmHr} mm/hr.`,
    });
  };

  const handlePauseSimulation = () => {
    setIsSimRunning(false);
    toast.info("Flood simulation paused.");
  };

  const handleResetSimulation = () => {
    setIsSimRunning(false);
    setSimTimer(0);
    setSimCompleted(false);
    setSimScore(0);
    resetAllToNominal();
    toast.success("Flood simulation reset to baseline normal conditions.");
  };

  const handleCompleteSimulation = async () => {
    setIsSimRunning(false);
    setSimCompleted(true);

    const calculatedScore = Math.max(
      78,
      Math.min(97, Math.round(98 - selectedScenario.waterLevelCm * 0.1)),
    );
    setSimScore(calculatedScore);

    // Persist to Supabase
    await saveSimulationResult(selectedScenario.name, calculatedScore);
    await completeLesson(
      201,
      true,
      "Flood Preparedness",
      "Understanding Inundation & Cloudburst Meteorology",
      50,
    );

    toast.success(`Flood Drill Completed! Score: ${calculatedScore}%`, {
      description: `Results persisted to database for ${selectedScenario.name}.`,
    });
  };

  // Identify Risk Area
  const handleIdentifyRisk = (area: FloodRiskArea) => {
    setRiskAreas((prev) => prev.map((r) => (r.id === area.id ? { ...r, identified: true } : r)));
    setSelectedRisk(area);
    toast.success(`Identified Risk Zone: ${area.title}!`);
  };

  // Checklist Item Toggle
  const handleToggleChecklist = async (id: string) => {
    const updated = checklist.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item,
    );
    setChecklist(updated);
    await toggleChecklistItem(id, "Campus Monsoon & Flood Safety Checklist");
  };

  // Quiz Answer Selection
  const handleSelectQuizAnswer = (qId: number, optionIdx: number) => {
    if (quizSubmitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    let correctCount = 0;
    FLOOD_QUIZ_QUESTIONS.forEach((q) => {
      if (quizAnswers[q.id] === q.answer) {
        correctCount += 1;
      }
    });

    const scorePct = Math.round((correctCount / FLOOD_QUIZ_QUESTIONS.length) * 100);
    setQuizScore(scorePct);
    setQuizSubmitted(true);

    // Persist to Supabase
    await saveQuizResult("Flood Preparedness Quiz", correctCount, FLOOD_QUIZ_QUESTIONS.length);
    await completeLesson(
      207,
      true,
      "Flood Preparedness",
      "Final Flood Preparedness Assessment",
      120,
    );

    if (scorePct >= 70) {
      toast.success(
        `Flood Quiz Passed! Score: ${correctCount}/${FLOOD_QUIZ_QUESTIONS.length} (${scorePct}%)`,
      );
    } else {
      toast.warning(
        `Quiz Score: ${correctCount}/${FLOOD_QUIZ_QUESTIONS.length}. Retake to achieve certification.`,
      );
    }
  };

  const handleRetakeQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizScore(0);
  };

  // Helper for stage styling
  const getStageBadge = (stage: FloodStage) => {
    switch (stage) {
      case "severe_inundation":
        return {
          label: "SEVERE INUNDATION STAGE",
          color: "bg-red-100 text-red-800 border-red-300 animate-pulse",
          desc: "Water level ≥ 100 cm. Ground routes impassable. Immediate vertical evacuation required.",
        };
      case "warning":
        return {
          label: "FLOOD WARNING STAGE",
          color: "bg-amber-100 text-amber-800 border-amber-300",
          desc: "Water level 50–99 cm. Culvert overflow; low corridors threatened; basement access restricted.",
        };
      case "advisory":
        return {
          label: "FLOOD ADVISORY STAGE",
          color: "bg-blue-100 text-blue-800 border-blue-300",
          desc: "Water level 20–49 cm. Stormwater culverts near capacity; pooling in low-lying pathways.",
        };
      default:
        return {
          label: "NORMAL STANDBY",
          color: "bg-emerald-100 text-emerald-800 border-emerald-300",
          desc: "Water level < 20 cm. Normal campus drainage operation.",
        };
    }
  };

  const currentStageInfo = getStageBadge(flood.floodStage);

  return (
    <div className="space-y-6">
      {/* 1. PERSISTENT DISCLAIMER BANNER */}
      <div className="rounded-2xl border-2 border-blue-400 bg-blue-50/80 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="size-5 text-blue-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <p className="text-xs font-black tracking-wide text-blue-900 uppercase">
                VIRTUAL FLOOD DEMONSTRATION – SIMULATED HYDROLOGY – NO PHYSICAL HARDWARE CONNECTED
              </p>
              <p className="text-[11px] text-blue-800 leading-relaxed mt-0.5">
                ReadySphere Educational Simulation Engine · Alliance University – Central Campus
                capstone demonstration. Warning stages and water heights are prototype educational
                demonstration benchmarks, not official municipal government classifications. No
                specific water depth should ever be considered universally safe.
              </p>
            </div>
          </div>
          {isPersisted && (
            <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-300">
              Supabase Cloud Sync Active
            </span>
          )}
        </div>
      </div>

      {/* 2. CENTRE HEADER & NAV TABS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-xl bg-blue-100 text-blue-800">
              <Waves className="size-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                Flood Simulation & Hydrological Safety Centre
              </h1>
              <p className="text-xs text-slate-500">
                Simulated ultrasonic water-level monitoring, three-tier warning stages, risk zoning,
                and vertical evacuation drills.
              </p>
            </div>
          </div>
        </div>

        {onBackToModules && (
          <Button
            variant="outline"
            size="sm"
            onClick={onBackToModules}
            className="text-xs font-semibold"
          >
            All Disaster Modules
          </Button>
        )}
      </div>

      {/* SUB-TABS */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2 text-xs font-bold">
        {[
          { key: "simulation" as FloodTab, label: "Live Flood Simulator", icon: Play },
          {
            key: "warning-stages" as FloodTab,
            label: "3-Tier Warning Stages",
            icon: AlertTriangle,
          },
          { key: "risk-zones" as FloodTab, label: "Campus Risk Spotter", icon: Eye },
          { key: "flood-decisions" as FloodTab, label: "Response Decisions", icon: HelpCircle },
          { key: "evacuation" as FloodTab, label: "Vertical Evacuation", icon: Footprints },
          { key: "quiz" as FloodTab, label: "Flood Assessment", icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 transition-all ${
                isActive
                  ? "bg-blue-600 text-white shadow-xs font-extrabold"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE FLOOD SIMULATOR & TELEMETRY */}
      {activeTab === "simulation" && (
        <div className="space-y-6 animate-fade-in">
          {/* Scenario Selector Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Educational Flood Drill
                </h3>
                <p className="text-xs text-slate-500">
                  Select a precipitation scenario to drive the ultrasonic water level and rain rate
                  models.
                </p>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                {!isSimRunning ? (
                  <Button
                    size="sm"
                    onClick={handleStartSimulation}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-1.5"
                  >
                    <Play className="size-3.5" /> Start Flood Drill
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={handlePauseSimulation}
                    className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold gap-1.5"
                  >
                    <Pause className="size-3.5" /> Pause Drill
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleResetSimulation}
                  className="text-xs font-semibold gap-1.5"
                >
                  <RotateCcw className="size-3.5" /> Reset
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {FLOOD_SCENARIOS.map((sc) => {
                const isSelected = selectedScenario.id === sc.id;
                return (
                  <div
                    key={sc.id}
                    onClick={() => {
                      if (!isSimRunning) setSelectedScenario(sc);
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/70 shadow-xs"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-blue-800 bg-blue-100 px-1.5 py-0.5 rounded">
                        {sc.waterLevelCm} cm · {sc.rainfallMmHr} mm/hr
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">
                        {sc.durationSec}s drill
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{sc.name}</h4>
                    <p className="text-[11px] text-slate-500 mt-1">{sc.location}</p>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {sc.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Water Elevation & Cross-Section View */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Elevation Cross-Section Visualizer */}
            <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-900 via-slate-950 to-blue-950 p-6 text-white shadow-md space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-blue-400 animate-ping" />
                  <span className="text-xs font-mono font-bold text-slate-300">
                    CAMPUS TOPOGRAPHY & RETENTION ELEVATION PROFILE
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-slate-400">Drill Time:</span>
                  <span className="font-bold text-blue-400">
                    {simTimer}s / {selectedScenario.durationSec}s
                  </span>
                </div>
              </div>

              {/* Graphic Cross-Section */}
              <div className="relative rounded-2xl border border-slate-800 bg-slate-900/80 p-5 overflow-hidden min-h-[220px] flex flex-col justify-end">
                {/* Elevation Tiers */}
                <div className="space-y-4 z-10 text-xs font-mono">
                  <div className="flex items-center justify-between border-b border-slate-700/60 pb-1 text-emerald-400">
                    <span>Floor 2 & 3: Designated Safe Vertical Refuge (+7.0m)</span>
                    <span className="font-bold text-emerald-400">SECURE ZONE</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-700/60 pb-1 text-slate-300">
                    <span>Floor 1: Academic Skybridges (+3.5m)</span>
                    <span>DRY PASSAGEWAY</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-700/60 pb-1 text-amber-400">
                    <span>Ground Level Commons (+0.0m datum)</span>
                    <span className="font-bold">
                      {flood.waterLevelCm >= 50 ? "THREATENED / POOLED" : "NOMINAL"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-red-400">
                    <span>Basement Labs & South Culvert Basin (-1.5m)</span>
                    <span className="font-bold">
                      {flood.waterLevelCm >= 30 ? "INUNDATION DANGER" : "LOW POOL"}
                    </span>
                  </div>
                </div>

                {/* Animated Rising Water Column Overlay */}
                <div
                  style={{
                    height: `${Math.min(100, Math.max(12, (flood.waterLevelCm / 200) * 100))}%`,
                  }}
                  className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-blue-700/70 via-blue-500/40 to-cyan-400/30 transition-all duration-700 border-t-2 border-cyan-400 flex items-start px-4 pt-1 pointer-events-none"
                >
                  <span className="text-[10px] font-mono font-bold text-white drop-shadow">
                    ▲ SIMULATED INUNDATION LEVEL: {Math.round(flood.waterLevelCm)} CM
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-1">
                <span>Rainfall Intensity: {flood.rainfallMmHr.toFixed(0)} mm/hr</span>
                <span className="text-cyan-400 font-bold">{currentStageInfo.label}</span>
              </div>
            </div>

            {/* Virtual Telemetry Device Gauges */}
            <div className="space-y-4">
              {/* HC-SR04 Water Level Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    IOT-FLOD-05
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      flood.waterLevelCm >= 100
                        ? "bg-red-100 text-red-700 animate-pulse"
                        : flood.waterLevelCm >= 50
                          ? "bg-amber-100 text-amber-700"
                          : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {flood.waterLevelCm >= 100
                      ? "SEVERE FLOOD"
                      : flood.waterLevelCm >= 50
                        ? "WARNING"
                        : "NOMINAL"}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">
                    HC-SR04 Ultrasonic Water Gauge
                  </h4>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {Math.round(flood.waterLevelCm)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">cm inundation</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Culvert Time-of-Flight · Baseline: 4 cm
                  </p>
                </div>
              </div>

              {/* Tipping-Bucket Rain Gauge Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    IOT-RAIN-06
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      flood.rainfallMmHr >= 60
                        ? "bg-red-100 text-red-700"
                        : flood.rainfallMmHr >= 25
                          ? "bg-blue-100 text-blue-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {flood.rainfallMmHr >= 60 ? "TORRENTIAL" : "MODERATE"}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">Tipping-Bucket Rain Gauge</h4>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {flood.rainfallMmHr.toFixed(0)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">mm/hr</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    IMD Thresholds: &gt;64.5 mm/day heavy rainfall
                  </p>
                </div>
              </div>

              {/* Completion Banner */}
              {simCompleted && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    <span>Flood Drill Complete · Score: {simScore}%</span>
                  </div>
                  <p className="text-[11px] text-emerald-700">
                    Simulation result and lesson credit saved to database.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 3-TIER WARNING STAGES */}
      {activeTab === "warning-stages" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                ReadySphere Three-Tier Educational Flood Warning Model
              </h3>
              <p className="text-xs text-slate-500">
                Structured prototype warning tiers teaching graduated emergency posture.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {/* Stage 1 */}
              <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/60 p-5 space-y-3">
                <span className="rounded-md bg-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                  STAGE 1: ADVISORY
                </span>
                <h4 className="font-bold text-base text-blue-950">Surface Drainage Pooling</h4>
                <div className="font-mono text-xs text-blue-800 font-semibold">
                  Water: 20–49 cm · Rain: 15–39 mm/hr
                </div>
                <p className="text-xs text-blue-900 leading-relaxed">
                  Low retention ponds and perimeter road gutters begin pooling. Campus stormwater
                  drains flow at capacity.
                </p>
                <div className="rounded-xl bg-white/80 p-3 text-[11px] text-blue-900 border border-blue-200 space-y-1">
                  <p className="font-bold">Required Actions:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    <li>Monitor official campus safety alerts</li>
                    <li>Inspect basement flood barriers and sump pumps</li>
                    <li>Avoid low-lying sports ground pathways</li>
                  </ul>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5 space-y-3">
                <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  STAGE 2: WARNING
                </span>
                <h4 className="font-bold text-base text-amber-950">Corridor & Basement Risk</h4>
                <div className="font-mono text-xs text-amber-800 font-semibold">
                  Water: 50–99 cm · Rain: 40–69 mm/hr
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  Drainage culverts overflow onto walkways. Water threatens building entrances and
                  sub-grade engineering labs.
                </p>
                <div className="rounded-xl bg-white/80 p-3 text-[11px] text-amber-900 border border-amber-200 space-y-1">
                  <p className="font-bold">Required Actions:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    <li>Seal and restrict all basement access</li>
                    <li>Redirect foot traffic to second-floor skybridges</li>
                    <li>Prepare for possible vertical evacuation</li>
                  </ul>
                </div>
              </div>

              {/* Stage 3 */}
              <div className="rounded-2xl border-2 border-red-300 bg-red-50/70 p-5 space-y-3">
                <span className="rounded-md bg-red-200 px-2 py-0.5 text-[10px] font-bold text-red-900">
                  STAGE 3: SEVERE INUNDATION
                </span>
                <h4 className="font-bold text-base text-red-950">Impassable Ground Routes</h4>
                <div className="font-mono text-xs text-red-800 font-semibold">
                  Water: ≥ 100 cm · Rain: ≥ 70 mm/hr
                </div>
                <p className="text-xs text-red-900 leading-relaxed">
                  Ground floor corridors submerged. Exterior roads impassable. Moving currents can
                  sweep away pedestrians and vehicles.
                </p>
                <div className="rounded-xl bg-white/80 p-3 text-[11px] text-red-900 border border-red-200 space-y-1">
                  <p className="font-bold">Required Actions:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    <li>Mandatory vertical evacuation to Floor 2 or 3</li>
                    <li>Do NOT attempt to wade or swim across grounds</li>
                    <li>Await official rescue boat/personnel clearance</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CAMPUS RISK SPOTTER */}
      {activeTab === "risk-zones" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Campus Hydrological Vulnerability Inspection
                </h3>
                <p className="text-xs text-slate-500">
                  Inspect simulated campus zones to spot low-lying areas, drainage chokepoints, and
                  electrical hazard points.
                </p>
              </div>
              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
                {riskAreas.filter((r) => r.identified).length} / {riskAreas.length} Zones Inspected
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {riskAreas.map((area) => (
                <button
                  key={area.id}
                  onClick={() => handleIdentifyRisk(area)}
                  className={`flex items-start gap-3 rounded-2xl p-4 text-left border transition-all ${
                    area.identified
                      ? "border-blue-400 bg-blue-50/80 text-blue-900"
                      : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800"
                  }`}
                >
                  <div
                    className={`grid size-8 shrink-0 place-items-center rounded-xl text-xs font-bold ${
                      area.identified ? "bg-blue-600 text-white" : "bg-slate-300 text-slate-700"
                    }`}
                  >
                    {area.identified ? "✓" : "!"}
                  </div>
                  <div>
                    <span className="font-bold text-sm block">{area.title}</span>
                    <span className="text-[11px] text-slate-500 block">{area.location}</span>
                    <span className="text-[10px] font-mono text-blue-700 bg-blue-100/70 px-1.5 py-0.2 rounded mt-1 inline-block">
                      Elevation: {area.elevation}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {selectedRisk && (
              <div className="rounded-2xl border border-blue-300 bg-blue-50 p-4 space-y-2 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-blue-950">{selectedRisk.title}</h4>
                  <span className="rounded bg-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                    HYDROLOGICAL RISK
                  </span>
                </div>
                <p className="text-xs text-blue-900 leading-relaxed">
                  <span className="font-bold">Inundation Hazard: </span>
                  {selectedRisk.hazardDescription}
                </p>
                <p className="text-xs text-emerald-900 leading-relaxed font-semibold">
                  <span className="font-bold">Safety Mitigation: </span>
                  {selectedRisk.safetyAction}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: FLOOD RESPONSE DECISIONS */}
      {activeTab === "flood-decisions" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Flood Emergency Decision Scenarios
              </h3>
              <p className="text-xs text-slate-500">
                Apply the 'Turn Around, Don't Drown' rule and evaluate safe response pathways during
                active inundation.
              </p>
            </div>

            {FLOOD_DECISIONS.map((d, qIdx) => {
              const selectedOpt = decisionAnswers[d.id];
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-blue-700 text-white size-6 grid place-items-center text-xs font-bold">
                      {qIdx + 1}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900">{d.prompt}</h4>
                  </div>

                  <div className="space-y-2 pt-1">
                    {d.options.map((opt, optIdx) => {
                      const isChosen = selectedOpt === optIdx;
                      return (
                        <button
                          key={optIdx}
                          onClick={() => {
                            setDecisionAnswers((prev) => ({ ...prev, [d.id]: optIdx }));
                            if (opt.correct) {
                              toast.success("Safe Decision!");
                            } else {
                              toast.error("Unsafe decision for flood waters.");
                            }
                          }}
                          className={`w-full text-left rounded-xl p-3 border text-xs transition-all ${
                            isChosen
                              ? opt.correct
                                ? "border-emerald-500 bg-emerald-50 text-emerald-900 font-bold"
                                : "border-red-400 bg-red-50 text-red-900 font-bold"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {selectedOpt !== undefined && d.options[selectedOpt] && (
                    <div
                      className={`rounded-xl p-3 text-xs leading-relaxed ${
                        d.options[selectedOpt]!.correct
                          ? "bg-emerald-100/70 text-emerald-900 border border-emerald-300 font-medium"
                          : "bg-red-100/70 text-red-900 border border-red-300 font-medium"
                      }`}
                    >
                      {d.options[selectedOpt]!.feedback}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: VERTICAL EVACUATION & CHECKLIST */}
      {activeTab === "evacuation" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Vertical Evacuation Guide */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building className="size-5 text-blue-600" />
                Campus Vertical Evacuation Protocol
              </h3>

              <div className="space-y-3 text-xs">
                {[
                  {
                    num: "1",
                    title: "Recognise Ground-Level Hazards Early",
                    desc: "When rain rate exceeds 40 mm/hr and culverts overflow, ground routes quickly become entrapment traps. Do not wait for water to reach knee height.",
                  },
                  {
                    num: "2",
                    title: "Calmly Move to Upper Reinforced Floors",
                    desc: "Take stairwells to Floor 2 or 3 of multi-story concrete academic blocks. Never attempt to use elevators during flood conditions.",
                  },
                  {
                    num: "3",
                    title: "Strictly Avoid Electrical Infrastructure",
                    desc: "Keep clear of all sub-stations, transformers, generator rooms, and submerged wiring. Water carries fatal current without visible sparks.",
                  },
                  {
                    num: "4",
                    title: "Conserve Mobile Power & Establish Headcount",
                    desc: "Classroom captains conduct roll call. Use emergency text channels rather than continuous video streaming to conserve battery.",
                  },
                  {
                    num: "5",
                    title: "Await Official Clearance Before Descending",
                    desc: "Waters receding does not guarantee safety. Foundations, bridges, and electrical systems must be cleared before re-occupying ground floors.",
                  },
                ].map((s) => (
                  <div
                    key={s.num}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-white font-bold text-xs shrink-0">
                      {s.num}
                    </span>
                    <div>
                      <h4 className="font-bold text-slate-900">{s.title}</h4>
                      <p className="text-slate-600 mt-0.5 leading-relaxed">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Flood Checklist */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckSquare className="size-5 text-blue-600" />
                  Monsoon & Flood Safety Checklist
                </h3>
                <span className="text-xs font-bold text-slate-500">
                  {checklist.filter((i) => i.done).length} / {checklist.length} Complete
                </span>
              </div>

              <div className="space-y-2.5">
                {checklist.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleToggleChecklist(item.id)}
                    className={`w-full flex items-center justify-between rounded-xl p-3 border text-xs text-left transition-all ${
                      item.done
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className={item.done ? "line-through text-slate-500" : "font-medium"}>
                      {item.label}
                    </span>
                    <span
                      className={`grid size-5 place-items-center rounded-md border text-[10px] font-bold ${
                        item.done
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {item.done ? "✓" : ""}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: FLOOD ASSESSMENT & QUIZ */}
      {activeTab === "quiz" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Flood Safety Certification Assessment
                </h3>
                <p className="text-xs text-slate-500">
                  Verify your comprehension of warning stages, moving water dangers, and vertical
                  evacuation.
                </p>
              </div>

              {quizSubmitted && (
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                      quizScore >= 70
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    Score: {quizScore}% ({quizScore >= 70 ? "Passed" : "Needs Review"})
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleRetakeQuiz}
                    className="text-xs"
                  >
                    Retake Quiz
                  </Button>
                </div>
              )}
            </div>

            {/* Questions */}
            <div className="space-y-6">
              {FLOOD_QUIZ_QUESTIONS.map((q, qIdx) => {
                const userChoice = quizAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                  >
                    <div className="flex items-start gap-2">
                      <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-white text-xs font-bold shrink-0">
                        {qIdx + 1}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{q.question}</h4>
                    </div>

                    <div className="space-y-2 pt-1 pl-8">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = userChoice === optIdx;
                        let optionClass =
                          "border-slate-200 bg-white text-slate-700 hover:bg-slate-100";
                        if (quizSubmitted) {
                          if (optIdx === q.answer) {
                            optionClass =
                              "border-emerald-500 bg-emerald-50 text-emerald-900 font-bold";
                          } else if (isSelected) {
                            optionClass = "border-red-400 bg-red-50 text-red-900";
                          }
                        } else if (isSelected) {
                          optionClass = "border-blue-500 bg-blue-50 text-blue-900 font-bold";
                        }

                        return (
                          <button
                            key={optIdx}
                            disabled={quizSubmitted}
                            onClick={() => handleSelectQuizAnswer(q.id, optIdx)}
                            className={`w-full text-left rounded-xl p-3 border text-xs transition-all ${optionClass}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {quizSubmitted && (
                      <div className="ml-8 rounded-xl bg-slate-100 p-3 text-xs text-slate-700 leading-relaxed border border-slate-200">
                        <span className="font-bold text-slate-900">Explanation: </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Submit Quiz Button */}
            {!quizSubmitted && (
              <div className="flex justify-end pt-2">
                <Button
                  onClick={handleSubmitQuiz}
                  disabled={Object.keys(quizAnswers).length < FLOOD_QUIZ_QUESTIONS.length}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  Submit Flood Assessment
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
