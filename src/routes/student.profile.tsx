import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { student } from "@/lib/data";
import { PageHeader, Panel, Ring } from "@/components/ui-kit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ShieldCheck, UserCheck } from "lucide-react";
import { useAuth, getStudentDisplayName } from "@/lib/auth-context";
import { useStudentProgress } from "@/lib/student-progress-context";

export const Route = createFileRoute("/student/profile")({
  head: () => ({
    meta: [
      { title: "Student Profile · ReadySphere" },
      { name: "description", content: "Your student profile." },
      { property: "og:title", content: "Student Profile · ReadySphere" },
      { property: "og:description", content: "Your student profile." },
    ],
  }),
  component: StudentProfilePage,
});

function StudentProfilePage() {
  const { user, profile } = useAuth();
  const { stats, isPersisted } = useStudentProgress();
  const studentDisplayName = getStudentDisplayName(profile, user);
  const initials =
    studentDisplayName
      .split(" ")
      .map((x) => x[0])
      .filter(Boolean)
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST";

  const levelDisplay = stats.level;
  const levelTitleDisplay = stats.levelTitle;
  const preparednessScore = Math.min(
    100,
    Math.round(
      (stats.lessonsCompleted / Math.max(stats.totalLessons, 1)) * 65 +
        (stats.simulationsCompleted > 0 ? 25 : 0) +
        (stats.quizzesCompleted > 0 ? 10 : 0),
    ),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account Settings"
        title="Student profile & credentials"
        description="Manage your cohort details, emergency safety contact numbers, and view your verified preparedness score."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        {/* Left summary card */}
        <Panel className="flex flex-col items-center text-center p-6 sm:p-8">
          <span className="grid size-22 place-items-center rounded-3xl bg-gradient-to-tr from-blue-700 to-indigo-600 font-display text-2xl font-bold text-white shadow-xs">
            {initials}
          </span>
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900">
            {studentDisplayName}
          </h2>
          <p className="text-xs font-semibold text-slate-500">
            {profile?.institution || student.institution} · Level {levelDisplay} {levelTitleDisplay}
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            <UserCheck className="size-3.5 text-blue-600" />
            Verified Student Learner {isPersisted ? "· Supabase Connected" : ""}
          </div>

          <div className="mt-6 w-full border-t border-slate-100 pt-6 flex flex-col items-center">
            <Ring value={preparednessScore} label="Preparedness" size={130} />
            <p className="mt-3 text-xs text-slate-500 font-medium">Safety Score Benchmark</p>
          </div>
        </Panel>

        {/* Right details form */}
        <Panel title="Profile Details">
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
                defaultValue={profile?.full_name || studentDisplayName}
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Institutional Email</Label>
              <Input
                defaultValue={user?.email || "student@alliance.edu.in"}
                disabled
                className="rounded-xl border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Class Section</Label>
              <Input
                defaultValue={student.className}
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Institution</Label>
              <Input
                defaultValue={profile?.institution || student.institution}
                className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-bold text-slate-700">Emergency Family Contact</Label>
              <Input
                defaultValue="+91 98765 43210"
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
