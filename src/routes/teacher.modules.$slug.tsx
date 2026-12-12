import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ClipboardList, Map, BookOpen, Flame } from "lucide-react";
import { getModule, moduleCompletion } from "@/lib/data";
import { getLessonsByCategory, type HazardCategorySlug } from "@/lib/curriculum-data";
import {
  ComingSoonModule,
  Panel,
  StatusPill,
  Bar,
  DisasterIllustration,
} from "@/components/ui-kit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/teacher/modules/$slug")({
  loader: ({ params }) => {
    if (!getModule(params.slug)) throw notFound();
    return { slug: params.slug };
  },
  head: ({ loaderData }) => {
    const m = loaderData ? getModule(loaderData.slug) : undefined;
    const t = m ? `${m.name} · Faculty Portal · ReadySphere` : "Module · ReadySphere";
    return {
      meta: [
        { title: t },
        { name: "description", content: m?.description ?? "Disaster module" },
        { property: "og:title", content: t },
        { property: "og:description", content: m?.description ?? "Disaster module" },
      ],
    };
  },
  component: TeacherModuleDetailPage,
});

function TeacherModuleDetailPage() {
  const m = getModule(Route.useLoaderData().slug)!;
  const moduleLessons = getLessonsByCategory(m.slug as HazardCategorySlug);

  return (
    <div className="space-y-6">
      <Link
        to="/teacher/modules"
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="size-4" /> Back to curriculum
      </Link>

      {m.status !== "available" ? (
        <ComingSoonModule module={m} />
      ) : (
        <>
          {/* Hero Curriculum Card */}
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs grid md:grid-cols-[1fr_1.2fr]">
            <div className="relative aspect-[4/3] min-h-[260px] md:aspect-auto md:min-h-full bg-slate-50">
              <DisasterIllustration slug={m.slug} className="size-full" />
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <StatusPill status="available" />
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200/60">
                  <Flame className="size-3 text-red-500" /> Active Hazard Plan
                </span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {m.name}
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{m.description}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                  <Link to="/teacher/assignments">
                    <ClipboardList className="size-4 mr-1.5" /> Assign to Class
                  </Link>
                </Button>
                <Button asChild variant="outline" className="border-slate-200 hover:bg-slate-50">
                  <Link to="/teacher/scenarios">
                    <Map className="size-4 mr-1.5" /> Manage Evacuation Drills
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Curriculum breakdown & class progress */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title={`Curriculum Lessons (${moduleLessons.length} units)`}>
              <ol className="space-y-2.5 text-xs sm:text-sm">
                {moduleLessons.map((l, i) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 transition-colors hover:border-blue-300"
                  >
                    <span className="font-semibold text-slate-900">
                      <span className="font-mono text-slate-400 mr-2">
                        {String(i + 1).padStart(2, "0")}.
                      </span>
                      {l.title}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 shrink-0 ml-2">
                      {l.minutes}m · +{l.xp} XP
                    </span>
                  </li>
                ))}
              </ol>
            </Panel>

            <Panel title="Class Section Completion">
              {moduleCompletion.map((x) => (
                <div key={x.name} className="mb-4 last:mb-0">
                  <div className="mb-1.5 flex justify-between text-xs font-semibold">
                    <span className="text-slate-800">{x.name}</span>
                    <span className="font-mono text-blue-700">{x.value}%</span>
                  </div>
                  <Bar value={x.value} tone="blue" />
                </div>
              ))}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
