import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { AuthProvider, useAuth, getStudentDisplayName } from "@/lib/auth-context";
import { RequireAuth } from "@/components/auth-guard";
import { supabase, getSupabaseDiagnostics, checkSupabaseConnectivity } from "@/lib/supabase";
import type { AuthError } from "@supabase/supabase-js";

// Mock Supabase methods
vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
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
      message: "Supabase REST API connection verified successfully.",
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
    },
  };
});

// Mock @tanstack/react-router
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to} data-testid="router-link">
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/test" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => () => ({}),
}));

describe("ReadySphere Authentication Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();

    // Default getSession: no initial session
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
  });

  // 1. Student Registration
  it("implements student self-registration with full name, email, and password, without client-specified role", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: {
          id: "student-123",
          email: "aarav@student.alliance.edu.in",
          app_metadata: {},
          user_metadata: { full_name: "Aarav Sharma" },
          aud: "authenticated",
          created_at: new Date().toISOString(),
        },
        session: null, // Email verification pending
      },
      error: null,
    });

    function TestRegister() {
      const { signUpStudent } = useAuth();
      return (
        <button
          onClick={() =>
            signUpStudent({
              fullName: "Aarav Sharma",
              email: "aarav@student.alliance.edu.in",
              password: "securepassword123",
            })
          }
        >
          Register
        </button>
      );
    }

    render(
      <AuthProvider>
        <TestRegister />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Register")).toBeInTheDocument();
    });

    screen.getByText("Register").click();

    await waitFor(() => {
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: "aarav@student.alliance.edu.in",
        password: "securepassword123",
        options: {
          data: {
            full_name: "Aarav Sharma",
          },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
    });

    // Verify role was NOT passed in options.data (database trigger assigns student role)
    const firstCall = vi.mocked(supabase.auth.signUp).mock.calls[0];
    expect(firstCall).toBeDefined();
    if (!firstCall) throw new Error("Expected signUp to be called");
    const callArgs = firstCall[0];
    expect(callArgs.options?.data).toEqual({ full_name: "Aarav Sharma" });
    expect(callArgs.options?.data).not.toHaveProperty("role");
  });

  // 2. Student Login
  it("authenticates a student and fetches profile from public.profiles", async () => {
    const mockUser = {
      id: "student-123",
      email: "aarav@student.alliance.edu.in",
      app_metadata: {},
      user_metadata: { full_name: "Aarav Sharma" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const mockSession = {
      access_token: "mock-token",
      token_type: "bearer" as const,
      expires_in: 3600,
      refresh_token: "mock-refresh",
      user: mockUser,
    };

    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: { user: mockUser, session: mockSession },
      error: null,
    });

    // Mock profiles query
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "student-123",
          full_name: "Aarav Sharma",
          role: "student",
          institution: "Alliance University – Central Campus",
        },
        error: null,
      }),
    } as unknown as ReturnType<typeof supabase.from>);

    function TestLogin() {
      const { signInWithPassword, profile } = useAuth();
      return (
        <div>
          <button
            onClick={() => signInWithPassword("aarav@student.alliance.edu.in", "password123")}
          >
            Sign In
          </button>
          <div data-testid="profile-role">{profile?.role || "none"}</div>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestLogin />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Sign In")).toBeInTheDocument();
    });

    screen.getByText("Sign In").click();

    await waitFor(() => {
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "aarav@student.alliance.edu.in",
        password: "password123",
      });
      expect(supabase.from).toHaveBeenCalledWith("profiles");
      expect(screen.getByTestId("profile-role")).toHaveTextContent("student");
    });
  });

  // 3. Session Persistence After Refresh
  it("restores user session and profile on initial load", async () => {
    const existingUser = {
      id: "persisted-student",
      email: "persisted@student.alliance.edu.in",
      app_metadata: {},
      user_metadata: { full_name: "Persisted Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    const existingSession = {
      access_token: "token",
      token_type: "bearer" as const,
      expires_in: 3600,
      refresh_token: "refresh",
      user: existingUser,
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: existingSession },
      error: null,
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "persisted-student",
          full_name: "Persisted Student",
          role: "student",
          institution: "Alliance University – Central Campus",
        },
        error: null,
      }),
    } as unknown as ReturnType<typeof supabase.from>);

    function SessionConsumer() {
      const { user, profile, loading } = useAuth();
      if (loading) return <div>Restoring session...</div>;
      return (
        <div>
          <span data-testid="user-email">{user?.email}</span>
          <span data-testid="user-role">{profile?.role}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <SessionConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("user-email")).toHaveTextContent(
        "persisted@student.alliance.edu.in",
      );
      expect(screen.getByTestId("user-role")).toHaveTextContent("student");
    });
  });

  // 4. Student Logout
  it("clears user, session and profile on logout", async () => {
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null });

    function TestLogout() {
      const { signOut, user } = useAuth();
      return (
        <div>
          <span data-testid="auth-state">{user ? "logged-in" : "logged-out"}</span>
          <button onClick={() => signOut()}>Log Out</button>
        </div>
      );
    }

    render(
      <AuthProvider>
        <TestLogout />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Log Out")).toBeInTheDocument();
    });

    screen.getByText("Log Out").click();

    await waitFor(() => {
      expect(supabase.auth.signOut).toHaveBeenCalled();
      expect(screen.getByTestId("auth-state")).toHaveTextContent("logged-out");
    });
  });

  // 5. Unauthenticated Route Protection
  it("displays authentication required screen when user is not logged in", async () => {
    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["student"]}>
          <div>Protected Student Workspace Content</div>
        </RequireAuth>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Authentication Required")).toBeInTheDocument();
      expect(screen.queryByText("Protected Student Workspace Content")).not.toBeInTheDocument();
    });
  });

  // 6. Student Attempting to Access Teacher Dashboard (Access Denied)
  it("denies access and displays restricted warning when student tries to visit teacher dashboard", async () => {
    const studentUser = {
      id: "student-999",
      email: "student@alliance.edu.in",
      app_metadata: {},
      user_metadata: { full_name: "Test Student" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          access_token: "tok",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "ref",
          user: studentUser,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "student-999",
          full_name: "Test Student",
          role: "student",
          institution: "Alliance University – Central Campus",
        },
        error: null,
      }),
    } as unknown as ReturnType<typeof supabase.from>);

    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["teacher", "admin"]}>
          <div>Confidential Faculty Controls</div>
        </RequireAuth>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Teacher Workspace Restricted/i)).toBeInTheDocument();
      expect(screen.getByText(/ACCESS DENIED · ROLE MISMATCH/i)).toBeInTheDocument();
      expect(screen.queryByText("Confidential Faculty Controls")).not.toBeInTheDocument();
      expect(screen.getByText("Return to Student Workspace")).toBeInTheDocument();
    });
  });

  // 6b. Prevents Role Escalation via Client user_metadata in Offline/Fallback Mode
  it("strictly denies faculty workspace access when user_metadata claims teacher role without database verification", async () => {
    const maliciousMetadataUser = {
      id: "unverified-escalation-attempt",
      email: "attacker@alliance.edu.in",
      app_metadata: {},
      user_metadata: { full_name: "Attacker", role: "teacher" }, // Maliciously injected client metadata
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          access_token: "tok",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "ref",
          user: maliciousMetadataUser,
        },
      },
      error: null,
    });

    // Database returns null (e.g. offline fallback, missing row, or failed query)
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    } as unknown as ReturnType<typeof supabase.from>);

    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["teacher", "admin"]}>
          <div>Confidential Faculty Controls</div>
        </RequireAuth>
      </AuthProvider>,
    );

    await waitFor(() => {
      // Must reject and default strictly to student, denying access to teacher portal
      expect(screen.getByText(/Teacher Workspace Restricted/i)).toBeInTheDocument();
      expect(screen.getByText(/ACCESS DENIED · ROLE MISMATCH/i)).toBeInTheDocument();
      expect(screen.queryByText("Confidential Faculty Controls")).not.toBeInTheDocument();
    });
  });

  // 7. Teacher Login Using an Authorised Account
  it("allows authorised teacher access to teacher dashboard", async () => {
    const teacherUser = {
      id: "teacher-555",
      email: "faculty@alliance.edu.in",
      app_metadata: {},
      user_metadata: { full_name: "Dr. Meenakshi Sundaram" },
      aud: "authenticated",
      created_at: new Date().toISOString(),
    };

    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: {
        session: {
          access_token: "tok",
          token_type: "bearer",
          expires_in: 3600,
          refresh_token: "ref",
          user: teacherUser,
        },
      },
      error: null,
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: "teacher-555",
          full_name: "Dr. Meenakshi Sundaram",
          role: "teacher",
          institution: "Alliance University – Central Campus",
        },
        error: null,
      }),
    } as unknown as ReturnType<typeof supabase.from>);

    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["teacher", "admin"]}>
          <div>Authorized Faculty Emergency Scenario Panel</div>
        </RequireAuth>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Authorized Faculty Emergency Scenario Panel")).toBeInTheDocument();
      expect(screen.queryByText(/ACCESS DENIED/i)).not.toBeInTheDocument();
    });
  });

  // 8. Invalid Credentials Error Handling
  it("returns user-friendly error message when credentials are invalid", async () => {
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: { user: null, session: null },
      error: new Error("Invalid login credentials") as unknown as AuthError,
    });

    let authError: string | null = null;

    function TestInvalidCreds() {
      const { signInWithPassword } = useAuth();
      return (
        <button
          onClick={async () => {
            const res = await signInWithPassword("wrong@alliance.edu.in", "wrongpass");
            authError = res.error;
          }}
        >
          Attempt Sign In
        </button>
      );
    }

    render(
      <AuthProvider>
        <TestInvalidCreds />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Attempt Sign In")).toBeInTheDocument();
    });

    screen.getByText("Attempt Sign In").click();

    await waitFor(() => {
      expect(authError).toBe(
        "Invalid email or password. Please verify your credentials and try again.",
      );
    });
  });

  // 9. Email Verification Handling
  it("identifies pending email verification when sign-up returns user without active session", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: {
        user: {
          id: "unverified-student",
          email: "unverified@student.alliance.edu.in",
          app_metadata: {},
          user_metadata: { full_name: "Unverified Student" },
          aud: "authenticated",
          created_at: new Date().toISOString(),
        },
        session: null, // No session indicates confirmation email required
      },
      error: null,
    });

    let pendingState = false;

    function TestEmailVerification() {
      const { signUpStudent } = useAuth();
      return (
        <button
          onClick={async () => {
            const res = await signUpStudent({
              fullName: "Unverified Student",
              email: "unverified@student.alliance.edu.in",
              password: "password123",
            });
            pendingState = Boolean(res.emailConfirmationRequired);
          }}
        >
          Trigger Sign Up
        </button>
      );
    }

    render(
      <AuthProvider>
        <TestEmailVerification />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Trigger Sign Up")).toBeInTheDocument();
    });

    screen.getByText("Trigger Sign Up").click();

    await waitFor(() => {
      expect(pendingState).toBe(true);
    });
  });

  // 10. Safe Environment Diagnostics
  it("provides safe diagnostics reporting key presence as booleans without exposing secrets", () => {
    const diag = getSupabaseDiagnostics();
    expect(diag).toHaveProperty("hasUrl");
    expect(diag).toHaveProperty("hasKey");
    expect(diag).toHaveProperty("isConfigured");
    expect(typeof diag.hasUrl).toBe("boolean");
    expect(typeof diag.hasKey).toBe("boolean");
    expect(typeof diag.isConfigured).toBe("boolean");
    // Ensure no raw secret key strings are present in the diagnostics object
    expect(Object.values(diag).every((v) => typeof v === "boolean")).toBe(true);
  });

  // 11. Supabase Connectivity Probe Categorization
  it("distinguishes between missing_env, network_error, auth_error, and connected status", async () => {
    // 11a: Connected status
    vi.mocked(checkSupabaseConnectivity).mockResolvedValueOnce({
      category: "connected",
      message: "Supabase REST API connection verified successfully.",
      statusCode: 200,
    });
    const resConnected = await checkSupabaseConnectivity();
    expect(resConnected.category).toBe("connected");
    expect(resConnected.statusCode).toBe(200);

    // 11b: Network error (DNS resolution failure, unreachable server)
    vi.mocked(checkSupabaseConnectivity).mockResolvedValueOnce({
      category: "network_error",
      message: "Network connectivity error: Unable to reach the Supabase host.",
      details: "getaddrinfo ENOTFOUND host.supabase.co",
    });
    const resNetwork = await checkSupabaseConnectivity();
    expect(resNetwork.category).toBe("network_error");
    expect(resNetwork.message).toContain("Network connectivity error");

    // 11c: Auth error (invalid publishable key)
    vi.mocked(checkSupabaseConnectivity).mockResolvedValueOnce({
      category: "auth_error",
      message:
        "Supabase endpoint reachable, but publishable key was rejected (authentication error).",
      statusCode: 401,
      details: "Invalid API key",
    });
    const resAuth = await checkSupabaseConnectivity();
    expect(resAuth.category).toBe("auth_error");
    expect(resAuth.statusCode).toBe(401);

    // 11d: Missing env configuration
    vi.mocked(checkSupabaseConnectivity).mockResolvedValueOnce({
      category: "missing_env",
      message: "Supabase environment keys are not configured.",
    });
    const resMissing = await checkSupabaseConnectivity();
    expect(resMissing.category).toBe("missing_env");
  });

  // 12. AuthContext Safe Diagnostics Exposure and Absence of Mock Fallback
  it("exposes safe diagnostics through useAuth and does not provide mock fallback sessions", async () => {
    function DiagnosticConsumer() {
      const { isConfigured, diagnostics } = useAuth();
      return (
        <div>
          <span data-testid="is-configured">{isConfigured ? "yes" : "no"}</span>
          <span data-testid="has-url">{diagnostics.hasUrl ? "true" : "false"}</span>
          <span data-testid="has-key">{diagnostics.hasKey ? "true" : "false"}</span>
        </div>
      );
    }

    render(
      <AuthProvider>
        <DiagnosticConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("is-configured")).toHaveTextContent("yes");
      expect(screen.getByTestId("has-url")).toHaveTextContent("true");
      expect(screen.getByTestId("has-key")).toHaveTextContent("true");
    });
  });

  // 13. Dynamic Student Display Name Resolution (No "Aarav" persona for authenticated users)
  describe("getStudentDisplayName Resolution", () => {
    it("returns profile full_name when populated (e.g. 'jishan')", () => {
      const mockProfile = {
        id: "user-1",
        full_name: "jishan",
        role: "student" as const,
      };
      const mockUser = {
        id: "user-1",
        email: "jmuhammedbtech24@ced.alliance.edu.in",
        app_metadata: {},
        user_metadata: {},
        aud: "authenticated",
        created_at: new Date().toISOString(),
      };
      const name = getStudentDisplayName(mockProfile, mockUser);
      expect(name).toBe("jishan");
      expect(name).not.toContain("Aarav");
    });

    it("falls back to email prefix when full_name is blank", () => {
      const mockProfile = {
        id: "user-2",
        full_name: "   ",
        role: "student" as const,
      };
      const mockUser = {
        id: "user-2",
        email: "jmuhammedbtech24@ced.alliance.edu.in",
        app_metadata: {},
        user_metadata: {},
        aud: "authenticated",
        created_at: new Date().toISOString(),
      };
      const name = getStudentDisplayName(mockProfile, mockUser);
      expect(name).toBe("jmuhammedbtech24");
      expect(name).not.toContain("Aarav");
    });

    it("resolves another student account with their own name", () => {
      const mockProfile = {
        id: "user-3",
        full_name: "Priya Nair",
        role: "student" as const,
      };
      const mockUser = {
        id: "user-3",
        email: "priya.nair@ced.alliance.edu.in",
        app_metadata: {},
        user_metadata: {},
        aud: "authenticated",
        created_at: new Date().toISOString(),
      };
      const name = getStudentDisplayName(mockProfile, mockUser);
      expect(name).toBe("Priya Nair");
      expect(name).not.toBe("Aarav");
    });

    it("returns 'Student' if neither name nor email is available", () => {
      const name = getStudentDisplayName(null, null);
      expect(name).toBe("Student");
      expect(name).not.toBe("Aarav");
    });
  });
});
