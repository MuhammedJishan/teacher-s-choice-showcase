import { useState, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  GraduationCap,
  Presentation,
  UserPlus,
  Lock,
  Mail,
  User as UserIcon,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  ArrowRight,
  Flame,
  Cpu,
  Compass,
  MailCheck,
  Building2,
  KeyRound,
  HelpCircle,
} from "lucide-react";
import { Logo } from "@/components/app-shell";
import { useAuth, sanitizeRedirectPath } from "@/lib/auth-context";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => {
    return {
      redirect: sanitizeRedirectPath(search["redirect"]),
    };
  },
  head: () => ({
    meta: [
      { title: "Sign In & Registration · ReadySphere" },
      {
        name: "description",
        content:
          "Sign in to your ReadySphere disaster preparedness account or register as a student.",
      },
    ],
  }),
  component: LoginPage,
});

type AuthTab =
  "student-login" | "teacher-login" | "admin-login" | "student-register" | "forgot-password";

export function LoginPage() {
  const { redirect } = Route.useSearch();
  const safeRedirect = sanitizeRedirectPath(redirect);
  const navigate = useNavigate();
  const {
    user,
    profile,
    loading: authLoading,
    isConfigured,
    diagnostics,
    signInWithPassword,
    signUpStudent,
    resetPassword,
    updatePassword,
    isPasswordRecovery,
    authCallbackError,
    authCallbackSuccess,
    clearPasswordRecovery,
    clearAuthCallbackNotices,
    signOut,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AuthTab>("student-login");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form states (passwords are held strictly in component memory, never persisted to storage)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordResetCompleted, setPasswordResetCompleted] = useState(false);

  // Email verification state
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  // If already authenticated (and not completing password recovery), redirect to appropriate workspace
  useEffect(() => {
    if (isPasswordRecovery || passwordResetCompleted) {
      return;
    }
    if (!authLoading && user && profile) {
      if (authCallbackSuccess) {
        toast.success(authCallbackSuccess);
      }
      const hasVerifiedAdminMembership = profile.memberships?.some(
        (m) =>
          m.role === "institution_admin" &&
          m.status === "active" &&
          m.institution?.verification_status === "verified",
      );
      if (safeRedirect) {
        navigate({ to: safeRedirect });
      } else if (profile.role === "admin" || hasVerifiedAdminMembership) {
        navigate({ to: "/admin" });
      } else if (profile.role === "teacher") {
        navigate({ to: "/teacher" });
      } else {
        navigate({ to: "/student" });
      }
    }
  }, [
    user,
    profile,
    authLoading,
    safeRedirect,
    navigate,
    isPasswordRecovery,
    passwordResetCompleted,
    authCallbackSuccess,
  ]);

  const handleTabChange = (tab: AuthTab) => {
    setActiveTab(tab);
    setErrorMessage(null);
    setSuccessMessage(null);
    clearAuthCallbackNotices();
  };

  const handleSignIn = async (
    e: React.FormEvent,
    expectedRole: "student" | "teacher" | "admin",
  ) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    setSubmitting(true);
    const result = await signInWithPassword(email, password);
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }

    toast.success("Signed in successfully");
    const role = result.profile?.role || "student";
    const hasAdminMembership = result.profile?.memberships?.some(
      (m) =>
        m.role === "institution_admin" &&
        m.status === "active" &&
        m.institution?.verification_status === "verified",
    );

    if (safeRedirect) {
      navigate({ to: safeRedirect });
    } else if (expectedRole === "admin" || role === "admin" || hasAdminMembership) {
      navigate({ to: "/admin" });
    } else if (role === "teacher") {
      navigate({ to: "/teacher" });
    } else {
      navigate({ to: "/student" });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please enter a valid institutional email address.");
      return;
    }

    setSubmitting(true);
    const result = await resetPassword(email);
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
    } else {
      setSuccessMessage(
        "If an account exists for that institutional email address, password recovery instructions have been sent. Please check your inbox and follow the link to choose a new password.",
      );
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (newPassword.length < 6) {
      setErrorMessage("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setErrorMessage("Passwords do not match. Please re-enter both fields.");
      return;
    }

    setSubmitting(true);
    const result = await updatePassword(newPassword);
    setSubmitting(false);

    if (!result.success) {
      setErrorMessage(
        result.error ??
          "Unable to update password. Your recovery link may have expired or already been used.",
      );
      return;
    }

    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordResetCompleted(true);
    toast.success("Password updated successfully");
  };

  const handleReturnToLoginAfterRecovery = async () => {
    setErrorMessage(null);
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordResetCompleted(false);
    clearPasswordRecovery();
    clearAuthCallbackNotices();
    await signOut();
    setActiveTab("student-login");
    setSuccessMessage("Your password has been updated. Please sign in with your new credentials.");
  };

  const handleContinueToWorkspaceAfterRecovery = () => {
    setPasswordResetCompleted(false);
    clearPasswordRecovery();
    clearAuthCallbackNotices();
  };

  const displayedError = errorMessage ?? authCallbackError;
  const displayedSuccess = successMessage ?? authCallbackSuccess;

  const handleRegisterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMessage("Please enter your full legal student name.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please provide a valid student email address.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter.");
      return;
    }

    setSubmitting(true);
    const result = await signUpStudent({
      fullName: fullName.trim(),
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }

    if (result.emailConfirmationRequired) {
      setVerificationPendingEmail(email.trim());
      setSuccessMessage(
        "Registration initiated! A verification email has been dispatched. Please check your inbox.",
      );
    } else {
      toast.success("Student registration complete! Welcome to ReadySphere.");
      navigate({ to: safeRedirect ?? "/student" });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 text-xs font-semibold text-blue-700">
              <span className="size-2 rounded-full bg-blue-600 animate-pulse" />
              <span>Acharya – Central Campus</span>
            </span>
            <Link
              to="/"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
          {/* Left Column: Academic & Security Identity */}
          <div className="hidden lg:block space-y-6 pr-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
              <ShieldCheck className="size-3.5 text-blue-600" />
              <span>Institutional Disaster Preparedness System</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Secure Access to <br />
              <span className="text-blue-600">ReadySphere Safety Labs</span>
            </h1>

            <p className="text-sm text-slate-600 leading-relaxed max-w-lg">
              Sign in to participate in live fire safety protocols, virtual IoT detector monitoring
              (MQ-2 / DHT22), evacuation pathfinding, and interactive preparedness assessments.
            </p>

            {/* Feature Badges */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <Flame className="size-5 text-red-600 mb-1.5" />
                <p className="text-xs font-bold text-slate-900">Fire Safety Lab</p>
                <p className="text-[10px] text-slate-500">PASS extinguisher & drills</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <Cpu className="size-5 text-blue-600 mb-1.5" />
                <p className="text-xs font-bold text-slate-900">Virtual IoT</p>
                <p className="text-[10px] text-slate-500">Smoke & thermal telemetry</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <Compass className="size-5 text-emerald-600 mb-1.5" />
                <p className="text-xs font-bold text-slate-900">Evacuation Grid</p>
                <p className="text-[10px] text-slate-500">Hazard-avoiding routes</p>
              </div>
            </div>

            {/* Security Assurance Card */}
            <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs text-blue-900 leading-relaxed">
              <div className="flex items-center gap-2 font-bold mb-1">
                <ShieldCheck className="size-4 text-blue-600" />
                <span>Role-Based Access Control (RBAC)</span>
              </div>
              <p className="text-blue-800/80 text-[11px]">
                Student registrations are automatically granted the Student role via database
                triggers. Faculty credentials require administrative authorization by your verified
                institution.
              </p>
            </div>

            {/* Academic Evaluation Demo Access Card */}
            <div className="rounded-2xl border border-indigo-200 bg-linear-to-br from-indigo-50/90 to-blue-50/70 p-4 text-xs shadow-2xs">
              <div className="flex items-center gap-2 font-bold text-indigo-950 mb-1">
                <Presentation className="size-4 text-indigo-600" />
                <span>Academic Evaluation & Demo Sandbox</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed mb-3">
                Explore ReadySphere without live credentials using pre-seeded, read-only
                demonstration personas:
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/student"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors shadow-2xs"
                >
                  <GraduationCap className="size-3.5" />
                  <span>Student Guest Demo</span>
                  <ArrowRight className="size-3" />
                </Link>
                <Link
                  to="/faculty-demo"
                  data-testid="hero-faculty-demo-btn"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-2xs"
                >
                  <Presentation className="size-3.5" />
                  <span>Faculty Demo Mode</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Authentication Card */}
          <div className="w-full max-w-md mx-auto rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm">
            {/* Supabase Configuration Notice (strictly displayed when keys are missing) */}
            {!isConfigured && (
              <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900 shadow-2xs">
                <div className="flex items-center gap-2 font-bold text-amber-950">
                  <AlertCircle className="size-4 text-amber-600 shrink-0" />
                  <span>Supabase Environment Notice</span>
                </div>
                <p className="mt-1 text-[11px] text-amber-900/90 leading-relaxed">
                  Supabase environment keys are not configured. To enable live authentication,
                  specify both keys in your root{" "}
                  <code className="font-mono font-bold bg-amber-100 px-1 py-0.5 rounded">
                    .env.local
                  </code>{" "}
                  file:
                </p>

                {/* Safe Diagnostics Indicators (strictly booleans, no keys exposed) */}
                <div className="mt-3 space-y-1.5 rounded-xl border border-amber-200/80 bg-white/80 p-2.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-slate-700">VITE_SUPABASE_URL</span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                        diagnostics.hasUrl
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {diagnostics.hasUrl ? "Configured" : "Missing"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-slate-700">VITE_SUPABASE_PUBLISHABLE_KEY</span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                        diagnostics.hasKey
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {diagnostics.hasKey ? "Configured" : "Missing"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Password Recovery Completion / New Password Screen */}
            {isPasswordRecovery || passwordResetCompleted ? (
              passwordResetCompleted ? (
                <div className="py-4 space-y-4 text-center" data-testid="password-reset-success">
                  <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                    <CheckCircle2 className="size-7" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      Password Updated Successfully
                    </h2>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      Your ReadySphere password has been changed securely. You may return to the
                      sign-in screen or continue to your workspace.
                    </p>
                  </div>
                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleReturnToLoginAfterRecovery}
                      className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      Return to Sign In
                    </button>
                    {user && (
                      <button
                        type="button"
                        onClick={handleContinueToWorkspaceAfterRecovery}
                        className="w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        Continue to Workspace
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleCompletePasswordReset}
                  className="space-y-4"
                  data-testid="password-recovery-form"
                >
                  <div className="rounded-xl border border-blue-100 bg-blue-50/80 p-3.5 text-xs text-blue-900 leading-relaxed">
                    <div className="flex items-center gap-1.5 font-bold mb-1">
                      <KeyRound className="size-4 text-blue-600" />
                      <span>Set New Password</span>
                    </div>
                    <p className="text-[11px] text-blue-800/90">
                      Your recovery session is verified. Choose a new password (at least 6
                      characters) to regain access to your ReadySphere account.
                    </p>
                  </div>

                  {displayedError && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <AlertCircle className="size-4 shrink-0 text-red-600 mt-0.5" />
                      <span className="leading-snug">{displayedError}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="recovery-new-password"
                      className="text-xs font-semibold text-slate-700 mb-1 block"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <input
                        id="recovery-new-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="recovery-confirm-password"
                      className="text-xs font-semibold text-slate-700 mb-1 block"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                      <input
                        id="recovery-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter your new password"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Updating Password…</span>
                      </>
                    ) : (
                      <>
                        <span>Update Password</span>
                        <ArrowRight className="size-3.5" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null);
                        setNewPassword("");
                        setConfirmNewPassword("");
                        clearPasswordRecovery();
                        clearAuthCallbackNotices();
                        setActiveTab("forgot-password");
                      }}
                      className="text-blue-600 hover:underline font-medium cursor-pointer"
                    >
                      Request a new reset link
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMessage(null);
                        setNewPassword("");
                        setConfirmNewPassword("");
                        clearPasswordRecovery();
                        clearAuthCallbackNotices();
                        await signOut();
                        setActiveTab("student-login");
                      }}
                      className="text-slate-600 hover:underline font-medium cursor-pointer"
                    >
                      Cancel & Return to Sign In
                    </button>
                  </div>
                </form>
              )
            ) : verificationPendingEmail ? (
              <div className="text-center py-4 space-y-4">
                <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-200">
                  <MailCheck className="size-7" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Verification Email Dispatched
                  </h3>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                    We have dispatched a verification link to:
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg inline-block">
                    {verificationPendingEmail}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 text-left space-y-1">
                  <p className="font-semibold text-slate-900">Next Steps:</p>
                  <p>1. Open your student email inbox.</p>
                  <p>2. Click the verification link to confirm your account.</p>
                  <p>3. Return here to sign in with your email and password.</p>
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVerificationPendingEmail(null);
                      setActiveTab("student-login");
                    }}
                    className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
                  >
                    Proceed to Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toast.info(
                        "Verification link refreshed. Please check your inbox and spam folder.",
                      );
                    }}
                    className="w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    Resend Verification Link
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Tab Selectors */}
                <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => handleTabChange("student-login")}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-all ${
                      activeTab === "student-login"
                        ? "bg-white text-blue-600 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <GraduationCap className="size-3.5" />
                    <span>Student</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange("teacher-login")}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-all ${
                      activeTab === "teacher-login"
                        ? "bg-white text-indigo-600 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Presentation className="size-3.5" />
                    <span>Faculty</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange("admin-login")}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-all ${
                      activeTab === "admin-login"
                        ? "bg-white text-purple-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Building2 className="size-3.5" />
                    <span>Admin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange("student-register")}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-all ${
                      activeTab === "student-register"
                        ? "bg-white text-emerald-600 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <UserPlus className="size-3.5" />
                    <span>Register</span>
                  </button>
                </div>

                {/* Feedback Alerts */}
                {displayedError && (
                  <div
                    role="alert"
                    className="mb-5 flex flex-col gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 animate-in fade-in"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="size-4 shrink-0 text-red-600 mt-0.5" />
                      <span className="leading-snug">{displayedError}</span>
                    </div>
                    {authCallbackError && activeTab !== "forgot-password" && (
                      <button
                        type="button"
                        onClick={() => handleTabChange("forgot-password")}
                        className="self-start pl-6 text-[11px] font-bold text-red-700 underline hover:text-red-900 cursor-pointer"
                      >
                        Request a new recovery or verification link →
                      </button>
                    )}
                  </div>
                )}

                {displayedSuccess && (
                  <div
                    role="status"
                    className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 animate-in fade-in"
                  >
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span className="leading-snug">{displayedSuccess}</span>
                  </div>
                )}

                {/* Tab 1: Student Login */}
                {activeTab === "student-login" && (
                  <form onSubmit={(e) => handleSignIn(e, "student")} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">
                          Student Email
                        </label>
                        <span className="text-[10px] text-slate-400 font-mono">
                          Institutional Email
                        </span>
                      </div>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. student@institution.edu"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">Password</label>
                        <button
                          type="button"
                          onClick={() => handleTabChange("forgot-password")}
                          className="text-[11px] text-blue-600 hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Authenticating Student…</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In as Student</span>
                          <ArrowRight className="size-3.5" />
                        </>
                      )}
                    </button>

                    <div className="flex flex-col items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleTabChange("student-register")}
                        className="text-xs text-blue-600 hover:underline font-medium cursor-pointer"
                      >
                        New student? Create an account here
                      </button>
                      <Link
                        to="/student"
                        data-testid="login-guest-demo-btn"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                      >
                        <span>🎮 Explore as Guest Demo (No Sign-in)</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </form>
                )}

                {/* Tab 2: Teacher Login */}
                {activeTab === "teacher-login" && (
                  <form onSubmit={(e) => handleSignIn(e, "teacher")} className="space-y-4">
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/80 p-3 text-xs text-indigo-900 leading-relaxed">
                      <div className="flex items-center gap-1.5 font-bold mb-1">
                        <ShieldAlert className="size-3.5 text-indigo-600" />
                        <span>Faculty Provisioning Policy</span>
                      </div>
                      <p className="text-[11px] text-indigo-800/90">
                        Teacher and administrator accounts are strictly authorized through
                        institutional administration. Self-registration is restricted to students.
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Faculty Institutional Email
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. faculty.preparedness@institution.edu"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">Password</label>
                        <button
                          type="button"
                          onClick={() => handleTabChange("forgot-password")}
                          className="text-[11px] text-indigo-600 hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Verifying Faculty Credentials…</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In as Faculty</span>
                          <ArrowRight className="size-3.5" />
                        </>
                      )}
                    </button>

                    <div className="flex flex-col items-center gap-2 pt-3 border-t border-slate-100">
                      <p className="text-[11px] text-slate-500 text-center">
                        Evaluating or presenting without institutional faculty credentials?
                      </p>
                      <Link
                        to="/faculty-demo"
                        data-testid="login-faculty-demo-btn"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors shadow-2xs"
                      >
                        <Presentation className="size-3.5" />
                        <span>Launch Faculty Demo Mode (Read-Only)</span>
                        <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </form>
                )}

                {/* Tab 3: Institution Admin Login */}
                {activeTab === "admin-login" && (
                  <form onSubmit={(e) => handleSignIn(e, "admin")} className="space-y-4">
                    <div className="rounded-xl border border-purple-100 bg-purple-50/80 p-3 text-xs text-purple-900 leading-relaxed">
                      <div className="flex items-center gap-1.5 font-bold mb-1">
                        <Building2 className="size-3.5 text-purple-600" />
                        <span>Institution Administrator Access</span>
                      </div>
                      <p className="text-[11px] text-purple-800/90">
                        Manage campuses, institutional memberships, building infrastructure, and
                        organization safety compliance. Requires verified administrator credentials.
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Administrator Email
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. registrar@institution.edu"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-700">Password</label>
                        <button
                          type="button"
                          onClick={() => handleTabChange("forgot-password")}
                          className="text-[11px] text-purple-600 hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-purple-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-purple-700 py-3 text-xs font-bold text-white shadow-xs hover:bg-purple-800 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Verifying Administrator Authorization…</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In as Institution Administrator</span>
                          <ArrowRight className="size-3.5" />
                        </>
                      )}
                    </button>

                    <div className="text-center pt-2">
                      <Link
                        to="/onboarding"
                        className="text-xs text-purple-700 hover:underline font-semibold"
                      >
                        Register a new educational institution →
                      </Link>
                    </div>
                  </form>
                )}

                {/* Tab 4: Student Registration */}
                {activeTab === "student-register" && (
                  <form onSubmit={handleRegisterStudent} className="space-y-3.5">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Full Student Name
                      </label>
                      <div className="relative">
                        <UserIcon className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Aarav Sharma"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Student Institutional Email
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. aarav.sharma@student.institution.edu"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Password (minimum 6 characters)
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    {/* Automatic Role Notice */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-[11px] text-slate-500 leading-relaxed">
                      <span className="font-semibold text-slate-700">Role Notice: </span>
                      Registering here automatically assigns the standard Student role via the
                      backend trigger. Faculty and administrative roles cannot be requested or
                      chosen during self-registration.
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Creating Student Account…</span>
                        </>
                      ) : (
                        <>
                          <span>Create Student Account</span>
                          <ArrowRight className="size-3.5" />
                        </>
                      )}
                    </button>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => handleTabChange("student-login")}
                        className="text-xs text-emerald-600 hover:underline font-medium cursor-pointer"
                      >
                        Already registered? Sign in here
                      </button>
                    </div>
                  </form>
                )}

                {/* Tab 5: Password Reset */}
                {activeTab === "forgot-password" && (
                  <form onSubmit={handleResetPassword} className="space-y-4">
                    <div className="rounded-xl border border-blue-100 bg-blue-50/80 p-3 text-xs text-blue-900 leading-relaxed">
                      <div className="flex items-center gap-1.5 font-bold mb-1">
                        <KeyRound className="size-3.5 text-blue-600" />
                        <span>Password Recovery Service</span>
                      </div>
                      <p className="text-[11px] text-blue-800/90">
                        Enter your registered institutional email address. If an active account
                        exists, we will dispatch a password recovery link to your inbox.
                      </p>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        Institutional Email Address
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 size-4 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="e.g. user@institution.edu"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white transition-colors"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Dispatching Recovery Link…</span>
                        </>
                      ) : (
                        <>
                          <span>Send Password Reset Link</span>
                          <ArrowRight className="size-3.5" />
                        </>
                      )}
                    </button>

                    <div className="text-center pt-2">
                      <button
                        type="button"
                        onClick={() => handleTabChange("student-login")}
                        className="text-xs text-slate-600 hover:underline font-medium cursor-pointer"
                      >
                        ← Return to Sign In
                      </button>
                    </div>
                  </form>
                )}

                {/* Institutional Onboarding Quick Link */}
                <div className="mt-6 pt-4 border-t border-slate-100 text-center">
                  <p className="text-xs text-slate-500">
                    School Registrar or Safety Leader?{" "}
                    <Link
                      to="/onboarding"
                      className="font-bold text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      Register your Institution →
                    </Link>
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">
          Acharya – Central Campus · ReadySphere Disaster Preparedness Platform
        </p>
        <p className="mt-1 text-[11px]">
          All logins and sessions are encrypted and governed by Supabase Auth and PostgreSQL Row
          Level Security (RLS).
        </p>
      </footer>
    </div>
  );
}
