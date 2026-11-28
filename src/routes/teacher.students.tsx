import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, Users, AlertCircle } from "lucide-react";
import { students, classes } from "@/lib/data";
import { PageHeader, Panel, Bar } from "@/components/ui-kit";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/teacher/students")({
  head: () => ({
    meta: [
      { title: "Student Management · ReadySphere" },
      { name: "description", content: "Student progress, XP and preparedness scores." },
      { property: "og:title", content: "Student Management · ReadySphere" },
      { property: "og:description", content: "Student progress, XP and preparedness scores." },
    ],
  }),
  component: TeacherStudentsPage,
});

function TeacherStudentsPage() {
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("All");

  const rows = students.filter(
    (s) => s.name.toLowerCase().includes(q.toLowerCase()) && (cls === "All" || s.cls === cls),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Roster & Competency · Demonstration Cohort"
        title="Student management"
        description="Monitor individual learner preparedness scores, verify lesson progress, and evaluate cohort response trends (Demonstration Data · Sample Student Records)."
      />

      <Panel>
        {/* Search & Class Filter Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-64 flex-1">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-10 rounded-xl border-slate-200 focus-visible:ring-blue-600"
              placeholder="Search students by name..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["All", ...classes].map((c) => (
              <button
                key={c}
                onClick={() => setCls(c)}
                className={cn(
                  "rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all",
                  cls === c
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* High-density Data Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Lesson Progress</th>
                <th className="py-3 px-4 text-right">XP</th>
                <th className="py-3 px-4 text-right">Safety Score</th>
                <th className="py-3 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map((s) => (
                <tr key={s.id} className="transition-colors hover:bg-blue-50/30">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 font-display text-xs font-bold text-white shadow-2xs">
                        {s.name
                          .split(" ")
                          .map((x) => x[0])
                          .join("")}
                      </span>
                      <span className="font-semibold text-slate-900">{s.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-600">{s.cls}</td>
                  <td className="py-3 px-4">
                    <div className="flex w-36 sm:w-44 items-center gap-2.5">
                      <Bar value={s.progress} tone="blue" className="flex-1" />
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {s.progress}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-blue-700">
                    {s.xp.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span
                      className={cn("font-bold", s.score < 65 ? "text-red-600" : "text-slate-800")}
                    >
                      {s.score}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold border",
                        s.status === "Active"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : s.status === "Idle"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-100 text-slate-600 border-slate-200",
                      )}
                    >
                      {s.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {rows.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-500">
              No students found matching your search query.
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
