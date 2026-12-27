import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Users,
  Activity,
  ShieldCheck,
  CheckCircle2,
  Plus,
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
  Send,
  Waves,
  Wind,
  HeartPulse,
  Bell,
  ShieldAlert,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  students,
  classPerformance,
  moduleCompletion,
  teacherActivities,
  teacher,
  initialAssignments,
} from "@/lib/data";
import { PageHeader, Panel, StatCard, Bar } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";

import {
  useCampusSafety,
  CampusScenarioKey,
  FloodStage,
  CycloneScenarioStatus,
  DoorStatus,
  EmergencyScenarioStatus,
} from "@/lib/campus-safety-state";
import { SchoolFloorPlan } from "@/components/campus/school-floor-plan";
import { UnifiedIotHub } from "@/components/campus/unified-iot-hub";

export const Route = createFileRoute("/teacher/")({
  head: () => ({
    meta: [
      { title: "Teacher Dashboard · ReadySphere" },
      { name: "description", content: "Campus Emergency Scenario Control & Student Preparedness" },
      { property: "og:title", content: "Teacher Dashboard · ReadySphere" },
      {
        property: "og:description",
        content: "Campus Emergency Scenario Control & Student Preparedness",
      },
    ],
  }),
  component: TeacherDashboard,
});

function TeacherDashboard() {
  const { profile, activeInstitution, activeCampus, isGuestDemo } = useAuth();
  const active = students.filter((s) => s.status === "Active").length;
  const avg = Math.round(students.reduce((a, s) => a + s.score, 0) / students.length);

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
    setEarthquakeTelemetry,
    setFloodTelemetry,
    setCycloneTelemetry,
    setGeneralEmergencyTelemetry,
    resetAllToNominal,
  } = useCampusSafety();

  const [activeHazardTab, setActiveHazardTab] = useState<
    "fire" | "earthquake" | "flood" | "cyclone" | "general"
  >("fire");

  // Student drill simulation results data
  const [drillResults, setDrillResults] = useState([
    {
      id: "1",
      name: "Aarav Sharma",
      cohort: "Grade 9-B",
      time: "2m 14s",
      checklistScore: "6/6 (100%)",
      quizScore: "94%",
      status: "Certified",
    },
    {
      id: "2",
      name: "Priya Patel",
      cohort: "Grade 9-B",
      time: "2m 38s",
      checklistScore: "5/6 (83%)",
      quizScore: "88%",
      status: "Certified",
    },
    {
      id: "3",
      name: "Ethan Hunt",
      cohort: "Grade 10-A",
      time: "1m 55s",
      checklistScore: "6/6 (100%)",
      quizScore: "98%",
      status: "Certified",
    },
    {
      id: "4",
      name: "Sarah Chen",
      cohort: "Grade 9-A",
      time: "3m 42s",
      checklistScore: "3/6 (50%)",
      quizScore: "68%",
      status: "Needs Review",
    },
    {
      id: "5",
      name: "Maya Lin",
      cohort: "Grade 10-B",
      time: "2m 21s",
      checklistScore: "6/6 (100%)",
      quizScore: "92%",
      status: "Certified",
    },
  ]);

  const handleBroadcastDrill = () => {
    setDrillActive(true);
    toast.error("Campus Fire Drill Broadcasted to All Student Terminals!");
  };

  const handleResetNormal = () => {
    setScenario("normal");
    toast.success("Campus scenario reset to Normal Standby.");
  };

  const handleAssignChecklist = (cohort: string) => {
    toast.success(`Classroom Fire Safety Checklist assigned to ${cohort}!`);
  };

  const handleAssignEvacuation = (cohort: string) => {
    toast.success(`North Corridor Evacuation Drill assigned to ${cohort}!`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${activeInstitution.name} · Faculty Instructor Console`}
        title={`Welcome, ${profile?.full_name || teacher.name}`}
        description="Configure educational emergency scenarios, control virtual sensor telemetry, and monitor student disaster preparedness."
        action={
          <div className="flex gap-2">
            <Button
              onClick={handleBroadcastDrill}
              className="bg-red-600 hover:bg-red-700 text-white font-semibold text-xs shadow-xs"
            >
              <Radio className="size-4 mr-1.5" /> Broadcast Fire Drill
            </Button>
            <Button
              asChild
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs"
            >
              <Link to="/teacher/assignments">
                <Plus className="size-4 mr-1.5" /> New Assignment
              </Link>
            </Button>
          </div>
        }
      />

      {/* Safety iControl Inspired Status Overview */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className={`size-3 rounded-full ${
                drillActive ? "bg-red-500 animate-ping" : "bg-emerald-500 animate-pulse"
              }`}
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">
                  {activeInstitution.name} – {activeCampus.name} Safety Monitor:
                </span>
                <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800 uppercase">
                  {isGuestDemo ? "DEMONSTRATION" : activeInstitution.verification_status}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                    drillActive ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {drillActive ? "ACTIVE SIMULATED EMERGENCY DRILL" : "CONDITION NORMAL · STANDBY"}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Current Active Scenario: <b>{activeScenario.title}</b> · Location:{" "}
                {activeScenario.location}
              </p>
            </div>
          </div>

          {/* Building Status Summary Badges (Safety iControl style) */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-red-700">
              1 High Risk (Simulated · Room 304)
            </span>
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-700">
              1 Medium Risk (Simulated · Corridor B)
            </span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600">
              Awaiting campus verification for physical buildings
            </span>
          </div>
        </div>
      </div>

      {/* INSTRUCTOR SCENARIO & INCIDENT CONTROL PANEL */}
      <section className="rounded-3xl border border-blue-200/90 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 p-6 text-white shadow-md space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-blue-500/20 px-2 py-0.5 text-xs font-bold text-blue-300 border border-blue-400/30">
                TEACHER SCENARIO CONTROLLER
              </span>
              <span className="text-xs text-slate-400">Educational Simulation Engine</span>
            </div>
            <h3 className="mt-1 text-xl font-black tracking-tight text-white">
              Virtual Incident & Telemetry Controls
            </h3>
            <p className="text-xs text-slate-400">
              Modify the active scenario and simulated environmental sensors to test student
              response in real-time.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={handleBroadcastDrill}
              className="bg-red-600 hover:bg-red-700 text-xs font-bold text-white shadow-xs"
            >
              <Radio className="size-3.5 mr-1.5" /> Trigger Simulated Alarm
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleResetNormal}
              className="border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 text-xs font-semibold"
            >
              <RotateCcw className="size-3.5 mr-1.5" /> Reset to Normal Standby
            </Button>
          </div>
        </div>

        {/* Hazard Domain Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
          <span className="text-xs text-slate-400 font-semibold mr-1">Hazard Controller:</span>
          {[
            {
              key: "fire" as const,
              label: "Fire Scenarios",
              icon: Flame,
              color: "hover:bg-red-950",
            },
            {
              key: "earthquake" as const,
              label: "Earthquake Scenarios",
              icon: Activity,
              color: "hover:bg-amber-950",
            },
            {
              key: "flood" as const,
              label: "Flood Scenarios",
              icon: Waves,
              color: "hover:bg-blue-950",
            },
            {
              key: "cyclone" as const,
              label: "Cyclone Scenarios",
              icon: Wind,
              color: "hover:bg-cyan-950",
            },
            {
              key: "general" as const,
              label: "General Emergency",
              icon: HeartPulse,
              color: "hover:bg-rose-950",
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeHazardTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveHazardTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  isActive
                    ? "bg-blue-600 text-white shadow-xs font-black ring-1 ring-blue-400"
                    : `bg-slate-800/80 text-slate-300 ${tab.color}`
                }`}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 3-Column Controller Grid based on activeHazardTab */}
        {activeHazardTab === "fire" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: Fire Scenario Selector */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="size-3.5 text-red-400" /> Active Fire Scenario
              </span>
              <div className="space-y-2">
                {[
                  {
                    key: "room-304" as CampusScenarioKey,
                    name: "Room 304 Chemical Lab Smoke",
                    loc: "Building B · Science Wing",
                  },
                  {
                    key: "cafeteria" as CampusScenarioKey,
                    name: "Cafeteria Kitchen Grease Fire",
                    loc: "Building A · Central Commons",
                  },
                  {
                    key: "normal" as CampusScenarioKey,
                    name: "Standby / Condition Normal",
                    loc: "All Academic Wings Clear",
                  },
                ].map((s) => (
                  <button
                    key={s.key}
                    onClick={() => {
                      setScenario(s.key);
                      toast.info(`Switched campus scenario to: ${s.name}`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      scenarioKey === s.key
                        ? "border-blue-500 bg-blue-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{s.loc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: Simulated MQ-2 Smoke Sensor PPM Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                  MQ-2 Smoke Sensor Telemetry
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    smokePpm > 150
                      ? "bg-red-500/20 text-red-400"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {smokePpm > 150 ? "ALARM TRIGGERED" : "NOMINAL"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {Math.round(smokePpm)}{" "}
                  <span className="text-sm font-normal text-slate-400">PPM</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Hazard Threshold: 150 PPM</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Inject Smoke Density</span>
                  <span>{Math.round(smokePpm)} PPM</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="500"
                  value={smokePpm}
                  onChange={(e) => setSmokePpm(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </div>
            </div>

            {/* Col 3: Simulated Ambient Temperature Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                  DHT22 Thermal Sensor Telemetry
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    tempC > 40 ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {tempC > 40 ? "HIGH THERMAL ALERT" : "ROOM TEMP"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {tempC.toFixed(1)} <span className="text-sm font-normal text-slate-400">°C</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Thermal Trigger: 40.0°C</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Inject Thermal Gradient</span>
                  <span>{tempC.toFixed(1)}°C</span>
                </div>
                <input
                  type="range"
                  min="18"
                  max="75"
                  step="0.5"
                  value={tempC}
                  onChange={(e) => setTempC(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Cyclone Controller */}
        {activeHazardTab === "cyclone" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: Cyclone Scenarios */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                <Wind className="size-3.5 text-cyan-400" /> Active Cyclone Scenario
              </span>
              <div className="space-y-2">
                {[
                  {
                    name: "Developing Tropical Depression",
                    wind: 52,
                    press: 998,
                    rain: 25,
                    status: "cyclone_watch" as CycloneScenarioStatus,
                    loc: "Coastal Storm Fringe",
                  },
                  {
                    name: "Severe Cyclonic Storm (Gale)",
                    wind: 98,
                    press: 972,
                    rain: 65,
                    status: "gale_warning" as CycloneScenarioStatus,
                    loc: "High-Velocity Gale Warning",
                  },
                  {
                    name: "Eyewall Landfall Strike",
                    wind: 155,
                    press: 938,
                    rain: 110,
                    status: "eyewall_active" as CycloneScenarioStatus,
                    loc: "Destructive Eyewall Core",
                  },
                ].map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setCycloneTelemetry({
                        windSpeedKmh: s.wind,
                        pressureHpa: s.press,
                        cycloneRainfallMmHr: s.rain,
                        cycloneScenarioStatus: s.status,
                      });
                      toast.error(`Injected Cyclone Scenario: ${s.name} (${s.wind} km/h)`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      cyclone.windSpeedKmh === s.wind
                        ? "border-cyan-500 bg-cyan-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {s.loc} · {s.wind} km/h · {s.press} hPa
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: IOT-WIND-07 Anemometer Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                  IOT-WIND-07 Cup Anemometer
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    cyclone.windSpeedKmh >= 118
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : cyclone.windSpeedKmh >= 62
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {cyclone.windSpeedKmh >= 118
                    ? "EYEWALL ACTIVE"
                    : cyclone.windSpeedKmh >= 62
                      ? "GALE WARNING"
                      : "NOMINAL BREEZE"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {Math.round(cyclone.windSpeedKmh)}{" "}
                  <span className="text-sm font-normal text-slate-400">km/h</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Status: {cyclone.cycloneScenarioStatus}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Sustained Velocity</span>
                  <span>{Math.round(cyclone.windSpeedKmh)} km/h</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="180"
                  value={cyclone.windSpeedKmh}
                  onChange={(e) =>
                    setCycloneTelemetry({
                      windSpeedKmh: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>

            {/* Col 3: IOT-BARO-08 BMP280 Barometer Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                  IOT-BARO-08 BMP280 Barometer
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    cyclone.pressureHpa <= 960
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : cyclone.pressureHpa <= 990
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {cyclone.pressureHpa <= 960 ? "SEVERE DEPRESSION" : "STABLE"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {Math.round(cyclone.pressureHpa)}{" "}
                  <span className="text-sm font-normal text-slate-400">hPa</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Rain: {cyclone.cycloneRainfallMmHr} mm/hr
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Core Barometric Pressure</span>
                  <span>{Math.round(cyclone.pressureHpa)} hPa</span>
                </div>
                <input
                  type="range"
                  min="920"
                  max="1025"
                  value={cyclone.pressureHpa}
                  onChange={(e) =>
                    setCycloneTelemetry({
                      pressureHpa: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* General Emergency Controller */}
        {activeHazardTab === "general" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: General Emergency Scenarios */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                <HeartPulse className="size-3.5 text-rose-400" /> Active Emergency State
              </span>
              <div className="space-y-2">
                {[
                  {
                    name: "Normal Campus Standby",
                    door: "secure" as DoorStatus,
                    callPoint: false,
                    alarm: false,
                    status: "normal" as EmergencyScenarioStatus,
                    desc: "All doors latched, loop supervised",
                  },
                  {
                    name: "Stairwell 15 Obstruction Alert",
                    door: "tampered_blocked" as DoorStatus,
                    callPoint: false,
                    alarm: false,
                    status: "alert" as EmergencyScenarioStatus,
                    desc: "Exit door wedged open",
                  },
                  {
                    name: "Manual Call Point Tripped",
                    door: "secure" as DoorStatus,
                    callPoint: true,
                    alarm: true,
                    status: "alert" as EmergencyScenarioStatus,
                    desc: "MCP-10 frangible element broken",
                  },
                  {
                    name: "Full Campus Lockdown Drill",
                    door: "secure" as DoorStatus,
                    callPoint: true,
                    alarm: true,
                    status: "lockdown" as EmergencyScenarioStatus,
                    desc: "Perimeter secure, sirens active",
                  },
                ].map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setGeneralEmergencyTelemetry({
                        doorStatus: s.door,
                        callPointActive: s.callPoint,
                        emergencyAlarmActive: s.alarm,
                        emergencyScenarioStatus: s.status,
                      });
                      toast.info(`Injected Scenario: ${s.name}`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      general.emergencyScenarioStatus === s.status &&
                      general.callPointActive === s.callPoint
                        ? "border-rose-500 bg-rose-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{s.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: IOT-DOOR-09 Fire Exit 15 Status */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-300 uppercase tracking-wider">
                  IOT-DOOR-09 Reed Contact
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    general.doorStatus === "secure"
                      ? "bg-emerald-500/20 text-emerald-400"
                      : general.doorStatus === "open"
                        ? "bg-blue-500/20 text-blue-400"
                        : "bg-red-500/20 text-red-400 animate-pulse"
                  }`}
                >
                  {general.doorStatus.toUpperCase()}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-2xl font-black text-white">
                  {general.doorStatus === "secure"
                    ? "LATCHED SECURE"
                    : general.doorStatus === "open"
                      ? "EGRESS ACTIVE"
                      : "BLOCKED HAZARD"}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Stairwell Exit 15 Reed Switch</p>
              </div>

              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-slate-400 font-semibold block">
                  Select Door State:
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setGeneralEmergencyTelemetry({ doorStatus: "secure" })}
                    className={`rounded-lg p-2 text-xs font-bold border ${
                      general.doorStatus === "secure"
                        ? "bg-emerald-600 text-white border-emerald-400"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Secure
                  </button>
                  <button
                    onClick={() => setGeneralEmergencyTelemetry({ doorStatus: "open" })}
                    className={`rounded-lg p-2 text-xs font-bold border ${
                      general.doorStatus === "open"
                        ? "bg-blue-600 text-white border-blue-400"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Open
                  </button>
                  <button
                    onClick={() => setGeneralEmergencyTelemetry({ doorStatus: "tampered_blocked" })}
                    className={`rounded-lg p-2 text-xs font-bold border ${
                      general.doorStatus === "tampered_blocked"
                        ? "bg-red-600 text-white border-red-400"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Blocked
                  </button>
                </div>
              </div>
            </div>

            {/* Col 3: IOT-MCP-10 Break-Glass Call Point & Alarm Siren */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-300 uppercase tracking-wider">
                  IOT-MCP-10 & Siren Loop
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    general.callPointActive
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {general.callPointActive ? "TRIPPED" : "ARMED"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-2xl font-black text-white">
                  {general.emergencyAlarmActive ? "ALARM SOUNDING" : "STANDBY SILENT"}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  105 dB Strobe · Corridor B East MCP
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() =>
                    setGeneralEmergencyTelemetry({
                      callPointActive: !general.callPointActive,
                      emergencyAlarmActive: !general.callPointActive,
                      emergencyScenarioStatus: !general.callPointActive ? "alert" : "normal",
                    })
                  }
                  className={`rounded-lg p-2 text-xs font-bold border ${
                    general.callPointActive
                      ? "bg-red-600 text-white border-red-400"
                      : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                  }`}
                >
                  {general.callPointActive ? "Reset MCP Key" : "Trip MCP Glass"}
                </button>
                <button
                  onClick={() =>
                    setGeneralEmergencyTelemetry({
                      emergencyAlarmActive: !general.emergencyAlarmActive,
                    })
                  }
                  className={`rounded-lg p-2 text-xs font-bold border ${
                    general.emergencyAlarmActive
                      ? "bg-amber-600 text-white border-amber-400"
                      : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                  }`}
                >
                  {general.emergencyAlarmActive ? "Silence Siren" : "Sound Siren"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Earthquake Controller */}
        {activeHazardTab === "earthquake" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: Earthquake Scenarios */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="size-3.5 text-amber-400" /> Active Seismic Scenario
              </span>
              <div className="space-y-2">
                {[
                  {
                    name: "Room 204 Classroom Tremor",
                    gal: 48,
                    tilt: 0.8,
                    loc: "Academic Block 1 · Floor 2",
                  },
                  {
                    name: "Chemistry Lab 304 Severe Quake",
                    gal: 95,
                    tilt: 1.8,
                    loc: "Science Wing Lab 304",
                  },
                  {
                    name: "Campus Strong Ground Motion",
                    gal: 165,
                    tilt: 3.4,
                    loc: "Central Quad · MMI VII+",
                  },
                ].map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setEarthquakeTelemetry({
                        seismicAcceleration: s.gal,
                        structuralTilt: s.tilt,
                        isShaking: true,
                      });
                      toast.error(`Injected Earthquake Scenario: ${s.name} (${s.gal} gal)`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      earthquake.seismicAcceleration === s.gal
                        ? "border-amber-500 bg-amber-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {s.loc} · {s.gal} gal
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: ADXL345 Acceleration Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  ADXL345 Acceleration (PGA)
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    earthquake.seismicAcceleration >= 100
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {earthquake.seismicAcceleration >= 100 ? "HIGH SHAKING" : "STANDBY"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {earthquake.seismicAcceleration.toFixed(1)}{" "}
                  <span className="text-sm font-normal text-slate-400">gal</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">1 gal = 1 cm/s² Ground Motion</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Acceleration</span>
                  <span>{earthquake.seismicAcceleration.toFixed(1)} gal</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="250"
                  value={earthquake.seismicAcceleration}
                  onChange={(e) =>
                    setEarthquakeTelemetry({
                      seismicAcceleration: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            {/* Col 3: MPU-6050 Structural Tilt Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                  MPU-6050 Structural Tilt
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    earthquake.structuralTilt >= 3.0
                      ? "bg-red-500/20 text-red-400"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {earthquake.structuralTilt >= 3.0 ? "STRUCTURAL ANOMALY" : "PLUMB"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {earthquake.structuralTilt.toFixed(2)}{" "}
                  <span className="text-sm font-normal text-slate-400">°</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Deflection Threshold: 3.0°</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Deflection Angle</span>
                  <span>{earthquake.structuralTilt.toFixed(2)}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="8"
                  step="0.1"
                  value={earthquake.structuralTilt}
                  onChange={(e) =>
                    setEarthquakeTelemetry({
                      structuralTilt: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Flood Controller */}
        {activeHazardTab === "flood" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: Flood Scenarios */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
                <Waves className="size-3.5 text-blue-400" /> Active Flood Scenario
              </span>
              <div className="space-y-2">
                {[
                  {
                    name: "South Culvert Pooling Advisory",
                    cm: 32,
                    rain: 22,
                    stage: "advisory" as FloodStage,
                    loc: "South Perimeter Culvert",
                  },
                  {
                    name: "Basement Lab Inundation Warning",
                    cm: 72,
                    rain: 54,
                    stage: "warning" as FloodStage,
                    loc: "Engineering Block Basement",
                  },
                  {
                    name: "Cloudburst Severe Inundation",
                    cm: 135,
                    rain: 92,
                    stage: "severe_inundation" as FloodStage,
                    loc: "Campus Quad & Main Gate",
                  },
                ].map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setFloodTelemetry({
                        waterLevelCm: s.cm,
                        rainfallMmHr: s.rain,
                        floodStage: s.stage,
                      });
                      toast.error(`Injected Flood Scenario: ${s.name} (${s.cm} cm)`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      flood.waterLevelCm === s.cm
                        ? "border-blue-500 bg-blue-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {s.loc} · {s.cm} cm
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: HC-SR04 Water Level Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                  HC-SR04 Ultrasonic Water Level
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    flood.waterLevelCm >= 100
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : flood.waterLevelCm >= 50
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {flood.waterLevelCm >= 100
                    ? "SEVERE INUNDATION"
                    : flood.waterLevelCm >= 50
                      ? "WARNING"
                      : "NOMINAL"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {Math.round(flood.waterLevelCm)}{" "}
                  <span className="text-sm font-normal text-slate-400">cm</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Flood Stage: {flood.floodStage}</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Water Height</span>
                  <span>{Math.round(flood.waterLevelCm)} cm</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="200"
                  value={flood.waterLevelCm}
                  onChange={(e) =>
                    setFloodTelemetry({
                      waterLevelCm: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
            </div>

            {/* Col 3: Tipping-Bucket Rain Gauge Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                  Tipping-Bucket Precipitation
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    flood.rainfallMmHr >= 60
                      ? "bg-red-500/20 text-red-400"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {flood.rainfallMmHr >= 60 ? "TORRENTIAL" : "NORMAL"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {flood.rainfallMmHr.toFixed(0)}{" "}
                  <span className="text-sm font-normal text-slate-400">mm/hr</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Precipitation Rate Meter</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Rainfall Intensity</span>
                  <span>{flood.rainfallMmHr.toFixed(0)} mm/hr</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="120"
                  value={flood.rainfallMmHr}
                  onChange={(e) =>
                    setFloodTelemetry({
                      rainfallMmHr: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Cyclone Controller */}
        {activeHazardTab === "cyclone" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: Cyclone Scenarios */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                <Wind className="size-3.5 text-cyan-400" /> Active Cyclone Scenario
              </span>
              <div className="space-y-2">
                {[
                  {
                    name: "Developing Tropical Depression",
                    wind: 52,
                    press: 998,
                    rain: 25,
                    status: "cyclone_watch" as CycloneScenarioStatus,
                    loc: "Coastal Storm Fringe",
                  },
                  {
                    name: "Severe Cyclonic Storm (Gale)",
                    wind: 98,
                    press: 972,
                    rain: 65,
                    status: "gale_warning" as CycloneScenarioStatus,
                    loc: "High-Velocity Gale Warning",
                  },
                  {
                    name: "Eyewall Landfall Strike",
                    wind: 155,
                    press: 938,
                    rain: 110,
                    status: "eyewall_active" as CycloneScenarioStatus,
                    loc: "Destructive Eyewall Core",
                  },
                ].map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setCycloneTelemetry({
                        windSpeedKmh: s.wind,
                        pressureHpa: s.press,
                        cycloneRainfallMmHr: s.rain,
                        cycloneScenarioStatus: s.status,
                      });
                      toast.error(`Injected Cyclone Scenario: ${s.name} (${s.wind} km/h)`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      cyclone.windSpeedKmh === s.wind
                        ? "border-cyan-500 bg-cyan-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {s.loc} · {s.wind} km/h · {s.press} hPa
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: IOT-WIND-07 Anemometer Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                  IOT-WIND-07 Cup Anemometer
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    cyclone.windSpeedKmh >= 118
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : cyclone.windSpeedKmh >= 62
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {cyclone.windSpeedKmh >= 118
                    ? "EYEWALL ACTIVE"
                    : cyclone.windSpeedKmh >= 62
                      ? "GALE WARNING"
                      : "NOMINAL BREEZE"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {Math.round(cyclone.windSpeedKmh)}{" "}
                  <span className="text-sm font-normal text-slate-400">km/h</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Status: {cyclone.cycloneScenarioStatus}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Sustained Velocity</span>
                  <span>{Math.round(cyclone.windSpeedKmh)} km/h</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="180"
                  value={cyclone.windSpeedKmh}
                  onChange={(e) =>
                    setCycloneTelemetry({
                      windSpeedKmh: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>

            {/* Col 3: IOT-BARO-08 BMP280 Barometer Slider */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                  IOT-BARO-08 BMP280 Barometer
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    cyclone.pressureHpa <= 960
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : cyclone.pressureHpa <= 990
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {cyclone.pressureHpa <= 960 ? "SEVERE DEPRESSION" : "STABLE"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-4xl font-black text-white">
                  {Math.round(cyclone.pressureHpa)}{" "}
                  <span className="text-sm font-normal text-slate-400">hPa</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Rain: {cyclone.cycloneRainfallMmHr} mm/hr
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Adjust Core Barometric Pressure</span>
                  <span>{Math.round(cyclone.pressureHpa)} hPa</span>
                </div>
                <input
                  type="range"
                  min="920"
                  max="1025"
                  value={cyclone.pressureHpa}
                  onChange={(e) =>
                    setCycloneTelemetry({
                      pressureHpa: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* General Emergency Controller */}
        {activeHazardTab === "general" && (
          <div className="grid gap-6 md:grid-cols-3">
            {/* Col 1: General Emergency Scenarios */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <span className="text-xs font-bold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                <HeartPulse className="size-3.5 text-rose-400" /> Active Emergency State
              </span>
              <div className="space-y-2">
                {[
                  {
                    name: "Normal Campus Standby",
                    door: "secure" as DoorStatus,
                    callPoint: false,
                    alarm: false,
                    status: "normal" as EmergencyScenarioStatus,
                    desc: "All doors latched, loop supervised",
                  },
                  {
                    name: "Stairwell 15 Obstruction Alert",
                    door: "tampered_blocked" as DoorStatus,
                    callPoint: false,
                    alarm: false,
                    status: "alert" as EmergencyScenarioStatus,
                    desc: "Exit door wedged open",
                  },
                  {
                    name: "Manual Call Point Tripped",
                    door: "secure" as DoorStatus,
                    callPoint: true,
                    alarm: true,
                    status: "alert" as EmergencyScenarioStatus,
                    desc: "MCP-10 frangible element broken",
                  },
                  {
                    name: "Full Campus Lockdown Drill",
                    door: "secure" as DoorStatus,
                    callPoint: true,
                    alarm: true,
                    status: "lockdown" as EmergencyScenarioStatus,
                    desc: "Perimeter secure, sirens active",
                  },
                ].map((s) => (
                  <button
                    key={s.name}
                    onClick={() => {
                      setGeneralEmergencyTelemetry({
                        doorStatus: s.door,
                        callPointActive: s.callPoint,
                        emergencyAlarmActive: s.alarm,
                        emergencyScenarioStatus: s.status,
                      });
                      toast.info(`Injected Scenario: ${s.name}`);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                      general.emergencyScenarioStatus === s.status &&
                      general.callPointActive === s.callPoint
                        ? "border-rose-500 bg-rose-600/30 text-white font-bold"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <p className="font-semibold text-white">{s.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{s.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Col 2: IOT-DOOR-09 Fire Exit 15 Status */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-300 uppercase tracking-wider">
                  IOT-DOOR-09 Reed Contact
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    general.doorStatus === "secure"
                      ? "bg-emerald-500/20 text-emerald-400"
                      : general.doorStatus === "open"
                        ? "bg-blue-500/20 text-blue-400"
                        : "bg-red-500/20 text-red-400 animate-pulse"
                  }`}
                >
                  {general.doorStatus.toUpperCase()}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-2xl font-black text-white">
                  {general.doorStatus === "secure"
                    ? "LATCHED SECURE"
                    : general.doorStatus === "open"
                      ? "EGRESS ACTIVE"
                      : "BLOCKED HAZARD"}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Stairwell Exit 15 Reed Switch</p>
              </div>

              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-slate-400 font-semibold block">
                  Select Door State:
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setGeneralEmergencyTelemetry({ doorStatus: "secure" })}
                    className={`rounded-lg p-2 text-xs font-bold border ${
                      general.doorStatus === "secure"
                        ? "bg-emerald-600 text-white border-emerald-400"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Secure
                  </button>
                  <button
                    onClick={() => setGeneralEmergencyTelemetry({ doorStatus: "open" })}
                    className={`rounded-lg p-2 text-xs font-bold border ${
                      general.doorStatus === "open"
                        ? "bg-blue-600 text-white border-blue-400"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Open
                  </button>
                  <button
                    onClick={() => setGeneralEmergencyTelemetry({ doorStatus: "tampered_blocked" })}
                    className={`rounded-lg p-2 text-xs font-bold border ${
                      general.doorStatus === "tampered_blocked"
                        ? "bg-red-600 text-white border-red-400"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Blocked
                  </button>
                </div>
              </div>
            </div>

            {/* Col 3: IOT-MCP-10 Break-Glass Call Point & Alarm Siren */}
            <div className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-300 uppercase tracking-wider">
                  IOT-MCP-10 & Siren Loop
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    general.callPointActive
                      ? "bg-red-500/20 text-red-400 animate-pulse"
                      : "bg-emerald-500/20 text-emerald-400"
                  }`}
                >
                  {general.callPointActive ? "TRIPPED" : "ARMED"}
                </span>
              </div>

              <div className="text-center py-2">
                <div className="font-display text-2xl font-black text-white">
                  {general.emergencyAlarmActive ? "ALARM SOUNDING" : "STANDBY SILENT"}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  105 dB Strobe · Corridor B East MCP
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() =>
                    setGeneralEmergencyTelemetry({
                      callPointActive: !general.callPointActive,
                      emergencyAlarmActive: !general.callPointActive,
                      emergencyScenarioStatus: !general.callPointActive ? "alert" : "normal",
                    })
                  }
                  className={`rounded-lg p-2 text-xs font-bold border ${
                    general.callPointActive
                      ? "bg-red-600 text-white border-red-400"
                      : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                  }`}
                >
                  {general.callPointActive ? "Reset MCP Key" : "Trip MCP Glass"}
                </button>
                <button
                  onClick={() =>
                    setGeneralEmergencyTelemetry({
                      emergencyAlarmActive: !general.emergencyAlarmActive,
                    })
                  }
                  className={`rounded-lg p-2 text-xs font-bold border ${
                    general.emergencyAlarmActive
                      ? "bg-amber-600 text-white border-amber-400"
                      : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
                  }`}
                >
                  {general.emergencyAlarmActive ? "Silence Siren" : "Sound Siren"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* INTERACTIVE CAMPUS FLOOR PLAN MONITOR */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Campus CAD Floor Plan & Egress Monitor
            </h3>
            <p className="text-xs text-slate-500">
              Real-time room occupancy, smoke dispersion modeling, and exit door clearance
            </p>
          </div>
          <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-700">
            Instructor Live Map
          </span>
        </div>

        <SchoolFloorPlan />
      </section>

      {/* UNIFIED VIRTUAL IOT CAMPUS HUB (10 MULTI-HAZARD SENSOR NODES) */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm">
        <UnifiedIotHub allowControls={true} />
      </section>

      {/* QUICK DRILL & CHECKLIST ASSIGNMENT CARDS */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-blue-100 text-blue-700">
              <CheckSquare className="size-4" />
            </div>
            <div>
              <h4 className="font-bold text-base text-slate-900">
                Assign Safety Exercises & Checklists
              </h4>
              <p className="text-xs text-slate-500">
                Dispatch drill requirements directly to student dashboards and track compliance
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">Science Lab Fire Checklist</span>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                Grade 9
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              6-step hazard check including gas line valves, circuit breakers, and eye-wash basin
              clearance.
            </p>
            <Button
              size="sm"
              onClick={() => handleAssignChecklist("Grade 9-A & 9-B")}
              className="w-full bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white rounded-xl"
            >
              <Send className="size-3.5 mr-1.5" /> Assign to Grade 9 Cohort
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">
                North Corridor Evacuation Drill
              </span>
              <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                Grade 10
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Timed simulation requiring safe low-crawl egress to Door 1 and Door 6 within 2.5
              minutes.
            </p>
            <Button
              size="sm"
              onClick={() => handleAssignEvacuation("Grade 10-A & 10-B")}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white rounded-xl"
            >
              <Send className="size-3.5 mr-1.5" /> Assign to Grade 10 Cohort
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">
                Extinguisher P.A.S.S. Assessment
              </span>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                All Classes
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Interactive 4-step simulator test verifying Pull, Aim, Squeeze, and Sweep sequence.
            </p>
            <Button
              size="sm"
              onClick={() => toast.success("P.A.S.S. Assessment assigned across all sections!")}
              className="w-full bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white rounded-xl"
            >
              <Send className="size-3.5 mr-1.5" /> Assign to All Sections
            </Button>
          </div>
        </div>
      </section>

      {/* STUDENT SIMULATION & DRILL PARTICIPATION RESULTS */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-base text-slate-900">
                  Student Drill Participation & Simulation Results
                </h4>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  DEMONSTRATION DATA
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Sample cohort evacuation times, checklist scores, and quiz marks (Demonstration Data
                · Not actual student records)
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
            Avg Time: 2m 14s (Simulated)
          </span>
        </div>

        {/* Results Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="p-3">Student Name</th>
                <th className="p-3">Cohort</th>
                <th className="p-3">Evacuation Time</th>
                <th className="p-3">Checklist Score</th>
                <th className="p-3">Fire Quiz Score</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {drillResults.map((res) => (
                <tr key={res.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="p-3 font-bold text-slate-900">{res.name}</td>
                  <td className="p-3 text-slate-600">{res.cohort}</td>
                  <td className="p-3 font-mono font-semibold text-blue-700 flex items-center gap-1">
                    <Clock className="size-3 text-slate-400" /> {res.time}
                  </td>
                  <td className="p-3 font-mono">{res.checklistScore}</td>
                  <td className="p-3 font-mono font-bold text-emerald-700">{res.quizScore}</td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        res.status === "Certified"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {res.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4 Existing Metrics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={students.length * 10 + 2}
          hint="Enrolled in 4 cohort sections"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Active Weekly Learners"
          value={`${Math.round((active / students.length) * 100)}%`}
          hint="Logged in past 7 days"
          icon={Activity}
          tone="emerald"
        />
        <StatCard
          label="Cohort Preparedness"
          value={`${avg}%`}
          hint="+6% gain vs prior assessment"
          icon={ShieldCheck}
          tone="indigo"
        />
        <StatCard
          label="Completed Drills"
          value="1,284"
          hint="Fire & smoke escape runs"
          icon={CheckCircle2}
          tone="amber"
        />
      </div>

      {/* Charts & Activity Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Class Preparedness Trend (Weekly Score %)" className="lg:col-span-2">
          <div className="h-72 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={classPerformance}>
                <defs>
                  <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gIndigo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gAmber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                <XAxis
                  dataKey="week"
                  axisLine={false}
                  tickLine={false}
                  fontSize={12}
                  stroke="#64748B"
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  fontSize={12}
                  domain={[50, 95]}
                  stroke="#64748B"
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05)",
                  }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: 10, fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="9-A"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#gBlue)"
                />
                <Area
                  type="monotone"
                  dataKey="9-B"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fill="url(#gIndigo)"
                />
                <Area
                  type="monotone"
                  dataKey="9-C"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  fill="url(#gAmber)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Recent Faculty Activity">
          <ul className="space-y-3.5">
            {teacherActivities.map((a) => (
              <li key={a.who + a.time} className="flex gap-3 text-xs">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 font-bold border border-blue-200/60">
                  {a.who
                    .split(" ")
                    .map((x) => x[0])
                    .join("")}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">
                    <b>{a.who}</b> {a.what}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{a.time}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* Module Completion & Assignment Progress */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Fire Safety Curriculum Completion by Section">
          {moduleCompletion.map((m) => (
            <div key={m.name} className="mb-4 last:mb-0">
              <div className="mb-1.5 flex justify-between text-xs font-semibold">
                <span className="text-slate-800">{m.name}</span>
                <span className="font-mono text-blue-700">{m.value}%</span>
              </div>
              <Bar value={m.value} tone="blue" />
            </div>
          ))}
        </Panel>

        <Panel
          title="Active Missions & Assignment Submissions"
          action={
            <Link
              to="/teacher/assignments"
              className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
            >
              All assignments <ArrowRight className="size-3" />
            </Link>
          }
        >
          <div className="space-y-3">
            {initialAssignments.map((a) => {
              const p = Math.round((a.submitted / a.total) * 100);
              return (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 transition-all hover:border-blue-300"
                >
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-900 font-bold">{a.title}</span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200/60">
                      {a.cls}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Bar value={p} tone="blue" className="flex-1" />
                    <span className="font-mono text-xs font-bold text-slate-700 shrink-0">
                      {a.submitted} / {a.total} ({p}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      {/* Institutional Console Status Notice */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-100/60 p-4 text-center space-y-1">
        <p className="text-xs text-slate-700">
          <b>{activeInstitution?.name || "Acharya"} – {activeCampus?.name || "Central Campus"}</b> · ReadySphere Faculty
          Console
        </p>
        <p className="text-[11px] text-slate-500">
          All learner rosters, class performance curves, scenario dispatches, and emergency
          telemetry shown are educational demonstration data. Campus building maps and safety
          contacts are awaiting official university verification.
        </p>
      </div>
    </div>
  );
}
