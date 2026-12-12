import { useState } from "react";
import {
  PhoneCall,
  CheckSquare,
  MapPin,
  Footprints,
  Stethoscope,
  Cpu,
  Info,
  X,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Shield,
  Activity,
  ArrowRight,
  Radio,
  Sliders,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { SchoolFloorPlan } from "./school-floor-plan";
import { UnifiedIotHub } from "./unified-iot-hub";
import { useCampusSafety } from "@/lib/campus-safety-state";

export type QuickModalKey =
  | null
  | "contacts"
  | "checklist"
  | "floorplan"
  | "evacuation"
  | "medical"
  | "devices"
  | "protocols";

interface QuickAccessModalsProps {
  activeModal: QuickModalKey;
  onClose: () => void;
}

export function QuickAccessModals({ activeModal, onClose }: QuickAccessModalsProps) {
  const { smokePpm, tempC, setSmokePpm, setTempC, activeScenario } = useCampusSafety();

  // Interactive Checklist State
  const [checklist, setChecklist] = useState([
    {
      id: "c1",
      label: "Shut off classroom natural gas emergency supply valve",
      done: true,
      area: "Science Lab",
    },
    {
      id: "c2",
      label: "Trip main electrical circuit breaker if safe to do so",
      done: true,
      area: "Science Lab",
    },
    {
      id: "c3",
      label: "Check door handle temperature with back of hand before opening",
      done: false,
      area: "Corridor Egress",
    },
    {
      id: "c4",
      label: "Cover nose and mouth with clean, damp cloth for particulate filtration",
      done: true,
      area: "Personal Safety",
    },
    {
      id: "c5",
      label: "Verify corridor fire exits (Door 1 & Door 6) are free from obstructions",
      done: false,
      area: "Corridor Egress",
    },
    {
      id: "c6",
      label: "Ensure fire blanket and ABC extinguisher are unblocked in Lab 304",
      done: false,
      area: "Science Lab",
    },
  ]);

  if (!activeModal) return null;

  const toggleItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item)),
    );
  };

  const completedCount = checklist.filter((i) => i.done).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-fade-in">
      <div
        className={`relative w-full ${
          activeModal === "devices" || activeModal === "floorplan" ? "max-w-5xl" : "max-w-2xl"
        } max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl`}
      >
        {/* Modal Close Button */}
        <button
          onClick={onClose}
          className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
        >
          <X className="size-5" />
        </button>

        {/* 1. Emergency Contacts Modal */}
        {activeModal === "contacts" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-2xl bg-blue-100 text-blue-700">
                <PhoneCall className="size-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-slate-900">Campus Emergency Directory</h3>
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    DEMONSTRATION DIRECTORY
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Direct communication channels for Alliance University – Central Campus safety
                  personnel (Awaiting campus verification for verified extension directory)
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  name: "Campus Security Desk",
                  role: "Central Gate & Campus Control · Anekal",
                  ext: "Simulated Ext. 99",
                  phone: "Awaiting campus verification",
                  icon: Shield,
                  tone: "blue",
                },
                {
                  name: "Alliance University Health Centre",
                  role: "Campus Health & First Aid Clinic",
                  ext: "Simulated Ext. 102",
                  phone: "Awaiting campus verification",
                  icon: Stethoscope,
                  tone: "emerald",
                },
                {
                  name: "University Administration",
                  role: "Administrative Office · Central Campus",
                  ext: "Simulated Ext. 101",
                  phone: "Awaiting campus verification",
                  icon: Radio,
                  tone: "indigo",
                },
                {
                  name: "Anekal Fire Station (Karnataka Fire Services)",
                  role: "Karnataka Fire & Emergency Services · Anekal Station",
                  ext: "Official Emergency Line",
                  phone: "101 / 112",
                  icon: Flame,
                  tone: "red",
                },
              ].map((c) => (
                <div
                  key={c.name}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="grid size-10 place-items-center rounded-xl bg-white shadow-2xs text-blue-600 shrink-0">
                    <c.icon className="size-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.role}</p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-blue-700">{c.phone}</span>
                      <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {c.ext}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-100/70 p-3 text-xs text-slate-600">
              <b>Protocol Reminder:</b> During a real emergency, immediately contact campus security
              or emergency services (112 / 101). For educational simulation, dispatch tests notify
              the simulated campus control desk.
            </div>
          </div>
        )}

        {/* 2. Safety Checklist Modal */}
        {activeModal === "checklist" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-2xl bg-blue-100 text-blue-700">
                  <CheckSquare className="size-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    Classroom & Lab Fire Safety Checklist
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verify hazard precautions before starting science experiments or emergency
                    drills
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-700">
                {completedCount} / {checklist.length} Completed
              </span>
            </div>

            {/* Progress bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-blue-600 transition-all duration-500"
                style={{ width: `${(completedCount / checklist.length) * 100}%` }}
              />
            </div>

            <div className="space-y-2.5">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 cursor-pointer transition-all ${
                    item.done
                      ? "border-emerald-200 bg-emerald-50/60 text-slate-900"
                      : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <div
                    className={`grid size-6 place-items-center rounded-lg border mt-0.5 shrink-0 ${
                      item.done
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {item.done && <CheckCircle2 className="size-4" />}
                  </div>
                  <div className="flex-1 text-xs sm:text-sm">
                    <p
                      className={
                        item.done ? "font-semibold line-through text-slate-500" : "font-medium"
                      }
                    >
                      {item.label}
                    </p>
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">
                      {item.area}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                size="sm"
                onClick={() => {
                  setChecklist((prev) => prev.map((i) => ({ ...i, done: true })));
                  toast.success("All checklist items marked verified!");
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                Mark All Complete
              </Button>
            </div>
          </div>
        )}

        {/* 3. Interactive Floor Plan Modal */}
        {activeModal === "floorplan" && (
          <div className="space-y-4">
            <SchoolFloorPlan />
          </div>
        )}

        {/* 4. Evacuation Guide Modal */}
        {activeModal === "evacuation" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-2xl bg-blue-100 text-blue-700">
                <Footprints className="size-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-slate-900">
                    Campus Evacuation Egress Guide
                  </h3>
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    EDUCATIONAL DEMONSTRATION
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Demonstration Standard Operating Procedures for Laboratories & Corridors (Awaiting
                  campus verification for Alliance University campus architectural mapping)
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                {
                  step: "1",
                  title: "Immediate Stop & Stand",
                  desc: "Cease lab work, turn off hot plates, and step into the aisle. Leave heavy backpacks behind.",
                },
                {
                  step: "2",
                  title: "Door Temperature Verification",
                  desc: "Feel the metal handle with back of your hand. If hot or smoke seeps through crevices, DO NOT OPEN. Use alternate egress route.",
                },
                {
                  step: "3",
                  title: "Low-Crawl Smoke Egress",
                  desc: "If smoke enters corridor, stay 12–24 inches above floor level where air is cooler and oxygen levels remain highest.",
                },
                {
                  step: "4",
                  title: "Stairwell Descent to Assembly Area",
                  desc: "Proceed down stairwells to designated ground-level exits. Assemble at designated campus muster zone (Awaiting campus verification for verified muster zone).",
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="flex gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-600 text-white font-bold text-sm">
                    {s.step}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{s.title}</h4>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
              <span className="font-black text-red-700">NEVER USE ELEVATORS:</span> Elevator shafts
              act as natural chimneys for smoke and thermal gases. Power may be cut automatically by
              fire service.
            </div>
          </div>
        )}

        {/* 5. Medical & First-Aid Support Modal */}
        {activeModal === "medical" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Stethoscope className="size-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">First-Aid & Medical Support</h3>
                <p className="text-xs text-slate-500">
                  Emergency medical response for thermal burns and smoke inhalation
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Burn Treatment */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Flame className="size-4 text-orange-600" /> Thermal Burn Treatment
                </h4>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  <li>
                    Hold burn under <b>cool running water for 20 minutes</b>.
                  </li>
                  <li>
                    Do <b>NOT apply ice</b>, butter, oils, or toothpaste.
                  </li>
                  <li>Cover with sterile, non-adherent dressing or clean plastic wrap.</li>
                  <li>
                    Report immediately to Alliance University Health Centre (Awaiting campus
                    verification for room number).
                  </li>
                </ul>
              </div>

              {/* Smoke Inhalation */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Activity className="size-4 text-blue-600" /> Smoke Inhalation Care
                </h4>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  <li>Move patient immediately to fresh air in safe outdoor muster area.</li>
                  <li>Loosen restrictive clothing around collar and chest.</li>
                  <li>Place in comfortable seated or recovery position.</li>
                  <li>Monitor breathing until emergency EMS arrives.</li>
                </ul>
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
              <b>Campus Health Centre Location:</b> Ground Floor (Awaiting campus verification for
              room number and building mapping). Equipped with burn gels, eye wash basins, oxygen
              concentrator, and automated external defibrillator (AED).
            </div>
          </div>
        )}

        {/* 6. Unified Multi-Hazard Virtual IoT Sensor Panel Modal */}
        {activeModal === "devices" && (
          <div className="space-y-4">
            <UnifiedIotHub allowControls={true} />
          </div>
        )}

        {/* 7. Campus Safety Protocols Modal */}
        {activeModal === "protocols" && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-2xl bg-blue-100 text-blue-700">
                <Info className="size-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Campus Safety Protocols & Standards
                </h3>
                <p className="text-xs text-slate-500">
                  National Fire Protection Association (NFPA) compliance for school facilities
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="font-bold text-sm text-slate-900 mb-1">
                  NFPA 101 · Life Safety Code
                </h4>
                <p className="leading-relaxed">
                  Requires two unobstructed, remote exits from every science laboratory and
                  gathering hall. Doors must swing in direction of egress travel with panic
                  hardware.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="font-bold text-sm text-slate-900 mb-1">
                  NFPA 10 · Portable Fire Extinguishers
                </h4>
                <p className="leading-relaxed">
                  Extinguishers must be inspected monthly, mounted no higher than 5 feet above the
                  floor, and travel distance to Class A extinguisher must not exceed 75 feet.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="font-bold text-sm text-slate-900 mb-1">
                  Muster Points & Roll-Call Protocols
                </h4>
                <p className="leading-relaxed">
                  All section instructors must take attendance with red/green status placards within
                  3 minutes of reaching designated campus assembly points (Awaiting campus
                  verification for verified muster zone).
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
