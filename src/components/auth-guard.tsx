import { type ReactNode } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  ArrowRight,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import type { UserRole } from "@/lib/supabase";

export function AuthLoadingScreen({ message = "Verifying credentials…" }: { message?: string }) {
  const { activeInstitution } = useAuth();
  const instName = activeInstitution?.name || "ReadySphere";

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="relative mb-5 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-xs border border-blue-200/80">
        <ShieldCheck className="size-7 animate-pulse" />
        <RefreshCw className="absolute -bottom-1 -right-1 size-4 animate-spin text-blue-600" />
      </div>
      <h3 className="font-display text-lg font-bold text-slate-900">ReadySphere Security</h3>
      <p className="mt-1 text-xs text-slate-500 max-w-sm">{message}</p>
      <div className="mt-4 flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-mono text-[10px] text-slate-600">
        <span className="size-1.5 rounded-full bg-blue-600 animate-ping" />
        <span>{instName} Session Verifier</span>
      </div>
    </div>
  );
}

export function AccessDeniedScreen({
  currentRole,
  requiredRole,
  scope = "general",
  userEmail,
}: {
  currentRole: UserRole;
  requiredRole: UserRole;
  scope?: "platform_admin" | "institution_admin" | "general";
  userEmail?: string | undefined;
}) {
  const { signOut, activeInstitution } = useAuth();
  const navigate = useNavigate();

  const isStudentAttemptingTeacher = currentRole === "student" && requiredRole === "teacher";
  const isStudentAttemptingAdmin = currentRole === "student" && requiredRole === "admin";
  const isTeacherAttemptingAdmin = currentRole === "teacher" && requiredRole === "admin";
  const isPlatformRestricted = scope === "platform_admin";
  const isInstAdminRestricted = scope === "institution_admin";
  const instName = activeInstitution?.name || "your educational institution";

  let headerTitle = "Workspace Access Restricted";
  let explanation = "";

  if (isPlatformRestricted) {
    headerTitle = "Platform Administrator Restricted";
    explanation =
      "This system management area is restricted strictly to global ReadySphere platform administrators. Institution administrators and faculty accounts do not possess global system privileges.";
  } else if (isInstAdminRestricted || isTeacherAttemptingAdmin || isStudentAttemptingAdmin) {
    headerTitle = "Institution Administrator Restricted";
    explanation = `Administration of ${instName} requires an active institution_admin membership for this specific institution. Faculty and student roles are restricted from organizational governance and campus management.`;
  } else if (isStudentAttemptingTeacher) {
    headerTitle = "Teacher Workspace Restricted";
    explanation = `Access to the Teacher Portal is restricted to verified faculty members. Teacher accounts must be provisioned and authorized through official institutional administration at ${instName}. Self-registration is restricted to students.`;
  } else {
    headerTitle = "Student Workspace Restricted";
    explanation =
      "This workspace is designated for active student learning modules and simulations. Faculty members should use the Teacher Portal to manage scenarios, assignments, and campus telemetry.";
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl border border-red-200/80 bg-white p-6 sm:p-8 shadow-sm">
        {/* Warning Icon Badge */}
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600 border border-red-200">
            <ShieldAlert className="size-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-100/80 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
              <AlertTriangle className="size-3" />
              <span>ACCESS DENIED · ROLE MISMATCH</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900">
              {headerTitle}
            </h2>
          </div>
        </div>

        {/* Informative Explanation */}
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-600 space-y-2">
          <p>
            You are currently signed in as a{" "}
            <span className="font-bold text-slate-900 capitalize">{currentRole}</span>
            {userEmail && <span className="font-mono text-slate-500"> ({userEmail})</span>}.
          </p>
          <p>{explanation}</p>
        </div>

        {/* Security Rule ID */}
        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 font-mono">
          <span>Security Protocol: RBAC-RLS-ENFORCED</span>
          <span>Status: 403 Forbidden</span>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {currentRole === "student" ? (
            <Link
              to="/student"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              <span>Return to Student Workspace</span>
              <ArrowRight className="size-3.5" />
            </Link>
          ) : (
            <Link
              to="/teacher"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-colors"
            >
              <span>Go to Teacher Workspace</span>
              <ArrowRight className="size-3.5" />
            </Link>
          )}

          <button
            onClick={async () => {
              await signOut();
              navigate({ to: "/login", search: { redirect: undefined } });
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function UnauthenticatedScreen({ redirectPath }: { redirectPath?: string | undefined }) {
  const { activeInstitution } = useAuth();
  const instName = activeInstitution?.name || "your educational institution";

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-200/80">
          <Lock className="size-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-slate-900">Authentication Required</h2>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          Please sign in with your {instName} credentials to access this disaster preparedness
          workspace.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            to="/login"
            search={{ redirect: redirectPath ?? undefined }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
          >
            <span>Sign In to Continue</span>
            <ArrowRight className="size-3.5" />
          </Link>

          <Link
            to="/student"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <span>Continue as Guest Demo</span>
          </Link>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>Campus Safety System</span>
          <span className="font-mono">ReadySphere Core</span>
        </div>
      </div>
    </div>
  );
}

export function SuspendedMembershipScreen({ institutionName }: { institutionName?: string }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[75vh] items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl border border-amber-300 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700 border border-amber-200">
            <ShieldAlert className="size-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              <AlertTriangle className="size-3" />
              <span>MEMBERSHIP SUSPENDED</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900">
              Institutional Access Inactive
            </h2>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 space-y-2">
          <p>
            Your membership account with <strong>{institutionName || "your institution"}</strong>{" "}
            has been temporarily suspended or placed on administrative hold.
          </p>
          <p>
            Access to institutional safety drills, campus blueprints, and student records is
            disabled while your membership remains in suspended status.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            onClick={async () => {
              await signOut();
              navigate({ to: "/login", search: { redirect: undefined } });
            }}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out / Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function PendingVerificationScreen({ institutionName }: { institutionName?: string }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[75vh] items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl border border-amber-300 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="size-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              <Clock className="size-3" />
              <span>VERIFICATION STATUS: PENDING COMPLIANCE APPROVAL</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900">
              Institution Awaiting Verification
            </h2>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 space-y-2">
          <p>
            <strong>{institutionName || "Your educational institution"}</strong> is currently in{" "}
            <strong className="text-amber-900">Pending</strong> compliance verification status.
          </p>
          <p>
            Active institution administration privileges (campus provisioning, member assignments,
            and infrastructure controls) remain disabled until a global ReadySphere platform
            compliance administrator approves accreditation. Institution administrators cannot
            self-verify.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            to="/onboarding"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-800 transition-colors"
          >
            <span>View Onboarding & Status</span>
            <ArrowRight className="size-3.5" />
          </Link>

          <button
            onClick={async () => {
              await signOut();
              navigate({ to: "/login", search: { redirect: undefined } });
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out / Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function RequireAuth({
  allowedRoles,
  requiredRole,
  requireInstitutionAdmin,
  requirePlatformAdmin,
  allowGuest = false,
  children,
}: {
  allowedRoles?: UserRole[];
  requiredRole?: UserRole;
  requireInstitutionAdmin?: boolean;
  requirePlatformAdmin?: boolean;
  allowGuest?: boolean;
  children: ReactNode;
}) {
  const {
    user,
    profile,
    loading,
    isPlatformAdmin,
    isInstitutionAdmin,
    isPendingInstitutionAdmin,
    isSuspended,
    activeInstitution,
    activeMembership,
  } = useAuth();
  const routerState = useRouterState();
  const currentPath = routerState?.location?.pathname ?? "/";

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    if (allowGuest) {
      return <>{children}</>;
    }
    return <UnauthenticatedScreen redirectPath={currentPath} />;
  }

  // Handle suspended memberships safely
  if (isSuspended || activeMembership?.status === "suspended") {
    return <SuspendedMembershipScreen institutionName={activeInstitution?.name} />;
  }

  // Explicit platform administrator requirement
  if (requirePlatformAdmin) {
    if (isPlatformAdmin) {
      return <>{children}</>;
    }
    return (
      <AccessDeniedScreen
        currentRole={profile?.role ?? "student"}
        requiredRole="admin"
        scope="platform_admin"
        userEmail={user.email ?? undefined}
      />
    );
  }

  // Explicit institution administrator requirement (restricted strictly to verified active institution)
  if (requireInstitutionAdmin) {
    if (isPlatformAdmin || isInstitutionAdmin) {
      return <>{children}</>;
    }
    if (isPendingInstitutionAdmin) {
      return <PendingVerificationScreen institutionName={activeInstitution?.name} />;
    }
    return (
      <AccessDeniedScreen
        currentRole={profile?.role ?? "student"}
        requiredRole="admin"
        scope="institution_admin"
        userEmail={user.email ?? undefined}
      />
    );
  }

  const effectiveRole: UserRole = profile?.role ?? "student";

  // Global platform admin can access all areas
  if (isPlatformAdmin) {
    return <>{children}</>;
  }

  const targetRole = requiredRole || (allowedRoles && allowedRoles[0]) || "student";
  const permittedRoles = allowedRoles || (requiredRole ? [requiredRole] : ["student"]);

  // Allow institution admins to access admin-permitted sections for their active institution
  if (permittedRoles.includes("admin") && isInstitutionAdmin) {
    return <>{children}</>;
  }

  // Determine if active membership role or profile role matches permitted roles
  const activeRole = (activeMembership?.role as UserRole | undefined) || effectiveRole;
  const isPermitted =
    permittedRoles.includes(effectiveRole) ||
    (activeMembership?.status === "active" && permittedRoles.includes(activeRole));

  if (!isPermitted) {
    return (
      <AccessDeniedScreen
        currentRole={effectiveRole}
        requiredRole={targetRole}
        userEmail={user.email ?? undefined}
      />
    );
  }

  return <>{children}</>;
}

export const RequireRole = RequireAuth;
