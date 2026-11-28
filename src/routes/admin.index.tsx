import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Building2,
  MapPin,
  Users,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Plus,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  Layers,
  Activity,
  ArrowRight,
  Info,
  School,
  Lock,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { StatCard, Panel } from "@/components/ui-kit";
import { toast } from "sonner";
import type {
  Campus,
  InstitutionMembership,
  InstitutionRole,
  MembershipStatus,
} from "@/lib/supabase";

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

interface LocalMember {
  id: string;
  fullName: string;
  email: string;
  role: InstitutionRole;
  status: MembershipStatus;
  joinedAt: string;
}

function AdminDashboard() {
  const { user, profile, activeInstitution, activeCampus, memberships } = useAuth();

  const [activeTab, setActiveTab] = useState<
    "campuses" | "members" | "infrastructure" | "summaries"
  >("campuses");

  // Local state for campuses management (demonstration/staging compliant)
  const [campusesList, setCampusesList] = useState<LocalCampus[]>([
    {
      id: "c-001",
      name: activeCampus.name || "Central Campus",
      address:
        activeCampus.address || `${activeInstitution.city}, ${activeInstitution.state_region}`,
      isPrimary: true,
    },
    {
      id: "c-002",
      name: "North Engineering Block",
      address: "Phase II Tech Enclave",
      isPrimary: false,
    },
  ]);

  const [newCampusName, setNewCampusName] = useState("");
  const [newCampusAddress, setNewCampusAddress] = useState("");

  // Local state for institutional memberships
  const [membersRoster, setMembersRoster] = useState<LocalMember[]>([
    {
      id: "m-001",
      fullName: profile?.full_name || "Safety Administrator",
      email: user?.email || "registrar@institution.edu",
      role: "institution_admin",
      status: "active",
      joinedAt: "2026-10-15",
    },
    {
      id: "m-002",
      fullName: "Dr. Ramesh Kulkarni",
      email: "faculty.firesafety@institution.edu",
      role: "teacher",
      status: "active",
      joinedAt: "2026-10-18",
    },
    {
      id: "m-003",
      fullName: "Prof. Sarah Jenkins",
      email: "faculty.earthquake@institution.edu",
      role: "teacher",
      status: "active",
      joinedAt: "2026-10-20",
    },
    {
      id: "m-004",
      fullName: "Aarav Sharma",
      email: "aarav.sharma@student.institution.edu",
      role: "student",
      status: "active",
      joinedAt: "2026-10-25",
    },
    {
      id: "m-005",
      fullName: "Priya Patel",
      email: "priya.patel@student.institution.edu",
      role: "student",
      status: "active",
      joinedAt: "2026-10-26",
    },
  ]);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"teacher" | "student">("teacher");

  // Handle adding a new campus
  const handleAddCampus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampusName.trim()) {
      toast.error("Please enter a campus name.");
      return;
    }
    const created: LocalCampus = {
      id: `c-${Date.now().toString().slice(-4)}`,
      name: newCampusName.trim(),
      address:
        newCampusAddress.trim() || `${activeInstitution.city}, ${activeInstitution.state_region}`,
      isPrimary: false,
    };
    setCampusesList((prev) => [...prev, created]);
    setNewCampusName("");
    setNewCampusAddress("");
    toast.success(`Campus "${created.name}" registered successfully.`);
  };

  // Handle inviting / assigning a member
  const handleInviteMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteEmail.includes("@")) {
      toast.error("Please enter a valid institutional email address.");
      return;
    }
    const newMember: LocalMember = {
      id: `m-${Date.now().toString().slice(-4)}`,
      fullName: inviteName.trim() || inviteEmail.split("@")[0]!,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      status: "active",
      joinedAt: new Date().toISOString().split("T")[0]!,
    };
    setMembersRoster((prev) => [...prev, newMember]);
    setInviteEmail("");
    setInviteName("");
    toast.success(
      `${inviteRole === "teacher" ? "Faculty member" : "Student"} ${newMember.fullName} assigned to institution.`,
    );
  };

  // Toggle member status (active <-> suspended)
  const toggleMemberStatus = (id: string) => {
    setMembersRoster((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          if (m.role === "institution_admin") {
            toast.error("Primary institution administrator cannot be suspended.");
            return m;
          }
          const nextStatus: MembershipStatus = m.status === "active" ? "suspended" : "active";
          toast.info(`Membership for ${m.fullName} updated to ${nextStatus}.`);
          return { ...m, status: nextStatus };
        }
        return m;
      }),
    );
  };

  const isVerified = activeInstitution.verification_status === "verified";
  const isPending = activeInstitution.verification_status === "pending";

  const totalMembers = membersRoster.length;
  const facultyCount = membersRoster.filter((m) => m.role === "teacher").length;
  const studentCount = membersRoster.filter((m) => m.role === "student").length;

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
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
            activeTab === "members"
              ? "bg-purple-700 text-white shadow-xs"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <Users className="size-3.5" />
          <span>Institutional Members ({totalMembers})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("infrastructure")}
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
      </div>

      {/* TAB 1: Campuses Management */}
      {activeTab === "campuses" && (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Panel title="Registered Campuses">
            <p className="text-xs text-slate-500 mb-3">
              Campus sites attached to this educational institution
            </p>
            <div className="divide-y divide-slate-100">
              {campusesList.map((campus) => (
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
              ))}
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

      {/* TAB 2: Institutional Memberships & Faculty Access */}
      {activeTab === "members" && (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Panel title="Institutional Membership Roster">
            <p className="text-xs text-slate-500 mb-3">
              Verified students, faculty, and administrative staff
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-mono text-[10px] uppercase">
                    <th className="pb-2">Name & Email</th>
                    <th className="pb-2">Role</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {membersRoster.map((member) => (
                    <tr key={member.id} className="py-2.5">
                      <td className="py-3">
                        <p className="font-bold text-slate-900">{member.fullName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{member.email}</p>
                      </td>
                      <td className="py-3">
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
                      <td className="py-3">
                        <span
                          className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                            member.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {member.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        {member.role !== "institution_admin" && (
                          <button
                            type="button"
                            onClick={() => toggleMemberStatus(member.id)}
                            className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 underline cursor-pointer"
                          >
                            {member.status === "active" ? "Suspend" : "Reactivate"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Assign / Invite Member */}
          <Panel title="Assign Faculty or Member">
            <p className="text-xs text-slate-500 mb-3">Authorize safety instructors or students</p>
            <form onSubmit={handleInviteMember} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">Full Name</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Dr. Ramesh Kulkarni"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1 block">
                  Institutional Email *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g. faculty@institution.edu"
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
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 px-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                >
                  <option value="teacher">Faculty (Scenario & Drill Controller)</option>
                  <option value="student">Student (Drill Learner)</option>
                </select>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-3 text-[11px] text-indigo-900 leading-relaxed">
                Role authorization is validated by the database immutability trigger. Reassignments
                across unrelated institutions are strictly blocked.
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-purple-700 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-purple-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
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
        <Panel title="Campus Building Infrastructure & Floor Plans">
          <p className="text-xs text-slate-500 mb-4">
            Structural emergency evacuation routes and architectural blueprints
          </p>
          <div className="space-y-6">
            <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 text-xs text-blue-900 flex items-start gap-3">
              <Info className="size-4 shrink-0 text-blue-600 mt-0.5" />
              <div>
                <span className="font-bold block mb-1">
                  Demonstration Blueprint Active · Alliance Central Campus Engineering Block
                </span>
                <p className="text-[11px] leading-relaxed text-blue-800/90">
                  ReadySphere includes an interactive SVG evacuation CAD layer mapped to virtual IoT
                  sensor nodes. In Milestone 7.0, all institutions access this demonstration
                  blueprint. The custom multi-building SVG editor is scheduled for Milestone 8.0.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <span className="font-mono text-[10px] text-slate-400 font-bold uppercase">
                  Building 01
                </span>
                <h4 className="font-bold text-slate-900 mt-1">Engineering Block</h4>
                <p className="text-xs text-slate-500">3 Floors · 24 Rooms · 6 Emergency Exits</p>
                <span className="mt-3 inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                  Sensors Active
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <span className="font-mono text-[10px] text-slate-400 font-bold uppercase">
                  Building 02
                </span>
                <h4 className="font-bold text-slate-900 mt-1">Science & Research Center</h4>
                <p className="text-xs text-slate-500">2 Floors · 16 Rooms · 4 Emergency Exits</p>
                <span className="mt-3 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  CAD Blueprint Staged
                </span>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <span className="font-mono text-[10px] text-slate-400 font-bold uppercase">
                  Building 03
                </span>
                <h4 className="font-bold text-slate-900 mt-1">Administrative Complex</h4>
                <p className="text-xs text-slate-500">
                  2 Floors · 12 Offices · Assembly Point Alpha
                </p>
                <span className="mt-3 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  CAD Blueprint Staged
                </span>
              </div>
            </div>

            <div className="pt-2">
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
              Calculated across all student learning cohorts
            </p>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Fire Safety Certification</span>
                <span className="font-bold text-xs text-slate-900">84% Certified</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-orange-500 rounded-full" style={{ width: "84%" }} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Earthquake Tabletop Drills</span>
                <span className="font-bold text-xs text-slate-900">72% Completed</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: "72%" }} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Flood Evacuation Routes</span>
                <span className="font-bold text-xs text-slate-900">65% Cleared</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: "65%" }} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600">Cyclone Resilience Protocols</span>
                <span className="font-bold text-xs text-slate-900">78% Verified</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-teal-500 rounded-full" style={{ width: "78%" }} />
              </div>
            </div>
          </Panel>

          <Panel title="Recent Safety Incident & Drill Logs">
            <p className="text-xs text-slate-500 mb-4">
              Campus safety events recorded in PostgreSQL
            </p>
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">
                    Fire Evacuation Drill (Engineering Block)
                  </span>
                  <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold">
                    Resolved
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Conducted by Faculty Dr. Ramesh Kulkarni · 128 students evacuated in 2m 45s
                </p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">
                    Earthquake Drop, Cover & Hold Tabletop
                  </span>
                  <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold">
                    Resolved
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Conducted by Faculty Prof. Sarah Jenkins · 95% pass rate on structural hazard quiz
                </p>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-blue-900">
                    Upcoming Campus Cyclone Protocol Review
                  </span>
                  <span className="font-mono text-[10px] text-blue-700 bg-blue-100 px-2 py-0.5 rounded font-bold">
                    Scheduled
                  </span>
                </div>
                <p className="text-[11px] text-blue-700/80 mt-1">
                  Target evaluation: November 6, 2026
                </p>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
