import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { teacher, classes } from "@/lib/data";
import { PageHeader, Panel } from "@/components/ui-kit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ShieldCheck, UserCheck } from "lucide-react";

export const Route = createFileRoute("/teacher/profile")({
  head: () => ({
    meta: [
      { title: "Teacher Profile · ReadySphere" },
      { name: "description", content: "Your teacher profile." },
      { property: "og:title", content: "Teacher Profile · ReadySphere" },
      { property: "og:description", content: "Your teacher profile." },
    ],
  }),
  component: TeacherProfilePage,
});

function TeacherProfilePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Faculty Account"
        title="Faculty profile & credentials"
        description="Manage your institutional safety role, assigned classroom cohort sections, and curriculum administration preferences."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        {/* Left card */}
        <Panel className="flex flex-col items-center text-center p-6 sm:p-8">
          <span className="grid size-22 place-items-center rounded-3xl bg-gradient-to-tr from-blue-700 to-indigo-600 font-display text-2xl font-bold text-white shadow-xs">
            {teacher.name
              .split(" ")
              .map((x) => x[0])
              .join("")}
          </span>
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900">{teacher.name}</h2>
          <p className="text-xs font-semibold text-slate-500">
            Safety Coordinator & Science Faculty
          </p>
          <p className="text-xs text-slate-400 mt-0.5">{teacher.school}</p>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            <UserCheck className="size-3.5 text-blue-600" />
            Verified Safety Lead
          </div>

          <div className="mt-6 w-full border-t border-slate-100 pt-6">
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
              Assigned Cohort Sections
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {classes.map((c) => (
                <span
                  key={c}
                  className="rounded-xl border border-blue-200/60 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700"
                >
                  Class {c}
                </span>
              ))}
            </div>
          </div>
        </Panel>

        {/* Right details form */}
        <Panel title="Faculty Details">
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              toast.success("Profile saved successfully");
            }}
          >
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Full Name</Label>
              <Input
                defaultValue={teacher.name}
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Institutional Email</Label>
              <Input
                defaultValue="kavita.rao@alliance.edu.in"
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">School / Institution</Label>
              <Input
                defaultValue={teacher.school}
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Department</Label>
              <Input
                defaultValue={teacher.department}
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="sm:col-span-2 pt-2">
              <Button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Save Changes
              </Button>
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
