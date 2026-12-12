// ReadySphere Interactive Cyclone Simulation Centre
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// Capstone Disaster Preparedness Simulation Engine · Milestone 3

import React, { useState, useEffect, useRef } from "react";
import {
  Wind,
  CloudRain,
  Gauge,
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
import { useCampusSafety, CycloneScenarioStatus } from "@/lib/campus-safety-state";
import { useStudentProgress, DEFAULT_CYCLONE_CHECKLIST } from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export interface CycloneCentreProps {
  onBackToModules?: () => void;
}

export type CycloneTab =
  "simulation" | "timeline" | "shelter-guide" | "decisions" | "checklist" | "quiz";

interface CycloneScenarioPreset {
  id: string;
  name: string;
  categoryName: string;
  windSpeedKmh: number;
  pressureHpa: number;
  rainfallMmHr: number;
  status: CycloneScenarioStatus;
  description: string;
  durationSec: number;
}

const CYCLONE_SCENARIOS: CycloneScenarioPreset[] = [
  {
    id: "sc-depression",
    name: "Developing Tropical Depression",
    categoryName: "Deep Depression (IMD Tier 1)",
    windSpeedKmh: 52,
    pressureHpa: 998,
    rainfallMmHr: 25,
    status: "cyclone_watch",
    description:
      "A tropical low-pressure system intensifies over the Bay of Bengal, moving inland toward Karnataka. Gusty winds cause small branches to break; light rainbands begin sweeping across the campus.",
    durationSec: 45,
  },
  {
    id: "sc-gale",
    name: "Severe Cyclonic Storm (Gale Warning)",
    categoryName: "Severe Cyclonic Storm (IMD Tier 3)",
    windSpeedKmh: 98,
    pressureHpa: 972,
    rainfallMmHr: 65,
    status: "gale_warning",
    description:
      "High-velocity sustained cyclonic gales exceed 90 km/h with heavy squalls. Campus trees uproot, loose roof tin sheets become lethal projectiles, and exterior glass facades experience intense aerodynamic flexing.",
    durationSec: 60,
  },
  {
    id: "sc-eyewall",
    name: "Very Severe Cyclonic Storm (Eyewall Landfall)",
    categoryName: "Very Severe Cyclonic Storm (IMD Tier 4)",
    windSpeedKmh: 155,
    pressureHpa: 938,
    rainfallMmHr: 110,
    status: "eyewall_active",
    description:
      "Direct eyewall strike scenario. Atmospheric pressure drops precipitously below 940 hPa with destructive 150+ km/h sustained winds and torrential cloudbursts. Zero outdoor movement permitted; strict interior sheltering required.",
    durationSec: 75,
  },
];

interface CycloneDecision {
  id: number;
  prompt: string;
  options: {
    label: string;
    correct: boolean;
    feedback: string;
  }[];
}

const CYCLONE_DECISIONS: CycloneDecision[] = [
  {
    id: 1,
    prompt:
      "An official IMD Orange Cyclone Warning is issued while students are on campus. High winds of 70 km/h are expected in 2 hours. What should the campus community do?",
    options: [
      {
        label:
          "Allow all students to commute home immediately on two-wheelers and bicycles before rain begins.",
        correct: false,
        feedback:
          "DANGEROUS & INCORRECT: Riding two-wheelers during gale warnings exposes riders to sudden crosswinds, falling tree branches, and flying debris. Campus authorities must coordinate safe group transport or direct occupants to designated on-campus reinforced shelters.",
      },
      {
        label:
          "Activate the campus cyclone shelter plan: secure ground facilities, close window storm shutters, and assemble in reinforced interior halls away from glass.",
        correct: true,
        feedback:
          "CORRECT: When a cyclone warning is declared with impending arrival, moving to verified reinforced interior shelters and shuttering glass prevents catastrophic projectile injuries.",
      },
      {
        label:
          "Gather on the athletic ground to watch the cloud formations and film the storm for social media.",
        correct: false,
        feedback:
          "EXTREMELY RECKLESS: Open grounds offer zero protection from flying sheet metal, lightning strikes, and falling telecom poles.",
      },
    ],
  },
  {
    id: 2,
    prompt:
      "During peak gales (110 km/h), a large tree branch crashes into a second-floor classroom window, cracking the glass panel. What is the correct response?",
    options: [
      {
        label:
          "Stand in front of the cracked window and hold it firmly in place with your hands or notebooks.",
        correct: false,
        feedback:
          "LETHAL & INCORRECT: Wind pressure against compromised glass can cause explosive inward blowout. Flying glass shards under cyclonic wind are lethal.",
      },
      {
        label:
          "Immediately evacuate all students to the interior windowless corridor, close the classroom door firmly behind you, and sit against interior structural walls.",
        correct: true,
        feedback:
          "CORRECT: Never remain near compromised glass. Closing the classroom door isolates the wind breach and maintains the structural pressure integrity of the rest of the building.",
      },
      {
        label:
          "Open all other windows in the room to 'balance the indoor and outdoor air pressure'.",
        correct: false,
        feedback:
          "DANGEROUS MYTH: Opening windows allows hurricane-force winds inside, which catch the ceiling and roof like a sail and blow the roof off the structure.",
      },
    ],
  },
  {
    id: 3,
    prompt:
      "After 40 minutes of violent gales, the wind abruptly stops completely, the sky clears, and the sun shines. Several students want to run outside to inspect their cars. What must you instruct them?",
    options: [
      {
        label: "Permit them outside, as the storm has clearly passed and conditions are safe.",
        correct: false,
        feedback:
          "DEADLY ERROR: This is the classic, lethal 'Eye of the Storm' trap! The eye is a temporary circular lull. In 20–40 minutes, the back eyewall will strike with equal or greater ferocity from the exact opposite direction without warning.",
      },
      {
        label:
          "Order everyone to stay inside the shelter: this is the eye of the cyclone; ferocious winds will violently resume from the opposite direction soon.",
        correct: true,
        feedback:
          "CORRECT: The eye of a tropical cyclone is deceptively calm. Many storm casualties occur when people leave shelter during the eye and are caught in the open when the eyewall suddenly re-engages.",
      },
      {
        label: "Allow only teachers to go outside while students stay inside.",
        correct: false,
        feedback:
          "INCORRECT: The back eyewall makes no distinction between teachers and students. Nobody should leave shelter until official meteorological all-clear is broadcast.",
      },
    ],
  },
];

const CYCLONE_QUIZ_QUESTIONS = [
  {
    id: 1,
    question:
      "What meteorological phenomenon causes the sudden, deceptive period of calm and clear skies in the middle of a mature tropical cyclone?",
    options: [
      "The cyclone has completed its lifespan and dissipated.",
      "The 'Eye of the Storm' — a low-pressure center of sinking air with calm winds, surrounded by the violent eyewall.",
      "A high-pressure cold front pushing the storm out to sea.",
      "A localized thunderstorm downdraft.",
    ],
    answer: 1,
    explanation:
      "The central core of an intense tropical cyclone is called the eye (typically 20–50 km across). Inside the eye, air sinks, creating temporary calm. However, as the storm continues tracking, the destructive rear eyewall strikes with equal or greater intensity from the opposite direction.",
  },
  {
    id: 2,
    question:
      "Why is the common folk belief that 'you should open windows during a cyclone to balance air pressure' completely false and dangerous?",
    options: [
      "Because open windows let cold air into the building.",
      "Because entering hurricane-force winds generate immense internal uplift pressure that can blow the roof off the building from the inside.",
      "Because opening windows lets rainwater ruin school library books.",
      "Because glass windows are too heavy to push open during high wind.",
    ],
    answer: 1,
    explanation:
      "Wind engineering studies prove that opening windows allows violent gales to enter, rapidly increasing internal pressure while the roof experiences external suction (Bernoulli's principle). This combined force can blow the roof clean off.",
  },
  {
    id: 3,
    question:
      "Which simulated virtual IoT sensors in ReadySphere monitor cyclonic atmospheric dynamics?",
    options: [
      "IOT-FIRE-01 (MQ-2) and IOT-TEMP-02 (DHT22)",
      "IOT-WIND-07 (Digital 3-Cup Anemometer) and IOT-BARO-08 (BMP280 Barometer)",
      "IOT-SEIS-03 (ADXL345) and IOT-TILT-04 (MPU-6050)",
      "IOT-FLOD-05 (HC-SR04) and IOT-DOOR-09 (Magnetic reed switch)",
    ],
    answer: 1,
    explanation:
      "IOT-WIND-07 measures sustained wind speed in km/h to classify gale tiers, while IOT-BARO-08 measures barometric pressure in hPa to detect severe atmospheric depression cores.",
  },
  {
    id: 4,
    question:
      "What is the primary post-storm hazard students must actively avoid after a cyclone has fully passed?",
    options: [
      "Fog and mist on the lawn.",
      "Downed electric power lines, fallen tree branches touching metal fences, and water-logged electrical transformers.",
      "Sunburn from clear skies.",
      "Low atmospheric humidity.",
    ],
    answer: 1,
    explanation:
      "Following cyclonic winds, live electrical power cables frequently tangle with trees, metal fences, and standing water, creating lethal shock hazards. Always assume downed wires are live and maintain at least a 10-metre clearance.",
  },
  {
    id: 5,
    question:
      "According to official India Meteorological Department (IMD) classifications, what sustained wind speed marks a 'Very Severe Cyclonic Storm'?",
    options: ["31 to 49 km/h", "62 to 88 km/h", "118 to 166 km/h", "Over 250 km/h"],
    answer: 2,
    explanation:
      "Under IMD criteria: Depression (31-49 km/h), Cyclonic Storm (62-88 km/h), Severe Cyclonic Storm (89-117 km/h), and Very Severe Cyclonic Storm (118-166 km/h).",
  },
];

export function CycloneCentre({ onBackToModules }: CycloneCentreProps) {
  const { user } = useAuth();
  const { cyclone, setCycloneTelemetry, resetAllToNominal } = useCampusSafety();

  const { completeLesson, saveQuizResult, saveSimulationResult, toggleChecklistItem, isPersisted } =
    useStudentProgress();

  const [activeTab, setActiveTab] = useState<CycloneTab>("simulation");
  const [selectedScenario, setSelectedScenario] = useState<CycloneScenarioPreset>(
    CYCLONE_SCENARIOS[0]!,
  );
  const [isSimRunning, setIsSimRunning] = useState<boolean>(false);
  const [simTimer, setSimTimer] = useState<number>(0);
  const [simCompleted, setSimCompleted] = useState<boolean>(false);
  const [simScore, setSimScore] = useState<number>(0);

  // Decision Scenarios State
  const [decisionAnswers, setDecisionAnswers] = useState<Record<number, number>>({});

  // Checklist State
  const [checklist, setChecklist] = useState(DEFAULT_CYCLONE_CHECKLIST);

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Wind Particle Canvas Animation
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);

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

  // Animated Wind Vector Particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let running = true;
    const particleCount = Math.max(30, Math.min(150, Math.round(cyclone.windSpeedKmh)));
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      len: 10 + Math.random() * 25,
      speed: 3 + cyclone.windSpeedKmh / 20 + Math.random() * 4,
    }));

    const render = () => {
      if (!running) return;
      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle =
        cyclone.windSpeedKmh >= 120
          ? "rgba(239, 68, 68, 0.7)"
          : cyclone.windSpeedKmh >= 65
            ? "rgba(245, 158, 11, 0.6)"
            : "rgba(56, 189, 248, 0.5)";
      ctx.lineWidth = cyclone.windSpeedKmh >= 100 ? 2 : 1.2;

      particles.forEach((p) => {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len, p.y + p.len * 0.15);
        ctx.stroke();

        p.x += p.speed;
        p.y += p.speed * 0.12;

        if (p.x > canvas.width) {
          p.x = -p.len;
          p.y = Math.random() * canvas.height;
        }
        if (p.y > canvas.height) {
          p.y = 0;
        }
      });

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      running = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [cyclone.windSpeedKmh]);

  // Simulation Lifecycle Handlers
  const handleStartSimulation = () => {
    setIsSimRunning(true);
    setSimCompleted(false);

    // Update shared campus multi-hazard state
    setCycloneTelemetry({
      windSpeedKmh: selectedScenario.windSpeedKmh,
      pressureHpa: selectedScenario.pressureHpa,
      cycloneRainfallMmHr: selectedScenario.rainfallMmHr,
      cycloneScenarioStatus: selectedScenario.status,
    });

    toast.error(`Cyclone Drill Active: ${selectedScenario.name}`, {
      description: `Winds rising to ${selectedScenario.windSpeedKmh} km/h. Barometer: ${selectedScenario.pressureHpa} hPa.`,
    });
  };

  const handlePauseSimulation = () => {
    setIsSimRunning(false);
    toast.info("Cyclone simulation paused.");
  };

  const handleResetSimulation = () => {
    setIsSimRunning(false);
    setSimTimer(0);
    setSimCompleted(false);
    setSimScore(0);
    resetAllToNominal();
    toast.success("Cyclone simulation reset to nominal baseline.");
  };

  const handleCompleteSimulation = async () => {
    setIsSimRunning(false);
    setSimCompleted(true);

    const calculatedScore = Math.max(
      80,
      Math.min(98, Math.round(100 - (1020 - selectedScenario.pressureHpa) * 0.15)),
    );
    setSimScore(calculatedScore);

    // Persist to Supabase
    await saveSimulationResult(selectedScenario.name, calculatedScore);
    await completeLesson(
      301,
      true,
      "Cyclone Preparedness",
      "Tropical Cyclone Physics: Low Pressure & Wind Velocity",
      50,
    );

    toast.success(`Cyclone Drill Complete! Score: ${calculatedScore}%`, {
      description: `Results persisted to database for ${selectedScenario.name}.`,
    });
  };

  // Checklist Item Toggle
  const handleToggleChecklist = async (id: string) => {
    const updated = checklist.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item,
    );
    setChecklist(updated);
    await toggleChecklistItem(id, "Campus Cyclone Safety & Shuttering Checklist");
  };

  // Quiz Answer Selection
  const handleSelectQuizAnswer = (qId: number, optionIdx: number) => {
    if (quizSubmitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    let correctCount = 0;
    CYCLONE_QUIZ_QUESTIONS.forEach((q) => {
      if (quizAnswers[q.id] === q.answer) {
        correctCount += 1;
      }
    });

    const scorePct = Math.round((correctCount / CYCLONE_QUIZ_QUESTIONS.length) * 100);
    setQuizScore(scorePct);
    setQuizSubmitted(true);

    // Persist to Supabase
    await saveQuizResult(
      "Cyclone Preparedness Assessment",
      correctCount,
      CYCLONE_QUIZ_QUESTIONS.length,
    );
    await completeLesson(
      307,
      true,
      "Cyclone Preparedness",
      "Final Cyclone Preparedness Assessment",
      120,
    );

    if (scorePct >= 70) {
      toast.success(
        `Cyclone Assessment Passed! Score: ${correctCount}/${CYCLONE_QUIZ_QUESTIONS.length} (${scorePct}%)`,
      );
    } else {
      toast.warning(
        `Score: ${correctCount}/${CYCLONE_QUIZ_QUESTIONS.length}. Retake to achieve certification.`,
      );
    }
  };

  const handleRetakeQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizScore(0);
  };

  return (
    <div className="space-y-6">
      {/* 1. PERSISTENT DISCLAIMER BANNER */}
      <div className="rounded-2xl border-2 border-indigo-400 bg-indigo-50/80 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="size-5 text-indigo-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <p className="text-xs font-black tracking-wide text-indigo-900 uppercase">
                VIRTUAL CYCLONE DEMONSTRATION – SIMULATED METEOROLOGY – NOT AN OFFICIAL WEATHER
                FORECAST
              </p>
              <p className="text-[11px] text-indigo-800 leading-relaxed mt-0.5">
                ReadySphere Educational Simulation Engine · Alliance University – Central Campus
                capstone demonstration. Virtual anemometer and barometer readings are software
                simulation models and do not replace official India Meteorological Department (IMD)
                bulletins or national disaster alerts.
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

      {/* 2. CENTRE HEADER & TABS */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-xl bg-indigo-100 text-indigo-800">
              <Wind className="size-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                Cyclone Simulation & High-Wind Shelter Centre
              </h1>
              <p className="text-xs text-slate-500">
                Anemometer wind velocity monitoring, barometric pressure collapse, IMD storm alerts,
                and window shelter drills.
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
          { key: "simulation" as CycloneTab, label: "Live Cyclone Simulator", icon: Play },
          { key: "timeline" as CycloneTab, label: "Storm Track & Timeline", icon: Clock },
          { key: "shelter-guide" as CycloneTab, label: "Indoor Shelter Protocol", icon: Building },
          { key: "decisions" as CycloneTab, label: "Response Decisions", icon: HelpCircle },
          { key: "checklist" as CycloneTab, label: "Cyclone Checklist", icon: CheckSquare },
          { key: "quiz" as CycloneTab, label: "Cyclone Assessment", icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 transition-all ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs font-extrabold"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Icon className="size-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE CYCLONE SIMULATOR & TELEMETRY */}
      {activeTab === "simulation" && (
        <div className="space-y-6 animate-fade-in">
          {/* Scenario Selector */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Educational Cyclone Drill
                </h3>
                <p className="text-xs text-slate-500">
                  Configure sustained wind speed and central barometric depression models.
                </p>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                {!isSimRunning ? (
                  <Button
                    size="sm"
                    onClick={handleStartSimulation}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5"
                  >
                    <Play className="size-3.5" />{" "}
                    {simTimer > 0 ? "Resume Drill" : "Start Cyclone Drill"}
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
                {isSimRunning && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCompleteSimulation}
                    className="border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-bold gap-1.5"
                  >
                    <CheckCircle2 className="size-3.5 text-emerald-600" /> Complete Drill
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
              {CYCLONE_SCENARIOS.map((sc) => {
                const isSelected = selectedScenario.id === sc.id;
                return (
                  <div
                    key={sc.id}
                    onClick={() => {
                      if (!isSimRunning) setSelectedScenario(sc);
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/70 shadow-xs"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-indigo-800 bg-indigo-100 px-1.5 py-0.5 rounded">
                        {sc.windSpeedKmh} km/h · {sc.pressureHpa} hPa
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">
                        {sc.durationSec}s drill
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 mt-2">{sc.name}</h4>
                    <p className="text-[11px] text-indigo-700 font-semibold">{sc.categoryName}</p>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {sc.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Animated Wind Particle Canvas & Device Readings */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Visualizer */}
            <div className="lg:col-span-2 rounded-3xl border border-slate-900 bg-slate-950 p-5 text-white shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-cyan-400 animate-ping" />
                  <span className="text-xs font-mono font-bold text-slate-300">
                    WIND VECTOR & GUST VELOCITY STREAM
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-slate-400">Drill Time:</span>
                  <span className="font-bold text-indigo-400">
                    {simTimer}s / {selectedScenario.durationSec}s
                  </span>
                </div>
              </div>

              {/* Canvas Particle Wind Screen */}
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                <canvas ref={canvasRef} width={640} height={180} className="w-full h-44 block" />
              </div>

              <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 pt-1">
                <span>
                  IMD Beaufort Wind Scale: Force{" "}
                  {Math.min(12, Math.round(cyclone.windSpeedKmh / 12))}
                </span>
                <span>Precipitation: {cyclone.cycloneRainfallMmHr} mm/hr</span>
                <span className="text-indigo-400 font-bold uppercase">
                  Status: {cyclone.cycloneScenarioStatus}
                </span>
              </div>
            </div>

            {/* Virtual IoT Devices */}
            <div className="space-y-4">
              {/* IOT-WIND-07 Cup Anemometer */}
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    IOT-WIND-07
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      cyclone.windSpeedKmh >= 120
                        ? "bg-red-100 text-red-700 animate-pulse"
                        : cyclone.windSpeedKmh >= 65
                          ? "bg-amber-100 text-amber-700"
                          : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {cyclone.windSpeedKmh >= 120
                      ? "EYEWALL GALE"
                      : cyclone.windSpeedKmh >= 65
                        ? "GALE FORCE"
                        : "BREEZE"}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">Digital 3-Cup Anemometer</h4>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {Math.round(cyclone.windSpeedKmh)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">km/h sustained</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    10m Mast Sensor · Ground Elevation
                  </p>
                </div>
              </div>

              {/* IOT-BARO-08 BMP280 Barometer */}
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    IOT-BARO-08
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      cyclone.pressureHpa <= 950
                        ? "bg-red-100 text-red-700"
                        : cyclone.pressureHpa <= 985
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {cyclone.pressureHpa <= 950
                      ? "DEEP CORE"
                      : cyclone.pressureHpa <= 985
                        ? "LOW PRESSURE"
                        : "NOMINAL"}
                  </span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">BMP280 Digital Barometer</h4>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {Math.round(cyclone.pressureHpa)}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">hPa</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Standard Sea-Level Datum: 1013.25 hPa
                  </p>
                </div>
              </div>

              {/* Completion Banner */}
              {simCompleted && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    <span>Cyclone Drill Complete · Score: {simScore}%</span>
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

      {/* TAB 2: STORM TRACK & TIMELINE */}
      {activeTab === "timeline" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Tropical Cyclone Landfall Progression Timeline
              </h3>
              <p className="text-xs text-slate-500">
                Understand how meteorological conditions and safety mandates change over a 24-hour
                storm cycle.
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  phase: "T-24h to T-12h",
                  title: "Cyclone Watch Phase (Yellow Alert)",
                  winds: "40–60 km/h · Pressure: 1000–990 hPa",
                  desc: "Outer squalls reach coastal and inland corridors. Early cloud bands arrive with intermittent showers.",
                  actions:
                    "Charge emergency communication radios, inspect window shutters, verify emergency generator fuel.",
                },
                {
                  phase: "T-12h to T-3h",
                  title: "Cyclone Warning Phase (Orange/Red Alert)",
                  winds: "65–115 km/h · Pressure: 985–965 hPa",
                  desc: "Gale-force winds commence. Large trees sway violently; loose sheet metal becomes lethal projectiles.",
                  actions:
                    "Assemble inside interior reinforced halls, move away from all exterior glass, disconnect unneeded electrical appliances.",
                },
                {
                  phase: "T-3h to 0h",
                  title: "Front Eyewall Landfall (Destructive Peak)",
                  winds: "120–165+ km/h · Pressure: 960–935 hPa",
                  desc: "Maximum sustained gales, intense cloudbursts, and structural stress. Exterior doors rattle under wind pressure.",
                  actions:
                    "Zero outdoor movement. Sit against interior structural walls with blankets/helmets protecting heads.",
                },
                {
                  phase: "0h to +1h",
                  title: "The Deceptive Eye Pass (Temporary Calm Trap)",
                  winds: "0–15 km/h · Pressure: Lowest central reading",
                  desc: "Winds suddenly vanish; skies clear temporarily. DO NOT be fooled into thinking the storm has passed.",
                  actions:
                    "STAY INSIDE. The rear eyewall will re-strike from the exact opposite direction within 20–40 minutes.",
                },
                {
                  phase: "+1h to +6h",
                  title: "Rear Eyewall & Post-Storm Aftermath",
                  winds: "Reversed gales gradually subsiding",
                  desc: "Winds reverse with ferocity. After gales drop, flooding, downed wires, and compromised branches remain dangerous.",
                  actions:
                    "Await official all-clear bulletin. Watch for live electrical wires and structural roof debris.",
                },
              ].map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="rounded-xl bg-indigo-100 text-indigo-900 p-2.5 text-center shrink-0 w-28">
                    <span className="font-mono text-[10px] font-bold block">{p.phase}</span>
                    <span className="text-[10px] text-indigo-700 font-semibold mt-1 block">
                      Phase {idx + 1}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-bold text-sm text-slate-900">{p.title}</h4>
                    <span className="font-mono text-xs text-indigo-700 font-semibold block">
                      {p.winds}
                    </span>
                    <p className="text-xs text-slate-600 leading-relaxed">{p.desc}</p>
                    <p className="text-xs text-emerald-800 font-semibold pt-1">
                      <span className="font-bold">Required Protocol: </span>
                      {p.actions}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INDOOR SHELTER GUIDE */}
      {activeTab === "shelter-guide" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Indoor Cyclone Shelter Rules & Window Protection
              </h3>
              <p className="text-xs text-slate-500">
                Safe positioning inside school and campus buildings during hurricane-force winds.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-5 space-y-2">
                <span className="rounded-md bg-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                  VERIFIED SAFE SPACES (INTERIOR REINFORCED)
                </span>
                <h4 className="font-bold text-sm text-emerald-950">
                  Ground & Lower Floor Interior Corridors
                </h4>
                <ul className="text-xs text-emerald-900 space-y-1.5 list-disc list-inside leading-relaxed">
                  <li>Interior hallways with concrete shear walls on both sides</li>
                  <li>Restrooms and storage rooms with no exterior windows or skylights</li>
                  <li>Central ground-floor auditorium with reinforced concrete ceiling slab</li>
                  <li>
                    Basement parking areas (provided there is zero flood or water-pooling hazard)
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-red-300 bg-red-50/70 p-5 space-y-2">
                <span className="rounded-md bg-red-200 px-2 py-0.5 text-[10px] font-bold text-red-900">
                  DANGEROUS ZONES (HIGH RISK)
                </span>
                <h4 className="font-bold text-sm text-red-950">Perimeter Glass & Upper Rooms</h4>
                <ul className="text-xs text-red-900 space-y-1.5 list-disc list-inside leading-relaxed">
                  <li>Classrooms with large plate-glass window facades facing the windward side</li>
                  <li>Top-floor rooms with tin, corrugated, or asbestos-sheet roofing</li>
                  <li>Elevated glass-walled pedestrian skybridges between academic wings</li>
                  <li>
                    Rooms adjacent to tall eucalyptus, pine, or coconut trees that may collapse
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RESPONSE DECISIONS */}
      {activeTab === "decisions" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Cyclone Response Decision Challenges
              </h3>
              <p className="text-xs text-slate-500">
                Evaluate high-wind emergency scenarios and learn why specific choices save lives.
              </p>
            </div>

            {CYCLONE_DECISIONS.map((d, qIdx) => {
              const selectedOpt = decisionAnswers[d.id];
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-700 text-white size-6 grid place-items-center text-xs font-bold">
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
                              toast.error("Unsafe choice for cyclone conditions.");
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

      {/* TAB 5: CHECKLIST */}
      {activeTab === "checklist" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CheckSquare className="size-5 text-indigo-600" />
                Campus Cyclone Safety & Shuttering Checklist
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
      )}

      {/* TAB 6: QUIZ & ASSESSMENT */}
      {activeTab === "quiz" && (
        <div className="space-y-6 animate-fade-in">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Cyclone Preparedness Certification Quiz
                </h3>
                <p className="text-xs text-slate-500">
                  Demonstrate comprehension of storm physics, IMD alert tiers, window myths, and
                  eye-of-storm safety.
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
              {CYCLONE_QUIZ_QUESTIONS.map((q, qIdx) => {
                const userChoice = quizAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                  >
                    <div className="flex items-start gap-2">
                      <span className="grid size-6 place-items-center rounded-full bg-indigo-600 text-white text-xs font-bold shrink-0">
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
                          optionClass = "border-indigo-500 bg-indigo-50 text-indigo-900 font-bold";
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
                  disabled={Object.keys(quizAnswers).length < CYCLONE_QUIZ_QUESTIONS.length}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs"
                >
                  Submit Cyclone Assessment
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
