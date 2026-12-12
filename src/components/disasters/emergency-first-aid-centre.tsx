// ReadySphere Interactive General Emergency Preparedness & First-Aid Learning Centre
// Alliance University – Central Campus (Anekal, Bengaluru, Karnataka, India)
// Capstone Disaster Preparedness Simulation Engine · Milestone 3

import React, { useState } from "react";
import {
  HeartPulse,
  PhoneCall,
  ShieldAlert,
  AlertTriangle,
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
  CheckSquare,
  DoorOpen,
  Bell,
  ThermometerSnowflake,
  ShieldCheck,
  Flame,
  Wind,
  Footprints,
  Activity,
  Send,
  RotateCcw,
  Volume2,
  FileCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useCampusSafety, DoorStatus, EmergencyScenarioStatus } from "@/lib/campus-safety-state";
import {
  useStudentProgress,
  DEFAULT_GENERAL_SAFETY_CHECKLIST,
} from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export interface EmergencyFirstAidCentreProps {
  onBackToModules?: () => void;
}

export type GeneralSafetyTab =
  "triage" | "communication" | "access-iot" | "decisions" | "checklist" | "quiz";

interface FirstAidGuideCard {
  id: string;
  title: string;
  iconName: string;
  badge: string;
  summary: string;
  goldenRule: string;
  dos: string[];
  donts: string[];
  scientificRationale: string;
}

const FIRST_AID_GUIDES: FirstAidGuideCard[] = [
  {
    id: "fa-burns",
    title: "Thermal & Scald Burns",
    iconName: "Flame",
    badge: "20-Minute Water Rule",
    summary:
      "Burns from Bunsen burners, electrical short circuits, and hot fluids require immediate cooling to prevent deeper dermal necrosis.",
    goldenRule:
      "Cool immediately under cool running tap water for a full 20 minutes. Never apply ice, butter, oils, or toothpaste.",
    dos: [
      "Irrigate the burn with clean, cool running water continuously for 20 minutes.",
      "Remove constricting jewellery, watches, and loose clothing near the burn BEFORE swelling begins.",
      "Cover loosely with sterile, non-adherent dressing or clean food-grade plastic cling wrap.",
      "Seek campus medical attention for any burn larger than a 2-rupee coin or on hands/face.",
    ],
    donts: [
      "DO NOT apply ice or ice water; intense vasoconstriction causes tissue ischemia and frostbite damage.",
      "DO NOT apply home remedies such as butter, toothpaste, grease, turmeric, or oil; they trap heat and introduce severe bacterial infection.",
      "DO NOT burst or puncture blisters; the intact skin blister acts as a sterile natural biological dressing.",
      "DO NOT peel away charred clothing that is stuck to melted flesh.",
    ],
    scientificRationale:
      "Continuous cool running water rapidly absorbs residual thermal energy from deep dermal layers without freezing tissue, halting protein coagulation.",
  },
  {
    id: "fa-smoke",
    title: "Smoke Inhalation & Triage",
    iconName: "Wind",
    badge: "Fresh Air & Recovery",
    summary:
      "Inhaling combustion gases (carbon monoxide, hydrogen cyanide, soot) is the leading cause of campus fire fatalities, not thermal flame.",
    goldenRule:
      "Move the victim to open outdoor air immediately. Loosen tight collars and place an unconscious breathing person in the lateral recovery position.",
    dos: [
      "Ensure personal scene safety before entering: never enter dense smoke without breathing apparatus.",
      "Escort the victim to fresh outdoor air and keep them calm and seated upright.",
      "Loosen restrictive clothing around the neck, chest, and waist (ties, belts, ID lanyards).",
      "Place an unconscious but normally breathing victim in the Recovery Position on their side to maintain an open airway.",
      "Call 108 / 112 immediately if the victim exhibits stridor, wheezing, sooty sputum, or confusion.",
    ],
    donts: [
      "DO NOT leave an unconscious victim lying on their back; the tongue can relax and completely obstruct the airway.",
      "DO NOT offer liquids, food, or sodas to someone who is coughing severely or confused.",
      "DO NOT allow the victim to walk or exert themselves; hypoxia increases cardiac demand.",
      "DO NOT assume a victim is safe because they stopped coughing; delayed pulmonary edema can develop 12–24 hours later.",
    ],
    scientificRationale:
      "Toxic smoke damages alveolar membranes and carbon monoxide binds with hemoglobin 200x stronger than oxygen, causing rapid cellular hypoxia.",
  },
  {
    id: "fa-fractures",
    title: "Suspected Fractures & Spinal Trauma",
    iconName: "Activity",
    badge: "Do Not Manipulate",
    summary:
      "Falls from laboratory ladders, bleachers, or earthquake debris frequently cause closed fractures and potential cervical spine trauma.",
    goldenRule:
      "NEVER move a person with suspected head, neck, or spinal trauma unless they face immediate death from fire or collapse. Support fractures in the position found.",
    dos: [
      "Keep the casualty completely still; support the head and neck in neutral alignment if trained.",
      "Support suspected broken limbs in the exact position found using folded jackets, towels, or anatomical splints.",
      "Check distal circulation (finger/toe warmth, pulse, capillary refill) before and after applying support.",
      "Apply a cloth-wrapped cold pack to reduce localized soft-tissue swelling (never bare ice).",
    ],
    donts: [
      "DO NOT attempt to straighten, push back, or manipulate a deformed limb or exposed bone.",
      "DO NOT move, roll, or seat a person who fell from height or was struck by structural debris.",
      "DO NOT allow the victim to test walking or bearing weight on an injured ankle or leg.",
      "DO NOT tie splints so tightly that distal blood flow is choked off.",
    ],
    scientificRationale:
      "Manipulating fractured bone fragments risks severing adjacent femoral/radial arteries and motor nerves, transforming a closed fracture into a catastrophic haemorrhage.",
  },
  {
    id: "fa-bleeding",
    title: "Severe Bleeding & Wound Care",
    iconName: "HeartPulse",
    badge: "Direct Pressure Protocol",
    summary:
      "Lacerations from broken window glass or science lab glassware require swift haemostasis to prevent hypovolemic shock.",
    goldenRule:
      "Apply firm, continuous direct pressure with a clean cloth or sterile dressing. Never pull out embedded objects.",
    dos: [
      "Press down firmly on the wound using sterile gauze or the cleanest available cloth.",
      "Maintain uninterrupted pressure for at least 5 to 10 minutes without lifting to check.",
      "If blood soaks through, add another pad directly on top; never peel off the first clot layer.",
      "For embedded glass or metal shards, pack bulky dressings around the object to stabilise it without pressing it deeper.",
    ],
    donts: [
      "DO NOT remove embedded knives, metal rods, or glass shards; the object itself is tamponading (plugging) severed vascular walls.",
      "DO NOT wash or rinse deep, gushing arterial wounds with water before controlling the hemorrhage.",
      "DO NOT apply improvised wire or thin string tourniquets which sever nerve bundles.",
    ],
    scientificRationale:
      "Direct pressure collapses open vessel lumens, allowing platelet plug aggregation and fibrin cascade formation to seal the bleeding site.",
  },
];

interface EmergencyDecision {
  id: number;
  prompt: string;
  context: string;
  options: {
    label: string;
    correct: boolean;
    feedback: string;
  }[];
}

const EMERGENCY_DECISIONS: EmergencyDecision[] = [
  {
    id: 1,
    prompt:
      "During a chemistry practical, a 250ml flask of dilute hydrochloric acid shatters, splashing chemical over your classmate's hand and wrist. What is the immediate first-aid action?",
    context: "Chemistry Laboratory · Immediate Chemical Exposure Hazard",
    options: [
      {
        label:
          "Pour baking soda or sodium bicarbonate powder over the acid to neutralize it quickly.",
        correct: false,
        feedback:
          "DANGEROUS MISTAKE: Chemical neutralization produces an intense exothermic reaction (generates significant heat), causing severe secondary thermal burns on top of the acid burn!",
      },
      {
        label:
          "Immediately rush the classmate to the emergency eyewash / sink and flush continuously with cool running water for 20+ minutes while calling the teacher.",
        correct: true,
        feedback:
          "EXCELLENT & CORRECT: Continuous running water physically dilutes and washes away chemical agents without generating destructive reaction heat.",
      },
      {
        label: "Apply burn ointment and wrap the wrist tightly in a warm woolen bandage.",
        correct: false,
        feedback:
          "INCORRECT: Ointment traps corrosive chemicals against the dermis, accelerating tissue penetration and necrosis.",
      },
    ],
  },
  {
    id: 2,
    prompt:
      "Dense gray smoke is rolling down an academic corridor from an electrical closet. A student who escaped the room is coughing violently, dizzy, and struggling to inhale. What do you do?",
    context: "Second-Floor Corridor · Acute Smoke Inhalation",
    options: [
      {
        label:
          "Tell the student to run upright to the lift so you can reach the ground nurse station faster.",
        correct: false,
        feedback:
          "LETHAL: Elevators can lose power or open directly onto burning floors. Running upright forces heavy smoke and carbon monoxide into burning lungs.",
      },
      {
        label:
          "Help them drop below the smoke level, crawl to the nearest exterior exit door into open fresh air, sit them leaning forward, loosen their collar, and summon campus first-aid.",
        correct: true,
        feedback:
          "CORRECT: Cool breathable air settles in the lower 30cm near the floor. Fresh air and sitting upright maximizes lung expansion and oxygen exchange.",
      },
      {
        label:
          "Give them a bottle of cold sugary soda to drink and lay them completely flat on their back in the corridor.",
        correct: false,
        feedback:
          "INCORRECT: Offering drinks to a choking casualty triggers aspiration into the bronchial tree. Laying flat restricts diaphragmatic breathing.",
      },
    ],
  },
  {
    id: 3,
    prompt:
      "A student slips off the top of the sports bleachers (2 metres height) and lands heavily on the concrete apron. They are groaning, unable to stand, and clutching their lower back and hip. How do you respond?",
    context: "Campus Sports Complex · Suspected Spinal & Skeletal Trauma",
    options: [
      {
        label:
          "Call over two classmates, lift them under their arms and legs, and carry them immediately to the athletic office.",
        correct: false,
        feedback:
          "CATASTROPHIC DANGER: Moving a casualty with suspected spinal fracture can compress or sever the spinal cord, causing permanent irreversible paralysis or death!",
      },
      {
        label:
          "Instruct the student to stay completely still, do NOT move them, keep them warm, and send someone to call 108 / campus health centre with exact location.",
        correct: true,
        feedback:
          "CORRECT: Unless there is imminent life threat (fire/collapse), suspected spinal injuries must be immobilized where found until trained paramedics arrive with a spinal board.",
      },
      {
        label: "Help them stand up and walk slowly around the court to 'walk off the spasm'.",
        correct: false,
        feedback:
          "DANGEROUS: Forcing weight-bearing on fractured vertebrae or pelvis can cause bone fragments to lacerate internal organs and iliac vessels.",
      },
    ],
  },
  {
    id: 4,
    prompt:
      "When placing an emergency dispatch call (to 112 / 108 or Campus Security), what single piece of information must you communicate FIRST before anything else?",
    context: "Emergency Dispatch Reporting Protocol",
    options: [
      {
        label: "Your full student ID number, enrollment batch, and academic grade.",
        correct: false,
        feedback:
          "INCORRECT: Administrative details waste critical seconds during acute life-threatening emergencies.",
      },
      {
        label:
          "The EXACT campus location (campus name, building block, floor, room number or landmark).",
        correct: true,
        feedback:
          "CORRECT: If the call drops, phone battery dies, or the caller loses consciousness, dispatchers can immediately send rescue teams only if they have the exact location.",
      },
      {
        label: "Your personal opinion on who is to blame for the accident.",
        correct: false,
        feedback:
          "INCORRECT: Dispatchers need objective operational facts (What, Where, Who, Hazards), not speculation.",
      },
    ],
  },
];

interface EmergencyQuizQuestion {
  id: number;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

const EMERGENCY_QUIZ_QUESTIONS: EmergencyQuizQuestion[] = [
  {
    id: 1,
    question:
      "What does the standard 'Check, Call, Care' emergency action sequence mandate as the FIRST step?",
    options: [
      "Immediately run to touch the victim and begin chest compressions.",
      "Check the scene for hazards (electrical wires, gas, fire, structural instability) to ensure personal safety.",
      "Post a photo on social media to alert other students.",
      "Call the student's parents before taking any other action.",
    ],
    answer: 1,
    explanation:
      "The first rule of rescue is personal safety: CHECK the scene first. If the rescuer becomes incapacitated by live current, smoke, or collapsing debris, two victims exist and rescue capacity is depleted.",
  },
  {
    id: 2,
    question:
      "What is the scientifically validated first-aid treatment for a minor thermal or scald burn?",
    options: [
      "Rub ice cubes vigorously over the blistered skin.",
      "Flush continuously with cool running tap water for a full 20 minutes.",
      "Apply butter, ghee, or toothpaste to seal out the air.",
      "Puncture all blisters with a sterile sewing needle.",
    ],
    answer: 1,
    explanation:
      "Twenty minutes of cool running water reduces dermal temperature, limits depth of tissue death, and reduces pain. Ice causes tissue frostbite, and butter/toothpaste introduces virulent bacterial infection.",
  },
  {
    id: 3,
    question:
      "Why must a conscious or unconscious casualty with suspected spinal trauma NEVER be moved by untrained bystanders?",
    options: [
      "Because their clothes might get torn or dirtied.",
      "Because unstable fractured vertebrae can shift and lacerate or transect the spinal cord, resulting in permanent quadriplegia or death.",
      "Because school rules forbid touching other students.",
      "Because emergency ambulances are required by law to arrive in under 60 seconds.",
    ],
    answer: 1,
    explanation:
      "The spinal column protects the spinal cord. Any flexion, rotation, or rough movement of an unstable spinal fracture can permanently sever neurological pathways.",
  },
  {
    id: 4,
    question:
      "What function does the virtual IoT sensor 'IOT-DOOR-09' perform in the ReadySphere campus infrastructure?",
    options: [
      "Measures atmospheric barometric pressure in hectopascals.",
      "Monitors magnetic reed switch contacts on Emergency Fire Egress doors to detect if exits are latched, opened, or tampered/blocked.",
      "Scans student faces to record classroom attendance.",
      "Detects seismic p-wave vibrations in Gal.",
    ],
    answer: 1,
    explanation:
      "IOT-DOOR-09 uses a magnetic reed switch contact to verify that fire exit doors remain unblocked and ready for immediate unhindered egress during campus emergencies.",
  },
  {
    id: 5,
    question:
      "Which of the following describes the correct procedure when operating a Break-Glass Manual Call Point (IOT-MCP-10)?",
    options: [
      "Press the glass element firmly with a thumb or hammer to break the seal and latch the alarm circuit closed.",
      "Unscrew the casing with a screwdriver and remove the battery.",
      "Pour water onto the sensor to trip the internal fuse.",
      "Only activate it if you have written authorization from the school principal.",
    ],
    answer: 0,
    explanation:
      "Break-glass call points (IOT-MCP-10) are designed for instantaneous manual activation by any occupant: pressing or breaking the frangible element releases a microswitch that latches the campus evacuation alarm.",
  },
];

export function EmergencyFirstAidCentre({ onBackToModules }: EmergencyFirstAidCentreProps) {
  const { user } = useAuth();
  const { general, setGeneralEmergencyTelemetry, resetAllToNominal } = useCampusSafety();

  const { completeLesson, saveQuizResult, saveSimulationResult, toggleChecklistItem, isPersisted } =
    useStudentProgress();

  const [activeTab, setActiveTab] = useState<GeneralSafetyTab>("triage");

  // Dispatch Simulator State
  const [dispatchScenario, setDispatchScenario] = useState<string>(
    "Science Lab Chemical Spill & Acid Splash",
  );
  const [dispatchLocation, setDispatchLocation] = useState<string>(
    "Academic Block B, Chemistry Lab 204",
  );
  const [dispatchCasualties, setDispatchCasualties] = useState<string>(
    "1 student (conscious, chemical burn to wrist)",
  );
  const [dispatchHazards, setDispatchHazards] = useState<string>(
    "Dilute hydrochloric acid spill on bench and floor",
  );
  const [dispatchServices, setDispatchServices] = useState<string>(
    "Campus Health Centre Nurse + 108 Ambulance",
  );
  const [dispatchSubmitted, setDispatchSubmitted] = useState<boolean>(false);
  const [dispatchTranscript, setDispatchTranscript] = useState<string>("");

  // Decision Scenarios State
  const [decisionAnswers, setDecisionAnswers] = useState<Record<number, number>>({});

  // Checklist State
  const [checklist, setChecklist] = useState(DEFAULT_GENERAL_SAFETY_CHECKLIST);

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);

  // Dispatch Submission Handler
  const handleGenerateAndSubmitDispatch = async () => {
    const transcript = `[SIMULATED 5-POINT EMERGENCY DISPATCH REPORT]
TIME: ${new Date().toLocaleTimeString()}
CALLER: ReadySphere Student Safety Marshal (Auth: ${user?.email || "Student Cadet"})
1. WHAT HAPPENED: ${dispatchScenario}
2. WHERE EXACTLY: ${dispatchLocation}
3. WHO NEEDS HELP: ${dispatchCasualties}
4. ACTIVE HAZARDS: ${dispatchHazards}
5. SERVICES REQUESTED: ${dispatchServices}
STATUS: Transmitted to Simulated Campus Emergency Desk & First-Aid Node.`;

    setDispatchTranscript(transcript);
    setDispatchSubmitted(true);

    // Save student achievement & progress
    await completeLesson(
      402,
      true,
      "General Emergency & First-Aid",
      "Accurate Dispatch Reporting: The 5-Point Message",
      60,
    );
    await saveSimulationResult("Campus Dispatch Emergency Report Drill", 95);

    toast.success("Simulated Emergency Dispatch Filed Successfully!", {
      description: "Dispatch format conforms to NFPA / NDMA 5-point emergency reporting standards.",
    });
  };

  // Checklist Item Toggle
  const handleToggleChecklist = async (id: string) => {
    const updated = checklist.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item,
    );
    setChecklist(updated);
    await toggleChecklistItem(id, "Campus General Emergency & Facility Checklist");
  };

  // Decision Option Selection
  const handleSelectDecision = (decisionId: number, optionIdx: number) => {
    setDecisionAnswers((prev) => ({ ...prev, [decisionId]: optionIdx }));
  };

  // Quiz Answer Selection
  const handleSelectQuizAnswer = (qId: number, optionIdx: number) => {
    if (quizSubmitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  };

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    let correctCount = 0;
    EMERGENCY_QUIZ_QUESTIONS.forEach((q) => {
      if (quizAnswers[q.id] === q.answer) {
        correctCount += 1;
      }
    });

    const scorePct = Math.round((correctCount / EMERGENCY_QUIZ_QUESTIONS.length) * 100);
    setQuizScore(scorePct);
    setQuizSubmitted(true);

    // Persist to Supabase
    await saveQuizResult(
      "General Emergency & First-Aid Certification Quiz",
      correctCount,
      EMERGENCY_QUIZ_QUESTIONS.length,
    );
    await completeLesson(
      407,
      true,
      "General Emergency & First-Aid",
      "Final General Emergency & First-Aid Certification",
      120,
    );

    if (scorePct >= 80) {
      toast.success(`Assessment Passed with ${scorePct}%!`, {
        description: "Your results and XP have been recorded in the database.",
      });
    } else {
      toast.warning(`Assessment Completed: ${scorePct}%`, {
        description: "Review first-aid guidelines and retry to achieve 80%+ mastery.",
      });
    }
  };

  const handleResetQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizScore(0);
  };

  return (
    <div className="space-y-6">
      {/* MANDATORY PERSISTENT FIRST-AID & DISPATCH DISCLAIMER BANNER */}
      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/95 p-4 text-amber-950 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-amber-200/80 p-2 text-amber-900 shrink-0">
            <HeartPulse className="size-5" />
          </div>
          <div className="text-xs space-y-1">
            <p className="font-black text-amber-900 tracking-wide uppercase flex items-center gap-2">
              <span>Virtual Emergency Training · First-Aid Education</span>
              <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Not Professional Medical Advice
              </span>
            </p>
            <p className="leading-relaxed text-amber-900/90 font-medium">
              This module provides school and college educational preparedness based on standard Red
              Cross, St John Ambulance, and NDMA guidelines. It does not certify students as
              paramedics or doctors, and does NOT replace professional emergency services (
              <strong>112 / 108 / 101</strong>) or clinical triage. In real emergencies, always
              alert campus faculty and certified medical professionals.
            </p>
          </div>
        </div>
      </div>

      {/* HEADER SECTION */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-rose-600 font-bold text-xs uppercase tracking-wider">
            <HeartPulse className="size-4" />
            <span>Campus Emergency Readiness · Module 5</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            General Emergency Preparedness & First-Aid Centre
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Alliance University Central Campus · Master the foundational "Check, Call, Care"
            first-aid protocol, 5-point dispatch reporting, and virtual IoT egress door supervision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onBackToModules && (
            <Button
              variant="outline"
              size="sm"
              onClick={onBackToModules}
              className="text-xs font-semibold"
            >
              All Modules
            </Button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-bold text-rose-700">
            <Activity className="size-3.5 text-rose-600" />
            Active Module
          </span>
          {isPersisted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="size-3" /> Supabase Synced
            </span>
          )}
        </div>
      </div>

      {/* SUB-TAB NAVIGATION */}
      <div className="flex overflow-x-auto border-b border-slate-200 bg-white px-2 rounded-2xl shadow-xs">
        {[
          { key: "triage" as const, label: "First-Aid Fundamentals", icon: HeartPulse },
          { key: "communication" as const, label: "5-Point Emergency Dispatch", icon: PhoneCall },
          { key: "access-iot" as const, label: "Virtual IoT & Egress", icon: ShieldAlert },
          { key: "decisions" as const, label: "Decision Challenges", icon: Compass },
          { key: "checklist" as const, label: "Safety Checklist", icon: CheckSquare },
          { key: "quiz" as const, label: "Certification Quiz", icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                isActive
                  ? "border-rose-600 text-rose-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="size-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =========================================================================
          TAB 1: FIRST-AID FUNDAMENTALS (TRIAGE)
          ========================================================================= */}
      {activeTab === "triage" && (
        <div className="space-y-6">
          {/* THE GOLDEN TRIAGE RULE: CHECK, CALL, CARE */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                  Universal Emergency Protocol
                </span>
                <h2 className="text-xl font-black text-slate-900">
                  The "Check, Call, Care" Doctrine
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                Core Standard
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-xl bg-blue-600 text-white font-black text-xs">
                    1
                  </span>
                  <h3 className="font-black text-sm text-blue-950">CHECK the Scene</h3>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Is it safe for YOU to enter? Scan for live electrical cables, toxic fumes, burning
                  debris, and falling hazards. Never become a secondary casualty.
                </p>
              </div>

              <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-xl bg-rose-600 text-white font-black text-xs">
                    2
                  </span>
                  <h3 className="font-black text-sm text-rose-950">CALL for Help</h3>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Shout to nearby staff or student marshals. Contact campus security desk or dial
                  <strong> 112 / 108</strong> immediately. State your exact location first.
                </p>
              </div>

              <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-xl bg-emerald-600 text-white font-black text-xs">
                    3
                  </span>
                  <h3 className="font-black text-sm text-emerald-950">CARE within Training</h3>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Administer age-appropriate comfort and basic first-aid (cool water for burns,
                  direct pressure for bleeding). Never attempt procedures beyond your competence.
                </p>
              </div>
            </div>
          </div>

          {/* DETAILED FIRST-AID GUIDES GRID */}
          <div className="grid gap-6 md:grid-cols-2">
            {FIRST_AID_GUIDES.map((guide) => (
              <div
                key={guide.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Emergency Protocol
                    </span>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-black text-rose-700">
                      {guide.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-black text-slate-900">{guide.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{guide.summary}</p>

                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs font-semibold text-rose-950">
                    <span className="font-black uppercase tracking-wider block text-[10px] text-rose-800 mb-0.5">
                      Cardinal Rule:
                    </span>
                    {guide.goldenRule}
                  </div>

                  <div className="space-y-3 pt-2">
                    <div>
                      <p className="text-xs font-black text-emerald-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                        <CheckCircle2 className="size-3.5 text-emerald-600" /> Mandatory Actions
                        (DOs):
                      </p>
                      <ul className="space-y-1">
                        {guide.dos.map((item, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-700 pl-3 border-l-2 border-emerald-300 leading-relaxed"
                          >
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-black text-red-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                        <AlertTriangle className="size-3.5 text-red-600" /> Dangerous Errors
                        (DON'Ts):
                      </p>
                      <ul className="space-y-1">
                        {guide.donts.map((item, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-700 pl-3 border-l-2 border-red-300 leading-relaxed"
                          >
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-600 mt-2">
                  <span className="font-bold text-slate-800">Medical Rationale: </span>
                  {guide.scientificRationale}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: 5-POINT EMERGENCY DISPATCH SIMULATOR
          ========================================================================= */}
      {activeTab === "communication" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                  Interactive Communication Simulator
                </span>
                <h2 className="text-xl font-black text-slate-900">
                  5-Point Emergency Dispatch Reporting
                </h2>
              </div>
              <span className="rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-bold text-rose-700">
                Radio & Phone Simulator
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              During an emergency, panic leads to incoherent descriptions. Emergency dispatch
              operators require the 5 vital fields: <strong>What</strong> happened,{" "}
              <strong>Where</strong> exactly,
              <strong> How many</strong> people need assistance, what <strong>Hazards</strong>{" "}
              remain, and what <strong>Services</strong> are requested.
            </p>

            {/* SIMULATOR NOTICE */}
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs text-rose-950 flex items-center gap-2">
              <Radio className="size-4 text-rose-600 shrink-0" />
              <span>
                <strong>Simulated Training Mode:</strong> Submitting this report trains student
                dispatch accuracy. No real external telecommunications, SMS, or 112/108 lines are
                dialed.
              </span>
            </div>

            {/* FORM CONTROLS */}
            <div className="grid gap-4 sm:grid-cols-2 pt-2">
              {/* Field 1: Scenario / What */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  1. Incident Nature (What Happened?)
                </label>
                <select
                  value={dispatchScenario}
                  onChange={(e) => setDispatchScenario(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
                >
                  <option value="Science Lab Chemical Spill & Acid Splash">
                    Science Lab Chemical Spill & Acid Splash
                  </option>
                  <option value="Corridor Electrical Short-Circuit & Dense Smoke">
                    Corridor Electrical Short-Circuit & Dense Smoke
                  </option>
                  <option value="Sports Bleacher Fall with Severe Back & Leg Pain">
                    Sports Bleacher Fall with Severe Back & Leg Pain
                  </option>
                  <option value="Cafeteria Scald & Burn Incident from Boiling Soup">
                    Cafeteria Scald & Burn Incident from Boiling Soup
                  </option>
                </select>
              </div>

              {/* Field 2: Where */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  2. Exact Location (Where on Campus?)
                </label>
                <select
                  value={dispatchLocation}
                  onChange={(e) => setDispatchLocation(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
                >
                  <option value="Academic Block B, Chemistry Lab 204">
                    Academic Block B, Chemistry Lab 204
                  </option>
                  <option value="Engineering Block, 2nd Floor East Corridor">
                    Engineering Block, 2nd Floor East Corridor
                  </option>
                  <option value="Central Athletic Ground, South Bleachers">
                    Central Athletic Ground, South Bleachers
                  </option>
                  <option value="Student Dining Hall, Central Cafeteria Kitchen">
                    Student Dining Hall, Central Cafeteria Kitchen
                  </option>
                </select>
              </div>

              {/* Field 3: Casualties */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  3. Casualty Count (How Many Need Help?)
                </label>
                <select
                  value={dispatchCasualties}
                  onChange={(e) => setDispatchCasualties(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
                >
                  <option value="1 student (conscious, chemical burn to wrist)">
                    1 student (conscious, chemical burn to wrist)
                  </option>
                  <option value="1 student (unconscious, breathing, suspected spine trauma)">
                    1 student (unconscious, breathing, suspected spine trauma)
                  </option>
                  <option value="2 students (heavy smoke exposure, wheezing and coughing)">
                    2 students (heavy smoke exposure, wheezing and coughing)
                  </option>
                  <option value="3+ students requiring evacuation assistance">
                    3+ students requiring evacuation assistance
                  </option>
                </select>
              </div>

              {/* Field 4: Hazards */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800">
                  4. Active Environmental Hazards
                </label>
                <select
                  value={dispatchHazards}
                  onChange={(e) => setDispatchHazards(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
                >
                  <option value="Dilute hydrochloric acid spill on bench and floor">
                    Dilute hydrochloric acid spill on bench and floor
                  </option>
                  <option value="Exposed 230V live wire and active smoke emission">
                    Exposed 230V live wire and active smoke emission
                  </option>
                  <option value="Broken glass fragments and slippery flooring">
                    Broken glass fragments and slippery flooring
                  </option>
                  <option value="Scene verified clear of electrical or fire hazards">
                    Scene verified clear of electrical or fire hazards
                  </option>
                </select>
              </div>

              {/* Field 5: Requested Services */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-bold text-slate-800">
                  5. Specific Emergency Response Requested
                </label>
                <select
                  value={dispatchServices}
                  onChange={(e) => setDispatchServices(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
                >
                  <option value="Campus Health Centre Nurse + 108 Ambulance Unit">
                    Campus Health Centre Nurse + 108 Ambulance Unit
                  </option>
                  <option value="Fire Tender (101) + Electrical Maintenance Emergency Team">
                    Fire Tender (101) + Electrical Maintenance Emergency Team
                  </option>
                  <option value="Campus Evacuation Marshal Team + Stretcher First-Aid">
                    Campus Evacuation Marshal Team + Stretcher First-Aid
                  </option>
                </select>
              </div>
            </div>

            {/* BUTTONS */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Button
                onClick={handleGenerateAndSubmitDispatch}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs gap-1.5"
              >
                <Send className="size-3.5" /> Submit Simulated Dispatch Report
              </Button>
              {dispatchSubmitted && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
                  <CheckCircle2 className="size-4" /> Report logged & lesson XP awarded!
                </span>
              )}
            </div>

            {/* TRANSCRIPT PREVIEW */}
            {dispatchTranscript && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 font-mono text-xs text-emerald-400 space-y-1">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2 text-slate-400">
                  <span className="font-bold flex items-center gap-1.5 text-slate-300">
                    <Radio className="size-3.5 text-emerald-400" /> Dispatch Radio Log Output
                  </span>
                  <span className="text-[10px] text-slate-500">FORMAT: NDMA-CAP-v2</span>
                </div>
                <pre className="whitespace-pre-wrap leading-relaxed">{dispatchTranscript}</pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: VIRTUAL IOT & ACCESS SUPERVISION
          ========================================================================= */}
      {activeTab === "access-iot" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                  Virtual IoT Node Monitoring
                </span>
                <h2 className="text-xl font-black text-slate-900">
                  Egress Door Status & Break-Glass Manual Call Points
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                Nodes IOT-DOOR-09 & IOT-MCP-10
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              Safe campus evacuation relies on automated door release mechanisms and accessible
              alarm call points. ReadySphere simulates two critical physical access devices wired to
              the central building automation loop.
            </p>

            <div className="grid gap-6 md:grid-cols-2 pt-2">
              {/* NODE 9: IOT-DOOR-09 (Magnetic Reed Switch) */}
              <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid size-9 place-items-center rounded-xl bg-blue-100 text-blue-700">
                      <DoorOpen className="size-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">IOT-DOOR-09</h3>
                      <p className="text-[11px] text-slate-500">
                        Magnetic Reed Switch · Stairwell Exit 15
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                      general.doorStatus === "secure"
                        ? "bg-emerald-100 text-emerald-800"
                        : general.doorStatus === "open"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-red-100 text-red-800 animate-pulse"
                    }`}
                  >
                    {general.doorStatus === "secure"
                      ? "LATCHED & SECURE"
                      : general.doorStatus === "open"
                        ? "EGRESS ACTIVE"
                        : "BLOCKED / TAMPERED"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-2">
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>Contact Resistance:</span>
                    <span className="font-mono text-slate-900">
                      {general.doorStatus === "secure" ? "0.4 Ω (Closed Loop)" : "Infinite (Open)"}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>Physical Status:</span>
                    <span className="font-mono text-slate-900">
                      {general.doorStatus === "secure"
                        ? "Fire Exit Door 15 Closed"
                        : general.doorStatus === "open"
                          ? "Push Bar Released"
                          : "Obstruction Wedged in Doorway"}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>Supervision Zone:</span>
                    <span className="font-mono text-slate-900">Zone 4 (East Egress Wing)</span>
                  </div>
                </div>

                {/* Educational Explanation */}
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Engineering Rule:</strong> Emergency fire exits must remain unhindered. If
                  a door is wedged open by trash bins or furniture, toxic smoke spreads rapidly into
                  escape stairwells.
                </p>

                {/* Interactive State Controls for Student Testing */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <span className="text-[11px] font-bold text-slate-700">
                    Simulate Door Condition:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => {
                        setGeneralEmergencyTelemetry({ doorStatus: "secure" });
                        toast.success("Door 15 returned to Secure Latched state.");
                      }}
                      className={`rounded-xl border p-2 text-xs font-bold transition-all ${
                        general.doorStatus === "secure"
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 font-black"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      Secure Latched
                    </button>
                    <button
                      onClick={() => {
                        setGeneralEmergencyTelemetry({ doorStatus: "open" });
                        toast.info("Door 15 opened for egress simulation.");
                      }}
                      className={`rounded-xl border p-2 text-xs font-bold transition-all ${
                        general.doorStatus === "open"
                          ? "border-blue-600 bg-blue-50 text-blue-800 font-black"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      Egress Open
                    </button>
                    <button
                      onClick={() => {
                        setGeneralEmergencyTelemetry({ doorStatus: "tampered_blocked" });
                        toast.error("Simulated Hazard: Door 15 wedged / blocked!");
                      }}
                      className={`rounded-xl border p-2 text-xs font-bold transition-all ${
                        general.doorStatus === "tampered_blocked"
                          ? "border-red-600 bg-red-50 text-red-800 font-black"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      Blocked Hazard
                    </button>
                  </div>
                </div>
              </div>

              {/* NODE 10: IOT-MCP-10 (Break-Glass Manual Call Point) */}
              <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid size-9 place-items-center rounded-xl bg-red-100 text-red-700">
                      <Bell className="size-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-900">IOT-MCP-10</h3>
                      <p className="text-[11px] text-slate-500">
                        Break-Glass Call Point · Corridor B East
                      </p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                      !general.callPointActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800 animate-pulse"
                    }`}
                  >
                    {!general.callPointActive ? "ARMED (STANDBY)" : "TRIPPED (ALARM)"}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-2">
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>Microswitch Loop:</span>
                    <span className="font-mono text-slate-900">
                      {!general.callPointActive
                        ? "Normally-Closed (Supervised)"
                        : "Open (Alarm Latched)"}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>Campus Evacuation Alarm:</span>
                    <span
                      className={`font-mono font-bold ${
                        general.emergencyAlarmActive ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {general.emergencyAlarmActive
                        ? "SOUNDING (105 dB Strobe)"
                        : "SILENT (Standby)"}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 font-semibold">
                    <span>Panel Scenario State:</span>
                    <span className="font-mono text-slate-900">
                      {general.emergencyScenarioStatus.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Educational Explanation */}
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Engineering Rule:</strong> Manual call points provide an immediate human
                  override. Pressing the central frangible element triggers a latched signal that
                  sounds sirens across the entire block.
                </p>

                {/* Interactive State Controls for Student Testing */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <span className="text-[11px] font-bold text-slate-700">
                    Simulate Call Point Trigger:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setGeneralEmergencyTelemetry({
                          callPointActive: true,
                          emergencyAlarmActive: true,
                          emergencyScenarioStatus: "alert",
                        });
                        toast.error(
                          "Simulated Alarm: Break-glass call point tripped! Sirens active.",
                        );
                      }}
                      className={`rounded-xl border p-2 text-xs font-bold transition-all ${
                        general.callPointActive
                          ? "border-red-600 bg-red-600 text-white font-black"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      Trip Break-Glass
                    </button>
                    <button
                      onClick={() => {
                        setGeneralEmergencyTelemetry({
                          callPointActive: false,
                          emergencyAlarmActive: false,
                          emergencyScenarioStatus: "normal",
                        });
                        toast.success("Call point reset with security key. Alarms silenced.");
                      }}
                      className={`rounded-xl border p-2 text-xs font-bold transition-all ${
                        !general.callPointActive
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 font-black"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      Reset with Key
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: DECISION CHALLENGES
          ========================================================================= */}
      {activeTab === "decisions" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                  Critical Response Scenarios
                </span>
                <h2 className="text-xl font-black text-slate-900">
                  Real-Time Decision Making Activities
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                4 Scenarios
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Test your instinctive reactions to sudden campus emergencies. Each decision provides
              immediate feedback based on emergency medicine and disaster response science.
            </p>

            <div className="space-y-6 pt-2">
              {EMERGENCY_DECISIONS.map((dec) => {
                const selectedOpt = decisionAnswers[dec.id];
                const hasSelected = selectedOpt !== undefined;
                return (
                  <div
                    key={dec.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-700 uppercase tracking-wider">
                        Decision Challenge #{dec.id}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {dec.context}
                      </span>
                    </div>

                    <h3 className="font-black text-sm text-slate-900 leading-relaxed">
                      {dec.prompt}
                    </h3>

                    <div className="space-y-2 pt-1">
                      {dec.options.map((opt, idx) => {
                        const isChosen = selectedOpt === idx;
                        return (
                          <button
                            key={idx}
                            onClick={() => handleSelectDecision(dec.id, idx)}
                            className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-start gap-2.5 ${
                              isChosen
                                ? opt.correct
                                  ? "border-emerald-500 bg-emerald-50/90 text-emerald-950 font-semibold"
                                  : "border-red-500 bg-red-50/90 text-red-950 font-semibold"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100/70"
                            }`}
                          >
                            <span
                              className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold mt-0.5 ${
                                isChosen
                                  ? opt.correct
                                    ? "bg-emerald-600 text-white"
                                    : "bg-red-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="leading-relaxed">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* FEEDBACK CONTAINER */}
                    {hasSelected && selectedOpt !== undefined && dec.options[selectedOpt] && (
                      <div
                        className={`rounded-xl p-3 text-xs leading-relaxed mt-2 ${
                          dec.options[selectedOpt]!.correct
                            ? "border border-emerald-300 bg-emerald-50 text-emerald-950"
                            : "border border-red-300 bg-red-50 text-red-950"
                        }`}
                      >
                        <p className="font-bold mb-1 flex items-center gap-1.5">
                          {dec.options[selectedOpt]!.correct ? (
                            <>
                              <CheckCircle2 className="size-4 text-emerald-600" /> Correct Decision
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="size-4 text-red-600" /> Caution / Suboptimal
                              Action
                            </>
                          )}
                        </p>
                        <p>{dec.options[selectedOpt]!.feedback}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 5: SAFETY CHECKLIST
          ========================================================================= */}
      {activeTab === "checklist" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                  Campus Facility & Medical Checklist
                </span>
                <h2 className="text-xl font-black text-slate-900">Pre-Emergency Readiness Audit</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                {checklist.filter((c) => c.done).length} / {checklist.length} Completed
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              Inspect physical emergency assets across the campus. Toggling checklist items persists
              your audit directly to the PostgreSQL database via Supabase.
            </p>

            <div className="space-y-3 pt-2">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleChecklist(item.id)}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all ${
                    item.done
                      ? "border-emerald-200 bg-emerald-50/50 text-slate-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <button
                    type="button"
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      item.done
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {item.done && <CheckCircle2 className="size-3.5" />}
                  </button>
                  <div className="space-y-0.5">
                    <p
                      className={`text-xs font-bold ${item.done ? "text-slate-900 line-through opacity-85" : "text-slate-800"}`}
                    >
                      {item.label}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      ID: {item.id.toUpperCase()} · Verified campus safety inspection point
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 6: CERTIFICATION QUIZ
          ========================================================================= */}
      {activeTab === "quiz" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-rose-600">
                  Certification Assessment
                </span>
                <h2 className="text-xl font-black text-slate-900">
                  General Emergency & First-Aid Knowledge Test
                </h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                5 Questions · 120 XP
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Complete this assessment to earn your General Emergency & First-Aid badge. Minimum 80%
              passing score required. Your score and attempt history are persisted to your student
              profile.
            </p>

            {/* QUIZ SCORE BANNER */}
            {quizSubmitted && (
              <div
                className={`rounded-2xl p-5 border text-center space-y-2 ${
                  quizScore >= 80
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : "border-amber-300 bg-amber-50 text-amber-950"
                }`}
              >
                <div className="font-display text-3xl font-black">{quizScore}%</div>
                <p className="font-bold text-sm">
                  {quizScore >= 80
                    ? "Congratulations! You have passed the General Emergency & First-Aid Assessment!"
                    : "Review the First-Aid Fundamentals guidelines and try again to master all concepts."}
                </p>
                <div className="pt-2">
                  <Button
                    onClick={handleResetQuiz}
                    variant="outline"
                    size="sm"
                    className="text-xs font-bold gap-1.5"
                  >
                    <RotateCcw className="size-3.5" /> Retake Assessment
                  </Button>
                </div>
              </div>
            )}

            {/* QUESTIONS LIST */}
            <div className="space-y-6 pt-2">
              {EMERGENCY_QUIZ_QUESTIONS.map((q) => {
                const selectedOpt = quizAnswers[q.id];
                const isCorrect = selectedOpt === q.answer;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-rose-600 uppercase tracking-wider">
                        Question {q.id} of {EMERGENCY_QUIZ_QUESTIONS.length}
                      </span>
                    </div>

                    <h3 className="font-black text-sm text-slate-900 leading-relaxed">
                      {q.question}
                    </h3>

                    <div className="space-y-2 pt-1">
                      {q.options.map((opt, idx) => {
                        const isChosen = selectedOpt === idx;
                        return (
                          <button
                            key={idx}
                            disabled={quizSubmitted}
                            onClick={() => handleSelectQuizAnswer(q.id, idx)}
                            className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-start gap-2.5 ${
                              isChosen
                                ? quizSubmitted
                                  ? isCorrect
                                    ? "border-emerald-500 bg-emerald-100/70 font-semibold text-emerald-950"
                                    : "border-red-500 bg-red-100/70 font-semibold text-red-950"
                                  : "border-rose-600 bg-rose-50/80 font-semibold text-rose-950"
                                : quizSubmitted && idx === q.answer
                                  ? "border-emerald-500 bg-emerald-50 font-semibold text-emerald-900"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100/80"
                            }`}
                          >
                            <span
                              className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold mt-0.5 ${
                                isChosen
                                  ? quizSubmitted
                                    ? isCorrect
                                      ? "bg-emerald-600 text-white"
                                      : "bg-red-600 text-white"
                                    : "bg-rose-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="leading-relaxed">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* EXPLANATION */}
                    {quizSubmitted && (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 mt-2">
                        <span className="font-bold text-slate-900 block mb-0.5">
                          Scientific Explanation:
                        </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!quizSubmitted && (
              <div className="pt-4 flex justify-end">
                <Button
                  onClick={handleSubmitQuiz}
                  disabled={Object.keys(quizAnswers).length < EMERGENCY_QUIZ_QUESTIONS.length}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs gap-1.5"
                >
                  <Award className="size-4" /> Submit Assessment
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
