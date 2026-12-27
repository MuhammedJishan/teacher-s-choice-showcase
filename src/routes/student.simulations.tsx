import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Gamepad2,
  MapPin,
  Clock,
  Route as RouteIcon,
  Sparkles,
  History,
  Building2,
  ShieldCheck,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { simulations } from "@/lib/data";
import { PageHeader, Panel } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { useStudentProgress } from "@/lib/student-progress-context";
import { useAuth } from "@/lib/auth-context";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";
import {
  getInteractiveScenario,
  calculateSimulationXp,
} from "@/components/simulation-engine/scenario-data";
import { InteractiveScenarioConfig } from "@/components/simulation-engine/types";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  type UniversityBlueprint,
} from "@/lib/egress/university-blueprints";
import {
  PUBLIC_UNIVERSITY_BLUEPRINTS,
  applyUniversityToScenarioConfig,
  checkScenarioCompatibility,
  resolveScenarioBinding,
} from "@/lib/egress/scenario-bindings";
import {
  isAssignableTenantId,
  loadCampusBuildingsForTenant,
  type StoredUniversityBuilding,
  type TenantAuthContext,
} from "@/lib/egress/building-repository";

export const Route = createFileRoute("/student/simulations")({
  head: () => ({
    meta: [
      { title: "Interactive Simulations · ReadySphere" },
      { name: "description", content: "Practise fire evacuations in interactive scenarios." },
      { property: "og:title", content: "Interactive Simulations · ReadySphere" },
      {
        property: "og:description",
        content: "Practise fire evacuations in interactive scenarios.",
      },
    ],
  }),
  component: StudentSimulationsPage,
});

function StudentSimulationsPage() {
  const { user, activeInstitution, activeCampus, memberships, isPlatformAdmin } = useAuth();
  const { simulationResults, saveSimulationResult, isPersisted } = useStudentProgress();
  const [selectedBlueprint, setSelectedBlueprint] = useState<UniversityBlueprint | null>(() =>
    user ? null : ACHARYA_UNIVERSITY_BLUEPRINT,
  );
  const [tenantBuildings, setTenantBuildings] = useState<StoredUniversityBuilding[]>([]);
  const [tenantLoadState, setTenantLoadState] = useState<
    "guest" | "pending" | "loading" | "ready" | "missing_building"
  >(() => (user ? "loading" : "guest"));
  const [activeInteractiveScenario, setActiveInteractiveScenario] =
    useState<InteractiveScenarioConfig | null>(null);

  const hasVerifiedActiveMembership = useMemo(() => {
    if (!user) return false;
    if (!isAssignableTenantId(activeInstitution?.id)) return false;
    if (activeInstitution.verification_status !== "verified" && !isPlatformAdmin) return false;
    if (isPlatformAdmin) return true;
    return memberships.some(
      (m) => m.institution_id === activeInstitution.id && m.status === "active",
    );
  }, [user, activeInstitution, memberships, isPlatformAdmin]);

  const tenantAuthCtx: TenantAuthContext = useMemo(
    () => ({
      userId: user?.id ?? null,
      institutionId: activeInstitution?.id ?? null,
      campusId: activeCampus?.id ?? null,
      institutionName: activeInstitution?.name,
      campusName: activeCampus?.name,
      institutionVerificationStatus: activeInstitution?.verification_status,
      memberships,
      isPlatformAdmin,
    }),
    [user?.id, activeInstitution, activeCampus, memberships, isPlatformAdmin],
  );

  // Strict building resolution: guests use the two demo institutions; authenticated students
  // load ONLY their active verified institution/campus building (no silent demo substitution).
  useEffect(() => {
    let cancelled = false;
    setActiveInteractiveScenario(null);

    if (!user) {
      setTenantBuildings([]);
      setTenantLoadState("guest");
      setSelectedBlueprint(ACHARYA_UNIVERSITY_BLUEPRINT);
      return;
    }

    if (!hasVerifiedActiveMembership) {
      setTenantBuildings([]);
      setTenantLoadState("pending");
      setSelectedBlueprint(null);
      return;
    }

    setTenantLoadState("loading");
    setSelectedBlueprint(null);

    void loadCampusBuildingsForTenant(tenantAuthCtx, activeCampus?.id).then((res) => {
      if (cancelled) return;
      const loaded = res.ok && res.data ? res.data : [];
      setTenantBuildings(loaded);
      if (loaded.length > 0) {
        setTenantLoadState("ready");
        setSelectedBlueprint(loaded[0]!.blueprint);
      } else {
        setTenantLoadState("missing_building");
        setSelectedBlueprint(null);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, activeInstitution?.id, activeCampus?.id, hasVerifiedActiveMembership]);

  // Map all 12 canonical scenarios with real clearance scores, resolved building locations & compatibility
  const simulationsWithRealScores = simulations.map((s) => {
    const userAttempts = simulationResults.filter((r) => r.scenario_name === s.title);
    const compatibility = selectedBlueprint
      ? checkScenarioCompatibility(s.id, selectedBlueprint)
      : {
          scenarioId: s.id,
          compatible: false,
          reason:
            tenantLoadState === "pending"
              ? "Membership or institution verification is pending."
              : tenantLoadState === "loading"
                ? "Loading institution building configuration..."
                : "No building floor plan configured for your institution campus.",
        };
    const binding =
      selectedBlueprint && compatibility.compatible
        ? resolveScenarioBinding(s.id, selectedBlueprint)
        : null;

    const dynamicLocation = !selectedBlueprint
      ? tenantLoadState === "pending"
        ? "Institution membership pending verification"
        : tenantLoadState === "loading"
          ? "Loading institution building..."
          : `Building configuration required · ${activeInstitution.name}`
      : binding
        ? `${binding.startingRoom.name} · ${selectedBlueprint.buildingName} (${selectedBlueprint.institutionName})`
        : `Incompatible with ${selectedBlueprint.buildingName}`;

    if (userAttempts.length > 0) {
      const bestScore = Math.max(...userAttempts.map((a) => a.score));
      return {
        ...s,
        location: dynamicLocation,
        compatible: compatibility.compatible,
        compatibilityReason: compatibility.reason,
        best: bestScore,
        attemptsCount: userAttempts.length,
      };
    }
    return {
      ...s,
      location: dynamicLocation,
      compatible: compatibility.compatible,
      compatibilityReason: compatibility.reason,
      best: null,
      attemptsCount: 0,
    };
  });

  const handleLaunchScenario = (s: (typeof simulations)[0]) => {
    if (!selectedBlueprint) return;
    const compatibility = checkScenarioCompatibility(s.id, selectedBlueprint);
    if (!compatibility.compatible) return;
    const baseConfig = getInteractiveScenario(s.id);
    const scenarioConfig = applyUniversityToScenarioConfig(baseConfig, selectedBlueprint);
    setActiveInteractiveScenario(scenarioConfig);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Interactive Simulation Engine"
        title="Evacuation scenarios"
        description="Navigate simulated multi-hazard campus emergencies including fire egress, earthquake tremors, and flood inundation. All drill completions and clearance scores are persisted in PostgreSQL."
      />

      {/* Shared Egress Simulation Engine Status Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 sm:p-5 text-sm">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-2xs">
            <RouteIcon className="size-5" />
          </span>
          <div>
            <p className="font-bold text-slate-900">
              Graph Theory & Dijkstra Evacuation Pathing
              {isPersisted && (
                <span className="ml-2 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200/60">
                  Supabase Cloud Persistence
                </span>
              )}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Simulations evaluate escape routes using weighted directed graph nodes. Blocked
              stairwells trigger dynamic recalculation.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-300/80 bg-white px-3 py-1 text-xs font-semibold text-blue-700 shadow-2xs shrink-0">
          <Sparkles className="size-3.5 text-blue-600" />
          Simulation Core v0.9 Beta
        </span>
      </div>

      {/* Shared Egress University & Building Environment Selector */}
      <div
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3"
        data-testid="university-building-selector"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-900 text-white">
              <Building2 className="size-4" />
            </span>
            <div>
              <p className="font-bold text-sm text-slate-900">
                {user
                  ? `Institution Building Environment · ${activeInstitution.name}`
                  : "Select Demonstration University Building Environment"}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {user
                  ? "Authenticated learners automatically use their assigned institution and campus building topology across all 12 scenarios."
                  : "Choose between Acharya and Northbridge University before launching any of the 12 scenarios below."}
              </p>
            </div>
          </div>
          {user && activeInstitution && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700 shrink-0"
              data-testid="tenant-institution-indicator"
            >
              <ShieldCheck className="size-3.5 text-emerald-600" />
              Tenant Profile: {activeInstitution.name}
            </span>
          )}
        </div>

        {/* Authenticated State 1: Membership or Institution Verification Pending / Rejected */}
        {user && tenantLoadState === "pending" && (
          <div
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3"
            data-testid="student-membership-pending-state"
          >
            <Lock className="size-4 shrink-0 text-amber-700 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                {memberships.some((m) => m.status === "pending" || m.status === "invited")
                  ? "Institutional Membership Request Pending Approval"
                  : memberships.some((m) => m.status === "rejected")
                    ? "Institutional Membership Request Rejected"
                    : "Institution Membership or Verification Pending"}
              </p>
              <p className="text-amber-900/90">
                {memberships.some((m) => m.status === "pending" || m.status === "invited")
                  ? `Your request to join ${memberships.find((m) => m.status === "pending" || m.status === "invited")?.institution?.name ?? "your institution"} is awaiting administrator approval.`
                  : memberships.some((m) => m.status === "rejected")
                    ? `Your previous membership request for ${memberships.find((m) => m.status === "rejected")?.institution?.name ?? "an institution"} was rejected. You may submit a new request after contacting your administrator.`
                    : `Your account is not yet linked to a verified active institution campus membership (${activeInstitution?.name || "Unassigned"}).`}{" "}
                Public demo buildings are disabled for authenticated tenant accounts to preserve
                isolation.
              </p>
              <Link
                to="/onboarding"
                search={{ mode: "join" }}
                className="inline-block font-bold text-amber-800 underline hover:text-amber-950"
              >
                Request Institution Membership or Check Approval Status →
              </Link>
            </div>
          </div>
        )}

        {/* Authenticated State 2: Loading Institution Building */}
        {user && tenantLoadState === "loading" && (
          <div
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600"
            data-testid="student-building-loading"
          >
            Loading configured building layout for {activeInstitution.name} ({activeCampus.name})...
          </div>
        )}

        {/* Authenticated State 3: Verified Institution Has No Configured Building */}
        {user && tenantLoadState === "missing_building" && (
          <div
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3"
            data-testid="student-building-not-configured-state"
          >
            <AlertTriangle className="size-4 shrink-0 text-amber-700 mt-0.5" />
            <div>
              <p className="font-bold">
                Building Configuration Not Yet Available · {activeInstitution.name}
              </p>
              <p className="text-amber-900/90 mt-0.5">
                No campus building topology has been saved for {activeCampus.name} yet. Please ask
                your Institution Administrator to configure and save the building layout in{" "}
                <code>/admin</code>. ReadySphere will not substitute another university&apos;s
                building.
              </p>
            </div>
          </div>
        )}

        {/* Authenticated State 4: Verified Institution Buildings (Tenant-Scoped via RLS) */}
        {user && tenantLoadState === "ready" && tenantBuildings.length > 0 && (
          <div className="space-y-2" data-testid="tenant-buildings-selector">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Assigned Institution Building · {activeInstitution.name} ({activeCampus.name})
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {tenantBuildings.map((tb) => {
                const bp = tb.blueprint;
                const isSelected = bp.id === selectedBlueprint?.id;
                return (
                  <button
                    key={tb.buildingDbId}
                    type="button"
                    onClick={() => {
                      setSelectedBlueprint(bp);
                      setActiveInteractiveScenario(null);
                    }}
                    data-testid={`select-tenant-building-${tb.buildingDbId}`}
                    aria-pressed={isSelected}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/30"
                        : "border-slate-200 bg-slate-50/60 hover:bg-slate-100/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">{bp.buildingName}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isSelected
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {isSelected ? "Active Building" : "Select Building"}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 mt-1">
                      {bp.campusName} · {bp.buildingCode}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {bp.floors.length} levels · {bp.stairShafts.length} stair shafts ·{" "}
                      {bp.assemblyPoints.length} assembly points (Tenant Config)
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Guest Demonstration Mode ONLY: Exactly Two Public Demo Institutions (Acharya & Northbridge) */}
        {!user && (
          <div className="grid gap-3 md:grid-cols-2" data-testid="demo-university-selector">
            {PUBLIC_UNIVERSITY_BLUEPRINTS.map((bp) => {
              const isSelected = bp.id === selectedBlueprint?.id;
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => {
                    setSelectedBlueprint(bp);
                    setActiveInteractiveScenario(null);
                  }}
                  data-testid={`select-university-${bp.id}`}
                  aria-pressed={isSelected}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/30"
                      : "border-slate-200 bg-slate-50/60 hover:bg-slate-100/80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{bp.institutionName}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-blue-600 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {isSelected ? "Active Environment" : "Select University"}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-700 mt-1">
                    {bp.campusName} · {bp.buildingName} ({bp.buildingCode})
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {bp.floors.length} levels · {bp.stairShafts.length} stair shafts ·{" "}
                    {bp.assemblyPoints.length} muster/staging zones (Public Demo Layout)
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scenario Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {simulationsWithRealScores.map((s) => (
          <div
            key={s.id}
            className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs transition-all hover:border-blue-300 hover:shadow-sm"
          >
            {/* Blueprint Header */}
            <div className="relative h-36 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-5 text-white">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:14px_14px] opacity-20" />
              <div className="relative flex items-center justify-between">
                <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold backdrop-blur-xs text-white">
                  {s.difficulty} Difficulty
                </span>
                <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-slate-950">
                  +{s.xp} XP
                </span>
              </div>
              <Gamepad2 className="absolute -bottom-2 right-4 size-20 text-white/10" />
            </div>

            {/* Scenario Content */}
            <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">{s.title}</h3>
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-500 font-medium">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                    <MapPin className="size-3.5 text-blue-600" />
                    {s.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                    <Clock className="size-3.5 text-slate-500" />
                    {s.minutes} min run
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold">
                  {!s.compatible ? (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <AlertTriangle className="size-3.5" />
                      {selectedBlueprint ? "Building lacks required room" : "Building required"}
                    </span>
                  ) : s.best !== null ? (
                    <span className="text-slate-600">
                      Best Clearance: <b className="text-emerald-600">{s.best}%</b>
                    </span>
                  ) : (
                    <span className="text-slate-400">Not Attempted</span>
                  )}
                </span>
                <Button
                  disabled={!s.compatible}
                  title={s.compatibilityReason}
                  onClick={() => handleLaunchScenario(s)}
                  data-testid={`launch-drill-${s.id}`}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-9 px-4 rounded-xl shadow-2xs disabled:opacity-50"
                >
                  {s.best !== null ? "Replay Scenario" : "Launch Drill"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Previous Simulation Results History Table */}
      {simulationResults.length > 0 && (
        <Panel
          title="Your Simulation Drill Records (Supabase Database)"
          action={
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <History className="size-3.5" /> {simulationResults.length} Completed Run
              {simulationResults.length > 1 ? "s" : ""}
            </span>
          }
        >
          <div className="divide-y divide-slate-100">
            {simulationResults.map((sr) => (
              <div key={sr.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{sr.scenario_name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Clock className="size-3" />
                    Completed:{" "}
                    {new Date(sr.completed_at).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 border border-emerald-200">
                    {sr.score}% Clearance
                  </span>
                  <span className="font-mono font-bold text-blue-700">
                    +{calculateSimulationXp(sr.scenario_name, sr.score)} XP
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Fullscreen Interactive Simulation Engine Workspace */}
      {activeInteractiveScenario && selectedBlueprint && (
        <SimulationWorkspace
          key={`${activeInteractiveScenario.id}::${selectedBlueprint.id}`}
          scenario={activeInteractiveScenario}
          universityBlueprint={selectedBlueprint}
          isGuest={!user}
          isPersisted={isPersisted}
          onExit={() => setActiveInteractiveScenario(null)}
          onSaveResult={(scenarioTitle, score) => {
            saveSimulationResult(scenarioTitle, score);
          }}
        />
      )}
    </div>
  );
}
