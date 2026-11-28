// ReadySphere Interactive Earthquake Simulation Centre
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// Capstone Disaster Preparedness Simulation Engine · Milestone 2

import React, { useState, useEffect, useRef } from "react";
import {
  Activity,
  ShieldAlert,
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
  Flame,
  Award,
  BookOpen,
  Info,
  Footprints,
  Eye,
  CheckSquare,
} from "lucide-react";
import { toast } from "sonner";
import { useCampusSafety, galToEstimatedMmi } from "@/lib/campus-safety-state";
import { useStudentProgress, DEFAULT_EARTHQUAKE_CHECKLIST } from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export interface EarthquakeCentreProps {
  onBackToModules?: () => void;
}

export type EarthquakeTab =
  "simulation" | "drop-cover-hold" | "hazard-id" | "post-quake" | "evacuation" | "quiz";

interface ScenarioPreset {
  id: string;
  name: string;
  location: string;
  accelerationGal: number;
  tiltDeg: number;
  description: string;
  durationSec: number;
}

const EARTHQUAKE_SCENARIOS: ScenarioPreset[] = [
  {
    id: "sc-class",
    name: "Classroom Tremor Drill (Grade 9 Room 204)",
    location: "Academic Block 1 · Floor 2 (Demonstration Layout)",
    accelerationGal: 48,
    tiltDeg: 0.8,
    description:
      "Moderate shaking occurs during standard classroom instruction. Books, water bottles, and loose items fall from desks. Occupants must execute Drop, Cover, and Hold On under student tables.",
    durationSec: 45,
  },
  {
    id: "sc-lab",
    name: "Science Chemistry Laboratory Quake Drill",
    location: "Building B · Science Wing Chemistry Lab 304 (Demonstration)",
    accelerationGal: 95,
    tiltDeg: 1.8,
    description:
      "Severe shaking in chemistry laboratory. Glass beakers rattle, unsecured reagent shelves sway, and ceiling light fixtures swing. Occupants must protect head/neck and stay clear of chemical storage.",
    durationSec: 60,
  },
  {
    id: "sc-campus",
    name: "Campus-Wide Strong Ground Motion & Egress",
    location: "Alliance University – Central Campus Primary Academic Quad",
    accelerationGal: 165,
    tiltDeg: 3.4,
    description:
      "Violent ground motion with structural column deflection. Shaking exceeds 150 gal. Building occupants Drop, Cover, Hold On during shaking, then conduct orderly post-quake egress to open athletic fields.",
    durationSec: 75,
  },
];

// Interactive Hazard Spotting Items in Classroom / Lab Scene
interface HazardItem {
  id: string;
  name: string;
  position: string;
  identified: boolean;
  explanation: string;
  mitigation: string;
}

// Post-Earthquake Decision Questions
interface DecisionScenario {
  id: number;
  prompt: string;
  options: {
    label: string;
    correct: boolean;
    feedback: string;
  }[];
}

const POST_QUAKE_DECISIONS: DecisionScenario[] = [
  {
    id: 1,
    prompt:
      "The violent shaking has just stopped. What is your immediate first step inside the classroom?",
    options: [
      {
        label: "Sprint immediately down the corridor toward the main exterior doors.",
        correct: false,
        feedback:
          "INCORRECT: Rushing into corridors immediately after shaking risks injury from falling ceiling tiles, shattered glass, and aftershocks. Remain calm, check yourself and neighbours for injuries, and wait for instructor guidance.",
      },
      {
        label:
          "Count to 60, check for injuries and immediate hazards (fire, smell of gas), then prepare for orderly evacuation.",
        correct: true,
        feedback:
          "CORRECT: Aftershocks often follow primary tremors. Assessing immediate surroundings and ensuring exit paths are clear before moving prevents panic stampedes.",
      },
      {
        label: "Take the campus elevator to quickly reach the ground floor.",
        correct: false,
        feedback:
          "DANGEROUS & INCORRECT: NEVER use elevators during or after an earthquake. Shafts may be warped, counterweights dislodged, and electrical power may cut out at any second.",
      },
    ],
  },
  {
    id: 2,
    prompt:
      "During evacuation along the second-floor stairwell, you observe diagonal cracks in the wall plaster and jammed doors. What should you do?",
    options: [
      {
        label: "Force the door open with a crowbar and proceed down the cracked stairwell anyway.",
        correct: false,
        feedback:
          "INCORRECT: Forcing a structurally stressed stairwell can cause localized failure. Never enter heavily damaged vertical shafts.",
      },
      {
        label:
          "Reroute calmly to the designated secondary fire stairwell (Door 1/6) and alert campus emergency marshals.",
        correct: true,
        feedback:
          "CORRECT: If an egress route exhibits structural compromise or jamming, immediately divert to an uncompromised secondary stairwell and report the blockage.",
      },
      {
        label: "Return upstairs to your classroom and wait by the window.",
        correct: false,
        feedback:
          "INCORRECT: Retreating higher up in a damaged building increases entrapment risk unless all ground exits are confirmed impassable.",
      },
    ],
  },
  {
    id: 3,
    prompt:
      "You and your cohort have assembled safely on the open campus athletic ground. A student notices their laptop was left in the lab. May they run back to get it?",
    options: [
      {
        label: "Yes, provided they run quickly and return within 2 minutes.",
        correct: false,
        feedback:
          "STRICTLY FORBIDDEN: Material possessions can be replaced; human lives cannot. Damaged structures may collapse during subsequent aftershocks.",
      },
      {
        label:
          "Strictly NO re-entry is permitted until licensed structural engineers complete a formal safety inspection and green-tag the building.",
        correct: true,
        feedback:
          "CORRECT: Only certified municipal/civil structural engineers and fire service authorities can declare a building safe for re-entry following an earthquake.",
      },
      {
        label: "Only if escorted by another classmate.",
        correct: false,
        feedback:
          "INCORRECT: Having a buddy does not protect against structural failure or falling masonry.",
      },
    ],
  },
];

// Comprehensive Earthquake Safety Quiz Questions
const QUIZ_QUESTIONS = [
  {
    id: 1,
    question:
      "What are the four essential steps of the internationally recognised earthquake response protocol?",
    options: [
      "Stand, Run, Shout, and Evacuate",
      "Drop to hands and knees, Cover head/neck under a sturdy desk, Protect, and Hold On",
      "Stand in a doorway, Hold the doorframe, and Jump outside",
      "Lie flat on your stomach in the middle of the hallway",
    ],
    answer: 1,
    explanation:
      "Modern earthquake research (FEMA/USGS/NDMA) confirms that Drop, Cover, and Hold On protects against the primary cause of earthquake injury: falling overhead objects and collapsing non-structural elements. Doorways in modern buildings are no stronger than other parts of the frame.",
  },
  {
    id: 2,
    question:
      "Why should you NOT run outside while strong earthquake ground shaking is actively taking place?",
    options: [
      "Because outdoor air pressure drops during an earthquake.",
      "Because exterior building facades, glass windows, parapets, and masonry are most likely to fall directly onto sidewalks and entrances.",
      "Because teachers need everyone to stay seated for attendance.",
      "Because earthquake waves travel faster outside than indoors.",
    ],
    answer: 1,
    explanation:
      "Studies of earthquake casualties show that the exterior perimeter of buildings is the most dangerous zone due to shattering glass and falling facade tiles. Running outside during shaking exposes you directly to falling debris.",
  },
  {
    id: 3,
    question:
      "Can virtual IoT sensors like ADXL345 and MPU-6050 definitively certify that a real school building is safe to occupy?",
    options: [
      "Yes, digital IoT sensors provide full legal civil structural clearance.",
      "No. Virtual IoT sensors provide educational telemetry approximations; only licensed civil structural engineers conducting physical on-site inspections can certify building occupancy.",
      "Yes, provided the acceleration reading stays below 100 gal.",
      "Yes, if the sensor has an active internet connection.",
    ],
    answer: 1,
    explanation:
      "MEMS accelerometers and inclinometers provide valuable ground motion telemetry, but they cannot detect internal rebar fatigue, foundation settlement, or hidden shear failure. Official occupancy clearance requires qualified structural engineers.",
  },
  {
    id: 4,
    question:
      "What is the key difference between earthquake ground acceleration (measured in gal) and Richter magnitude?",
    options: [
      "Gal measures total earthquake energy at the underground fault source; Richter measures shaking at a specific campus site.",
      "Gal (cm/s²) measures localized shaking acceleration experienced at a specific surface site; Richter/Moment Magnitude measures the total energy released at the earthquake source.",
      "They are identical units with different names.",
      "Gal is only used for volcanic tremors.",
    ],
    answer: 1,
    explanation:
      "Peak Ground Acceleration in gal (1 gal = 1 cm/s²) describes the actual physical force shaking a specific building foundation. Richter/Moment magnitude measures the overall size of the earthquake source event.",
  },
  {
    id: 5,
    question:
      "What is the recommended assembly area for a school or college following an earthquake evacuation?",
    options: [
      "Directly beside the tallest academic block under the roof overhang.",
      "An open sports ground, football field, or clear parking area well away from tall buildings, overhead power lines, and trees.",
      "Inside the campus underground basement parking garage.",
      "Directly beneath the university main entrance glass canopy.",
    ],
    answer: 1,
    explanation:
      "Safe post-earthquake assembly muster points must be located in open ground clear of building collapse shadows, power cables, light poles, and retaining walls.",
  },
];

export function EarthquakeCentre({ onBackToModules }: EarthquakeCentreProps) {
  const { user } = useAuth();
  const { earthquake, setEarthquakeTelemetry, resetAllToNominal } = useCampusSafety();

  const { completeLesson, saveQuizResult, saveSimulationResult, toggleChecklistItem, isPersisted } =
    useStudentProgress();

  const [activeTab, setActiveTab] = useState<EarthquakeTab>("simulation");
  const [selectedScenario, setSelectedScenario] = useState<ScenarioPreset>(
    EARTHQUAKE_SCENARIOS[0]!,
  );
  const [isSimRunning, setIsSimRunning] = useState<boolean>(false);
  const [simTimer, setSimTimer] = useState<number>(0);
  const [simCompleted, setSimCompleted] = useState<boolean>(false);
  const [simScore, setSimScore] = useState<number>(0);

  // Drop Cover Hold Interactive Steps
  const [dchStep, setDchStep] = useState<number>(0);
  const [dchCompleted, setDchCompleted] = useState<boolean>(false);

  // Hazard Identification State
  const [hazards, setHazards] = useState<HazardItem[]>([
    {
      id: "h1",
      name: "Unanchored Chemical Storage Cabinet",
      position: "Laboratory Back Wall",
      identified: false,
      explanation:
        "Tall, heavy reagent cabinets without seismic wall anchors easily topple forward during 30+ gal acceleration, spilling dangerous corrosive liquids and blocking egress.",
      mitigation:
        "Anchor heavy cabinets to structural wall studs using heavy-duty L-brackets and install safety shelf lip restraints.",
    },
    {
      id: "h2",
      name: "Ceiling Projector without Secondary Safety Wire",
      position: "Center Ceiling Mount",
      identified: false,
      explanation:
        "Vibrations loosen single-bracket projector mounts. Without a secondary braided aircraft safety tether, the 8kg unit can crash onto student heads.",
      mitigation:
        "Attach a secondary steel braided safety cable anchored directly into the concrete ceiling slab.",
    },
    {
      id: "h3",
      name: "Unfilmed Perimeter Glass Windows",
      position: "Classroom East Facade",
      identified: false,
      explanation:
        "Seismic racking forces flex window frames, shattering standard plate glass into lethal flying shards that project inwards across student desks.",
      mitigation:
        "Apply certified anti-shatter window safety film to retain glass fragments upon structural displacement.",
    },
    {
      id: "h4",
      name: "Heavy Bookshelf Bordering Exit Door",
      position: "Adjacent to Primary Exit Door",
      identified: false,
      explanation:
        "Bookshelves placed near egress paths can tip directly across door openings, trapping room occupants during post-quake evacuation.",
      mitigation:
        "Relocate tall furniture away from exit doorways and secure all library stacks with seismic cross-bracing.",
    },
  ]);
  const [selectedHazard, setSelectedHazard] = useState<HazardItem | null>(null);

  // Post-Quake Decision Scenario State
  const [decisionStep, setDecisionStep] = useState<number>(0);
  const [decisionAnswers, setDecisionAnswers] = useState<Record<number, number>>({});
  const [decisionFeedback, setDecisionFeedback] = useState<string | null>(null);

  // Checklist State
  const [checklist, setChecklist] = useState(DEFAULT_EARTHQUAKE_CHECKLIST);

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);

  // Timer Ref
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Seismic Waveform Canvas Animation
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const wavePhaseRef = useRef<number>(0);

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

  // Animated Seismic Waveform
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let running = true;

    const renderWave = () => {
      if (!running) return;
      const width = canvas.width;
      const height = canvas.height;
      const midY = height / 2;

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, width, height);

      // Grid Lines
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Seismic Waveform
      wavePhaseRef.current += earthquake.isShaking ? 0.18 : 0.04;
      const phase = wavePhaseRef.current;
      const amp = earthquake.isShaking
        ? Math.min(height * 0.42, 6 + earthquake.seismicAcceleration * 0.22)
        : 3.5;

      ctx.beginPath();
      ctx.strokeStyle =
        earthquake.seismicAcceleration >= 100
          ? "#ef4444"
          : earthquake.seismicAcceleration >= 40
            ? "#f59e0b"
            : "#10b981";
      ctx.lineWidth = 2.2;

      for (let x = 0; x < width; x++) {
        // Multi-frequency harmonic seismic wave approximation
        const noise = earthquake.isShaking
          ? Math.sin(x * 0.08 + phase * 2) *
            Math.cos(x * 0.15 - phase) *
            (Math.sin(x * 0.03 + phase) * amp)
          : Math.sin(x * 0.04 + phase) * amp;

        const y = midY + noise;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animFrameRef.current = requestAnimationFrame(renderWave);
    };

    renderWave();

    return () => {
      running = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [earthquake.isShaking, earthquake.seismicAcceleration]);

  // Handlers for Simulation Lifecycle
  const handleStartSimulation = () => {
    setIsSimRunning(true);
    setSimCompleted(false);

    // Update shared campus state
    setEarthquakeTelemetry({
      seismicAcceleration: selectedScenario.accelerationGal,
      structuralTilt: selectedScenario.tiltDeg,
      isShaking: true,
    });

    toast.error(`Earthquake Drill Started: ${selectedScenario.name}`, {
      description: `Ground motion initialized at ${selectedScenario.accelerationGal} gal. Drop, Cover, and Hold On!`,
    });
  };

  const handlePauseSimulation = () => {
    setIsSimRunning(false);
    setEarthquakeTelemetry({ isShaking: false });
    toast.info("Earthquake drill paused.");
  };

  const handleResetSimulation = () => {
    setIsSimRunning(false);
    setSimTimer(0);
    setSimCompleted(false);
    setSimScore(0);
    resetAllToNominal();
    toast.success("Simulation reset to nominal standby.");
  };

  const handleCompleteSimulation = async () => {
    setIsSimRunning(false);
    setSimCompleted(true);

    // Stop active shaking but retain tilt reading for post-event assessment
    setEarthquakeTelemetry({
      isShaking: false,
      seismicAcceleration: 1.8,
    });

    const calculatedScore = Math.max(
      75,
      Math.min(98, Math.round(96 - selectedScenario.tiltDeg * 3)),
    );
    setSimScore(calculatedScore);

    // Persist to Supabase
    await saveSimulationResult(selectedScenario.name, calculatedScore);
    await completeLesson(
      101,
      true,
      "Earthquake Preparedness",
      "Seismic Waves & Ground Acceleration (P & S Waves)",
      50,
    );

    toast.success(`Earthquake Drill Completed! Score: ${calculatedScore}%`, {
      description: `Results persisted to database for ${selectedScenario.name}.`,
    });
  };

  // Hazard Spotting Click
  const handleIdentifyHazard = (hazard: HazardItem) => {
    setHazards((prev) => prev.map((h) => (h.id === hazard.id ? { ...h, identified: true } : h)));
    setSelectedHazard(hazard);
    toast.success(`Identified: ${hazard.name}!`);
  };

  // Checklist Item Toggle
  const handleToggleChecklist = async (id: string) => {
    const updated = checklist.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item,
    );
    setChecklist(updated);
    await toggleChecklistItem(id, "Earthquake Classroom Preparedness Checklist");
  };

  // Quiz Answer Selection
  const handleSelectQuizAnswer = (qId: number, optionIdx: number) => {
    if (quizSubmitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    let correctCount = 0;
    QUIZ_QUESTIONS.forEach((q) => {
      if (quizAnswers[q.id] === q.answer) {
        correctCount += 1;
      }
    });

    const scorePct = Math.round((correctCount / QUIZ_QUESTIONS.length) * 100);
    setQuizScore(scorePct);
    setQuizSubmitted(true);

    // Persist to Supabase
    await saveQuizResult("Earthquake Safety Assessment", correctCount, QUIZ_QUESTIONS.length);
    await completeLesson(
      107,
      true,
      "Earthquake Preparedness",
      "Final Earthquake Safety Assessment",
      120,
    );

    if (scorePct >= 70) {
      toast.success(`Quiz Passed! Score: ${correctCount}/${QUIZ_QUESTIONS.length} (${scorePct}%)`);
    } else {
      toast.warning(
        `Quiz Score: ${correctCount}/${QUIZ_QUESTIONS.length}. Retake to achieve certification.`,
      );
    }
  };

  const handleRetakeQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizScore(0);
  };

  const mmiEst = galToEstimatedMmi(earthquake.seismicAcceleration);

  return (
    <div className="space-y-6">
      {/* 1. PERSISTENT DISCLAIMER BANNER */}
      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="size-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <p className="text-xs font-black tracking-wide text-amber-900 uppercase">
                VIRTUAL SEISMIC DEMONSTRATION – SIMULATED TELEMETRY – NOT A PHYSICAL DETECTOR
              </p>
              <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                ReadySphere Educational Simulation Engine · Alliance University Central Campus
                capstone demonstration. Virtual sensors (ADXL345, MPU-6050) provide simulated
                educational training telemetry and cannot determine whether a real physical building
                is structurally safe. Post-quake building clearance requires qualified civil
                structural engineers.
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
            <div className="grid size-9 place-items-center rounded-xl bg-amber-100 text-amber-800">
              <Activity className="size-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                Earthquake Simulation & Preparedness Centre
              </h1>
              <p className="text-xs text-slate-500">
                Interactive Drop, Cover & Hold On learning, MEMS seismic telemetry, hazard spotting,
                and evacuation drills.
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
          { key: "simulation" as EarthquakeTab, label: "Live Quake Simulator", icon: Play },
          {
            key: "drop-cover-hold" as EarthquakeTab,
            label: "Drop, Cover & Hold",
            icon: ShieldAlert,
          },
          { key: "hazard-id" as EarthquakeTab, label: "Hazard Spotting Scene", icon: Eye },
          { key: "post-quake" as EarthquakeTab, label: "Post-Quake Decisions", icon: HelpCircle },
          { key: "evacuation" as EarthquakeTab, label: "Evacuation Protocol", icon: Footprints },
          { key: "quiz" as EarthquakeTab, label: "Earthquake Assessment", icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 transition-all ${
                isActive
                  ? "bg-amber-600 text-white shadow-xs font-extrabold"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE EARTHQUAKE SIMULATOR & TELEMETRY */}
      {activeTab === "simulation" && (
        <div className="space-y-6 animate-fade-in">
          {/* Scenario Selector */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Educational Earthquake Scenario
                </h3>
                <p className="text-xs text-slate-500">
                  Select a training drill to configure simulated ground motion and column
                  deflection.
                </p>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                {!isSimRunning ? (
                  <Button
                    size="sm"
                    onClick={handleStartSimulation}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold gap-1.5"
                  >
                    <Play className="size-3.5" /> Start Earthquake Drill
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
              {EARTHQUAKE_SCENARIOS.map((sc) => {
                const isSelected = selectedScenario.id === sc.id;
                return (
                  <div
                    key={sc.id}
                    onClick={() => {
                      if (!isSimRunning) setSelectedScenario(sc);
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? "border-amber-500 bg-amber-50/70 shadow-xs"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                        {sc.accelerationGal} gal · MMI {galToEstimatedMmi(sc.accelerationGal).mmi}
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

          {/* Live Waveform & IoT Device Readings */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Waveform Visualizer */}
            <div className="lg:col-span-2 rounded-3xl border border-slate-900 bg-slate-950 p-5 text-white shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-red-500 animate-ping" />
                  <span className="text-xs font-mono font-bold text-slate-300">
                    ADXL345 REAL-TIME ACCELERATION OSCILLOSCOPE
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-slate-400">Drill Time:</span>
                  <span className="font-bold text-amber-400">
                    {simTimer}s / {selectedScenario.durationSec}s
                  </span>
                </div>
              </div>

              {/* Canvas Waveform */}
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <canvas ref={canvasRef} width={640} height={180} className="w-full h-44 block" />
              </div>

              <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-1">
                <span>P-Wave Arrival: Longitudinal (Compression)</span>
                <span>S-Wave Arrival: Transverse (Shear Wave Hazard)</span>
                <span className="text-amber-400 font-bold">
                  Status: {earthquake.isShaking ? "ACTIVE GROUND MOTION" : "SEISMIC STANDBY"}
                </span>
              </div>
            </div>

            {/* Virtual Sensor Telemetry Cards */}
            <div className="space-y-4">
              {/* ADXL345 Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    IOT-SEIS-03
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      earthquake.seismicAcceleration >= 100
                        ? "bg-red-100 text-red-700 animate-pulse"
                        : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {earthquake.seismicAcceleration >= 100 ? "HIGH SHAKING" : "NOMINAL"}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">
                    ADXL345 Seismic Accelerometer
                  </h4>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {earthquake.seismicAcceleration.toFixed(1)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">gal (cm/s²)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Est. Intensity: <b>MMI {mmiEst.mmi}</b> · {mmiEst.description}
                  </p>
                </div>
              </div>

              {/* MPU-6050 Card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    IOT-TILT-04
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      earthquake.structuralTilt >= 3.0
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {earthquake.structuralTilt >= 3.0 ? "STRUCTURAL ANOMALY" : "PLUMB NORMAL"}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">
                    MPU-6050 Structural Tilt Sensor
                  </h4>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {earthquake.structuralTilt.toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">degrees (°)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Shear Wall Plumb Angle · Illustrative Demonstration
                  </p>
                </div>
              </div>

              {/* Drill Completion Status */}
              {simCompleted && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    <span>Drill Completed · Clearance Score: {simScore}%</span>
                  </div>
                  <p className="text-[11px] text-emerald-700">
                    Drill record persisted to Supabase database. Lesson progress updated.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DROP, COVER & HOLD ON LEARNING ACTIVITY */}
      {activeTab === "drop-cover-hold" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                The Four Pillars of 'Drop, Cover, and Hold On'
              </h3>
              <p className="text-xs text-slate-500">
                Practise each step of the internationally recognised earthquake safety technique.
              </p>
            </div>

            {/* Illustrated Steps Progression */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: 1,
                  title: "1. DROP",
                  action: "Drop to your hands and knees immediately.",
                  why: "Prevents being thrown to the ground by abrupt ground acceleration. Keeps you low with a stable center of gravity while preserving mobility to crawl if shelter is close.",
                  dont: "DO NOT remain standing or run toward exits.",
                },
                {
                  step: 2,
                  title: "2. COVER",
                  action: "Take cover under a sturdy desk or table.",
                  why: "Protects your skull and vital organs from shattering ceiling fixtures, heavy books, and building debris. If no table is near, drop against an interior structural wall away from glass.",
                  dont: "DO NOT stand in doorways or run into elevators.",
                },
                {
                  step: 3,
                  title: "3. PROTECT",
                  action: "Shield head and neck with arms and elbows.",
                  why: "Clasp one arm firmly around your neck and hold shelter leg with the other. Pull knees to chest to minimize bodily surface area.",
                  dont: "DO NOT peek upward during shaking.",
                },
                {
                  step: 4,
                  title: "4. HOLD ON",
                  action: "Hold on until the shaking completely ceases.",
                  why: "Desks and tables shift violently during seismic tremors. Holding tightly ensures your protective canopy moves with you rather than exposing you.",
                  dont: "DO NOT stand up immediately when shaking pauses (aftershock hazard).",
                },
              ].map((s, idx) => (
                <div
                  key={s.step}
                  onClick={() => setDchStep(idx)}
                  className={`rounded-2xl border p-4 cursor-pointer transition-all ${
                    dchStep === idx
                      ? "border-amber-500 bg-amber-50/80 shadow-md ring-2 ring-amber-400/40"
                      : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                  }`}
                >
                  <span className="font-black text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                    {s.title}
                  </span>
                  <h4 className="font-bold text-sm text-slate-900 mt-2">{s.action}</h4>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{s.why}</p>
                  <p className="text-[11px] font-bold text-red-600 mt-2">{s.dont}</p>
                </div>
              ))}
            </div>

            {/* Interactive Decision Question on Drop Cover Hold */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <HelpCircle className="size-4 text-amber-600" />
                Active Shaking Decision Challenge:
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed">
                You are in the computer lab on Floor 2. Shaking begins abruptly. The door to the
                outside corridor is 10 metres away. What do you do?
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    toast.error(
                      "INCORRECT: Never run during shaking. Running makes you lose balance and exposes you to falling ceiling tiles.",
                    );
                  }}
                  className="text-xs justify-start text-left h-auto py-2.5 px-3 whitespace-normal border-slate-300"
                >
                  Option A: Stand up quickly and dash 10 metres to reach the exit door.
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setDchCompleted(true);
                    completeLesson(
                      102,
                      true,
                      "Earthquake Preparedness",
                      "The Golden Rule: Drop, Cover and Hold On",
                      60,
                    );
                    toast.success(
                      "CORRECT! Immediately Drop, Cover under your lab desk, and Hold On to the table leg.",
                    );
                  }}
                  className="text-xs justify-start text-left h-auto py-2.5 px-3 whitespace-normal border-amber-400 bg-amber-50/60 font-semibold"
                >
                  Option B: Drop immediately under your computer workstation, cover your head, and
                  hold on.
                </Button>
              </div>

              {dchCompleted && (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <span>Activity Completed! Lesson progress saved to database.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HAZARD SPOTTER SCENE */}
      {activeTab === "hazard-id" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Classroom & Laboratory Seismic Hazard Identification
                </h3>
                <p className="text-xs text-slate-500">
                  Click on vulnerable room fixtures to identify non-structural earthquake hazards
                  and learn mitigation steps.
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                {hazards.filter((h) => h.identified).length} / {hazards.length} Hazards Identified
              </span>
            </div>

            {/* Interactive Room Grid Scene */}
            <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-slate-950 p-6 text-white overflow-hidden min-h-[220px]">
              <div className="absolute top-3 left-4 text-[10px] font-mono text-slate-400">
                DEMONSTRATION LABORATORY BLUEPRINT · INTERACTIVE HAZARD INSPECTION
              </div>

              <div className="grid gap-3 sm:grid-cols-2 pt-6">
                {hazards.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => handleIdentifyHazard(h)}
                    className={`flex items-start gap-3 rounded-xl p-3.5 text-left border transition-all ${
                      h.identified
                        ? "border-emerald-500/80 bg-emerald-950/40 text-emerald-200"
                        : "border-amber-500/60 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:border-amber-400"
                    }`}
                  >
                    <div
                      className={`grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${
                        h.identified
                          ? "bg-emerald-600 text-white"
                          : "bg-amber-600 text-white animate-pulse"
                      }`}
                    >
                      {h.identified ? "✓" : "!"}
                    </div>
                    <div>
                      <span className="font-bold text-xs">{h.name}</span>
                      <p className="text-[11px] text-slate-400 mt-0.5">{h.position}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Hazard Explanation Card */}
            {selectedHazard && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-amber-900">{selectedHazard.name}</h4>
                  <span className="rounded bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    SEISMIC HAZARD
                  </span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  <span className="font-bold">Hazard Risk: </span>
                  {selectedHazard.explanation}
                </p>
                <p className="text-xs text-emerald-800 leading-relaxed font-semibold">
                  <span className="font-bold">Engineering Mitigation: </span>
                  {selectedHazard.mitigation}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: POST-QUAKE DECISION SCENARIOS */}
      {activeTab === "post-quake" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Post-Earthquake Decision-Making Scenarios
              </h3>
              <p className="text-xs text-slate-500">
                What happens after the shaking stops? Evaluate critical response choices.
              </p>
            </div>

            {POST_QUAKE_DECISIONS.map((d, qIdx) => {
              const selectedOpt = decisionAnswers[d.id];
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-900 text-white size-6 grid place-items-center text-xs font-bold">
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
                              toast.success("Correct Decision!");
                            } else {
                              toast.error("Incorrect decision for seismic safety.");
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

      {/* TAB 5: EVACUATION DRILL & CHECKLIST */}
      {activeTab === "evacuation" && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Evacuation Protocol Guide */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Footprints className="size-5 text-amber-600" />
                Post-Earthquake Evacuation Order of Operations
              </h3>

              <div className="space-y-3 text-xs">
                {[
                  {
                    num: "1",
                    title: "Wait for Shaking to Fully Stop",
                    desc: "Never exit while tremors continue. Aftershocks may dislodge glass and loose bricks above doorways.",
                  },
                  {
                    num: "2",
                    title: "Check Yourself & Classmates",
                    desc: "Assess for bleeding, fractures, or shock. Provide immediate first aid if trained.",
                  },
                  {
                    num: "3",
                    title: "Inspect Exit Paths for Fallen Hazards",
                    desc: "Check hallway for electrical wires, gas fumes, and blocked doors. If Door 15 is jammed, divert to Door 1 or Door 6.",
                  },
                  {
                    num: "4",
                    title: "Orderly Single-File Egress to Open Grounds",
                    desc: "Walk briskly; DO NOT run. Keep hands over head for falling debris protection. Assemble at Campus Athletic Grounds.",
                  },
                  {
                    num: "5",
                    title: "Zero Re-entry Mandate",
                    desc: "Under no circumstance may students re-enter academic buildings until officially cleared by structural engineers.",
                  },
                ].map((s) => (
                  <div
                    key={s.num}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-amber-600 text-white font-bold text-xs shrink-0">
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

            {/* Earthquake Safety Checklist */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckSquare className="size-5 text-amber-600" />
                  Classroom Earthquake Checklist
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

      {/* TAB 6: EARTHQUAKE SAFETY QUIZ & ASSESSMENT */}
      {activeTab === "quiz" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Earthquake Preparedness Certification Quiz
                </h3>
                <p className="text-xs text-slate-500">
                  Test your mastery of Drop, Cover, Hold On, hazard identification, and post-quake
                  egress.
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
              {QUIZ_QUESTIONS.map((q, qIdx) => {
                const userChoice = quizAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                  >
                    <div className="flex items-start gap-2">
                      <span className="grid size-6 place-items-center rounded-full bg-amber-600 text-white text-xs font-bold shrink-0">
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
                          optionClass = "border-amber-500 bg-amber-50 text-amber-900 font-bold";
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
                  disabled={Object.keys(quizAnswers).length < QUIZ_QUESTIONS.length}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                >
                  Submit Earthquake Assessment
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
