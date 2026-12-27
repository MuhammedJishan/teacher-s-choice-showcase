/**
 * ReadySphere Stage 1C-B — Production Authentication Hardening Tests
 *
 * Covers (with mocked Supabase client & TanStack Router):
 * - Explicit production/preview/dev emailRedirectTo in signUpStudent & resetPassword
 * - Email confirmation callback token/session handling and history scrubbing
 * - Neutral password recovery request behavior (no account enumeration)
 * - PASSWORD_RECOVERY detection blocking premature authenticated redirect on /login
 * - Expired, invalid, and reused recovery links
 * - New password & confirmation validation (zero localStorage password persistence)
 * - Safe supabase.auth.updateUser({ password }) + completion & return-to-login flow
 * - Session persistence, login/logout, and RequireAuth role protection
 */

import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { ReactNode } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import {
  AuthProvider,
  useAuth,
  resolveAuthRedirectUrl,
  inspectAuthCallbackUrl,
} from "@/lib/auth-context";
import { LoginPage } from "@/routes/login";
import { RequireAuth } from "@/components/auth-guard";
import { supabase } from "@/lib/supabase";

const { mockNavigate, mockSearch } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockSearch: { redirect: undefined as string | undefined },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    isSupabaseConfigured: true,
    getSupabaseDiagnostics: vi.fn(() => ({
      hasUrl: true,
      hasKey: true,
      isConfigured: true,
    })),
    checkSupabaseConnectivity: vi.fn(async () => ({
      category: "connected" as const,
      message: "Connected",
      statusCode: 200,
    })),
    supabase: {
      auth: {
        getSession: vi.fn(),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn(),
        resetPasswordForEmail: vi.fn(),
        updateUser: vi.fn(),
      },
      from: vi.fn(),
      rpc: vi.fn(),
    },
  };
});

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} data-testid="router-link">
      {children}
    </a>
  ),
  useRouterState: () => ({ location: { pathname: "/student/simulations" } }),
  useNavigate: () => mockNavigate,
  createFileRoute: () => () => ({
    useSearch: () => mockSearch,
  }),
}));

function buildMockUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-123",
    email: "student@acharya.edu.in",
    app_metadata: {},
    user_metadata: { full_name: "Test Student" },
    aud: "authenticated",
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

function buildMockSession(user: User): Session {
  return {
    access_token: "test-access-token",
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    user,
  };
}

function mockProfileAndMembershipsQuery(role: "student" | "teacher" | "admin" = "student") {
  vi.mocked(supabase.from).mockImplementation((table: string) => {
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: "user-123",
                full_name: "Test User",
                role,
              },
              error: null,
            }),
          }),
        }),
      } as never;
    }
    if (table === "institution_memberships") {
      return {
        select: () => ({
          eq: async () => ({
            data: [],
            error: null,
          }),
        }),
      } as never;
    }
    return {
      select: () => ({
        eq: async () => ({ data: [], error: null }),
      }),
    } as never;
  });
}

describe("Stage 1C-B: Production Authentication Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    localStorage.clear();
    mockSearch.redirect = undefined;
    window.history.replaceState(null, "", "/login");

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });
    mockProfileAndMembershipsQuery("student");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.history.replaceState(null, "", "/login");
  });

  // 1. Signup Redirect URL Resolution (Dev, Preview, Production)
  it("resolves production-safe redirect URLs from VITE_APP_URL or runtime origin without hardcoded localhost", () => {
    // Runtime origin (jsdom / browser window.location.origin)
    expect(resolveAuthRedirectUrl("/login")).toBe(`${window.location.origin}/login`);

    // Vercel Preview / Production configured origin override
    vi.stubEnv("VITE_APP_URL", "https://readysphere-preview.vercel.app/");
    expect(resolveAuthRedirectUrl("/login")).toBe("https://readysphere-preview.vercel.app/login");

    // Production domain
    vi.stubEnv("VITE_APP_URL", "https://app.readysphere.org");
    expect(resolveAuthRedirectUrl("login")).toBe("https://app.readysphere.org/login");

    // Rejects invalid / non-http protocols cleanly and falls back to browser origin
    vi.stubEnv("VITE_APP_URL", "javascript:alert(1)");
    expect(resolveAuthRedirectUrl("/login")).toBe(`${window.location.origin}/login`);
  });

  it("passes explicit emailRedirectTo during signUpStudent for configured deployment origins", async () => {
    vi.stubEnv("VITE_APP_URL", "https://readysphere.vercel.app");

    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: buildMockUser(),
        session: null,
      },
      error: null,
    });

    function RegisterHarness() {
      const { signUpStudent } = useAuth();
      return (
        <button
          onClick={() =>
            signUpStudent({
              fullName: "Neha Rao",
              email: "neha@acharya.edu.in",
              password: "Password123!",
            })
          }
        >
          Sign Up
        </button>
      );
    }

    render(
      <AuthProvider>
        <RegisterHarness />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByText("Sign Up")).toBeInTheDocument());
    screen.getByText("Sign Up").click();

    await waitFor(() => {
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: "neha@acharya.edu.in",
        password: "Password123!",
        options: {
          data: { full_name: "Neha Rao" },
          emailRedirectTo: "https://readysphere.vercel.app/login",
        },
      });
    });
  });

  // 2. Email Confirmation Callback Handling
  it("handles signup confirmation callbacks, establishes verified session notice, and scrubs URL parameters", async () => {
    window.history.replaceState(null, "", "/login?code=pkce-confirm-code-123#type=signup");
    const mockUser = buildMockUser({ email_confirmed_at: new Date().toISOString() });
    const mockSession = buildMockSession(mockUser);

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: mockSession },
      error: null,
    });

    let capturedSuccess: string | null = null;
    function CallbackHarness() {
      const { authCallbackSuccess, user } = useAuth();
      capturedSuccess = authCallbackSuccess;
      return (
        <div>
          <span data-testid="user-email">{user?.email ?? "none"}</span>
          <span data-testid="callback-success">{authCallbackSuccess ?? "none"}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <CallbackHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-email")).toHaveTextContent("student@acharya.edu.in");
      expect(screen.getByTestId("callback-success")).toHaveTextContent(
        "Your email address has been verified and your session is active.",
      );
    });

    expect(capturedSuccess).toContain("verified");
    expect(window.location.search).toBe("");
    expect(window.location.hash).toBe("");
  });

  // 3. Password Recovery Request (Neutral Message, No Account Enumeration)
  it("requests password recovery and shows neutral confirmation even if Supabase returns user-not-found", async () => {
    vi.stubEnv("VITE_APP_URL", "https://readysphere.vercel.app");
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
      data: {},
      error: { message: "User not found" } as never,
    });

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    // Open forgot-password flow via Forgot Password button on Student Login tab
    await waitFor(() => {
      expect(screen.getByText(/Forgot Password\?/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText(/Forgot Password\?/i));

    const emailInput = screen.getByPlaceholderText("e.g. user@institution.edu");
    fireEvent.change(emailInput, { target: { value: "unknown.user@acharya.edu.in" } });
    fireEvent.click(screen.getByRole("button", { name: /Send Password Reset Link/i }));

    await waitFor(() => {
      expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
        "unknown.user@acharya.edu.in",
        { redirectTo: "https://readysphere.vercel.app/login" },
      );
      expect(
        screen.getByText(/If an account exists for that institutional email address/i),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/User not found/i)).not.toBeInTheDocument();
  });

  // 4. Valid Recovery Session Blocks Premature Redirect & Shows New Password Form
  it("detects PASSWORD_RECOVERY before auto-redirect and displays the new password form", async () => {
    let authStateCallback: ((event: AuthChangeEvent, session: Session | null) => void) | null = null;
    vi.mocked(supabase.auth.onAuthStateChange).mockImplementation((cb) => {
      authStateCallback = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } } as never;
    });

    const mockUser = buildMockUser();
    const mockSession = buildMockSession(mockUser);

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await waitFor(() => expect(authStateCallback).not.toBeNull());

    await act(async () => {
      authStateCallback?.("PASSWORD_RECOVERY", mockSession);
    });

    await waitFor(() => {
      expect(screen.getByTestId("password-recovery-form")).toBeInTheDocument();
      expect(screen.getByLabelText("New Password")).toBeInTheDocument();
      expect(screen.getByLabelText("Confirm New Password")).toBeInTheDocument();
    });

    // Crucial: User must NOT be redirected away before completing password recovery
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  // 5. Expired / Invalid / Reused Recovery Links
  it("inspects and surfaces actionable errors for expired or invalid recovery callback URLs", () => {
    const expired = inspectAuthCallbackUrl(
      "?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
      "",
    );
    expect(expired.hasError).toBe(true);
    expect(expired.isRecovery).toBe(false);
    expect(expired.errorMessage).toContain("expired or has already been used");

    const invalidHash = inspectAuthCallbackUrl(
      "",
      "#error=server_error&error_description=Invalid+recovery+token",
    );
    expect(invalidHash.hasError).toBe(true);
    expect(invalidHash.errorMessage).toContain("invalid or could not be verified");
  });

  it("displays an error alert on /login when landing with an expired recovery link", async () => {
    window.history.replaceState(
      null,
      "",
      "/login?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
    );

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /expired or has already been used/i,
      );
      expect(
        screen.getByRole("button", { name: /Request a new recovery or verification link/i }),
      ).toBeInTheDocument();
    });
    expect(window.location.search).toBe("");
  });

  it("shows recovery expired error when a recovery URL fails to produce a valid session (reused link)", async () => {
    window.history.replaceState(null, "", "/login#access_token=stale&type=recovery");
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /password recovery link has expired or has already been used/i,
      );
    });
    expect(screen.queryByTestId("password-recovery-form")).not.toBeInTheDocument();
  });

  // 6 & 7. Password Validation & Safe Password Update + Completion Return to Login
  it("validates password length and mismatch before updating and stores nothing in localStorage", async () => {
    window.history.replaceState(null, "", "/login#access_token=recovery-tok&type=recovery");
    const mockUser = buildMockUser();
    const mockSession = buildMockSession(mockUser);
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: mockSession },
      error: null,
    });
    vi.mocked(supabase.auth.updateUser).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("password-recovery-form")).toBeInTheDocument();
    });

    // Too short
    fireEvent.change(screen.getByLabelText("New Password"), { target: { value: "123" } });
    fireEvent.change(screen.getByLabelText("Confirm New Password"), { target: { value: "123" } });
    fireEvent.submit(screen.getByTestId("password-recovery-form"));

    expect(
      await screen.findByText(/New password must be at least 6 characters long/i),
    ).toBeInTheDocument();
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();

    // Mismatch
    fireEvent.change(screen.getByLabelText("New Password"), { target: { value: "StrongPass1!" } });
    fireEvent.change(screen.getByLabelText("Confirm New Password"), {
      target: { value: "DifferentPass2!" },
    });
    fireEvent.submit(screen.getByTestId("password-recovery-form"));

    expect(
      await screen.findByText(/Passwords do not match/i),
    ).toBeInTheDocument();
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();

    // Valid update
    fireEvent.change(screen.getByLabelText("Confirm New Password"), {
      target: { value: "StrongPass1!" },
    });
    fireEvent.submit(screen.getByTestId("password-recovery-form"));

    await waitFor(() => {
      expect(supabase.auth.updateUser).toHaveBeenCalledWith({
        password: "StrongPass1!",
      });
      expect(screen.getByTestId("password-reset-success")).toBeInTheDocument();
      expect(screen.getByText(/Password Updated Successfully/i)).toBeInTheDocument();
    });

    // Passwords must never be stored in localStorage
    expect(JSON.stringify(localStorage)).not.toContain("StrongPass1!");
    expect(mockNavigate).not.toHaveBeenCalled();

    // Clicking "Return to Sign In" signs out recovery session and restores normal login form
    fireEvent.click(screen.getByRole("button", { name: /Return to Sign In/i }));

    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(screen.queryByTestId("password-reset-success")).not.toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        /Your password has been updated\. Please sign in/i,
      );
    });
  });

  // 8 & 9. Session Persistence, Login/Logout, and Role-Based Protection
  it("restores persisted session, logs out cleanly, and enforces RequireAuth role boundaries", async () => {
    const teacherUser = buildMockUser({ id: "teacher-1", email: "faculty@acharya.edu.in" });
    const teacherSession = buildMockSession(teacherUser);
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: teacherSession },
      error: null,
    });
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "teacher-1", full_name: "Dr. Meera", role: "teacher" },
                error: null,
              }),
            }),
          }),
        } as never;
      }
      return {
        select: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      } as never;
    });

    function ProtectedTestHarness() {
      const { user, signOut } = useAuth();
      return (
        <div>
          <span data-testid="active-email">{user?.email ?? "signed-out"}</span>
          <RequireAuth allowedRoles={["teacher", "admin"]}>
            <div data-testid="teacher-area">Teacher Workspace</div>
          </RequireAuth>
          <RequireAuth allowedRoles={["admin"]} requirePlatformAdmin>
            <div data-testid="admin-area">Platform Admin Workspace</div>
          </RequireAuth>
          <button onClick={() => signOut()}>Sign Out</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <ProtectedTestHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("active-email")).toHaveTextContent("faculty@acharya.edu.in");
      expect(screen.getByTestId("teacher-area")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("admin-area")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Sign Out"));

    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(screen.getByTestId("active-email")).toHaveTextContent("signed-out");
      expect(screen.queryByTestId("teacher-area")).not.toBeInTheDocument();
    });
  });
});
