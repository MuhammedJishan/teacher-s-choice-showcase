import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Building2,
  MapPin,
  Users,
  ShieldCheck,
  Clock,
  Plus,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  Activity,
  ArrowRight,
  School,
  Lock,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { StatCard, Panel } from "@/components/ui-kit";
import { toast } from "sonner";
import { AdminBuildingConfigurator } from "@/components/admin/AdminBuildingConfigurator";
import { PlatformInstitutionReviewPanel } from "@/components/admin/PlatformInstitutionReviewPanel";
import {
  canAdministerTenantInstitution,
  createCampusForTenant,
  isAssignableTenantId,
  listCampusesForTenant,
  type TenantAuthContext,
} from "@/lib/egress/building-repository";
import {
  inviteInstitutionMemberByEmail,
  listInstitutionMembersForAdmin,
  reviewInstitutionMembership,
  type InstitutionalMemberRecord,
} from "@/lib/egress/membership-repository";
import type { Campus } from "@/lib/supabase";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Institution Dashboard · ReadySphere Admin" },
      {
        name: "description",
        content:
          "Campus safety governance, faculty assignments, and institutional disaster analytics.",
      },
    ],
  }),
  component: AdminDashboard,
});

interface LocalCampus {
  id: string;
  name: string;
  address: string;
  isPrimary: boolean;
}

export function AdminDashboard() {
  const { user, activeInstitution, activeCampus, memberships, isPlatformAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState<
    "campuses" | "members" | "infrastructure" | "summaries" | "platform"
  >("campuses");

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

  const [dbCampuses, setDbCampuses] = useState<Campus[]>([]);
  const [campusesList, setCampusesList] = useState<LocalCampus[]>(() =>
    activeCampus?.id && isAssignableTenantId(activeInstitution?.id)
      ? [
          {
            id: activeCampus.id,
            name: activeCampus.name,
            address:
              activeCampus.address || `${activeInstitution.city}, ${activeInstitution.state_region}`,
            isPrimary: true,
          },
        ]
      : [],
  );

  useEffect(() => {
    let cancelled = false;
    if (!user || !isAssignableTenantId(activeInstitution?.id)) {
      setDbCampuses([]);
      setCampusesList([]);
      return;
    }
    void listCampusesForTenant(tenantAuthCtx).then((resp) => {
      if (cancelled || !resp.ok || !resp.data) return;
      setDbCampuses(resp.data);
      setCampusesList(
        resp.data.map((c, idx) => ({
          id: c.id,
          name: c.name,
          address: c.address || `${activeInstitution.city}, ${activeInstitution.state_region}`,
          isPrimary: c.id === activeCampus?.id || idx === 0,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [user, activeInstitution, activeCampus?.id, tenantAuthCtx]);

  const [newCampusName, setNewCampusName] = useState("");
  const [newCampusAddress, setNewCampusAddress] = useState("");

  // Supabase-backed institutional membership roster & review state
  const [membersRoster, setMembersRoster] = useState<InstitutionalMemberRecord[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [membersStatusMsg, setMembersStatusMsg] = useState<string | null>(null);
  const [actingMembershipId, setActingMembershipId] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"teacher" | "student">("student");
  const [inviteCampusId, setInviteCampusId] = useState<string>("");

  const loadMembersRoster = useCallback(async () => {
    if (!user || !isAssignableTenantId(activeInstitution?.id)) {
      setMembersRoster([]);
      setMembersError(null);
      return;
    }
    setMembersLoading(true);
    setMembersError(null);
    const resp = await listInstitutionMembersForAdmin(tenantAuthCtx, activeInstitution.id);
    setMembersLoading(false);
    if (!resp.ok || !resp.data) {
      setMembersError(resp.error ?? "Unable to fetch institutional membership roster.");
      return;
    }
    setMembersRoster(resp.data);
  }, [user, activeInstitution?.id, tenantAuthCtx]);

  useEffect(() => {
    void loadMembersRoster();
  }, [loadMembersRoster]);

  useEffect(() => {
    if (!inviteCampusId && campusesList.length > 0 && campusesList[0]?.id) {
      setInviteCampusId(campusesList[0].id);
    }
  }, [campusesList, inviteCampusId]);

  // Handle adding a new campus (persists via PostgreSQL repository when verified tenant admin)
  const handleAddCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampusName.trim()) {
      toast.error("Please enter a campus name.");
      return;
    }

    if (!user || !isAssignableTenantId(activeInstitution.id)) {
      toast.error("Sign in as an authorized institution administrator to register campuses.");
      return;
    }

    const adminPerm = canAdministerTenantInstitution(tenantAuthCtx, activeInstitution.id);
    if (!adminPerm.allowed) {
      toast.error(adminPerm.reason ?? "Administrative write denied.");
      return;
    }

    const dbResult = await createCampusForTenant(tenantAuthCtx, {
      name: newCampusName.trim(),
      address:
        newCampusAddress.trim() || `${activeInstitution.city}, ${activeInstitution.state_region}`,
    });
    if (dbResult.ok && dbResult.data) {
      const savedCampus = dbResult.data;
      setDbCampuses((prev) => [...prev, savedCampus]);
      setCampusesList((prev) => [
        ...prev,
        {
          id: savedCampus.id,
          name: savedCampus.name,
          address:
            savedCampus.address || `${activeInstitution.city}, ${activeInstitution.state_region}`,
          isPrimary: false,
        },
      ]);
      setNewCampusName("");
      setNewCampusAddress("");
      toast.success(`Campus "${savedCampus.name}" saved to Supabase database.`);
      return;
    }
    toast.error(dbResult.error ?? "Failed to create campus in database.");
  };

  // Provision existing registered ReadySphere user into this institution via Supabase RPC
  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMembersError(null);
    setMembersStatusMsg(null);
    if (!user || !isAssignableTenantId(activeInstitution.id)) {
      setMembersError("Authenticated institution administrator session required.");
      return;
    }
    if (!inviteEmail.trim() || !inviteEmail.includes("@")) {
      setMembersError("Please enter a valid institutional email address.");
      return;
    }

    setActingMembershipId("invite-form");
    const resp = await inviteInstitutionMemberByEmail(tenantAuthCtx, {
      institutionId: activeInstitution.id,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      campusId: inviteCampusId || null,
    });
    setActingMembershipId(null);

    if (!resp.ok) {
      const msg = resp.error ?? "Unable to provision member.";
      setMembersError(msg);
      toast.error(msg);
      return;
    }

    const okMsg = `Provisioned ${inviteEmail.trim().toLowerCase()} as ${inviteRole} in ${activeInstitution.name}.`;
    setInviteEmail("");
    setMembersStatusMsg(okMsg);
    toast.success(okMsg);
    await loadMembersRoster();
  };

  const handleMembershipAction = async (
    member: InstitutionalMemberRecord,
    nextStatus: "active" | "rejected" | "suspended",
  ) => {
    setMembersError(null);
    setMembersStatusMsg(null);
    if (member.userId === user?.id && member.role === "institution_admin" && nextStatus !== "active") {
      const msg = "Primary institution administrator cannot suspend or reject themselves.";
      setMembersError(msg);
      toast.error(msg);
      return;
    }

    setActingMembershipId(member.membershipId);
    const resp = await reviewInstitutionMembership(tenantAuthCtx, {
      membershipId: member.membershipId,
      institutionId: activeInstitution.id,
      nextStatus,
      campusId: member.campusId ?? (inviteCampusId || null),
    });
    setActingMembershipId(null);

    if (!resp.ok) {
      const msg = resp.error ?? "Unable to update membership in Supabase.";
      setMembersError(msg);
      toast.error(msg);
      return;
    }

    const actionVerb =
      nextStatus === "active"
        ? member.status === "suspended"
          ? "Reactivated"
          : "Approved"
        : nextStatus === "rejected"
          ? "Rejected"
          : "Suspended";
    const okMsg = `${actionVerb} ${member.fullName} (${member.role}) — refreshed from Supabase.`;
    setMembersStatusMsg(okMsg);
    toast.success(okMsg);
    await loadMembersRoster();
  };

  const isVerified = activeInstitution.verification_status === "verified";
  const isPending = activeInstitution.verification_status === "pending";

  const totalMembers = membersRoster.length;
  const pendingCount = membersRoster.filter(
    (m) => m.status === "pending" || m.status === "invited",
  ).length;
  const facultyCount = membersRoster.filter(
    (m) => m.role === "teacher" && m.status === "active",
  ).length;
  const studentCount = membersRoster.filter(
    (m) => m.role === "student" && m.status === "active",
  ).length;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* Institution Identity & Status Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 p-6 sm:p-8 text-white shadow-sm">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] opacity-10" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-xs text-purple-200">
              <School className="size-3.5" />
              <span className="uppercase tracking-wider">
                {activeInstitution.institution_type} · INSTITUTION CONSOLE
              </span>
            </div>

            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
              {activeInstitution.name}
            </h1>

            <p className="mt-1 text-xs sm:text-sm text-purple-200 flex items-center gap-2">
              <MapPin className="size-3.5 text-purple-300" />
              <span>
                {activeInstitution.city}, {activeInstitution.state_region},{" "}
                {activeInstitution.country}
              </span>
              <span className="text-purple-400">·</span>
              <span>Primary Campus: {activeCampus.name}</span>
            </p>
          </div>

          {/* Verification Status Badge */}
          <div className="flex flex-col items-start md:items-end gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-extrabold shadow-sm ${
                isVerified
                  ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                  : isPending
                    ? "bg-amber-500/20 border-amber-400 text-amber-200"
                    : "bg-red-500/20 border-red-400 text-red-200"
              }`}
            >
              {isVerified ? (
                <>
                  <CheckCircle2 className="size-4 text-emerald-300" />
                  <span>VERIFIED EDUCATIONAL INSTITUTION</span>
                </>
              ) : isPending ? (
                <>
                  <Clock className="size-4 text-amber-300 animate-pulse" />
                  <span>PENDING COMPLIANCE VERIFICATION</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="size-4 text-red-300" />
                  <span>VERIFICATION REJECTED</span>
                </>
              )}
            </div>

            <p className="text-[10px] text-purple-300/80 max-w-xs text-left md:text-right">
              {isVerified
                ? "Academic accreditation verified. Live student cohorts and emergency dispatch authorized."
                : "Institution administrators cannot self-verify. Awaiting platform compliance authorization."}
            </p>
          </div>
        </div>
      </section>

      {/* Metric Counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <StatCard
          label="Total Campuses"
          value={String(campusesList.length)}
          hint="Primary & Satellite sites"
          icon={MapPin}
          tone="indigo"
        />
        <StatCard
          label="Authorized Faculty"
          value={String(facultyCount)}
          hint="Assigned controllers"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Enrolled Students"
          value={String(studentCount)}
          hint="Preparedness learners"
          icon={School}
          tone="emerald"
        />
        <StatCard
          label="Audit Status"
          value={isVerified ? "Nominal" : "Awaiting Review"}
          hint="PostgreSQL RLS Enforced"
          icon={ShieldCheck}
          tone={isVerified ? "emerald" : "amber"}
        />
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("campuses")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "campuses"
              ? "bg-purple-700 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <MapPin className="size-3.5" />
          <span>Campuses ({campusesList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("members")}
          data-testid="admin-tab-members"
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "members"
              ? "bg-purple-700 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <Users className="size-3.5" />
          <span>
            Institutional Members ({totalMembers})
            {pendingCount > 0 ? ` · ${pendingCount} Pending` : ""}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("infrastructure")}
          data-testid="admin-tab-infrastructure"
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "infrastructure"
              ? "bg-purple-700 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <Building2 className="size-3.5" />
          <span>Campus Infrastructure</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("summaries")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "summaries"
              ? "bg-purple-700 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <Activity className="size-3.5" />
          <span>Institution Summaries</span>
        </button>

        {isPlatformAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab("platform")}
            data-testid="admin-tab-platform"
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              activeTab === "platform"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-300"
            }`}
          >
            <ShieldCheck className="size-3.5" />
            <span>Platform Verification</span>
          </button>
        )}
      </div>

      {/* TAB 1: Campuses Management */}
      {activeTab === "campuses" && (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Panel title="Registered Campuses">
            <p className="text-xs text-slate-500 mb-3">
              Campus sites attached to this educational institution
            </p>
            <div className="divide-y divide-slate-100">
              {campusesList.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">
                  No campuses loaded for {activeInstitution.name} yet. Use the form to register
                  your institution&apos;s first campus.
                </p>
              ) : (
                campusesList.map((campus) => (
                  <div key={campus.id} className="py-3.5 flex items-center justify-between">
                    <div className="flex items-start gap-3">
                      <div className="grid size-10 place-items-center rounded-xl bg-purple-50 text-purple-700 border border-purple-200/80 mt-0.5">
                        <MapPin className="size-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
                            {campus.name}
                          </h4>
                          {campus.isPrimary && (
                            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                              Primary Campus
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{campus.address}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/60 font-semibold">
                      Active
                    </span>
                  </div>
                ))
              )}
            </div>
          </Panel>

          {/* Add Campus Form */}
          <Panel title="Register New Campus">
            <p className="text-xs text-slate-500 mb-3">
              Add a satellite campus or academic facility
            </p>
            <form onSubmit={handleAddCampus} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">
                  Campus Name *
                </label>
                <input
                  type="text"
                  required
                  value={newCampusName}
                  onChange={(e) => setNewCampusName(e.target.value)}
                  placeholder="e.g. South Campus / Science Block"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">
                  Street Address
                </label>
                <input
                  type="text"
                  value={newCampusAddress}
                  onChange={(e) => setNewCampusAddress(e.target.value)}
                  placeholder="e.g. Sector 4, Knowledge Park"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                />
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-500 leading-relaxed">
                Campus records are bound to <strong>{activeInstitution.name}</strong>.
                Cross-institution association is strictly rejected by PostgreSQL triggers.
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-purple-700 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-purple-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Register Campus</span>
              </button>
            </form>
          </Panel>
        </div>
      )}

      {/* TAB 2: Supabase-Backed Institutional Memberships & Pending Approvals */}
      {activeTab === "members" && (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]" data-testid="admin-members-panel">
          <Panel
            title="Institutional Membership Roster"
            action={
              <button
                type="button"
                onClick={() => void loadMembersRoster()}
                disabled={membersLoading}
                data-testid="admin-refresh-members-btn"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`size-3 ${membersLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            }
          >
            <p className="text-xs text-slate-500 mb-3">
              Live Supabase <code className="font-mono">institution_memberships</code> for{" "}
              <strong>{activeInstitution.name}</strong> (pending requests, students, faculty, and
              administrators)
            </p>

            {membersError && (
              <div
                className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900"
                data-testid="admin-members-error"
              >
                {membersError}
              </div>
            )}

            {membersStatusMsg && (
              <div
                className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
                data-testid="admin-members-success"
              >
                {membersStatusMsg}
              </div>
            )}

            {membersLoading ? (
              <div
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600"
                data-testid="admin-members-loading"
              >
                <Loader2 className="size-4 animate-spin" />
                <span>Loading institutional memberships from Supabase...</span>
              </div>
            ) : membersRoster.length === 0 ? (
              <div
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500"
                data-testid="admin-members-empty"
              >
                No membership records or pending requests found for {activeInstitution.name}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-mono text-[10px] uppercase">
                      <th className="pb-2">Member & Campus</th>
                      <th className="pb-2">Role</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {membersRoster.map((member) => {
                      const isActing = actingMembershipId === member.membershipId;
                      return (
                        <tr
                          key={member.membershipId}
                          data-testid={`member-row-${member.membershipId}`}
                          className="py-2.5"
                        >
                          <td className="py-3 pr-2">
                            <p className="font-bold text-slate-900">{member.fullName}</p>
                            {member.email && (
                              <p className="text-[11px] text-slate-500 font-mono">{member.email}</p>
                            )}
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {member.campusName || "Institution-Wide"}
                            </p>
                          </td>
                          <td className="py-3 pr-2">
                            <span
                              className={`capitalize font-semibold px-2 py-0.5 rounded text-[10px] ${
                                member.role === "institution_admin"
                                  ? "bg-purple-100 text-purple-800"
                                  : member.role === "teacher"
                                    ? "bg-indigo-100 text-indigo-800"
                                    : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              {member.role.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3 pr-2">
                            <span
                              data-testid={`member-status-${member.membershipId}`}
                              className={`capitalize font-semibold px-2 py-0.5 rounded text-[10px] ${
                                member.status === "active"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : member.status === "pending" || member.status === "invited"
                                    ? "bg-amber-100 text-amber-900"
                                    : member.status === "rejected"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {member.status}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {member.role !== "institution_admin" && (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {(member.status === "pending" ||
                                  member.status === "invited" ||
                                  member.status === "rejected") && (
                                  <button
                                    type="button"
                                    disabled={isActing}
                                    data-testid={`approve-member-${member.membershipId}`}
                                    onClick={() => void handleMembershipAction(member, "active")}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="size-3" />
                                    <span>Approve</span>
                                  </button>
                                )}
                                {(member.status === "pending" || member.status === "invited") && (
                                  <button
                                    type="button"
                                    disabled={isActing}
                                    data-testid={`reject-member-${member.membershipId}`}
                                    onClick={() => void handleMembershipAction(member, "rejected")}
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-bold text-red-800 hover:bg-red-100 disabled:opacity-50"
                                  >
                                    <XCircle className="size-3" />
                                    <span>Reject</span>
                                  </button>
                                )}
                                {member.status === "active" && (
                                  <button
                                    type="button"
                                    disabled={isActing}
                                    data-testid={`suspend-member-${member.membershipId}`}
                                    onClick={() => void handleMembershipAction(member, "suspended")}
                                    className="text-[11px] font-semibold text-amber-800 hover:text-amber-950 underline cursor-pointer disabled:opacity-50"
                                  >
                                    Suspend
                                  </button>
                                )}
                                {member.status === "suspended" && (
                                  <button
                                    type="button"
                                    disabled={isActing}
                                    data-testid={`reactivate-member-${member.membershipId}`}
                                    onClick={() => void handleMembershipAction(member, "active")}
                                    className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-950 underline cursor-pointer disabled:opacity-50"
                                  >
                                    Reactivate
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {/* Provision Existing Registered Account by Email */}
          <Panel title="Provision Registered User">
            <p className="text-xs text-slate-500 mb-3">
              Assign an existing signed-up ReadySphere user to {activeInstitution.name}
            </p>
            <form onSubmit={handleInviteMember} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">
                  Registered User Email *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g. student@university.edu"
                  data-testid="admin-invite-email-input"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">
                  Role Assignment *
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "teacher" | "student")}
                  data-testid="admin-invite-role-select"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                >
                  <option value="student">Student (Drill Learner)</option>
                  <option value="teacher">Faculty (Scenario & Drill Controller)</option>
                </select>
              </div>

              {campusesList.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">
                    Campus Scope
                  </label>
                  <select
                    value={inviteCampusId}
                    onChange={(e) => setInviteCampusId(e.target.value)}
                    data-testid="admin-invite-campus-select"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                  >
                    {campusesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-3 text-[11px] text-indigo-900 leading-relaxed">
                Membership writes are verified by PostgreSQL RLS and{" "}
                <code className="font-mono">invite_institution_member</code>. Cross-institution
                assignments are strictly rejected.
              </div>

              <button
                type="submit"
                disabled={actingMembershipId === "invite-form"}
                data-testid="admin-invite-submit-btn"
                className="w-full rounded-xl bg-purple-700 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-purple-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="size-3.5" />
                <span>Assign to Institution</span>
              </button>
            </form>
          </Panel>
        </div>
      )}

      {/* TAB 3: Campus Infrastructure */}
      {activeTab === "infrastructure" && (
        <Panel title="Campus Building Infrastructure & Interactive Egress Floor Plans">
          <div className="space-y-6">
            <AdminBuildingConfigurator initialCampuses={dbCampuses} />

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-4 py-2 text-xs font-bold text-purple-800 hover:bg-purple-100 transition-colors"
              >
                <Plus className="size-3.5" />
                <span>Register Additional Institution</span>
              </Link>
              <Link
                to="/teacher"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors"
              >
                <span>Launch Interactive Floor Plan & IoT Telemetry in Faculty Console</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </Panel>
      )}

      {/* TAB 4: Institution Summaries */}
      {activeTab === "summaries" && (
        <div className="grid gap-6 sm:grid-cols-2">
          <Panel title="Institution Preparedness Index">
            <p className="text-xs text-slate-500 mb-4">
              Illustrative preparedness benchmark breakdown for {activeInstitution.name}
            </p>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Fire Safety Certification</span>
                <span className="font-bold text-xs text-slate-900">84% Target</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-orange-500 rounded-full" style={{ width: "84%" }} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Earthquake Tabletop Drills</span>
                <span className="font-bold text-xs text-slate-900">72% Target</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: "72%" }} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Flood Evacuation Routes</span>
                <span className="font-bold text-xs text-slate-900">65% Target</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: "65%" }} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Cyclone Resilience Protocols</span>
                <span className="font-bold text-xs text-slate-900">78% Target</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-teal-500 rounded-full" style={{ width: "78%" }} />
              </div>
            </div>
          </Panel>

          <Panel title="Campus Membership & Compliance Summary">
            <p className="text-xs text-slate-500 mb-4">
              Current membership snapshot from Supabase for {activeInstitution.name}
            </p>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Pending Join Requests</span>
                <span className="font-mono font-bold text-amber-800">{pendingCount}</span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Verified Active Students</span>
                <span className="font-mono font-bold text-emerald-700">{studentCount}</span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Authorized Faculty</span>
                <span className="font-mono font-bold text-indigo-700">{facultyCount}</span>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Configured Campuses</span>
                <span className="font-mono font-bold text-slate-900">{campusesList.length}</span>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* TAB 5: Global Platform Administrator Approval Workflow (Strictly Hidden from Non-Platform Admins) */}
      {activeTab === "platform" && isPlatformAdmin && <PlatformInstitutionReviewPanel />}
    </div>
  );
}
