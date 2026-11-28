import { createFileRoute } from "@tanstack/react-router";
import {
  BarChart,
  Bar as RBar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  CartesianGrid,
} from "recharts";
import { weeklyXp, skillRadar } from "@/lib/data";
import { PageHeader, Panel, Bar, StatCard } from "@/components/ui-kit";
import { BookOpen, Gamepad2, Puzzle, CheckCircle2 } from "lucide-react";
import { useStudentProgress } from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/student/progress")({
  head: () => ({
    meta: [
      { title: "My Progress · ReadySphere" },
      { name: "description", content: "Track module completion, quiz and simulation performance." },
      { property: "og:title", content: "My Progress · ReadySphere" },
      { property: "og:description", content: "Track your preparedness progress." },
    ],
  }),
  component: StudentProgressPage,
});

function StudentProgressPage() {
  const { user } = useAuth();
  const { stats, simulationResults, quizResults, recentActivities, isPersisted } =
    useStudentProgress();
  const lessonsDone = stats.lessonsCompleted;

  const avgSimDisplay =
    stats.simulationsCompleted > 0 ? `${stats.avgSimulationScore}%` : "Not attempted";

  const challengesDisplay = `${stats.quizzesCompleted} Completed`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning Analytics"
        title="Student progress & competency"
        description="Comprehensive evaluation across multi-hazard lessons, simulated evacuation drills, and timed judgement quizzes with live PostgreSQL synchronization."
      />

      {/* 3 Compact Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Lessons Completed"
          value={`${lessonsDone} / ${stats.totalLessons}`}
          hint={user && isPersisted ? "Saved to Supabase" : "Multi-hazard curriculum"}
          icon={BookOpen}
          tone="blue"
        />
        <StatCard
          label="Avg. Simulation Score"
          value={avgSimDisplay}
          hint={user ? `${simulationResults.length} drill(s) recorded` : "Clearance efficiency"}
          icon={Gamepad2}
          tone="indigo"
        />
        <StatCard
          label="Quizzes & Challenges"
          value={challengesDisplay}
          hint={user ? `${quizResults.length} attempt(s) recorded` : "Decision protocols verified"}
          icon={Puzzle}
          tone="amber"
        />
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* XP Bar Chart */}
        <Panel title="Weekly Preparedness XP Trend (Sample Demonstration Cohort)">
          <div className="h-64 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyXp}>
                <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  fontSize={12}
                  stroke="#64748B"
                />
                <YAxis axisLine={false} tickLine={false} fontSize={12} stroke="#64748B" />
                <Tooltip
                  cursor={{ fill: "#F1F5F9" }}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05)",
                  }}
                />
                <RBar dataKey="xp" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* Skill Radar Chart */}
        <Panel title="Preparedness Competency Radar (Sample Assessment)">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={skillRadar}>
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis dataKey="skill" fontSize={11} stroke="#475569" />
                <Radar dataKey="value" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.25} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* Module Progress Breakdown */}
        <Panel title="Hazard Curriculum Progress">
          {[
            {
              name: "Fire Safety",
              pct: stats.firePercentage,
              completed: stats.fireCompleted,
              total: stats.fireTotal,
            },
            {
              name: "Earthquake Preparedness",
              pct: stats.earthquakePercentage,
              completed: stats.earthquakeCompleted,
              total: stats.earthquakeTotal,
            },
            {
              name: "Flood Preparedness",
              pct: stats.floodPercentage,
              completed: stats.floodCompleted,
              total: stats.floodTotal,
            },
            {
              name: "Cyclone Preparedness",
              pct: stats.cyclonePercentage,
              completed: stats.cycloneCompleted,
              total: stats.cycloneTotal,
            },
            {
              name: "General Emergency & First-Aid",
              pct: stats.generalSafetyPercentage,
              completed: stats.generalSafetyCompleted,
              total: stats.generalSafetyTotal,
            },
          ].map((h) => (
            <div key={h.name} className="mb-4 last:mb-0">
              <div className="mb-1.5 flex justify-between text-xs font-semibold">
                <span className="text-slate-800">{h.name}</span>
                <span className="text-slate-500 font-medium">
                  {h.pct}% · {h.completed}/{h.total} lessons
                </span>
              </div>
              <Bar value={h.pct} tone="blue" />
            </div>
          ))}
        </Panel>

        {/* Learning History Feed */}
        <Panel title="Recent Activity Timeline">
          <ul className="space-y-3.5">
            {recentActivities.map((a, idx) => (
              <li
                key={`${a.title}-${idx}`}
                className="flex items-center justify-between text-xs border-b border-slate-100 pb-2.5 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">{a.title}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="text-[11px] text-slate-400">{a.time}</span>
                  {a.xp > 0 && <span className="font-bold text-amber-600">+{a.xp} XP</span>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
