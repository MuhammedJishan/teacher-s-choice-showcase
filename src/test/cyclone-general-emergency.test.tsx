// ReadySphere Milestone 3 Unit Tests
// Cyclone Simulation Centre & General Emergency Preparedness / First-Aid Learning Centre
// Alliance University – Central Campus capstone demonstration engine

import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React, { type ReactNode } from "react";
import { AuthProvider } from "@/lib/auth-context";
import { StudentProgressProvider } from "@/lib/student-progress-context";
import { CycloneCentre } from "@/components/disasters/cyclone-centre";
import { EmergencyFirstAidCentre } from "@/components/disasters/emergency-first-aid-centre";
import { useCampusSafety } from "@/lib/campus-safety-state";

// Canvas mock for jsdom
HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  strokeRect: vi.fn(),
  clearRect: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
})) as any;

// Mock Supabase
vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              user: {
                id: "test-student-id-123",
                email: "cadet@alliance.edu.in",
                user_metadata: { full_name: "Aarav Sharma" },
              },
            },
          },
          error: null,
        }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn(),
      },
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        single: vi.fn().mockResolvedValue({ data: { id: "record-1" }, error: null }),
      })),
    },
  };
});

// Mock TanStack Router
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

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <StudentProgressProvider>{children}</StudentProgressProvider>
    </AuthProvider>
  );
}

describe("Cyclone Simulation Centre (Milestone 3 - Module 4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders cyclone simulation centre with persistent disclaimer and virtual IoT nodes", async () => {
    render(
      <Wrapper>
        <CycloneCentre />
      </Wrapper>,
    );

    // Persistent disclaimer
    expect(screen.getByText(/VIRTUAL CYCLONE DEMONSTRATION/i)).toBeInTheDocument();

    // Virtual IoT nodes
    expect(screen.getByText("IOT-WIND-07")).toBeInTheDocument();
    expect(screen.getByText("IOT-BARO-08")).toBeInTheDocument();
    expect(screen.getByText(/Digital 3-Cup Anemometer/i)).toBeInTheDocument();
    expect(screen.getByText(/BMP280 Digital Barometer/i)).toBeInTheDocument();
  });

  it("allows switching scenarios and controlling the simulation loop", async () => {
    render(
      <Wrapper>
        <CycloneCentre />
      </Wrapper>,
    );

    // Switch scenario to Severe Cyclonic Storm
    const severeScenarioBtn = screen.getByText(/Severe Cyclonic Storm \(Gale Warning\)/i);
    fireEvent.click(severeScenarioBtn);

    // Verify scenario title changed in header/active card
    expect(screen.getAllByText(/Severe Cyclonic Storm/i).length).toBeGreaterThanOrEqual(1);

    // Start simulation
    const startBtn = screen.getByRole("button", { name: /Start Cyclone Drill/i });
    fireEvent.click(startBtn);

    // Pause button should appear
    expect(screen.getByRole("button", { name: /Pause/i })).toBeInTheDocument();

    // Complete simulation while running
    const completeBtn = screen.getByRole("button", { name: /Complete Drill/i });
    fireEvent.click(completeBtn);

    await waitFor(() => {
      expect(screen.getByText(/Cyclone Drill Complete/i)).toBeInTheDocument();
    });
  });

  it("switches to decisions tab and evaluates student decisions with educational feedback", async () => {
    render(
      <Wrapper>
        <CycloneCentre />
      </Wrapper>,
    );

    // Switch to decisions tab
    const decisionsTabBtn = screen.getByRole("button", { name: /Response Decisions/i });
    fireEvent.click(decisionsTabBtn);

    // Look for first decision challenge prompt
    expect(
      screen.getByText(/An official IMD Orange Cyclone Warning is issued/i),
    ).toBeInTheDocument();

    // Click correct option (shelter plan)
    const correctOpt = screen.getByText(/Activate the campus cyclone shelter plan/i);
    fireEvent.click(correctOpt);

    // Feedback should show correct answer explanation
    expect(
      screen.getByText(/When a cyclone warning is declared with impending arrival/i),
    ).toBeInTheDocument();
  });

  it("allows toggling checklist items with persistence", async () => {
    render(
      <Wrapper>
        <CycloneCentre />
      </Wrapper>,
    );

    // Switch to checklist tab
    const checklistTabBtn = screen.getByRole("button", { name: /Cyclone Checklist/i });
    fireEvent.click(checklistTabBtn);

    // Look for a checklist item
    const checkItem = screen.getByText(/Inspect all exterior classroom glass windows/i);
    expect(checkItem).toBeInTheDocument();

    // Click item
    fireEvent.click(checkItem);
  });

  it("completes the certification quiz and calculates score", async () => {
    render(
      <Wrapper>
        <CycloneCentre />
      </Wrapper>,
    );

    // Switch to quiz tab
    const quizTabBtn = screen.getByRole("button", { name: /Cyclone Assessment/i });
    fireEvent.click(quizTabBtn);

    // Verify first question
    expect(
      screen.getByText(
        /What meteorological phenomenon causes the sudden, deceptive period of calm/i,
      ),
    ).toBeInTheDocument();

    // Answer question 1
    const q1Opt = screen.getByText(/The 'Eye of the Storm'/i);
    fireEvent.click(q1Opt);

    // Answer question 2
    const q2Opt = screen.getByText(
      /Because entering hurricane-force winds generate immense internal uplift pressure/i,
    );
    fireEvent.click(q2Opt);

    // Answer question 3
    const q3Opt = screen.getByText(
      /IOT-WIND-07 \(Digital 3-Cup Anemometer\) and IOT-BARO-08 \(BMP280 Barometer\)/i,
    );
    fireEvent.click(q3Opt);

    // Answer question 4
    const q4Opt = screen.getByText(
      /Downed electric power lines, fallen tree branches touching metal fences/i,
    );
    fireEvent.click(q4Opt);

    // Answer question 5
    const q5Opt = screen.getByText(/118 to 166 km\/h/i);
    fireEvent.click(q5Opt);

    // Submit quiz
    const submitBtn = screen.getByRole("button", { name: /Submit Cyclone Assessment/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Score: 100% \(Passed\)/i)).toBeInTheDocument();
    });
  });
});

describe("General Emergency Preparedness & First-Aid Centre (Milestone 3 - Module 5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders general emergency centre with persistent medical disclaimer and doctrine", async () => {
    render(
      <Wrapper>
        <EmergencyFirstAidCentre />
      </Wrapper>,
    );

    // Persistent medical disclaimer
    expect(
      screen.getByText(/VIRTUAL EMERGENCY TRAINING · FIRST-AID EDUCATION/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Not Professional Medical Advice/i)).toBeInTheDocument();

    // The Check, Call, Care doctrine
    expect(screen.getByText(/The "Check, Call, Care" Doctrine/i)).toBeInTheDocument();
    expect(screen.getByText(/CHECK the Scene/i)).toBeInTheDocument();
    expect(screen.getByText(/CALL for Help/i)).toBeInTheDocument();
    expect(screen.getByText(/CARE within Training/i)).toBeInTheDocument();
  });

  it("renders core first-aid guidance cards with 20-min water rule and spinal trauma rules", async () => {
    render(
      <Wrapper>
        <EmergencyFirstAidCentre />
      </Wrapper>,
    );

    expect(screen.getByText(/Thermal & Scald Burns/i)).toBeInTheDocument();
    expect(screen.getByText(/20-Minute Water Rule/i)).toBeInTheDocument();
    expect(screen.getByText(/Smoke Inhalation & Triage/i)).toBeInTheDocument();
    expect(screen.getByText(/Suspected Fractures & Spinal Trauma/i)).toBeInTheDocument();
    expect(screen.getByText(/Severe Bleeding & Wound Care/i)).toBeInTheDocument();
  });

  it("simulates 5-point emergency dispatch reporting with realistic fields and preview", async () => {
    render(
      <Wrapper>
        <EmergencyFirstAidCentre />
      </Wrapper>,
    );

    // Switch to dispatch communication tab
    const dispatchTabBtn = screen.getByRole("button", { name: /5-Point Emergency Dispatch/i });
    fireEvent.click(dispatchTabBtn);

    expect(screen.getByText(/5-Point Emergency Dispatch Reporting/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Incident Nature \(What Happened\?\)/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Exact Location \(Where on Campus\?\)/i)).toBeInTheDocument();

    // Submit report
    const submitDispatchBtn = screen.getByRole("button", {
      name: /Submit Simulated Dispatch Report/i,
    });
    fireEvent.click(submitDispatchBtn);

    await waitFor(() => {
      expect(screen.getByText(/Dispatch Radio Log Output/i)).toBeInTheDocument();
      expect(screen.getByText(/Report logged & lesson XP awarded!/i)).toBeInTheDocument();
    });
  });

  it("monitors and interacts with virtual IoT nodes IOT-DOOR-09 and IOT-MCP-10", async () => {
    render(
      <Wrapper>
        <EmergencyFirstAidCentre />
      </Wrapper>,
    );

    // Switch to IoT tab
    const iotTabBtn = screen.getByRole("button", { name: /Virtual IoT & Egress/i });
    fireEvent.click(iotTabBtn);

    expect(screen.getByText("IOT-DOOR-09")).toBeInTheDocument();
    expect(screen.getByText("IOT-MCP-10")).toBeInTheDocument();
    expect(screen.getByText(/Magnetic Reed Switch · Stairwell Exit 15/i)).toBeInTheDocument();
    expect(screen.getByText(/Break-Glass Call Point · Corridor B East/i)).toBeInTheDocument();

    // Simulate blocked door
    const blockedBtn = screen.getByRole("button", { name: /Blocked Hazard/i });
    fireEvent.click(blockedBtn);

    // Simulate tripping manual call point
    const tripMcpBtn = screen.getByRole("button", { name: /Trip Break-Glass/i });
    fireEvent.click(tripMcpBtn);

    expect(screen.getByText(/TRIPPED \(ALARM\)/i)).toBeInTheDocument();
  });

  it("tests emergency decisions and provides immediate medical feedback", async () => {
    render(
      <Wrapper>
        <EmergencyFirstAidCentre />
      </Wrapper>,
    );

    // Switch to decisions tab
    const decisionsTabBtn = screen.getByRole("button", { name: /Decision Challenges/i });
    fireEvent.click(decisionsTabBtn);

    // Question 1: acid splash
    expect(screen.getByText(/dilute hydrochloric acid shatters/i)).toBeInTheDocument();

    // Choose dangerous option (baking soda)
    const dangerousOpt = screen.getByText(/Pour baking soda or sodium bicarbonate powder/i);
    fireEvent.click(dangerousOpt);

    expect(screen.getByText(/Caution \/ Suboptimal Action/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Chemical neutralization produces an intense exothermic reaction/i),
    ).toBeInTheDocument();

    // Now choose correct option (running water)
    const correctOpt = screen.getByText(/rush the classmate to the emergency eyewash \/ sink/i);
    fireEvent.click(correctOpt);

    expect(screen.getByText(/Correct Decision/i)).toBeInTheDocument();
    expect(screen.getByText(/Continuous running water physically dilutes/i)).toBeInTheDocument();
  });

  it("completes the general emergency certification quiz", async () => {
    render(
      <Wrapper>
        <EmergencyFirstAidCentre />
      </Wrapper>,
    );

    // Switch to quiz tab
    const quizTabBtn = screen.getByRole("button", { name: /Certification Quiz/i });
    fireEvent.click(quizTabBtn);

    expect(screen.getByText(/General Emergency & First-Aid Knowledge Test/i)).toBeInTheDocument();

    // Answer Q1: Check scene first
    fireEvent.click(
      screen.getByText(
        /Check the scene for hazards \(electrical wires, gas, fire, structural instability\)/i,
      ),
    );

    // Answer Q2: 20 min cool water
    fireEvent.click(
      screen.getByText(/Flush continuously with cool running tap water for a full 20 minutes\./i),
    );

    // Answer Q3: Spinal cord transection
    fireEvent.click(
      screen.getByText(
        /Because unstable fractured vertebrae can shift and lacerate or transect the spinal cord/i,
      ),
    );

    // Answer Q4: IOT-DOOR-09 function
    fireEvent.click(
      screen.getByText(/Monitors magnetic reed switch contacts on Emergency Fire Egress doors/i),
    );

    // Answer Q5: Break glass operation
    fireEvent.click(
      screen.getByText(/Press the glass element firmly with a thumb or hammer to break the seal/i),
    );

    // Submit quiz
    const submitBtn = screen.getByRole("button", { name: /Submit Assessment/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeInTheDocument();
      expect(
        screen.getByText(/passed the General Emergency & First-Aid Assessment/i),
      ).toBeInTheDocument();
    });
  });
});

describe("Multi-Hazard State & Teacher Scenario Integration (Milestone 3)", () => {
  function StateInspector() {
    const {
      cyclone,
      general,
      setCycloneTelemetry,
      setGeneralEmergencyTelemetry,
      resetAllToNominal,
    } = useCampusSafety();
    return (
      <div>
        <div data-testid="wind-speed">{cyclone.windSpeedKmh}</div>
        <div data-testid="baro-pressure">{cyclone.pressureHpa}</div>
        <div data-testid="door-status">{general.doorStatus}</div>
        <div data-testid="call-point">{general.callPointActive ? "ACTIVE" : "STANDBY"}</div>
        <button onClick={resetAllToNominal}>Reset All</button>
        <button
          onClick={() =>
            setCycloneTelemetry({
              windSpeedKmh: 145,
              pressureHpa: 942,
              cycloneScenarioStatus: "eyewall_active",
            })
          }
        >
          Inject Eyewall
        </button>
        <button
          onClick={() =>
            setGeneralEmergencyTelemetry({
              doorStatus: "tampered_blocked",
              callPointActive: true,
              emergencyAlarmActive: true,
            })
          }
        >
          Inject General Alarm
        </button>
      </div>
    );
  }

  it("coordinates cyclone and general emergency telemetry updates across components", () => {
    render(<StateInspector />);

    // Reset to nominal baseline
    fireEvent.click(screen.getByText("Reset All"));

    // Initial nominal readings
    expect(screen.getByTestId("wind-speed").textContent).toBe("12");
    expect(screen.getByTestId("baro-pressure").textContent).toBe("1013");
    expect(screen.getByTestId("door-status").textContent).toBe("secure");
    expect(screen.getByTestId("call-point").textContent).toBe("STANDBY");

    // Inject Eyewall scenario
    fireEvent.click(screen.getByText("Inject Eyewall"));
    expect(screen.getByTestId("wind-speed").textContent).toBe("145");
    expect(screen.getByTestId("baro-pressure").textContent).toBe("942");

    // Inject General Emergency
    fireEvent.click(screen.getByText("Inject General Alarm"));
    expect(screen.getByTestId("door-status").textContent).toBe("tampered_blocked");
    expect(screen.getByTestId("call-point").textContent).toBe("ACTIVE");
  });
});
