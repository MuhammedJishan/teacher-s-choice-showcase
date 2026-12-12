import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import React, { type ReactNode } from "react";
import { AuthProvider } from "@/lib/auth-context";
import { StudentProgressProvider } from "@/lib/student-progress-context";
import { EarthquakeCentre } from "@/components/disasters/earthquake-centre";
import { FloodCentre } from "@/components/disasters/flood-centre";
import { useCampusSafety } from "@/lib/campus-safety-state";

// Canvas mock for jsdom
HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  strokeRect: vi.fn(),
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
                email: "student@alliance.edu.in",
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

describe("Earthquake Simulation Centre (Milestone 2 - Part A)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the earthquake simulation centre with persistent disclaimer and IoT cards", async () => {
    render(
      <Wrapper>
        <EarthquakeCentre />
      </Wrapper>,
    );

    // Disclaimer
    expect(
      screen.getByText(/VIRTUAL SEISMIC DEMONSTRATION – SIMULATED TELEMETRY/i),
    ).toBeInTheDocument();

    // Virtual IoT nodes
    expect(screen.getByText("IOT-SEIS-03")).toBeInTheDocument();
    expect(screen.getByText("IOT-TILT-04")).toBeInTheDocument();
    expect(screen.getByText(/ADXL345 Seismic Accelerometer/i)).toBeInTheDocument();
    expect(screen.getByText(/MPU-6050 Structural Tilt Sensor/i)).toBeInTheDocument();
  });

  it("starts and pauses earthquake simulation drill updating telemetry", async () => {
    render(
      <Wrapper>
        <EarthquakeCentre />
      </Wrapper>,
    );

    const startBtn = screen.getByRole("button", { name: /Start Earthquake Drill/i });
    fireEvent.click(startBtn);

    // Button transitions to Pause Drill
    expect(screen.getByRole("button", { name: /Pause Drill/i })).toBeInTheDocument();

    // Pause drill
    const pauseBtn = screen.getByRole("button", { name: /Pause Drill/i });
    fireEvent.click(pauseBtn);
    expect(screen.getByRole("button", { name: /Start Earthquake Drill/i })).toBeInTheDocument();
  });

  it("switches to Drop, Cover & Hold tab and handles interactive decision", async () => {
    render(
      <Wrapper>
        <EarthquakeCentre />
      </Wrapper>,
    );

    // Switch to Drop, Cover & Hold tab
    const dchTab = screen.getByRole("button", { name: /Drop, Cover & Hold/i });
    fireEvent.click(dchTab);

    // Verify 4 steps rendered
    expect(screen.getByText("1. DROP")).toBeInTheDocument();
    expect(screen.getByText("2. COVER")).toBeInTheDocument();
    expect(screen.getByText("3. PROTECT")).toBeInTheDocument();
    expect(screen.getByText("4. HOLD ON")).toBeInTheDocument();

    // Answer decision correctly
    const correctOpt = screen.getByText(
      /Option B: Drop immediately under your computer workstation/i,
    );
    fireEvent.click(correctOpt);

    expect(
      screen.getByText(/Activity Completed! Lesson progress saved to database/i),
    ).toBeInTheDocument();
  });

  it("identifies classroom hazards in the Hazard Spotting scene", async () => {
    render(
      <Wrapper>
        <EarthquakeCentre />
      </Wrapper>,
    );

    const hazardTab = screen.getByRole("button", { name: /Hazard Spotting Scene/i });
    fireEvent.click(hazardTab);

    const cabinetBtn = screen.getByText("Unanchored Chemical Storage Cabinet");
    fireEvent.click(cabinetBtn);

    // Shows explanation and mitigation
    expect(
      screen.getByText(/Tall, heavy reagent cabinets without seismic wall anchors/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Anchor heavy cabinets to structural wall studs/i)).toBeInTheDocument();
  });

  it("evaluates post-earthquake decision questions and displays immediate feedback", async () => {
    render(
      <Wrapper>
        <EarthquakeCentre />
      </Wrapper>,
    );

    const decisionsTab = screen.getByRole("button", { name: /Post-Quake Decisions/i });
    fireEvent.click(decisionsTab);

    // Select correct option for question 1
    const correctBtn = screen.getByText(/Count to 60, check for injuries and immediate hazards/i);
    fireEvent.click(correctBtn);

    expect(screen.getByText(/Aftershocks often follow primary tremors/i)).toBeInTheDocument();
  });

  it("completes earthquake safety quiz and displays score with retake option", async () => {
    render(
      <Wrapper>
        <EarthquakeCentre />
      </Wrapper>,
    );

    const quizTab = screen.getByRole("button", { name: /Earthquake Assessment/i });
    fireEvent.click(quizTab);

    // Answer questions
    const q1Correct = screen.getByText(
      /Drop to hands and knees, Cover head\/neck under a sturdy desk, Protect, and Hold On/i,
    );
    fireEvent.click(q1Correct);

    const q2Correct = screen.getByText(
      /Because exterior building facades, glass windows, parapets, and masonry/i,
    );
    fireEvent.click(q2Correct);

    const q3Correct = screen.getByText(
      /No\. Virtual IoT sensors provide educational telemetry approximations/i,
    );
    fireEvent.click(q3Correct);

    const q4Correct = screen.getByText(/Gal \(cm\/s²\) measures localized shaking acceleration/i);
    fireEvent.click(q4Correct);

    const q5Correct = screen.getByText(
      /An open sports ground, football field, or clear parking area/i,
    );
    fireEvent.click(q5Correct);

    // Submit quiz
    const submitBtn = screen.getByRole("button", { name: /Submit Earthquake Assessment/i });
    fireEvent.click(submitBtn);

    // Score display & explanation
    expect(screen.getByText(/Score: 100% \(Passed\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retake Quiz/i })).toBeInTheDocument();
  });
});

describe("Flood Simulation Centre (Milestone 2 - Part B)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the flood simulation centre with persistent disclaimer and hydrological devices", async () => {
    render(
      <Wrapper>
        <FloodCentre />
      </Wrapper>,
    );

    // Disclaimer
    expect(
      screen.getByText(/VIRTUAL FLOOD DEMONSTRATION – SIMULATED HYDROLOGY/i),
    ).toBeInTheDocument();

    // Virtual IoT nodes
    expect(screen.getByText("IOT-FLOD-05")).toBeInTheDocument();
    expect(screen.getByText("IOT-RAIN-06")).toBeInTheDocument();
    expect(screen.getByText(/HC-SR04 Ultrasonic Water Gauge/i)).toBeInTheDocument();
    expect(screen.getByText(/Tipping-Bucket Rain Gauge/i)).toBeInTheDocument();
  });

  it("starts and pauses flood simulation drill", async () => {
    render(
      <Wrapper>
        <FloodCentre />
      </Wrapper>,
    );

    const startBtn = screen.getByRole("button", { name: /Start Flood Drill/i });
    fireEvent.click(startBtn);

    // Button switches to pause
    expect(screen.getByRole("button", { name: /Pause Drill/i })).toBeInTheDocument();

    const pauseBtn = screen.getByRole("button", { name: /Pause Drill/i });
    fireEvent.click(pauseBtn);
    expect(screen.getByRole("button", { name: /Start Flood Drill/i })).toBeInTheDocument();
  });

  it("displays the three educational warning stages and their required protocols", async () => {
    render(
      <Wrapper>
        <FloodCentre />
      </Wrapper>,
    );

    const stagesTab = screen.getByRole("button", { name: /3-Tier Warning Stages/i });
    fireEvent.click(stagesTab);

    expect(screen.getByText("STAGE 1: ADVISORY")).toBeInTheDocument();
    expect(screen.getByText("STAGE 2: WARNING")).toBeInTheDocument();
    expect(screen.getByText("STAGE 3: SEVERE INUNDATION")).toBeInTheDocument();
  });

  it("inspects campus flood risk zones in the Risk Spotter tab", async () => {
    render(
      <Wrapper>
        <FloodCentre />
      </Wrapper>,
    );

    const riskTab = screen.getByRole("button", { name: /Campus Risk Spotter/i });
    fireEvent.click(riskTab);

    const culvertZone = screen.getByText("Stormwater Retention Basin & South Culvert");
    fireEvent.click(culvertZone);

    expect(screen.getByText(/Collects runoff from the entire academic quad/i)).toBeInTheDocument();
  });

  it("evaluates flood response decisions emphasizing 'Turn Around, Don't Drown'", async () => {
    render(
      <Wrapper>
        <FloodCentre />
      </Wrapper>,
    );

    const decisionsTab = screen.getByRole("button", { name: /Response Decisions/i });
    fireEvent.click(decisionsTab);

    // Question 1: choosing safe skybridge
    const safeSkybridgeOpt = screen.getByText(
      /Turn around and use the covered second-floor pedestrian skybridge/i,
    );
    fireEvent.click(safeSkybridgeOpt);

    expect(screen.getByText(/Never walk through moving floodwater/i)).toBeInTheDocument();
  });

  it("completes flood safety quiz and verifies score persistence", async () => {
    render(
      <Wrapper>
        <FloodCentre />
      </Wrapper>,
    );

    const quizTab = screen.getByRole("button", { name: /Flood Assessment/i });
    fireEvent.click(quizTab);

    // Answer flood questions
    const q1 = screen.getByText(
      /'Turn Around, Don't Drown' — never walk or drive through moving water/i,
    );
    fireEvent.click(q1);

    const q2 = screen.getByText(/Advisory, Warning, and Severe Inundation/i);
    fireEvent.click(q2);

    const q3 = screen.getByText(
      /Because water conducts electricity, creating silent lethal electrocution risks/i,
    );
    fireEvent.click(q3);

    const q4 = screen.getByText(
      /Moving occupants upward to higher floors \(Floor 2\+\) of a structurally sound building/i,
    );
    fireEvent.click(q4);

    const q5 = screen.getByText(
      /HC-SR04 ultrasonic water-level sensor and tipping-bucket rain gauge/i,
    );
    fireEvent.click(q5);

    const submitBtn = screen.getByRole("button", { name: /Submit Flood Assessment/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/Score: 100% \(Passed\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retake Quiz/i })).toBeInTheDocument();
  });
});

describe("Teacher Multi-Hazard Integration (Milestone 2 - Part C)", () => {
  function TeacherStateTester() {
    const { activeScenario, earthquake, flood, setEarthquakeTelemetry, setFloodTelemetry } =
      useCampusSafety();

    return (
      <div>
        <div data-testid="active-scenario">{activeScenario.title}</div>
        <div data-testid="quake-accel">{earthquake.seismicAcceleration}</div>
        <div data-testid="flood-water">{flood.waterLevelCm}</div>
        <div data-testid="flood-stage">{flood.floodStage}</div>
        <button
          onClick={() =>
            setEarthquakeTelemetry({
              seismicAcceleration: 48,
              structuralTilt: 0.8,
              isShaking: true,
            })
          }
        >
          Teacher Trigger Tremor
        </button>
        <button
          onClick={() =>
            setFloodTelemetry({
              waterLevelCm: 72,
              rainfallMmHr: 54,
              floodStage: "warning",
            })
          }
        >
          Teacher Trigger Flood Warning
        </button>
      </div>
    );
  }

  it("allows teacher to update earthquake and flood state in the shared session", () => {
    render(<TeacherStateTester />);

    // Trigger earthquake drill from teacher side
    fireEvent.click(screen.getByText("Teacher Trigger Tremor"));
    expect(screen.getByTestId("quake-accel")).toHaveTextContent("48");

    // Trigger flood warning from teacher side
    fireEvent.click(screen.getByText("Teacher Trigger Flood Warning"));
    expect(screen.getByTestId("flood-water")).toHaveTextContent("72");
    expect(screen.getByTestId("flood-stage")).toHaveTextContent("warning");
  });
});
