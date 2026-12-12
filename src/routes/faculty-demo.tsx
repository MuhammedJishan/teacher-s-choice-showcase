// ReadySphere — Faculty Demo Mode (Presentation Build)
// Route: /faculty-demo
// Strictly READ-ONLY demonstration environment with synthetic institutional safety data.
// No Supabase database writes, no session dependencies, no authentication weakening.

import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Users,
  Activity,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Flame,
  Radio,
  Sliders,
  Play,
  RotateCcw,
  CheckSquare,
  Clock,
  DoorOpen,
  Waves,
  Wind,
  HeartPulse,
  Bell,
  ShieldAlert,
  FileDown,
  Search,
  Filter,
  Presentation,
  GraduationCap,
  LogOut,
  Layers,
  Map as MapIcon,
  BarChart3,
  FileText,
  Building2,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  modules,
  students,
  classPerformance,
  moduleCompletion,
  teacherActivities,
  teacher,
  initialScenarios,
  classes,
} from "@/lib/data";
import { PageHeader, Panel, StatCard } from "@/components/ui-kit";
import { Logo } from "@/components/app-shell";
import { toast } from "sonner";
import { useCampusSafety } from "@/lib/campus-safety-state";
import { SchoolFloorPlan } from "@/components/campus/school-floor-plan";
import { UnifiedIotHub } from "@/components/campus/unified-iot-hub";

export const Route = createFileRoute("/faculty-demo")({
  head: () => ({
    meta: [
      { title: "Faculty Demo Mode (Read-Only) · ReadySphere" },
      {
        name: "description",
        content:
          "Explore the ReadySphere Faculty Portal in read-only demonstration mode with synthetic institutional safety data.",
      },
      { property: "og:title", content: "Faculty Demo Mode · ReadySphere" },
      {
        property: "og:description",
        content:
          "Explore the ReadySphere Faculty Portal in read-only demonstration mode with synthetic institutional safety data.",
      },
    ],
  }),
  component: FacultyDemoPage,
});

type DemoTab = "overview" | "students" | "modules" | "simulations" | "reports" | "iot-hub";

function FacultyDemoPage() {
  const [activeTab, setActiveTab] = useState<DemoTab>("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCohort, setSelectedCohort] = useState<string>("All");
  const [localDrillStatus, setLocalDrillStatus] = useState<Record<string, boolean>>({
    s1: false,
    s2: false,
  });

  // Campus Safety State (in-memory demonstration telemetry)
  const {
    scenarioKey,
    activeScenario,
    drillActive,
    smokePpm,
    tempC,
    setScenario,
    setDrillActive,
    setSmokePpm,
    setTempC,
    earthquake,
    flood,
    cyclone,
    general,
    resetAllToNominal,
  } = useCampusSafety();

  // Synthetic student metrics
  const activeStudentsCount = students.filter((s) => s.status === "Active").length;
  const averageScore = Math.round(students.reduce((acc, s) => acc + s.score, 0) / students.length);

  // Filtered synthetic students
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesSearch =
        student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.cls.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCohort = selectedCohort === "All" || student.cls.includes(selectedCohort);
      return matchesSearch && matchesCohort;
    });
  }, [searchQuery, selectedCohort]);

  // Synthetic report CSV generator
  const handleDownloadReport = () => {
    const headers = [
      "Student ID",
      "Full Name",
      "Assigned Cohort",
      "Curriculum Progress (%)",
      "Readiness Score",
      "Activity Status",
      "Institution",
    ];
    const rows = students.map((s) => [
      s.id,
      `"${s.name}"`,
      `"${s.cls}"`,
      s.progress,
      s.score,
      s.status,
      `"Alliance University – Central Campus"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "readysphere-faculty-demo-report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Sample Faculty Safety Report CSV downloaded successfully!");
  };

  const handleSimulatedAction = (actionName: string) => {
    toast.info(`Notice: Read-Only Faculty Demo. ${actionName} is disabled in presentation mode.`);
  };

  const handleToggleDrill = (id: string, name: string) => {
    setLocalDrillStatus((prev) => {
      const next = !prev[id];
      if (next) {
        toast.success(`Simulated drill "${name}" initiated in local session.`);
      } else {
        toast.info(`Simulated drill "${name}" concluded.`);
      }
      return { ...prev, [id]: next };
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      {/* 1. Top Persistent Warning Banner */}
      <div
        data-testid="faculty-demo-banner"
        className="bg-amber-500 text-slate-950 px-4 py-2.5 shadow-sm sticky top-0 z-50 border-b border-amber-600 transition-all"
      >
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="flex size-2 rounded-full bg-slate-950 animate-ping" />
            <span className="font-extrabold tracking-wide uppercase bg-slate-950 text-amber-400 px-2 py-0.5 rounded text-[10px]">
              FACULTY DEMO MODE
            </span>
            <span className="font-bold text-slate-950">Sample Data Only · Strictly Read-Only</span>
            <span className="hidden lg:inline text-amber-950/85">
              — Presentation sandbox for evaluators. Supabase database writes and authentication
              requirements are bypassed safely.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 rounded bg-amber-600/30 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
              <Presentation className="size-3" />
              <span>Persona: Dr. Kavita Rao (Demo)</span>
            </span>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 text-white px-3 py-1 text-[11px] font-bold hover:bg-slate-800 transition-colors shadow-2xs"
            >
              <LogOut className="size-3" />
              <span>Exit Demo / Sign In</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Demonstration Navigation Header */}
      <header className="border-b border-slate-200 bg-white sticky top-[41px] z-40 shadow-2xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Logo />
              <div className="hidden sm:flex flex-col">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 font-mono">
                  Faculty Demonstration Portal
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  Alliance University · Department of Computer Science & Engineering
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <span className="size-1.5 rounded-full bg-emerald-600 animate-pulse" />
                <span>Local Mock Engine Active</span>
              </span>
            </div>
          </div>

          {/* Subnavigation Tabs */}
          <div className="flex overflow-x-auto border-t border-slate-100 scrollbar-none py-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                activeTab === "overview"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Activity className="size-3.5" />
              <span>Overview & Insights</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("students")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                activeTab === "students"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Users className="size-3.5" />
              <span>Student Roster ({students.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("modules")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                activeTab === "modules"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Layers className="size-3.5" />
              <span>Disaster Tracks ({modules.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("simulations")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                activeTab === "simulations"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <MapIcon className="size-3.5" />
              <span>Active Drills ({initialScenarios.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("reports")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                activeTab === "reports"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <FileText className="size-3.5" />
              <span>Reports & CSV Export</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("iot-hub")}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                activeTab === "iot-hub"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Radio className="size-3.5" />
              <span>Virtual IoT & Floor Plan</span>
            </button>
          </div>
        </div>
      </header>

      {/* 3. Main Demonstration Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6 space-y-6">
        {/* Tab 1: Overview & Insights */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <PageHeader
              eyebrow="Faculty Demonstration Mode"
              title="Campus Preparedness Overview"
              description="Monitor institutional disaster resilience, track synthetic cohort pass rates, and trigger emergency drills in local presentation mode."
              action={
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-2xs"
                >
                  <FileDown className="size-4" />
                  <span>Download Sample Report (CSV)</span>
                </button>
              }
            />

            {/* Quick Stat Cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard
                icon={Users}
                label="Sample Students"
                value={`${students.length}`}
                hint={`${activeStudentsCount} active learners in cohort`}
                tone="indigo"
              />
              <StatCard
                icon={ShieldCheck}
                label="Readiness Index"
                value={`${averageScore} / 100`}
                hint="+8% over baseline evaluation"
                tone="emerald"
              />
              <StatCard
                icon={Activity}
                label="Total Drills Logged"
                value="96"
                hint="Fire, Quake, Flood, Cyclone"
                tone="blue"
              />
              <StatCard
                icon={Radio}
                label="IoT Telemetry Nodes"
                value="10 / 10"
                hint="Virtual sensors online"
                tone="teal"
              />
            </div>

            {/* Charts & Readiness Grid */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Weekly Performance Trend Area Chart */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Cohort Preparedness Trend (Weeks 1 – 6)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Average drill assessment scores across synthetic class sections
                    </p>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                    Synthetic Series
                  </span>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={classPerformance}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="color9B" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                        </linearGradient>
                        <linearGradient id="color9A" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="week" stroke="#94a3b8" fontSize={11} />
                      <YAxis domain={[40, 100]} stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderRadius: "8px",
                          border: "none",
                          color: "#fff",
                          fontSize: "12px",
                        }}
                      />
                      <Legend
                        verticalAlign="top"
                        height={36}
                        formatter={(value) => (
                          <span className="text-xs text-slate-600 font-medium">
                            Section {value}
                          </span>
                        )}
                      />
                      <Area
                        type="monotone"
                        dataKey="9-B"
                        stroke="#4f46e5"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#color9B)"
                      />
                      <Area
                        type="monotone"
                        dataKey="9-A"
                        stroke="#0ea5e9"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#color9A)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Multi-Hazard Preparedness Status */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 mb-1">
                    Multi-Hazard Domain Readiness
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Completion rate across core educational tracks
                  </p>

                  <div className="space-y-3.5">
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="flex items-center gap-1.5 text-slate-700">
                          <Flame className="size-3.5 text-red-500" />
                          <span>Fire Safety</span>
                        </span>
                        <span className="text-slate-900">88%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-red-500 rounded-full w-[88%]" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="flex items-center gap-1.5 text-slate-700">
                          <Activity className="size-3.5 text-amber-500" />
                          <span>Earthquake Response</span>
                        </span>
                        <span className="text-slate-900">79%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full w-[79%]" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="flex items-center gap-1.5 text-slate-700">
                          <Waves className="size-3.5 text-blue-500" />
                          <span>Flood Protocols</span>
                        </span>
                        <span className="text-slate-900">82%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full w-[82%]" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="flex items-center gap-1.5 text-slate-700">
                          <Wind className="size-3.5 text-teal-500" />
                          <span>Cyclone Shelter</span>
                        </span>
                        <span className="text-slate-900">74%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-teal-500 rounded-full w-[74%]" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="flex items-center gap-1.5 text-slate-700">
                          <HeartPulse className="size-3.5 text-emerald-500" />
                          <span>First Aid & Triage</span>
                        </span>
                        <span className="text-slate-900">91%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full w-[91%]" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveTab("modules")}
                    className="w-full text-center text-xs font-bold text-indigo-600 hover:text-indigo-700 transition-colors"
                  >
                    Inspect Curriculum Modules →
                  </button>
                </div>
              </div>
            </div>

            {/* Live Campus Safety Controller & Recent Activity */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Interactive Drill Controller */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Radio className="size-4 text-indigo-600" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Live Campus Drill Dispatcher (Demonstration)
                    </h2>
                  </div>
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    Local State Only
                  </span>
                </div>
                <p className="text-xs text-slate-600 mb-4">
                  Test dispatching emergency simulation alerts across the campus network. State
                  changes are held in-memory and will not affect production records.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-slate-900">
                          Classroom Fire Drill
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            localDrillStatus["s1"]
                              ? "bg-red-100 text-red-700 border border-red-200 animate-pulse"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {localDrillStatus["s1"] ? "ACTIVE DRILL" : "STANDBY"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mb-3">
                        Engineering Block · 2 exits · Smoke in corridor scenario
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleDrill("s1", "Classroom Fire Drill")}
                      className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                        localDrillStatus["s1"]
                          ? "bg-red-600 text-white hover:bg-red-700"
                          : "bg-slate-900 text-white hover:bg-slate-800"
                      }`}
                    >
                      {localDrillStatus["s1"]
                        ? "Conclude Simulated Drill"
                        : "Trigger Simulated Drill"}
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-slate-900">
                          Science Lab Chemical Alarm
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            localDrillStatus["s2"]
                              ? "bg-amber-100 text-amber-700 border border-amber-200 animate-pulse"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {localDrillStatus["s2"] ? "ACTIVE DRILL" : "STANDBY"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mb-3">
                        Chemistry Lab · Blocked North exit · Thermal surge
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleDrill("s2", "Science Lab Chemical Alarm")}
                      className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                        localDrillStatus["s2"]
                          ? "bg-amber-600 text-white hover:bg-amber-700"
                          : "bg-slate-900 text-white hover:bg-slate-800"
                      }`}
                    >
                      {localDrillStatus["s2"]
                        ? "Conclude Simulated Drill"
                        : "Trigger Simulated Drill"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Synthetic Activity Stream */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-1">Recent Learner Activity</h2>
                <p className="text-xs text-slate-500 mb-3">
                  Live event telemetry stream (sample data)
                </p>

                <div className="space-y-3">
                  {teacherActivities.map((act, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 pb-2.5 border-b border-slate-100 last:border-0 last:pb-0"
                    >
                      <span className="size-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                      <div className="text-xs">
                        <p className="font-semibold text-slate-800">{act.who}</p>
                        <p className="text-slate-500 text-[11px]">{act.what}</p>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">{act.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Synthetic Student Roster */}
        {activeTab === "students" && (
          <div className="space-y-6">
            <PageHeader
              eyebrow="Cohort Management"
              title="Student Performance & Safety Roster"
              description="Review simulated learner scores, track progress across disaster drills, and inspect individual preparedness levels."
              action={
                <button
                  type="button"
                  onClick={() => handleSimulatedAction("Adding a student")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                >
                  <Users className="size-3.5 text-slate-500" />
                  <span>+ Enroll Student (Disabled in Demo)</span>
                </button>
              }
            />

            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search students by name or class…"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto scrollbar-none">
                <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1">
                  <Filter className="size-3" />
                  <span>Cohort:</span>
                </span>
                {["All", "9 – A", "9 – B", "9 – C", "10 – A"].map((cohort) => (
                  <button
                    key={cohort}
                    type="button"
                    onClick={() => setSelectedCohort(cohort)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                      selectedCohort === cohort
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cohort === "All" ? "All Cohorts" : `Grade ${cohort}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Students Table */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Class / Section</th>
                      <th className="py-3 px-4">Curriculum Progress</th>
                      <th className="py-3 px-4">Safety Score</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900">{s.name}</td>
                        <td className="py-3 px-4 text-slate-600">{s.cls}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 max-w-xs">
                            <div className="h-1.5 w-24 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-indigo-600 rounded-full"
                                style={{ width: `${s.progress}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-slate-500">
                              {s.progress}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                              s.score >= 85
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : s.score >= 70
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {s.score} / 100
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                              s.status === "Active"
                                ? "text-emerald-600"
                                : s.status === "Idle"
                                  ? "text-amber-600"
                                  : "text-slate-400"
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                s.status === "Active"
                                  ? "bg-emerald-500"
                                  : s.status === "Idle"
                                    ? "bg-amber-500"
                                    : "bg-slate-300"
                              }`}
                            />
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleSimulatedAction(`Viewing profile for ${s.name}`)}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                          >
                            Details →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Disaster Tracks */}
        {activeTab === "modules" && (
          <div className="space-y-6">
            <PageHeader
              eyebrow="Curriculum Inspection"
              title="Disaster Preparedness Modules"
              description="Explore the five certified emergency response tracks currently configured for ReadySphere classrooms."
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((mod) => (
                <div
                  key={mod.slug}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 uppercase">
                        {mod.short}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {mod.lessons} Lessons
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 mb-1">{mod.name}</h2>
                    <p className="text-xs text-slate-600 leading-relaxed mb-4">{mod.description}</p>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <p className="text-[11px] font-bold text-slate-700">
                        Core Learning Objectives:
                      </p>
                      <ul className="space-y-1 text-[11px] text-slate-600 list-disc pl-4">
                        {mod.objectives.slice(0, 3).map((obj, idx) => (
                          <li key={idx}>{obj}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="size-3" />
                      <span>Curriculum Active</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSimulatedAction(`Previewing curriculum for ${mod.name}`)}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      Curriculum View →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Active Drills & Simulations */}
        {activeTab === "simulations" && (
          <div className="space-y-6">
            <PageHeader
              eyebrow="Simulation Operations"
              title="Campus Safety Drills & CAD Scenarios"
              description="Review verified campus evacuation layouts, sensor trigger thresholds, and egress bottlenecks."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              {initialScenarios.map((scen) => (
                <div
                  key={scen.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {scen.difficulty}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {scen.plays} completions
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 mb-1">{scen.title}</h2>
                    <p className="text-xs text-slate-500 mb-3">{scen.location}</p>

                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {scen.hazards.map((haz, i) => (
                        <span
                          key={i}
                          className="rounded bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-semibold text-red-700"
                        >
                          {haz}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600">
                      {scen.exits} Evacuation Exits
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleDrill(scen.id, scen.title)}
                      className="rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
                    >
                      {localDrillStatus[scen.id] ? "Conclude Test" : "Run Drill Test"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: Reports & Analytics */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            <PageHeader
              eyebrow="Evaluation Reporting"
              title="Safety Analytics & Synthetic Reports"
              description="Export structured CSV audit datasets or inspect cohort score distributions across campus departments."
              action={
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-2xs"
                >
                  <FileDown className="size-4" />
                  <span>Download Sample Safety Report (CSV)</span>
                </button>
              }
            />

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900 mb-1">
                  Module Completion Rates (%)
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Synthetic completion rates across key hazard competencies
                </p>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={moduleCompletion}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderRadius: "8px",
                          border: "none",
                          color: "#fff",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="value" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 mb-1">
                    Institutional Audit Verification
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Sample academic accreditation compliance summary
                  </p>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Alliance University Central Campus
                        </p>
                        <p className="text-slate-500 text-[11px]">Anekal, Bengaluru, Karnataka</p>
                      </div>
                      <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5">
                        COMPLIANT
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Mandatory Fire & Seismic Drill
                        </p>
                        <p className="text-slate-500 text-[11px]">
                          Annual quota: 4 drills required
                        </p>
                      </div>
                      <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5">
                        4 / 4 EXECUTED
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Student Certification Threshold
                        </p>
                        <p className="text-slate-500 text-[11px]">
                          Minimum 75% cohort score required
                        </p>
                      </div>
                      <span className="rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5">
                        84% ACHIEVED
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <p className="text-[11px] text-slate-500">
                    * This audit summary is rendered using synthetic demonstration data for faculty
                    evaluation.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Virtual IoT & Floor Plan */}
        {activeTab === "iot-hub" && (
          <div className="space-y-6">
            <PageHeader
              eyebrow="Hardware Telemetry Hub"
              title="Virtual IoT Sensors & Campus Floor Plan"
              description="Interact with the 10 virtual IoT detector nodes, adjust smoke and temperature telemetry, and observe dynamic alarm zones across Alliance University CAD layouts."
            />

            {/* Embedded Unified IoT Hub */}
            <UnifiedIotHub />

            {/* Embedded School Floor Plan */}
            <div className="mt-8">
              <SchoolFloorPlan />
            </div>
          </div>
        )}
      </main>

      {/* 4. Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 mt-12">
        <p className="font-semibold text-slate-700">
          ReadySphere Emergency Preparedness & Education System · Presentation Build
        </p>
        <p className="mt-1 text-[11px]">
          Faculty Demo Mode strictly operates on local memory state and synthetic data. No real
          student records or database transactions are created.
        </p>
      </footer>
    </div>
  );
}
