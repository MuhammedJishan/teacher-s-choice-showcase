import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { routeTree } from "@/routeTree.gen";
import { Route as FacultyDemoRouteDef } from "@/routes/faculty-demo";
import { Route as LoginRouteDef } from "@/routes/login";
import { RequireAuth } from "@/components/auth-guard";
import { AuthProvider } from "@/lib/auth-context";
import { toast } from "sonner";

// Mock Supabase
vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    isSupabaseConfigured: false,
    getSupabaseDiagnostics: vi.fn(() => ({
      hasUrl: false,
      hasKey: false,
      isConfigured: false,
    })),
    checkSupabaseConnectivity: vi.fn(async () => ({
      category: "disconnected" as const,
      message: "Supabase not configured.",
      statusCode: 0,
    })),
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn(),
      },
      from: vi.fn(),
    },
  };
});

// Mock Recharts ResponsiveContainer to avoid SVG sizing errors in JSDOM
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div data-testid="responsive-container" style={{ width: 500, height: 300 }}>
        {children}
      </div>
    ),
  };
});

// Mock sonner toast
vi.mock("sonner", () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

// Mock @tanstack/react-router Link & useNavigate
vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({
      children,
      to,
      ...props
    }: {
      children: ReactNode;
      to: string;
      [key: string]: unknown;
    }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
    useNavigate: () => vi.fn(),
    useRouterState: () => ({ location: { pathname: "/faculty-demo" } }),
    useSearch: () => ({ redirect: undefined }),
  };
});

describe("ReadySphere — Faculty Demo Mode (Presentation Build)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (LoginRouteDef as unknown as { useSearch?: () => { redirect: undefined } }).useSearch = () => ({
      redirect: undefined,
    });
  });

  it("registers /faculty-demo in the router tree without falling back to 404 or root", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });

    const matches = router.matchRoutes("/faculty-demo");
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.at(-1)?.routeId).toBe("/faculty-demo");
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("renders Faculty Demo Mode with persistent top banner and demonstration indicators", () => {
    const Component = FacultyDemoRouteDef.options.component!;
    render(<Component />);

    // 1. Persistent Top Warning Banner
    const banner = screen.getByTestId("faculty-demo-banner");
    expect(banner).toBeDefined();
    expect(banner.textContent).toContain("FACULTY DEMO MODE");
    expect(banner.textContent).toContain("Sample Data Only · Strictly Read-Only");
    expect(banner.textContent).toContain("Exit Demo / Sign In");

    // 2. Demo Persona Indicator
    expect(screen.getAllByText(/Dr\. Kavita Rao/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Alliance University/i)).toBeDefined();

    // 3. Stat Cards on Overview
    expect(screen.getByText("Sample Students")).toBeDefined();
    expect(screen.getByText("Readiness Index")).toBeDefined();
    expect(screen.getByText("Total Drills Logged")).toBeDefined();
    expect(screen.getByText("IoT Telemetry Nodes")).toBeDefined();
  });

  it("supports sub-tab switching between Overview, Students, Modules, Simulations, Reports, and IoT Hub", () => {
    const Component = FacultyDemoRouteDef.options.component!;
    render(<Component />);

    // Click Student Roster tab
    const studentsTab = screen.getByRole("button", { name: /Student Roster/i });
    fireEvent.click(studentsTab);

    // Verify student table header and sample students
    expect(screen.getByText("Student Performance & Safety Roster")).toBeDefined();
    expect(screen.getByText("Priya Nair")).toBeDefined();
    expect(screen.getByText("Aarav Sharma")).toBeDefined();

    // Click Disaster Tracks tab
    const modulesTab = screen.getByRole("button", { name: /Disaster Tracks/i });
    fireEvent.click(modulesTab);
    expect(screen.getByText("Fire Safety")).toBeDefined();
    expect(screen.getByText("Earthquake Preparedness")).toBeDefined();
    expect(screen.getByText("Flood Preparedness")).toBeDefined();

    // Click Active Drills tab
    const drillsTab = screen.getByRole("button", { name: /Active Drills/i });
    fireEvent.click(drillsTab);
    expect(screen.getByText("Campus Safety Drills & CAD Scenarios")).toBeDefined();
    expect(screen.getByText("Classroom Evacuation")).toBeDefined();

    // Click Reports & CSV Export tab
    const reportsTab = screen.getByRole("button", { name: /Reports & CSV Export/i });
    fireEvent.click(reportsTab);
    expect(screen.getByText("Safety Analytics & Synthetic Reports")).toBeDefined();
    expect(screen.getAllByText(/Download Sample Safety Report \(CSV\)/i).length).toBeGreaterThan(0);

    // Click Virtual IoT & Floor Plan tab
    const iotTab = screen.getByRole("button", { name: /Virtual IoT & Floor Plan/i });
    fireEvent.click(iotTab);
    expect(screen.getByText("Virtual IoT Sensors & Campus Floor Plan")).toBeDefined();
  });

  it("filters synthetic students by search query and cohort in Student Roster", () => {
    const Component = FacultyDemoRouteDef.options.component!;
    render(<Component />);

    fireEvent.click(screen.getByRole("button", { name: /Student Roster/i }));

    const searchInput = screen.getByPlaceholderText(/Search students by name or class/i);
    fireEvent.change(searchInput, { target: { value: "Priya" } });

    expect(screen.getByText("Priya Nair")).toBeDefined();
    expect(screen.queryByText("Dev Malhotra")).toBeNull();

    // Clear search and filter by cohort Grade 10 - A
    fireEvent.change(searchInput, { target: { value: "" } });
    const grade10Btn = screen.getByRole("button", { name: /Grade 10 – A/i });
    fireEvent.click(grade10Btn);

    expect(screen.getByText("Dev Malhotra")).toBeDefined();
    expect(screen.queryByText("Priya Nair")).toBeNull();
  });

  it("prevents database writes and notifies user of read-only mode on modification attempts", () => {
    const Component = FacultyDemoRouteDef.options.component!;
    render(<Component />);

    fireEvent.click(screen.getByRole("button", { name: /Student Roster/i }));

    const enrollBtn = screen.getByRole("button", { name: /\+ Enroll Student/i });
    fireEvent.click(enrollBtn);

    expect(toast.info).toHaveBeenCalledWith(
      expect.stringContaining("Read-Only Faculty Demo. Adding a student is disabled"),
    );
  });

  it("allows simulated drill tests in local memory without errors", () => {
    const Component = FacultyDemoRouteDef.options.component!;
    render(<Component />);

    fireEvent.click(screen.getByRole("button", { name: /Active Drills/i }));

    const drillTestBtns = screen.getAllByRole("button", { name: /Run Drill Test/i });
    expect(drillTestBtns.length).toBeGreaterThan(0);

    const firstDrillTestBtn = drillTestBtns[0];
    if (!firstDrillTestBtn) {
      throw new Error("Expected at least one Run Drill Test button");
    }

    fireEvent.click(firstDrillTestBtn);
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Simulated drill"));
  });

  it("triggers synthetic CSV report download safely in the browser", () => {
    const Component = FacultyDemoRouteDef.options.component!;
    render(<Component />);

    // Mock document.createElement and click
    const clickMock = vi.fn();
    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const element = originalCreateElement(tagName);
      if (tagName.toLowerCase() === "a") {
        element.click = clickMock;
      }
      return element;
    });

    fireEvent.click(screen.getByRole("button", { name: /Download Sample Report \(CSV\)/i }));

    expect(clickMock).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(
      expect.stringContaining("Sample Faculty Safety Report CSV downloaded successfully!"),
    );
  });

  it("displays Faculty Demo Mode links on the login page in both hero and faculty tab", async () => {
    const LoginComponent = LoginRouteDef.options.component!;
    render(
      <AuthProvider>
        <LoginComponent />
      </AuthProvider>,
    );

    // Hero section card
    const heroDemoBtn = screen.getByTestId("hero-faculty-demo-btn");
    expect(heroDemoBtn).toBeDefined();
    expect(heroDemoBtn.getAttribute("href")).toBe("/faculty-demo");

    // Switch to Faculty login tab
    const facultyTabBtn = screen.getByRole("button", { name: /Faculty/i });
    fireEvent.click(facultyTabBtn);

    // Faculty tab demo mode launcher
    const tabDemoBtn = screen.getByTestId("login-faculty-demo-btn");
    expect(tabDemoBtn).toBeDefined();
    expect(tabDemoBtn.getAttribute("href")).toBe("/faculty-demo");
  });

  it("ensures the authentic /teacher route remains strictly guarded against unauthenticated access", async () => {
    // Render RequireAuth with teacher role constraint when no session exists
    render(
      <AuthProvider>
        <RequireAuth allowedRoles={["teacher", "admin"]}>
          <div data-testid="protected-teacher-dashboard">Protected Faculty Secret</div>
        </RequireAuth>
      </AuthProvider>,
    );

    // The protected teacher dashboard content MUST NOT be displayed
    expect(screen.queryByTestId("protected-teacher-dashboard")).toBeNull();
  });
});
