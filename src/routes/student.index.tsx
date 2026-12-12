import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Zap,
  Flame,
  Trophy,
  Target,
  BookOpen,
  Gamepad2,
  Award,
  ArrowRight,
  CalendarClock,
  Sparkles,
  ShieldAlert,
  PhoneCall,
  CheckSquare,
  MapPin,
  Footprints,
  Stethoscope,
  Cpu,
  Info,
  Compass,
  AlertTriangle,
  Clock,
  Maximize2,
} from "lucide-react";
import { student, modules, simulations, upcomingAssignments } from "@/lib/data";
import { ModuleCard, Panel, StatCard, Ring, toneClass } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { useAuth, getStudentDisplayName } from "@/lib/auth-context";
import { useStudentProgress } from "@/lib/student-progress-context";

import { useCampusSafety } from "@/lib/campus-safety-state";
import { SchoolFloorPlan } from "@/components/campus/school-floor-plan";
import { CampusSosModal } from "@/components/campus/campus-sos-modal";
import { QuickAccessModals, QuickModalKey } from "@/components/campus/quick-access-modals";
import { CampusDrillMedia } from "@/components/campus/campus-drill-media";

export const Route = createFileRoute("/student/")({
  head: () => ({
    meta: [
      { title: "Student Dashboard · ReadySphere" },
      {
        name: "description",
        content:
          "ReadySphere campus disaster preparedness dashboard: Fire Safety lessons, evacuation drills, and learning analytics.",
      },
      { property: "og:title", content: "Student Dashboard · ReadySphere" },
      {
        property: "og:description",
        content:
          "ReadySphere campus disaster preparedness dashboard: Fire Safety lessons, evacuation drills, and learning analytics.",
      },
    ],
  }),
  component: StudentDashboard,
});

function StudentDashboard() {
  const { user, profile, activeInstitution, activeCampus, isGuestDemo, hasActiveMembership } =
    useAuth();
  const studentDisplayName = getStudentDisplayName(profile, user);
  const {
    stats,
    lessons,
    badges: dynamicBadges,
    recentActivities: dynamicActivities,
    isPersisted,
  } = useStudentProgress();
  const { activeScenario, drillActive, smokePpm, tempC } = useCampusSafety();

  const [isSosOpen, setIsSosOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<QuickModalKey>(null);

  // Live calculated metrics
  const getModuleProgress = (slug: string) => {
    switch (slug) {
      case "fire":
        return stats.firePercentage;
      case "earthquake":
        return stats.earthquakePercentage;
      case "flood":
        return stats.floodPercentage;
      case "cyclone":
        return stats.cyclonePercentage;
      case "general-safety":
      case "other":
        return stats.generalSafetyPercentage;
      default:
        return 0;
    }
  };
  const fireProgress = stats.firePercentage;
  const currentXp = stats.totalXp;
  const currentLevel = stats.level;
  const currentLevelTitle = stats.levelTitle;
  const currentNextLevelXp = stats.nextLevelXp;
  const currentStreak = stats.streak;
  const xpRemaining = Math.max(0, currentNextLevelXp - currentXp);
  const xpPct = Math.min(100, Math.round((currentXp / currentNextLevelXp) * 100));

  const preparednessScore = Math.min(
    100,
    Math.round(
      (stats.lessonsCompleted / Math.max(stats.totalLessons, 1)) * 65 +
        (stats.simulationsCompleted > 0 ? 25 : 0) +
        (stats.quizzesCompleted > 0 ? 10 : 0),
    ),
  );

  // Next recommended lesson is the first incomplete lesson
  const nextLesson = lessons.find((l) => !l.done) ?? lessons[0]!;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Campus Safety Live Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span
            className={`size-2.5 rounded-full ${
              drillActive ? "bg-red-500 animate-ping" : "bg-emerald-500 animate-pulse"
            }`}
          />
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800">
            <span className="font-bold text-slate-900">
              {activeInstitution.name} – {activeCampus.name} Monitor:
            </span>
            <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800 uppercase">
              {isGuestDemo ? "DEMONSTRATION" : activeInstitution.verification_status}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-bold border ${
                drillActive
                  ? "bg-red-50 text-red-700 border-red-200/70"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200/60"
              }`}
            >
              {drillActive
                ? `Active Simulation: ${activeScenario.location} (${Math.round(smokePpm)} PPM)`
                : "Condition Normal · Standby"}
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-500">Multi-Hazard Safety Drills Active</span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5 text-blue-600" /> {activeCampus.name} ·{" "}
            {activeInstitution.city}, {activeInstitution.state_region} ({activeInstitution.country})
          </span>
          <span>•</span>
          <span>{tempC.toFixed(1)}°C Ambient</span>
        </div>
      </div>

      {/* Hero Welcome Card: Blue Aesthetic with Academic Preparedness */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-6 sm:p-8 text-white shadow-sm">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] opacity-15" />
        <div className="relative grid items-center gap-6 sm:gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs text-white">
              <Sparkles className="size-3.5 text-blue-200" />
              <span>
                B.TECH CSE CAPSTONE · STUDENT SAFETY PORTAL
                {isPersisted && " · SUPABASE CLOUD SYNC ACTIVE"}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Welcome back, {studentDisplayName}!
            </h1>
            <p className="mt-2 text-sm text-blue-100 max-w-xl leading-relaxed">
              {xpRemaining > 0 ? (
                <>
                  You are{" "}
                  <b className="text-white underline decoration-amber-400 decoration-2">
                    {xpRemaining} XP
                  </b>{" "}
                  away from Level {currentLevel + 1}. Complete preparedness lessons and evacuation
                  drills to level up.
                </>
              ) : (
                <>
                  Ready for promotion to Level {currentLevel + 1}! Keep learning to achieve campus
                  mastery.
                </>
              )}
            </p>
            <div className="mt-5 max-w-md">
              <div className="mb-2 flex justify-between text-xs font-medium text-blue-100">
                <span>
                  Level {currentLevel} · {currentLevelTitle}
                </span>
                <span className="font-bold text-white">
                  {currentXp} / {currentNextLevelXp} XP
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-blue-900/40">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-300 transition-all duration-700"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                asChild
                className="bg-white text-blue-700 hover:bg-blue-50 font-semibold shadow-xs"
              >
                <Link to="/student/modules/$slug" params={{ slug: "fire" }}>
                  Open Fire Safety Centre <ArrowRight className="size-4 ml-1" />
                </Link>
              </Button>
              <Button
                onClick={() => setIsSosOpen(true)}
                variant="outline"
                className="border-red-300 bg-red-600/30 text-white hover:bg-red-600/50 hover:text-white"
              >
                <ShieldAlert className="size-4 mr-1.5 text-red-300" /> Test Simulated SOS
              </Button>
            </div>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md text-white text-center flex flex-col items-center justify-center">
            <Ring value={preparednessScore} size={140} label="Preparedness" />
            <p className="mt-2 text-xs font-medium text-blue-100">
              {user ? "Personal Preparedness Score" : "Demonstration Cohort · B.Tech CSE"}
            </p>
          </div>
        </div>
      </section>

      {/* 8 Quick Action Tiles Grid (Adapted from Nirapotta Visual Style for School Campus) */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Campus Emergency & Safety Centre
            </h2>
            <p className="text-xs text-slate-500">
              Immediate safety tools, simulated emergency assistance, and laboratory modules
            </p>
          </div>
          <span className="rounded-full bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
            Interactive Tools
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {/* 1: Simulated SOS */}
          <button
            onClick={() => setIsSosOpen(true)}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white transition-colors shadow-2xs">
              <ShieldAlert className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-red-600 leading-tight">
              Simulated SOS
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Emergency drill</span>
          </button>

          {/* 2: Campus Emergency Contacts */}
          <button
            onClick={() => setActiveModal("contacts")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors shadow-2xs">
              <PhoneCall className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-blue-600 leading-tight">
              Emergency Contacts
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Campus security</span>
          </button>

          {/* 3: Safety Inspection Checklist */}
          <button
            onClick={() => setActiveModal("checklist")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors shadow-2xs">
              <CheckSquare className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-emerald-600 leading-tight">
              Safety Checklist
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Lab compliance</span>
          </button>

          {/* 4: Evacuation Map */}
          <button
            onClick={() => setActiveModal("floorplan")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors shadow-2xs">
              <MapPin className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-indigo-600 leading-tight">
              Campus Blueprint
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Interactive CAD</span>
          </button>

          {/* 5: Muster Point Directions */}
          <button
            onClick={() => setActiveModal("evacuation")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors shadow-2xs">
              <Footprints className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-amber-600 leading-tight">
              Muster Zone
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Assembly route</span>
          </button>

          {/* 6: Campus Health Centre */}
          <button
            onClick={() => setActiveModal("medical")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors shadow-2xs">
              <Stethoscope className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-teal-600 leading-tight">
              First Aid Centre
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Emergency care</span>
          </button>

          {/* 7: IoT Telemetry Sensors */}
          <button
            onClick={() => setActiveModal("devices")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors shadow-2xs">
              <Cpu className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-purple-600 leading-tight">
              IoT Sensor Hub
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">10 Virtual Nodes</span>
          </button>

          {/* 8: Campus Safety Protocols */}
          <button
            onClick={() => setActiveModal("protocols")}
            className="group flex flex-col items-center text-center p-2 rounded-2xl transition-all hover:bg-slate-50 hover:-translate-y-0.5"
          >
            <div className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors shadow-2xs">
              <Info className="size-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800 group-hover:text-blue-600 leading-tight">
              Safety Protocols
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">NFPA compliance</span>
          </button>
        </div>
      </section>

      {/* Affected Area Section Card (Nirapotta Adapted for School Campus Floor Plan) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Affected Area · Campus Incident Monitor
            </h3>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              SIMULATED TELEMETRY · DEMONSTRATION DATA
            </span>
          </div>
          <button
            onClick={() => setActiveModal("floorplan")}
            className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
          >
            View Full Blueprint
          </button>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
                <span className="inline-flex items-center gap-1 text-blue-600">
                  <MapPin className="size-4" />
                  <span>{activeScenario.building}</span>
                </span>
                <span>•</span>
                <span className="text-slate-900">{activeScenario.location}</span>
                <span>•</span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    drillActive
                      ? "bg-red-100 text-red-700 animate-pulse"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {activeScenario.riskLevel}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
                {activeScenario.description}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-medium pt-1">
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5 text-slate-400" />
                  <span>{activeScenario.reportedTime}</span>
                </span>
                <span>•</span>
                <span className="text-red-600 font-bold">{activeScenario.priority}</span>
                <span>•</span>
                <span>
                  Simulated Sensor: <b>{Math.round(smokePpm)} PPM</b>
                </span>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  size="sm"
                  onClick={() => setActiveModal("floorplan")}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white shadow-xs"
                >
                  Inspect Evacuation Route <ArrowRight className="size-3.5 ml-1" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsSosOpen(true)}
                  className="rounded-xl border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold"
                >
                  Simulate Emergency Alarm
                </Button>
              </div>
            </div>

            {/* Embedded Mini School Floor Plan Preview with Room 304 Red Highlight */}
            <div className="shrink-0 flex items-center justify-center">
              <SchoolFloorPlan isMiniPreview onOpenFullModal={() => setActiveModal("floorplan")} />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Fire Safety Centre Card (Nirapotta-Inspired Compact Showcase) */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 p-6 sm:p-7 text-white shadow-sm">
        <div className="grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-xs">
              <Flame className="size-3.5 text-amber-200" />
              <span>Primary Curriculum Focus · 40–50% Developed</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight">
              Fire Safety Centre
            </h2>
            <p className="text-xs sm:text-sm text-amber-100 leading-relaxed max-w-xl">
              Master the science of fire prevention, hazard identification in school science labs,
              extinguisher operation via the <b>P.A.S.S. technique</b>, and the life-saving{" "}
              <b>R.A.C.E. protocol</b>.
            </p>

            {/* Quick Curriculum Highlights Pills */}
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-semibold">
              <span className="rounded-lg bg-black/20 px-2.5 py-1 backdrop-blur-xs">
                Fire Triangle: Heat · Fuel · O₂
              </span>
              <span className="rounded-lg bg-black/20 px-2.5 py-1 backdrop-blur-xs">
                Extinguisher Classes: A, B, C, D, K
              </span>
              <span className="rounded-lg bg-black/20 px-2.5 py-1 backdrop-blur-xs">
                Curriculum Progress: {fireProgress}% Complete ({stats.lessonsCompleted} of{" "}
                {stats.totalLessons} Lessons)
              </span>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Button
                asChild
                className="bg-white text-orange-700 hover:bg-amber-50 font-bold text-xs shadow-xs"
              >
                <Link to="/student/modules/$slug" params={{ slug: "fire" }}>
                  Explore Fire Safety Centre <ArrowRight className="size-4 ml-1" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="border-white/40 bg-white/10 text-white hover:bg-white/20 text-xs font-semibold"
              >
                <Link to="/student/learn">Continue Lesson: {nextLesson.title.slice(0, 24)}…</Link>
              </Button>
            </div>
          </div>

          {/* Quick Technical Diagram Box */}
          <div className="rounded-2xl border border-white/30 bg-white/10 p-4 sm:p-5 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-amber-100">
              <span>Standard Egress Protocol</span>
              <span className="font-mono text-white">NFPA 101</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="rounded-xl bg-black/20 p-2.5">
                <span className="font-black text-white text-base">P.A.S.S.</span>
                <p className="text-[10px] text-amber-200 mt-0.5">Pull · Aim · Squeeze · Sweep</p>
              </div>
              <div className="rounded-xl bg-black/20 p-2.5">
                <span className="font-black text-white text-base">R.A.C.E.</span>
                <p className="text-[10px] text-amber-200 mt-0.5">Rescue · Alarm · Contain · Exit</p>
              </div>
            </div>

            <p className="text-[11px] text-amber-100 leading-normal">
              Educational training curriculum designed for high school science corridors and
              computer laboratories.
            </p>
          </div>
        </div>
      </section>

      {/* Campus Fire Safety Drills & Community Media (Videos, Photos, Discussion Feed) */}
      <CampusDrillMedia />

      {/* Compact Stat Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total XP"
          value={currentXp.toLocaleString()}
          hint={
            user
              ? isPersisted
                ? "Synced with Supabase"
                : "Active session"
              : "Earned in current session"
          }
          icon={Zap}
          tone="amber"
        />
        <StatCard
          label="Current level"
          value={currentLevel}
          hint={currentLevelTitle}
          icon={Target}
          tone="indigo"
        />
        <StatCard
          label="Learning streak"
          value={`${currentStreak} days`}
          hint={user ? "Personal progress tracking" : "Personal best: 12 days"}
          icon={Flame}
          tone="red"
        />
        <StatCard
          label="Cohort Leaderboard"
          value={
            user ? (currentXp > 3000 ? "#2" : currentXp > 800 ? "#4" : "#8") : `#${student.rank}`
          }
          hint="in Grade 9-B Sample Cohort"
          icon={Trophy}
          tone="blue"
        />
      </div>

      {/* Multi-hazard Modules Section */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
              <span className="size-1.5 rounded-full bg-blue-600" />
              Curriculum Hazards
            </span>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Disaster preparedness modules
            </h2>
          </div>
          <Link
            to="/student/modules"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-700 hover:underline"
          >
            View all 5 modules <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {modules.map((m) => (
            <ModuleCard
              key={m.slug}
              module={m}
              base="/student/modules"
              progress={getModuleProgress(m.slug)}
            />
          ))}
        </div>
      </section>

      {/* Recommended Missions & Assignments */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title="Recommended missions"
          className="lg:col-span-2"
          action={
            <Link
              to="/student/learn"
              className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
            >
              See all
            </Link>
          }
        >
          <div className="space-y-3">
            {[
              {
                icon: BookOpen,
                t: nextLesson.title,
                s: `Lesson ${String(nextLesson.id).padStart(2, "0")} · ${nextLesson.minutes} min read`,
                xp: nextLesson.xp,
                to: "/student/learn" as const,
                tone: "blue" as const,
              },
              {
                icon: Gamepad2,
                t: simulations[0]!.title,
                s: `Evacuation simulation · ${simulations[0]!.difficulty}`,
                xp: simulations[0]!.xp,
                to: "/student/simulations" as const,
                tone: "indigo" as const,
              },
              {
                icon: Target,
                t: "Scenario Quiz · Evacuation Choices",
                s: "Decision challenge · 4 min test",
                xp: 90,
                to: "/student/challenges" as const,
                tone: "amber" as const,
              },
            ].map((r) => (
              <Link
                key={r.t}
                to={r.to}
                className="group flex items-center gap-4 rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 transition-all hover:border-blue-300 hover:bg-blue-50/30 hover:shadow-2xs"
              >
                <span className={`grid size-10 place-items-center rounded-xl ${toneClass(r.tone)}`}>
                  <r.icon className="size-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                    {r.t}
                  </p>
                  <p className="text-xs text-slate-500">{r.s}</p>
                </div>
                <span className="rounded-full bg-amber-50 border border-amber-200/60 px-2.5 py-1 text-xs font-bold text-amber-700 shrink-0">
                  +{r.xp} XP
                </span>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel title="Upcoming assignments (Sample Data)">
          <div className="space-y-3">
            {upcomingAssignments.map((a) => (
              <div
                key={a.title}
                className="flex gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700">
                  <CalendarClock className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">{a.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Due {a.due} · Assigned by {a.by}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Recent Activity & Badges */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Recent activity">
          <ul className="space-y-3.5">
            {dynamicActivities.map((a, idx) => (
              <li key={`${a.title}-${idx}`} className="flex items-center gap-3">
                <span className="size-2 rounded-full bg-blue-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-slate-800 truncate">
                    {a.title}
                  </p>
                  <p className="text-[11px] text-slate-400">{a.time}</p>
                </div>
                {a.xp > 0 && (
                  <span className="text-xs font-bold text-amber-600 shrink-0">+{a.xp} XP</span>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Earned badges"
          action={
            <Link
              to="/student/achievements"
              className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
            >
              All badges ({dynamicBadges.length})
            </Link>
          }
        >
          <div className="grid grid-cols-4 gap-3">
            {dynamicBadges
              .filter((b) => b.earned)
              .map((b) => (
                <div key={b.id} className="text-center group">
                  <span
                    className={`mx-auto grid size-13 place-items-center rounded-2xl transition-transform group-hover:scale-105 ${toneClass(b.tone)}`}
                  >
                    <Award className="size-6" />
                  </span>
                  <p className="mt-2 text-[11px] font-semibold text-slate-700 leading-tight line-clamp-1">
                    {b.name}
                  </p>
                </div>
              ))}
          </div>
        </Panel>
      </div>

      {/* Academic Capstone Status Notice */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-100/60 p-4 text-center space-y-1">
        <p className="text-xs text-slate-700">
          <b>ReadySphere</b> · B.Tech Computer Science & Engineering Capstone Project ·{" "}
          <b>Alliance University – Central Campus, Anekal, Bengaluru</b>
        </p>
        <p className="text-[11px] text-slate-500">
          Academic demonstration platform. Student progress and drill results are saved to
          PostgreSQL via Supabase RLS. Class roster, campus blueprints, and simulated incident
          sensor telemetry are sample demonstration fixtures.
        </p>
      </div>

      {/* Modals */}
      <CampusSosModal isOpen={isSosOpen} onClose={() => setIsSosOpen(false)} />
      <QuickAccessModals activeModal={activeModal} onClose={() => setActiveModal(null)} />
    </div>
  );
}
