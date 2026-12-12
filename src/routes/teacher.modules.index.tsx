import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, Layers, BookCheck } from "lucide-react";
import { modules } from "@/lib/data";
import { ModuleCard, PageHeader } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/teacher/modules/")({
  head: () => ({
    meta: [
      { title: "Disaster Modules · Faculty Portal · ReadySphere" },
      { name: "description", content: "Review available and upcoming modules." },
      { property: "og:title", content: "Disaster Modules · ReadySphere" },
      { property: "og:description", content: "Review available and upcoming modules." },
    ],
  }),
  component: TeacherModulesPage,
});

function TeacherModulesPage() {
  const [filter, setFilter] = useState<"all" | "available" | "upcoming">("all");

  const filtered = modules.filter((m) => {
    if (filter === "available") return m.status === "available";
    if (filter === "upcoming") return m.status === "coming-soon";
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Curriculum"
        title="Disaster hazards & lesson plans"
        description="Review curriculum standards, assign modules to cohort sections, and preview upcoming disaster preparedness releases."
      />

      {/* Curriculum Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-blue-200/80 bg-blue-50/60 p-4 sm:p-5 text-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-2xs">
            <BookCheck className="size-5" />
          </span>
          <div>
            <p className="font-bold text-slate-900">Curriculum Deployment Status</p>
            <p className="text-xs text-slate-600 mt-0.5">
              All 5 multi-hazard modules (Fire, Earthquake, Flood, Cyclone, and General Emergency
              &amp; First-Aid) are active with 40 canonical lessons ready for class assignments.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-300/80 bg-white px-3 py-1 text-xs font-semibold text-blue-700 shadow-2xs shrink-0">
          <Sparkles className="size-3.5 text-blue-600" />
          <span>Curriculum v1.0.4</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
        {[
          { id: "all" as const, label: "All Modules", count: modules.length },
          {
            id: "available" as const,
            label: "Ready to Assign",
            count: modules.filter((m) => m.status === "available").length,
          },
          {
            id: "upcoming" as const,
            label: "In Development",
            count: modules.filter((m) => m.status === "coming-soon").length,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all",
              filter === tab.id
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900",
            )}
          >
            {tab.label}
            <span
              className={cn(
                "rounded-md px-1.5 py-0.2 text-[10px]",
                filter === tab.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600",
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((m) => (
          <ModuleCard key={m.slug} module={m} base="/teacher/modules" />
        ))}
      </div>
    </div>
  );
}
