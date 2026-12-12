import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Gamepad2,
  MapPin,
  Clock,
  Info,
  Route as RouteIcon,
  Sparkles,
  ShieldCheck,
  Flame,
  CheckCircle2,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { simulations } from "@/lib/data";
import { PageHeader, Panel } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { useStudentProgress } from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";
import {
  getInteractiveScenario,
  calculateSimulationXp,
} from "@/components/simulation-engine/scenario-data";
import { InteractiveScenarioConfig } from "@/components/simulation-engine/types";

export const Route = createFileRoute("/student/simulations")({
  head: () => ({
    meta: [
      { title: "Interactive Simulations · ReadySphere" },
      { name: "description", content: "Practise fire evacuations in interactive scenarios." },
      { property: "og:title", content: "Interactive Simulations · ReadySphere" },
      {
        property: "og:description",
        content: "Practise fire evacuations in interactive scenarios.",
      },
    ],
  }),
  component: StudentSimulationsPage,
});

function StudentSimulationsPage() {
  const { user } = useAuth();
  const { simulationResults, saveSimulationResult, isPersisted } = useStudentProgress();
  const [activeInteractiveScenario, setActiveInteractiveScenario] =
    useState<InteractiveScenarioConfig | null>(null);

  // Map simulation list with actual database clearance scores
  const simulationsWithRealScores = simulations.map((s) => {
    const userAttempts = simulationResults.filter((r) => r.scenario_name === s.title);
    if (userAttempts.length > 0) {
      const bestScore = Math.max(...userAttempts.map((a) => a.score));
      return { ...s, best: bestScore, attemptsCount: userAttempts.length };
    }
    return { ...s, best: null, attemptsCount: 0 };
  });

  const handleLaunchScenario = (s: (typeof simulations)[0]) => {
    const scenarioConfig = getInteractiveScenario(s.id);
    setActiveInteractiveScenario(scenarioConfig);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interactive Simulation Engine"
        title="Evacuation scenarios"
        description="Navigate simulated multi-hazard campus emergencies including fire egress, earthquake tremors, and flood inundation. All drill completions and clearance scores are persisted in PostgreSQL."
      />

      {/* Capstone Simulation Engine Status Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 sm:p-5 text-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-2xs">
            <RouteIcon className="size-5" />
          </span>
          <div>
            <p className="font-bold text-slate-900">
              Graph Theory & Dijkstra Evacuation Pathing
              {isPersisted && (
                <span className="ml-2 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200/60">
                  Supabase Cloud Persistence
                </span>
              )}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Simulations evaluate escape routes using weighted directed graph nodes. Blocked
              stairwells trigger dynamic recalculation.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-300/80 bg-white px-3 py-1 text-xs font-semibold text-blue-700 shadow-2xs shrink-0">
          <Sparkles className="size-3.5 text-blue-600" />
          Simulation Core v0.9 Beta
        </span>
      </div>

      {/* Scenario Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {simulationsWithRealScores.map((s) => (
          <div
            key={s.id}
            className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs transition-all hover:border-blue-300 hover:shadow-sm"
          >
            {/* Blueprint Header */}
            <div className="relative h-36 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-5 text-white">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:14px_14px] opacity-20" />
              <div className="relative flex items-center justify-between">
                <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold backdrop-blur-xs text-white">
                  {s.difficulty} Difficulty
                </span>
                <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-slate-950">
                  +{s.xp} XP
                </span>
              </div>
              <Gamepad2 className="absolute -bottom-2 right-4 size-20 text-white/10" />
            </div>

            {/* Scenario Content */}
            <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">{s.title}</h3>
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-500 font-medium">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                    <MapPin className="size-3.5 text-blue-600" />
                    {s.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                    <Clock className="size-3.5 text-slate-500" />
                    {s.minutes} min run
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold">
                  {s.best !== null ? (
                    <span className="text-slate-600">
                      Best Clearance: <b className="text-emerald-600">{s.best}%</b>
                    </span>
                  ) : (
                    <span className="text-slate-400">Not Attempted</span>
                  )}
                </span>
                <Button
                  onClick={() => handleLaunchScenario(s)}
                  data-testid={`launch-drill-${s.id}`}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-9 px-4 rounded-xl shadow-2xs"
                >
                  {s.best !== null ? "Replay Scenario" : "Launch Drill"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Previous Simulation Results History Table */}
      {simulationResults.length > 0 && (
        <Panel
          title="Your Simulation Drill Records (Supabase Database)"
          action={
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <History className="size-3.5" /> {simulationResults.length} Completed Run
              {simulationResults.length > 1 ? "s" : ""}
            </span>
          }
        >
          <div className="divide-y divide-slate-100">
            {simulationResults.map((sr) => (
              <div key={sr.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{sr.scenario_name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Clock className="size-3" />
                    Completed:{" "}
                    {new Date(sr.completed_at).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 border border-emerald-200">
                    {sr.score}% Clearance
                  </span>
                  <span className="font-mono font-bold text-blue-700">
                    +{calculateSimulationXp(sr.scenario_name, sr.score)} XP
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Fullscreen Interactive Simulation Engine Workspace */}
      {activeInteractiveScenario && (
        <SimulationWorkspace
          scenario={activeInteractiveScenario}
          isGuest={!user}
          isPersisted={isPersisted}
          onExit={() => setActiveInteractiveScenario(null)}
          onSaveResult={(scenarioTitle, score) => {
            saveSimulationResult(scenarioTitle, score);
          }}
        />
      )}
    </div>
  );
}
