import { createFileRoute } from "@tanstack/react-router";
import { FileText, Download, Plus, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { reports } from "@/lib/data";
import { PageHeader, Panel } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/teacher/reports")({
  head: () => ({
    meta: [
      { title: "Preparedness Reports · ReadySphere" },
      { name: "description", content: "Preparedness reports for classes and the school." },
      { property: "og:title", content: "Reports · ReadySphere" },
      { property: "og:description", content: "Preparedness reports for classes and the school." },
    ],
  }),
  component: TeacherReportsPage,
});

function TeacherReportsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Compliance & Analytics · Demonstration Data"
        title="Preparedness reports & logs"
        description="Review sample drill completion summaries, term readiness logs, and simulated cohort compliance audits (Demonstration Data · Sample Audit Logs)."
        action={
          <Button
            onClick={() =>
              toast.success("Audit report is generating", {
                description: "PDF report compiling from latest cohort drill logs.",
              })
            }
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
          >
            <Plus className="size-4 mr-1.5" /> Generate Audit Report
          </Button>
        }
      />

      <Panel title="Archived Compliance Summaries">
        <div className="divide-y divide-slate-100">
          {reports.map((r) => (
            <div
              key={r.title}
              className="flex items-center justify-between gap-4 py-4 transition-colors hover:bg-blue-50/20 px-2 rounded-xl"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 border border-blue-200/60 shadow-2xs">
                  <FileText className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">{r.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {r.type} · Generated on {r.date} · File size: {r.size}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  toast.info("PDF download starting", {
                    description: `Preparing local download of ${r.title}`,
                  })
                }
                className="rounded-xl border-slate-200 text-xs font-semibold hover:bg-slate-50 shrink-0"
              >
                <Download className="size-3.5 mr-1 text-slate-500" /> Download PDF
              </Button>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
