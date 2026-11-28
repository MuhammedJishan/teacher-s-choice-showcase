import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import { supabase, isSupabaseConfigured, UNASSIGNED_CAMPUS_ID } from "@/lib/supabase";
import { useAuth } from "@/lib/auth-context";
import { CalendarDays, Plus, Building2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { initialAssignments, classes, activities, type Assignment } from "@/lib/data";
import { PageHeader, Panel, Bar } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/teacher/assignments")({
  head: () => ({
    meta: [
      { title: "Assignments · ReadySphere" },
      { name: "description", content: "Assign preparedness activities to classes." },
      { property: "og:title", content: "Assignments · ReadySphere" },
      { property: "og:description", content: "Assign preparedness activities to classes." },
    ],
  }),
  component: TeacherAssignmentsPage,
});

function TeacherAssignmentsPage() {
  const { user, activeInstitution, activeCampus, resolveWriteScope } = useAuth();
  const [list, setList] = useState<Assignment[]>(initialAssignments);
  const [title, setTitle] = useState("");
  const [cls, setCls] = useState(classes[0]!);
  const [activity, setActivity] = useState(activities[0]!);
  const [due, setDue] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const authenticatedWriteScope =
    user && isSupabaseConfigured ? resolveWriteScope("teacher_assignment") : null;
  const isUnassignedAccount = Boolean(authenticatedWriteScope?.isUnassigned);
  const isScopeBlocked = Boolean(authenticatedWriteScope && !authenticatedWriteScope.allowed);

  // Load persisted assignments from Supabase when available
  const loadAssignments = useCallback(async () => {
    if (!user || !isSupabaseConfigured) return;
    try {
      const { data, error } = await supabase
        .from("assignments")
        .select("id, title, description, due_date, teacher_id, created_at")
        .order("created_at", { ascending: false });

      if (error) {
        console.warn("Notice: assignments query returned:", error.message);
        return;
      }

      if (data && data.length > 0) {
        const persisted: Assignment[] = data.map((a: any) => {
          const parts = (a.description || "").split(" · ");
          const parsedCls = parts[0] && parts[0].trim() ? parts[0].trim() : "Grade 9-B";
          const parsedActivity =
            parts[1] && parts[1].trim()
              ? parts[1].trim()
              : a.description || "Campus Safety Activity";
          return {
            id: a.id,
            title: a.title,
            cls: parsedCls,
            activity: parsedActivity,
            due: a.due_date || "2026-11-15",
            submitted: 0,
            total: 30,
          };
        });
        // Merge persisted assignments on top of baseline demo items
        setList((prev) => {
          const ids = new Set(persisted.map((p) => p.id));
          const baseline = prev.filter((item) => !ids.has(item.id));
          return [...persisted, ...baseline];
        });
      }
    } catch (err) {
      console.warn("Could not load persisted assignments:", err);
    }
  }, [user]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!title.trim() || !due) {
      toast.error("Please add an assignment title and due date");
      return;
    }

    let insertScope: { institutionId: string; campusId: string | null } | null = null;
    if (user && isSupabaseConfigured) {
      const scope = resolveWriteScope("teacher_assignment");
      if (!scope.allowed || !scope.institutionId) {
        const msg =
          scope.error ||
          "Cannot create assignment: your account has no assigned institution. Register your institution at /onboarding or request an active membership before issuing assignments.";
        setSubmitError(msg);
        toast.error(msg);
        return;
      }
      insertScope = { institutionId: scope.institutionId, campusId: scope.campusId };
    }

    const optimisticId = crypto.randomUUID();
    const newAssignment: Assignment = {
      id: optimisticId,
      title: title.trim(),
      cls,
      activity,
      due,
      submitted: 0,
      total: 30,
    };

    setList((l) => [newAssignment, ...l]);
    setTitle("");
    setDue("");

    if (user && isSupabaseConfigured && insertScope) {
      try {
        const insertPayload = {
          title: newAssignment.title,
          description: `${newAssignment.cls} · ${newAssignment.activity}`,
          due_date: newAssignment.due,
          teacher_id: user.id,
          institution_id: insertScope.institutionId,
          campus_id: insertScope.campusId,
        };

        const { data, error } = await supabase
          .from("assignments")
          .insert(insertPayload)
          .select()
          .single();

        if (error) {
          setList((l) => l.filter((item) => item.id !== optimisticId));
          const msg =
            error.message.includes("institution_id") || error.message.includes("campus_id")
              ? "Cannot create assignment: multi-institution database migration has not been applied. Assignments are not written to legacy single-tenant tables."
              : `Failed to create assignment: ${error.message}`;
          setSubmitError(msg);
          toast.error(msg);
        } else if (data) {
          setList((l) =>
            l.map((item) =>
              item.id === optimisticId
                ? {
                    ...item,
                    id: data.id,
                  }
                : item,
            ),
          );
          toast.success("Assignment assigned & saved to Supabase", {
            description: `${cls} · Due ${due}`,
          });
        }
      } catch (err) {
        setList((l) => l.filter((item) => item.id !== optimisticId));
        const msg = `Could not persist assignment to Supabase: ${err instanceof Error ? err.message : String(err)}`;
        setSubmitError(msg);
        toast.error(msg);
      }
    } else {
      toast.success("Assignment assigned to class (Demonstration Session)", {
        description: `${cls} · Due ${due}`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curriculum Missions"
        title="Class assignments & drills"
        description="Assign targeted disaster preparedness modules, review lessons, and evacuation exercises to specific cohort sections."
      />

      {/* Active Institution & Campus Badge */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-xs text-slate-700">
        <Building2 className="size-4 text-indigo-600 shrink-0" />
        <span className="font-semibold">Institutional Scope:</span>
        <span className="font-bold text-slate-900">
          {activeInstitution?.name || "Alliance University – Central Campus"}
        </span>
        <span className="text-slate-400">·</span>
        <span className="text-slate-600">
          {authenticatedWriteScope?.membership?.campus_id
            ? activeCampus?.id && activeCampus.id !== UNASSIGNED_CAMPUS_ID
              ? activeCampus.name
              : "Unavailable Campus"
            : authenticatedWriteScope?.membership
              ? "All Campuses (Institution-wide)"
              : activeCampus?.name || "Central Campus"}
        </span>
        <span className="text-slate-400">·</span>
        <span className="text-slate-500">
          {activeInstitution?.city || "Bengaluru"}, {activeInstitution?.country || "India"}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        {/* Left Form Panel */}
        <Panel title="New class assignment">
          <form onSubmit={submit} className="space-y-4">
            {isScopeBlocked && !submitError && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertCircle className="size-4 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  {isUnassignedAccount
                    ? "Your account has no active institutional assignment. Publishing assignments is disabled until your account belongs to an institution."
                    : authenticatedWriteScope?.error}
                </span>
              </div>
            )}
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="size-4 shrink-0 text-red-600 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}
            <div>
              <Label htmlFor="asg-title" className="text-xs font-semibold text-slate-700">
                Assignment Title
              </Label>
              <Input
                id="asg-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Campus Earthquake Drop-Cover-Hold Drill"
                className="mt-1 text-xs"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">
                Target Cohort / Section
              </Label>
              <Select value={cls} onValueChange={setCls}>
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c} value={c} className="text-xs">
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700">Preparedness Activity</Label>
              <Select value={activity} onValueChange={setActivity}>
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue placeholder="Select activity" />
                </SelectTrigger>
                <SelectContent>
                  {activities.map((a) => (
                    <SelectItem key={a} value={a} className="text-xs">
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="asg-due" className="text-xs font-semibold text-slate-700">
                Due Date
              </Label>
              <Input
                id="asg-due"
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="mt-1 text-xs"
              />
            </div>

            <Button type="submit" className="w-full text-xs font-bold gap-2">
              <Plus className="size-4" />
              <span>Issue Assignment</span>
            </Button>
          </form>
        </Panel>

        {/* Right List Panel */}
        <Panel title={`Active Class Assignments (${list.length} cohort missions)`}>
          <div className="space-y-3">
            {list.map((asg) => {
              const pct = asg.total > 0 ? Math.round((asg.submitted / asg.total) * 100) : 0;
              return (
                <div
                  key={asg.id}
                  className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs hover:border-slate-300 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{asg.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span className="font-semibold text-slate-700">{asg.cls}</span> ·{" "}
                        {asg.activity}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 border border-blue-200/60">
                      <CalendarDays className="size-3" />
                      <span>Due {asg.due}</span>
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span>Completion rate</span>
                      <span className="font-semibold text-slate-700">
                        {asg.submitted} / {asg.total} ({pct}%)
                      </span>
                    </div>
                    <Bar value={pct} tone="blue" />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}
