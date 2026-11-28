import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import {
  BookOpen,
  Gamepad2,
  Puzzle,
  CheckCircle2,
  Circle,
  ArrowLeft,
  Flame,
  Activity,
  Cpu,
  ShieldAlert,
  Radio,
  AlertTriangle,
  Zap,
  CheckSquare,
  Compass,
  ArrowRight,
  Info,
  ShieldCheck,
  Bell,
  Thermometer,
} from "lucide-react";
import { getModule, fireLessons } from "@/lib/data";
import { useStudentProgress } from "@/lib/student-progress-context";
import {
  ComingSoonModule,
  Panel,
  Bar,
  StatusPill,
  DisasterIllustration,
} from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { EarthquakeCentre } from "@/components/disasters/earthquake-centre";
import { FloodCentre } from "@/components/disasters/flood-centre";
import { CycloneCentre } from "@/components/disasters/cyclone-centre";
import { EmergencyFirstAidCentre } from "@/components/disasters/emergency-first-aid-centre";

export const Route = createFileRoute("/student/modules/$slug")({
  loader: ({ params }) => {
    const m = getModule(params.slug);
    if (!m) throw notFound();
    return { slug: m.slug };
  },
  head: ({ loaderData }) => {
    const m = loaderData ? getModule(loaderData.slug) : undefined;
    const t = m ? `${m.name} · ReadySphere` : "Module · ReadySphere";
    return {
      meta: [
        { title: t },
        { name: "description", content: m?.description ?? "Disaster module" },
        { property: "og:title", content: t },
        { property: "og:description", content: m?.description ?? "Disaster module" },
      ],
    };
  },
  component: ModulePage,
});

function ModulePage() {
  const { slug } = Route.useLoaderData();
  const m = getModule(slug)!;
  return (
    <div className="space-y-6">
      <Link
        to="/student/modules"
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="size-4" /> Back to all modules
      </Link>
      {slug === "fire" ? (
        <FireSafetyCentre />
      ) : slug === "earthquake" ? (
        <EarthquakeCentre />
      ) : slug === "flood" ? (
        <FloodCentre />
      ) : slug === "cyclone" ? (
        <CycloneCentre />
      ) : slug === "general-safety" || slug === "other" ? (
        <EmergencyFirstAidCentre />
      ) : m.status === "available" ? (
        <FireSafetyCentre />
      ) : (
        <ComingSoonModule module={m} />
      )}
    </div>
  );
}

function FireSafetyCentre() {
  const m = getModule("fire")!;
  const { lessons, completeLesson, checklist, toggleChecklistItem, stats, isPersisted } =
    useStudentProgress();
  const done = stats.fireCompleted;
  const total = stats.fireTotal;
  const pct = stats.firePercentage;

  // Active sub-tab in Fire Safety Centre
  const [activeTab, setActiveTab] = useState<
    "overview" | "hazards" | "detection" | "pass" | "race"
  >("overview");

  // PASS interactive step state
  const [passStep, setPassStep] = useState<0 | 1 | 2 | 3>(0);

  const toggleChecklist = (id: string) => {
    toggleChecklistItem(id);
  };

  const toggleLesson = (id: number) => {
    completeLesson(id);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Overview Card: Blue & Amber Campus Safety Aesthetic */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs grid md:grid-cols-[1fr_1.2fr]">
        <div className="relative aspect-[4/3] min-h-[260px] md:aspect-auto md:min-h-full bg-slate-50 flex items-center justify-center p-6">
          <DisasterIllustration slug={m.slug} className="size-full max-h-72" />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill status="available" />
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 border border-amber-200/60">
              <Flame className="size-3 text-orange-600" /> Primary Focus · 40–50% Developed
            </span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Fire Safety Centre
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {m.description} Developed as an educational engineering prototype for school campus
            hazard mitigation, fire extinguisher training, and evacuation routing.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-2 flex justify-between text-xs font-semibold">
              <span className="text-slate-600">
                Curriculum Progress ({done} of {total} lessons completed)
              </span>
              <span className="text-blue-700 font-mono font-bold">{pct}%</span>
            </div>
            <Bar value={pct} tone="blue" />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              asChild
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
            >
              <Link to="/student/learn">Resume Lessons</Link>
            </Button>
            <Button asChild variant="outline" className="border-slate-200 hover:bg-slate-50">
              <Link to="/student/simulations">Launch Evacuation Simulator</Link>
            </Button>
            <Button asChild variant="ghost" className="text-slate-600 hover:text-slate-900">
              <Link to="/student/challenges">Judgement Challenges</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* 3 Core Pathway Navigation Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            to: "/student/learn" as const,
            icon: BookOpen,
            t: "Interactive Lessons",
            d: "NFPA-grounded safety lessons covering the fire triangle, extinguisher selection, and alarm types.",
            tone: "bg-blue-50 text-blue-700 border border-blue-200/60",
          },
          {
            to: "/student/challenges" as const,
            icon: Puzzle,
            t: "Judgement Challenges",
            d: "Timed scenario drills testing fast hazard response under simulated smoke pressure.",
            tone: "bg-amber-50 text-amber-700 border border-amber-200/60",
          },
          {
            to: "/student/simulations" as const,
            icon: Gamepad2,
            t: "Evacuation Simulator",
            d: "2D school corridor floor plan navigating shortest escape path avoiding fire zones.",
            tone: "bg-indigo-50 text-indigo-700 border border-indigo-200/60",
          },
        ].map((x) => (
          <Link
            key={x.t}
            to={x.to}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs transition-all hover:-translate-y-1 hover:border-blue-300 hover:shadow-sm group"
          >
            <span className={`grid size-11 place-items-center rounded-xl ${x.tone}`}>
              <x.icon className="size-5" />
            </span>
            <p className="mt-4 font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
              {x.t}
            </p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">{x.d}</p>
          </Link>
        ))}
      </div>

      {/* Module Sub-Navigation Bar (Nirapotta-Inspired Clean Tabs) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: "overview", label: "Curriculum & Lessons" },
            { id: "hazards", label: "Hazard Identification" },
            { id: "detection", label: "Alarms & Detection" },
            { id: "pass", label: "Extinguisher Awareness (PASS)" },
            { id: "race", label: "Emergency Response (RACE)" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
              activeTab === tab.id
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB CONTENT 1: HAZARD IDENTIFICATION & PREVENTION */}
      {activeTab === "hazards" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-600 font-mono">
                CAMPUS SAFETY PREVENTION
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                Common School Fire Hazards & Prevention
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Understanding high-risk areas in classrooms, chemistry laboratories, and computer
                rooms:
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="grid size-9 place-items-center rounded-xl bg-amber-100 text-amber-700">
                  <Zap className="size-5" />
                </div>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">
                  Electrical Overloading
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Daisy-chained extension cords and multi-plugs drawing excess current in computer
                  labs cause insulation degradation and thermal ignition.
                </p>
                <div className="rounded-lg bg-amber-50 p-2 text-[11px] font-semibold text-amber-800">
                  Rule: Max 1 power strip per surge outlet. Never daisy-chain.
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="grid size-9 place-items-center rounded-xl bg-red-100 text-red-700">
                  <Flame className="size-5" />
                </div>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">
                  Science Lab Solvents
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Volatile organic solvents (ethanol, acetone, toluene) left unsealed near open
                  Bunsen burners can create flash vapors.
                </p>
                <div className="rounded-lg bg-red-50 p-2 text-[11px] font-semibold text-red-800">
                  Rule: Store solvents in grounded, yellow flammable safety cabinets.
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="grid size-9 place-items-center rounded-xl bg-blue-100 text-blue-700">
                  <AlertTriangle className="size-5" />
                </div>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">
                  Blocked Egress Routes
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Propped-open fire doors or stairwells obstructed by desks and sports equipment
                  prevent positive pressure and trap toxic smoke.
                </p>
                <div className="rounded-lg bg-blue-50 p-2 text-[11px] font-semibold text-blue-800">
                  Rule: Keep all exit corridors clear with at least 1.5m clearance.
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="grid size-9 place-items-center rounded-xl bg-purple-100 text-purple-700">
                  <Thermometer className="size-5" />
                </div>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">Combustible Storage</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Cardboard boxes, exam paper reams, and drapery stacked within 1 metre of halogen
                  lamps, projectors, or heating vents.
                </p>
                <div className="rounded-lg bg-purple-50 p-2 text-[11px] font-semibold text-purple-800">
                  Rule: Maintain 1m clearance around all light fixtures and heating units.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 2: ALARM & DETECTION EDUCATION */}
      {activeTab === "detection" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 font-mono">
                ENGINEERING DETECTION PRINCIPLES
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                Fire Alarms & Sensing Technologies
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                How automatic building fire detection systems identify heat, smoke, and radiant
                emissions:
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="grid size-8 place-items-center rounded-lg bg-blue-600 text-white">
                    <Radio className="size-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">
                      Photoelectric vs. Ionization Smoke Alarms
                    </h3>
                    <p className="text-[11px] text-slate-500">Optical vs. Radioactive Chambers</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-slate-700">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="font-bold text-blue-900">
                      Photoelectric Detectors (Recommended for Schools)
                    </p>
                    <p className="mt-1 text-slate-600 leading-relaxed">
                      Uses an LED light beam and light-sensitive photodiode. When smoldering smoke
                      enters the chamber, it scatters light onto the sensor. Ideal for slow,
                      smoldering fires and immune to false alarms from cafeteria cooking steam.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="font-bold text-amber-900">Ionization Detectors</p>
                    <p className="mt-1 text-slate-600 leading-relaxed">
                      Contains a microscopic amount of Americium-241 that ionizes air between two
                      electrical plates. Fast-flaming combustion particles disrupt the current flow,
                      triggering the horn. Highly sensitive to small, invisible combustion
                      particles.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="grid size-8 place-items-center rounded-lg bg-orange-600 text-white">
                    <Thermometer className="size-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">
                      Thermal & Manual Egress Triggers
                    </h3>
                    <p className="text-[11px] text-slate-500">Fixed Temperature & Rate-of-Rise</p>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs text-slate-700">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="font-bold text-orange-900">Rate-of-Rise Heat Detectors</p>
                    <p className="mt-1 text-slate-600 leading-relaxed">
                      Triggers if the ambient temperature increases rapidly by more than{" "}
                      <b>8°C (15°F) per minute</b>, regardless of the absolute temperature.
                      Installed in school boiler rooms, kitchens, and workshops.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="font-bold text-red-900">Manual Pull Stations (MCP)</p>
                    <p className="mt-1 text-slate-600 leading-relaxed">
                      Dual-action push-and-pull switches positioned at every corridor exit door.
                      Requires physical intervention to notify the entire building and trigger
                      auto-dialers to the local fire station.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 3: EXTINGUISHER AWARENESS & PASS */}
      {activeTab === "pass" && (
        <div className="space-y-6">
          {/* Classification Matrix */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 font-mono">
                FIRE EXTINGUISHER CLASSIFICATION
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                Extinguisher Classes & Chemical Agents
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Using the wrong extinguisher can accelerate fire spread or cause electrocution:
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  c: "Class A",
                  fuel: "Ordinary Combustibles",
                  items: "Wood, paper, cloth, rubber, plastics",
                  agent: "Water, Foam, ABC Dry Powder",
                  color: "border-emerald-300 bg-emerald-50/60 text-emerald-900",
                },
                {
                  c: "Class B",
                  fuel: "Flammable Liquids",
                  items: "Petrol, alcohol, paint, lab solvents",
                  agent: "CO₂ (Carbon Dioxide), Dry Chemical",
                  color: "border-red-300 bg-red-50/60 text-red-900",
                },
                {
                  c: "Class C",
                  fuel: "Electrical Equipment",
                  items: "Computers, server racks, fuse boxes",
                  agent: "CO₂, Halon alternatives (Non-conductive)",
                  color: "border-blue-300 bg-blue-50/60 text-blue-900",
                },
                {
                  c: "Class D",
                  fuel: "Combustible Metals",
                  items: "Magnesium, sodium, potassium labs",
                  agent: "Dry Powder (Copper / Sodium Chloride)",
                  color: "border-amber-300 bg-amber-50/60 text-amber-900",
                },
                {
                  c: "Class K",
                  fuel: "Kitchen Cooking Oils",
                  items: "Deep fryers, vegetable oils, grease",
                  agent: "Wet Chemical (Potassium Acetate)",
                  color: "border-purple-300 bg-purple-50/60 text-purple-900",
                },
              ].map((item) => (
                <div key={item.c} className={`rounded-2xl border p-4 space-y-2 ${item.color}`}>
                  <span className="font-display font-black text-base">{item.c}</span>
                  <p className="text-xs font-bold">{item.fuel}</p>
                  <p className="text-[11px] opacity-80">{item.items}</p>
                  <div className="rounded-lg bg-white/70 p-1.5 text-[10px] font-bold mt-2">
                    Agent: {item.agent}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive PASS Protocol Stepper */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-orange-600 font-mono">
                  OPERATIONAL PROTOCOL
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  The P.A.S.S. Technique (Step-by-Step Training)
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                Click any step to inspect procedure
              </span>
            </div>

            {/* Stepper Tabs */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                { letter: "P", label: "PULL" },
                { letter: "A", label: "AIM" },
                { letter: "S", label: "SQUEEZE" },
                { letter: "S", label: "SWEEP" },
              ].map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => setPassStep(idx as 0 | 1 | 2 | 3)}
                  className={`flex flex-col items-center justify-center rounded-2xl border p-3 transition-all ${
                    passStep === idx
                      ? "border-blue-600 bg-blue-50 text-blue-700 shadow-2xs font-bold"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span className="font-display text-xl font-black">{s.letter}</span>
                  <span className="text-[10px] uppercase font-bold tracking-wider mt-0.5">
                    {s.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Selected Step Explanation Card */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 text-slate-900">
              {passStep === 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
                    <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-white text-xs">
                      1
                    </span>
                    Step 1: PULL the Safety Pin
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    The safety pin locks the handle in place and prevents accidental discharge.
                    Twist the pin to break the tamper-evident plastic inspection seal, then pull
                    firmly.
                  </p>
                  <div className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-800 border border-blue-200/60">
                    💡 Pro Tip: Never squeeze the handle while pulling the pin, as the pressure
                    pinches the pin in place.
                  </div>
                </div>
              )}

              {passStep === 1 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
                    <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-white text-xs">
                      2
                    </span>
                    Step 2: AIM Low at the Base of the Fire
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Aim the nozzle or discharge hose directly at the <b>base of the fire</b> (the
                    fuel source), not into the flames. Spraying the flames only disperses the
                    extinguishing agent into the air without smothering the combustion core.
                  </p>
                  <div className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-800 border border-blue-200/60">
                    💡 Stand at a safe distance: 2 to 2.5 metres (6 to 8 feet) away before
                    discharging.
                  </div>
                </div>
              )}

              {passStep === 2 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
                    <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-white text-xs">
                      3
                    </span>
                    Step 3: SQUEEZE the Operating Lever
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Slowly and evenly squeeze the top operating handle toward the carrying handle.
                    This opens the internal valve, allowing compressed nitrogen gas to expel the
                    chemical agent through the hose.
                  </p>
                  <div className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-800 border border-blue-200/60">
                    💡 Releasing the handle stops the flow. Maintain a steady, controlled squeeze.
                  </div>
                </div>
              )}

              {passStep === 3 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
                    <span className="grid size-6 place-items-center rounded-full bg-blue-600 text-white text-xs">
                      4
                    </span>
                    Step 4: SWEEP from Side to Side
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Using a smooth, sweeping motion, move the nozzle back and forth across the base
                    of the fire until the flames appear completely out. Continue watching the area
                    for potential reignition.
                  </p>
                  <div className="rounded-xl bg-white p-3 text-xs font-semibold text-slate-800 border border-blue-200/60">
                    💡 If the fire does not go out within 10–15 seconds, evacuate immediately!
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 4: EMERGENCY RACE RESPONSE PROTOCOL */}
      {activeTab === "race" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-red-600 font-mono">
                INSTITUTIONAL EVACUATION PROTOCOL
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                The R.A.C.E. Emergency Response Sequence
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Standard institutional procedure for teachers, lab assistants, and students upon
                discovering a fire:
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4 space-y-2">
                <span className="font-display font-black text-2xl text-red-600">R</span>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">RESCUE</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Immediately assist anyone in direct, immediate danger away from smoke and flames,
                  provided you do not endanger your own life.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
                <span className="font-display font-black text-2xl text-amber-600">A</span>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">ALARM</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pull the nearest manual fire alarm station. Call campus security or emergency
                  911/101/999. Clearly state room number and building wing.
                </p>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-2">
                <span className="font-display font-black text-2xl text-blue-600">C</span>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">CONTAIN</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Close all doors and windows behind you as you leave. Do NOT lock doors. Closing
                  doors deprives the fire of fresh oxygen and slows smoke spread.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
                <span className="font-display font-black text-2xl text-emerald-600">E</span>
                <h3 className="font-bold text-xs sm:text-sm text-slate-900">
                  EVACUATE / EXTINGUISH
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Evacuate down the designated stairwell to your outdoor assembly muster point. Only
                  attempt to extinguish small incipient fires with an unblocked exit behind you.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FIRE SAFETY CHECKLIST (Interactive Phase 1 Feature) */}
      <Panel title="Classroom & Lab Fire Safety Checklist">
        <p className="text-xs text-slate-600 mb-4">
          Complete the weekly campus safety inspection protocol before laboratory practical
          sessions:
        </p>

        <div className="space-y-2.5">
          {checklist.map((item) => (
            <label
              key={item.id}
              onClick={() => toggleChecklist(item.id)}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                item.done
                  ? "border-emerald-200 bg-emerald-50/50"
                  : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
              }`}
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => {}}
                className="mt-0.5 size-4 rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span
                className={`text-xs ${
                  item.done ? "font-semibold text-emerald-900 line-through" : "text-slate-800"
                }`}
              >
                {item.label}
              </span>
            </label>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-slate-500">
            {checklist.filter((c) => c.done).length} of {checklist.length} inspection checkpoints
            verified
          </span>
          <span className="rounded-full bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 text-xs font-bold text-blue-700">
            Grade 9 Safety Standard
          </span>
        </div>
      </Panel>

      {/* Complete Curriculum Learning Path (All Lessons) */}
      <Panel
        title={`Fire Safety Curriculum Lessons (${lessons.length} Units)`}
        action={
          <span className="text-xs font-bold text-blue-600">
            Total XP: {lessons.reduce((acc, l) => acc + l.xp, 0)} XP
          </span>
        }
      >
        <ol className="grid gap-3 sm:grid-cols-2">
          {lessons.map((l, idx) => (
            <li
              key={l.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 text-xs transition-colors hover:border-blue-300"
            >
              {l.done ? (
                <CheckCircle2 className="size-4.5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="size-4.5 text-slate-400 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 truncate">
                  {idx + 1}. {l.title}
                </p>
                <p className="text-[11px] text-slate-500">
                  {l.minutes} min read · +{l.xp} XP
                </p>
              </div>
              <button
                onClick={() => toggleLesson(l.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  l.done
                    ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
              >
                {l.done ? "Done ✓" : "Start →"}
              </button>
            </li>
          ))}
        </ol>
      </Panel>

      {/* Capstone Prototype Disclaimer */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-100/60 p-4 text-center">
        <p className="text-xs text-slate-600">
          <b>ReadySphere</b> · B.Tech CSE Capstone Project (Approx. 40–50% Developed). Demonstrating
          fire hazard identification, extinguisher awareness, and simulated emergency response
          protocols for academic evaluation.
        </p>
      </div>
    </div>
  );
}
