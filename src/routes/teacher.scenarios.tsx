import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Plus,
  MapPin,
  DoorOpen,
  Flame,
  Trash2,
  Eye,
  Route as RouteIcon,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { initialScenarios, type Scenario } from "@/lib/data";
import { PageHeader } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/teacher/scenarios")({
  head: () => ({
    meta: [
      { title: "Scenario Management · ReadySphere" },
      { name: "description", content: "Create and manage fire evacuation scenarios." },
      { property: "og:title", content: "Scenario Management · ReadySphere" },
      { property: "og:description", content: "Create and manage fire evacuation scenarios." },
    ],
  }),
  component: ScenariosPage,
});

const layouts = [
  "Engineering Block (Demonstration CAD Layout)",
  "Main Building (Demonstration)",
  "Chemistry Lab (Demonstration)",
  "Central Library (Demonstration)",
  "Auditorium (Demonstration)",
  "Cafeteria (Demonstration)",
];
const fireSpots = ["Corridor", "Electrical room", "Lab bench", "Kitchen", "Stairwell B"];

function ScenariosPage() {
  const [list, setList] = useState<Scenario[]>(initialScenarios);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    location: layouts[0]!,
    difficulty: "Beginner" as Scenario["difficulty"],
    exits: "2",
    fire: fireSpots[0]!,
    blocked: "0",
  });

  const create = () => {
    if (!form.title.trim()) {
      toast.error("Please enter a scenario title");
      return;
    }
    const hazards = [
      `Fire origin at ${form.fire.toLowerCase()}`,
      ...(Number(form.blocked) ? [`${form.blocked} blocked emergency exit(s)`] : []),
    ];
    setList((l) => [
      {
        id: crypto.randomUUID(),
        title: form.title,
        location: form.location,
        difficulty: form.difficulty,
        exits: Number(form.exits),
        hazards,
        status: "Draft",
        plays: 0,
      },
      ...l,
    ]);
    setOpen(false);
    setForm({ ...form, title: "" });
    toast.success("Scenario created as draft", { description: "You can publish it when ready." });
  };

  const toggle = (id: string) =>
    setList((l) =>
      l.map((s) =>
        s.id === id ? { ...s, status: s.status === "Draft" ? "Published" : "Draft" } : s,
      ),
    );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Simulation Editor · Demonstration Scenarios"
        title="Evacuation drill scenarios"
        description="Configure building architectural layouts, simulated fire origins, available exits, and dynamic hazard obstructions for students (Demonstration Engine · Awaiting campus verification for Alliance University architectural mapping)."
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs">
                <Plus className="size-4 mr-1.5" /> New Drill Scenario
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                  <RouteIcon className="size-3.5 text-blue-600" />
                  Drill Architect
                </div>
                <DialogTitle className="text-xl font-bold">Create Evacuation Scenario</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 sm:grid-cols-2 py-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-bold text-slate-700">Scenario Title</Label>
                  <Input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Chemistry Wing Afternoon Flashfire"
                    className="rounded-xl border-slate-200 focus-visible:ring-blue-600"
                  />
                </div>
                <Field
                  label="Building Layout"
                  value={form.location}
                  onChange={(v) => setForm({ ...form, location: v })}
                  opts={layouts}
                />
                <Field
                  label="Fire Origin Zone"
                  value={form.fire}
                  onChange={(v) => setForm({ ...form, fire: v })}
                  opts={fireSpots}
                />
                <Field
                  label="Difficulty Level"
                  value={form.difficulty}
                  onChange={(v) => setForm({ ...form, difficulty: v as Scenario["difficulty"] })}
                  opts={["Beginner", "Intermediate", "Advanced"]}
                />
                <Field
                  label="Clear Exits"
                  value={form.exits}
                  onChange={(v) => setForm({ ...form, exits: v })}
                  opts={["1", "2", "3", "4"]}
                />
                <div className="sm:col-span-2">
                  <Field
                    label="Smoke Blocked Exits"
                    value={form.blocked}
                    onChange={(v) => setForm({ ...form, blocked: v })}
                    opts={["0", "1", "2"]}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={create}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Save Scenario
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {/* Scenario Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((s) => (
          <div
            key={s.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs transition-all hover:border-blue-300 hover:shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    {s.title}
                  </h3>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <MapPin className="size-3.5 text-blue-600" />
                    {s.location}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-bold border shrink-0",
                    s.status === "Published"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200",
                  )}
                >
                  {s.status}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-blue-700 border border-blue-200/60">
                  {s.difficulty}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 font-medium">
                  <DoorOpen className="size-3.5 text-slate-500" />
                  {s.exits} exits
                </span>
                {s.hazards.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-red-700 font-medium border border-red-200/60"
                  >
                    <Flame className="size-3 text-red-600" />
                    {h}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-xs font-semibold text-slate-500">
                <b className="text-slate-800">{s.plays}</b> student attempts
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="size-8 p-0 text-slate-500 hover:text-slate-900"
                  onClick={() => toast.info("Scenario preview ready with WebGL simulation engine")}
                >
                  <Eye className="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="size-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                  onClick={() => {
                    setList((l) => l.filter((x) => x.id !== s.id));
                    toast.success("Scenario deleted");
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-slate-200 text-xs font-semibold"
                  onClick={() => toggle(s.id)}
                >
                  {s.status === "Draft" ? "Publish to Class" : "Unpublish"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  opts,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  opts: string[];
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-bold text-slate-700">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full rounded-xl border-slate-200">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opts.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
