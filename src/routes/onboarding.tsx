import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  School,
  Globe2,
  Clock,
  GraduationCap,
  XCircle,
} from "lucide-react";
import { Logo } from "@/components/app-shell";
import { useAuth } from "@/lib/auth-context";
import type { InstitutionType } from "@/lib/supabase";
import {
  listVerifiedInstitutionsDirectory,
  requestStudentInstitutionMembership,
  type DirectoryInstitutionWithCampuses,
} from "@/lib/egress/membership-repository";
import { PlatformInstitutionReviewPanel } from "@/components/admin/PlatformInstitutionReviewPanel";
import { toast } from "sonner";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: "register" | "join" | "platform" | undefined } => {
    const raw = search["mode"];
    if (raw === "join" || raw === "platform" || raw === "register") {
      return { mode: raw };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Institution Onboarding & Student Enrollment · ReadySphere" },
      {
        name: "description",
        content:
          "Request student institutional membership or register your school, college, or university on ReadySphere.",
      },
    ],
  }),
  component: InstitutionOnboardingPage,
});

function InstitutionOnboardingPage() {
  const { mode: searchMode } = Route.useSearch();
  const navigate = useNavigate();
  const { user, memberships, registerInstitution, refreshProfile, isConfigured, isPlatformAdmin } =
    useAuth();

  const [activeMode, setActiveMode] = useState<"register" | "join" | "platform">(
    searchMode === "join"
      ? "join"
      : searchMode === "platform" && isPlatformAdmin
        ? "platform"
        : "register",
  );

  // Student Join Institution state
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [directoryEntries, setDirectoryEntries] = useState<DirectoryInstitutionWithCampuses[]>([]);
  const [selectedJoinInstId, setSelectedJoinInstId] = useState<string>("");
  const [selectedJoinCampusId, setSelectedJoinCampusId] = useState<string>("");
  const [joinSubmitting, setJoinSubmitting] = useState(false);
  const [joinFeedback, setJoinFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (searchMode === "join") setActiveMode("join");
    else if (searchMode === "platform" && isPlatformAdmin) setActiveMode("platform");
  }, [searchMode, isPlatformAdmin]);

  useEffect(() => {
    if (activeMode !== "join") return;
    let cancelled = false;
    setDirectoryLoading(true);
    setDirectoryError(null);
    void listVerifiedInstitutionsDirectory().then((resp) => {
      if (cancelled) return;
      setDirectoryLoading(false);
      if (!resp.ok || !resp.data) {
        setDirectoryError(resp.error ?? "Unable to load verified institution directory.");
        return;
      }
      setDirectoryEntries(resp.data);
      const first = resp.data[0];
      if (first && !selectedJoinInstId) {
        setSelectedJoinInstId(first.institution.id);
        setSelectedJoinCampusId(first.campuses[0]?.id ?? "");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeMode, selectedJoinInstId]);

  const selectedDirectoryEntry = directoryEntries.find(
    (entry) => entry.institution.id === selectedJoinInstId,
  );

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinFeedback(null);
    if (!user) {
      setJoinFeedback({
        kind: "err",
        text: "Please sign in with your student account before requesting institution membership.",
      });
      return;
    }
    if (!selectedJoinInstId) {
      setJoinFeedback({ kind: "err", text: "Please select a verified institution to join." });
      return;
    }

    setJoinSubmitting(true);
    const resp = await requestStudentInstitutionMembership({
      userId: user.id,
      institutionId: selectedJoinInstId,
      campusId: selectedJoinCampusId || null,
    });
    setJoinSubmitting(false);

    if (!resp.ok) {
      const msg = resp.error ?? "Failed to submit membership request.";
      setJoinFeedback({ kind: "err", text: msg });
      toast.error(msg);
      return;
    }

    await refreshProfile();
    const okMsg =
      "Membership request submitted in Pending status. Your institution administrator must approve your request before building topologies unlock.";
    setJoinFeedback({ kind: "ok", text: okMsg });
    toast.success("Membership request submitted for administrator review.");
  };

  const [name, setName] = useState("");
  const [institutionType, setInstitutionType] = useState<InstitutionType>("college");
  const [country, setCountry] = useState("India");
  const [stateRegion, setStateRegion] = useState("Karnataka");
  const [city, setCity] = useState("Bengaluru");
  const [address, setAddress] = useState("");
  const [campusName, setCampusName] = useState("Central Campus");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [migrationUnavailable, setMigrationUnavailable] = useState(false);
  const [registeredId, setRegisteredId] = useState<string | null>(null);

  const pendingInstitutions = memberships.filter(
    (m) => m.role === "institution_admin" && m.institution?.verification_status === "pending",
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setMigrationUnavailable(false);

    if (!user) {
      setErrorMessage(
        "Authentication required: Please sign in with your faculty or administrative account before registering an educational institution.",
      );
      return;
    }

    if (!name.trim()) {
      setErrorMessage("Please enter the official name of the educational institution.");
      return;
    }
    if (!country.trim() || !stateRegion.trim() || !city.trim()) {
      setErrorMessage("Country, State/Region, and City are required to position your institution.");
      return;
    }
    if (!campusName.trim()) {
      setErrorMessage("Please specify the primary campus name.");
      return;
    }

    setSubmitting(true);
    const regParams: {
      name: string;
      type: InstitutionType;
      country: string;
      state: string;
      city: string;
      campusName: string;
      address?: string;
    } = {
      name: name.trim(),
      type: institutionType,
      country: country.trim(),
      state: stateRegion.trim(),
      city: city.trim(),
      campusName: campusName.trim(),
    };
    if (address.trim()) {
      regParams.address = address.trim();
    }
    const result = await registerInstitution(regParams);
    setSubmitting(false);

    if (!result.success) {
      const err = result.error || "Failed to register institution. Please try again.";
      const lowerErr = err.toLowerCase();
      if (
        lowerErr.includes("not installed") ||
        lowerErr.includes("has not been applied") ||
        lowerErr.includes("not configured")
      ) {
        setMigrationUnavailable(true);
      }
      setErrorMessage(err);
      toast.error(err);
      return;
    }

    setRegisteredId(result.institutionId ?? "registered-ok");
    toast.success("Educational institution successfully registered in Pending status!");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      {/* Top Header */}
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
              <Building2 className="size-3.5" />
              <span>Multi-Institution Registrar</span>
            </span>
            <Link
              to="/login"
              search={{ redirect: "/onboarding" }}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Sign In Portal
            </Link>
          </div>
        </div>
      </header>

      {/* Main Form Content */}
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12 flex-1">
        {/* Mode Switcher: Join Existing Institution (Student) | Register Institution (Admin) | Platform Review (Platform Admin only) */}
        <div
          className="mb-6 flex flex-wrap gap-2"
          data-testid="onboarding-mode-tabs"
        >
          <button
            type="button"
            onClick={() => setActiveMode("join")}
            data-testid="onboarding-tab-join"
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeMode === "join"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <GraduationCap className="size-3.5" />
            <span>Join Your Institution (Student Request)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode("register")}
            data-testid="onboarding-tab-register"
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              activeMode === "register"
                ? "bg-purple-700 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Building2 className="size-3.5" />
            <span>Register New Institution (Admin)</span>
          </button>

          {isPlatformAdmin && (
            <button
              type="button"
              onClick={() => setActiveMode("platform")}
              data-testid="onboarding-tab-platform"
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                activeMode === "platform"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
              }`}
            >
              <ShieldCheck className="size-3.5" />
              <span>Platform Approval Queue</span>
            </button>
          )}
        </div>

        {activeMode === "platform" && isPlatformAdmin ? (
          <PlatformInstitutionReviewPanel />
        ) : activeMode === "join" ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6" data-testid="student-join-institution-panel">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700 mb-3">
                <GraduationCap className="size-3.5" />
                <span>Student Institutional Membership Request</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Request Membership in Your College or University
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                Select your verified educational institution and campus below. Membership starts in{" "}
                <strong>Pending</strong> status and requires explicit approval from your institution
                administrator before private building configurations become accessible.
              </p>
            </div>

            {!user && (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                <span>
                  Please sign in or register a student account before submitting an institutional
                  membership request.
                </span>
                <Link
                  to="/login"
                  search={{ redirect: "/onboarding" }}
                  className="inline-flex shrink-0 items-center rounded-xl bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
                >
                  Sign In / Sign Up
                </Link>
              </div>
            )}

            {/* Existing User Membership Requests & Statuses */}
            {user && memberships.length > 0 && (
              <div
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5"
                data-testid="student-memberships-status-list"
              >
                <p className="text-xs font-bold text-slate-800">Your Current Institutional Memberships</p>
                <div className="space-y-2">
                  {memberships.map((m) => (
                    <div
                      key={m.id}
                      data-testid={`student-membership-item-${m.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {m.institution?.name ?? m.institution_id}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Role: <span className="capitalize font-semibold">{m.role}</span> · Campus:{" "}
                          {m.campus?.name ?? "Institution-Wide"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            m.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : m.status === "pending" || m.status === "invited"
                                ? "bg-amber-100 text-amber-900"
                                : m.status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {m.status === "active" ? (
                            <CheckCircle2 className="size-3" />
                          ) : m.status === "rejected" ? (
                            <XCircle className="size-3" />
                          ) : (
                            <Clock className="size-3" />
                          )}
                          {m.status}
                        </span>
                        {m.status === "active" && m.institution?.verification_status === "verified" && (
                          <Link
                            to="/student/simulations"
                            className="font-bold text-blue-600 hover:underline text-[11px]"
                          >
                            Launch Simulations →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {directoryError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                {directoryError}
              </div>
            )}

            {joinFeedback && (
              <div
                data-testid="student-join-feedback"
                className={`rounded-2xl border p-4 text-xs ${
                  joinFeedback.kind === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                    : "border-red-200 bg-red-50 text-red-900"
                }`}
              >
                {joinFeedback.text}
              </div>
            )}

            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">
                    Verified Educational Institution *
                  </label>
                  <select
                    value={selectedJoinInstId}
                    disabled={directoryLoading || directoryEntries.length === 0}
                    onChange={(e) => {
                      const instId = e.target.value;
                      setSelectedJoinInstId(instId);
                      const entry = directoryEntries.find((x) => x.institution.id === instId);
                      setSelectedJoinCampusId(entry?.campuses[0]?.id ?? "");
                    }}
                    data-testid="join-institution-select"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                  >
                    {directoryEntries.length === 0 ? (
                      <option value="">
                        {directoryLoading
                          ? "Loading verified institutions..."
                          : "No verified institutions available"}
                      </option>
                    ) : (
                      directoryEntries.map((entry) => (
                        <option key={entry.institution.id} value={entry.institution.id}>
                          {entry.institution.name} ({entry.institution.city},{" "}
                          {entry.institution.country})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">
                    Campus *
                  </label>
                  <select
                    value={selectedJoinCampusId}
                    disabled={!selectedDirectoryEntry || selectedDirectoryEntry.campuses.length === 0}
                    onChange={(e) => setSelectedJoinCampusId(e.target.value)}
                    data-testid="join-campus-select"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                  >
                    {!selectedDirectoryEntry || selectedDirectoryEntry.campuses.length === 0 ? (
                      <option value="">Default / Any Campus</option>
                    ) : (
                      selectedDirectoryEntry.campuses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-[11px] text-slate-600 leading-relaxed">
                <strong>Zero-Trust Enrollment Guard:</strong> Selecting an institution never grants
                automatic verified access. PostgreSQL RPC{" "}
                <code className="font-mono">request_institution_membership</code> creates a{" "}
                <strong>Pending</strong> student request awaiting administrator approval.
              </div>

              <button
                type="submit"
                disabled={joinSubmitting || !user || !selectedJoinInstId}
                data-testid="submit-join-request-btn"
                className="w-full rounded-xl bg-blue-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {joinSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Student Membership Request</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        ) : (
          <>
        {/* State-Aware Registration Mode Notice */}
        {!user ? (
          <div className="mb-8 rounded-2xl border border-amber-200/80 bg-amber-50/90 p-4 text-xs text-amber-900 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-amber-950">
              <Clock className="size-4 text-amber-700 shrink-0" />
              <span>Guest Demonstration Mode · Sign In Required</span>
            </div>
            <p className="mt-1 text-[11px] text-amber-900/90 leading-relaxed">
              You are viewing institutional onboarding in guest demonstration mode; submission is
              disabled and no database records are modified. Persistent registration requires
              signing in and invoking the authenticated{" "}
              <code className="font-mono">register_institution</code> RPC on a database with the
              multi-institution migration applied.
            </p>
          </div>
        ) : !isConfigured || migrationUnavailable ? (
          <div className="mb-8 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-xs text-red-900 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-red-950">
              <AlertCircle className="size-4 text-red-700 shrink-0" />
              <span>Persistent Registration Unavailable · Migration or Database Required</span>
            </div>
            <p className="mt-1 text-[11px] text-red-900/90 leading-relaxed">
              Persistent institution registration requires configured Supabase credentials and the
              multi-institution database migration (
              <code className="font-mono">20261102000001_multi_institution_architecture.sql</code>)
              providing the authenticated <code className="font-mono">register_institution</code>{" "}
              RPC. Registrations never fall back to legacy single-tenant tables.
            </p>
          </div>
        ) : (
          <div className="mb-8 rounded-2xl border border-emerald-200/80 bg-emerald-50/90 p-4 text-xs text-emerald-950 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-emerald-950">
              <ShieldCheck className="size-4 text-emerald-700 shrink-0" />
              <span>Authenticated Registration Active · Multi-Institution RPC</span>
            </div>
            <p className="mt-1 text-[11px] text-emerald-900/90 leading-relaxed">
              Signed in as <strong>{user.email || "authenticated user"}</strong>. Submitting invokes
              the authenticated <code className="font-mono">register_institution</code> database RPC
              (requires the multi-institution migration) to persist your new institution in{" "}
              <strong>Pending</strong> compliance status without modifying legacy single-tenant
              records.
            </p>
          </div>
        )}

        {user && pendingInstitutions.length > 0 && !registeredId && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 shadow-2xs">
            <div className="flex items-center gap-2 font-bold">
              <Clock className="size-4 text-amber-700 shrink-0" />
              <span>Existing Pending Institution Registration</span>
            </div>
            <p className="mt-1 text-[11px] text-amber-900 leading-relaxed">
              Pending compliance review for{" "}
              <strong>
                {pendingInstitutions.map((m) => m.institution?.name || m.institution_id).join(", ")}
              </strong>
              . Active institution administration privileges remain disabled until a platform
              compliance administrator verifies accreditation.
            </p>
          </div>
        )}

        {registeredId ? (
          /* Registration Completed Screen */
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm text-center space-y-6 animate-in fade-in">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
              <CheckCircle2 className="size-8" />
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 mb-2">
                <Clock className="size-3.5" />
                <span>VERIFICATION STATUS: PENDING COMPLIANCE REVIEW</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                {name} Registered Successfully
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                Your educational institution has been recorded in the ReadySphere directory. In
                accordance with zero-trust safety policy, new institutions start in{" "}
                <strong className="text-amber-900 font-bold">Pending status</strong>. Platform
                compliance administrators verify accreditation before public student enrollment is
                activated. Institution administrators cannot self-verify.
              </p>
            </div>

            {/* Institutional Hierarchy Summary Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 sm:p-6 text-left max-w-xl mx-auto space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="font-bold text-slate-700">Geographic Hierarchy</span>
                <span className="font-mono text-slate-500">World → Campus</span>
              </div>
              <p className="text-slate-600 font-medium">
                <strong className="text-slate-900">Path:</strong> Global → {country} → {stateRegion}{" "}
                → {city} → {name} → {campusName}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-500">
                <div>
                  <span className="block font-semibold text-slate-700">Institution Type:</span>
                  <span className="capitalize">{institutionType}</span>
                </div>
                <div>
                  <span className="block font-semibold text-slate-700">Assigned Role:</span>
                  <span>Institution Administrator</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
              <button
                type="button"
                onClick={() => navigate({ to: "/admin" })}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-700 px-6 py-3 text-xs font-bold text-white shadow-xs hover:bg-purple-800 transition-colors cursor-pointer"
              >
                <span>View Pending Verification Status</span>
                <ArrowRight className="size-4" />
              </button>
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Return to Home
              </Link>
            </div>
          </div>
        ) : (
          /* Registration Form */
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-purple-200 bg-purple-50 px-3.5 py-1 text-xs font-semibold text-purple-700 mb-3">
                <School className="size-3.5" />
                <span>Educational Organization Onboarding</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Register Your School, College, or University
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                ReadySphere supports educational institutions worldwide. Complete this registration
                to establish your institution’s disaster preparedness console, provision campuses,
                and configure virtual emergency drills.
              </p>
            </div>

            {!user && (
              <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 shadow-2xs">
                <div className="flex items-center gap-2.5 font-medium">
                  <AlertCircle className="size-4 shrink-0 text-amber-600" />
                  <span>
                    You are in guest demonstration mode. Please sign in with an authenticated
                    account before registering a persistent institution.
                  </span>
                </div>
                <Link
                  to="/login"
                  search={{ redirect: "/onboarding" }}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800 transition-colors"
                >
                  Sign In
                </Link>
              </div>
            )}

            {errorMessage && (
              <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                <AlertCircle className="size-4 shrink-0 text-red-600 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Section 1: Institutional Identity */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono mb-3 flex items-center gap-2">
                  <Building2 className="size-3.5 text-purple-600" />
                  <span>1. Institutional Identity</span>
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Institution Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. St. Jude Polytechnic / Delhi Institute of Technology"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Institution Type *
                    </label>
                    <select
                      value={institutionType}
                      onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                    >
                      <option value="school">School (K-12 / Secondary)</option>
                      <option value="college">College / Junior College</option>
                      <option value="university">University</option>
                      <option value="polytechnic">Polytechnic / Technical Institute</option>
                      <option value="vocational">Vocational Institute</option>
                      <option value="other_educational">Other Educational Institution</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Primary Campus Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={campusName}
                      onChange={(e) => setCampusName(e.target.value)}
                      placeholder="e.g. Central Campus / North Campus"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Geographic Hierarchy */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono mb-3 flex items-center gap-2">
                  <Globe2 className="size-3.5 text-blue-600" />
                  <span>2. Geographic Hierarchy (World → City)</span>
                </h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Country *
                    </label>
                    <input
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. India"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      State / Region *
                    </label>
                    <input
                      type="text"
                      required
                      value={stateRegion}
                      onChange={(e) => setStateRegion(e.target.value)}
                      placeholder="e.g. Karnataka / Maharashtra"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Bengaluru / New Delhi"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      Physical Street Address
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Chandapura - Anekal Main Road"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Security & Verification Rule Notice */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs text-slate-600 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <ShieldCheck className="size-4 text-purple-600" />
                  <span>Security & Verification Invariant</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Upon submission, your institution begins in{" "}
                  <strong className="text-slate-900">Pending</strong> verification status.
                  ReadySphere database triggers strictly prevent institution administrators from
                  self-verifying. Platform compliance approval is required before live multi-tenant
                  student registrations are authorized.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || !user}
                className="w-full rounded-xl bg-purple-700 py-3.5 text-xs font-bold text-white shadow-xs hover:bg-purple-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Registering Educational Institution…</span>
                  </>
                ) : (
                  <>
                    <span>Submit Institutional Registration</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">
          ReadySphere · Multi-Institution Disaster Preparedness & Education System
        </p>
        <p className="mt-1 text-[11px]">Target Final Academic Evaluation · November 6, 2026</p>
      </footer>
    </div>
  );
}
