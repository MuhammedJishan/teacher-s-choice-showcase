import React, { type ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { simulations } from "@/lib/data";
import { AuthProvider } from "@/lib/auth-context";
import { StudentProgressProvider } from "@/lib/student-progress-context";
import {
  getInteractiveScenario,
  getScenarioXpReward,
} from "@/components/simulation-engine/scenario-data";
import { getScenarioAdapter } from "@/components/simulation-engine/scenario-adapters";
import { SimulationWorkspace } from "@/components/simulation-engine/simulation-workspace";
import {
  PUBLIC_UNIVERSITY_BLUEPRINTS,
  applyUniversityToScenarioConfig,
  deriveEgressEditsFromInteraction,
  resolveActiveFireConfig,
  resolveScenarioBinding,
} from "@/lib/egress/scenario-bindings";
import { runEgressSynchronously } from "@/lib/egress/runtime/egress-runner";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
} from "@/lib/egress/university-blueprints";
import { DEFAULT_AMBIENT_TEMP_K } from "@/lib/egress/core/fire/constants";
import { Route as StudentSimulationsRoute } from "@/routes/student.simulations";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/lib/supabase", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase")>("@/lib/supabase");
  return {
    ...actual,
    isSupabaseConfigured: false,
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
      from: vi.fn(),
    },
  };
});

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: { children: ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouterState: () => ({ pathname: "/student/simulations" }),
  useNavigate: () => vi.fn(),
  createFileRoute: () => (config: Record<string, unknown>) => ({
    ...config,
    options: config,
  }),
}));

const StudentSimulationsPage = (
  StudentSimulationsRoute as unknown as { component: React.ComponentType }
).component;

const COMBUSTION_SCENARIO_IDS = new Set(["sim-1", "sim-2", "sim-3", "sim-4"]);
const MULTI_FLOOR_SCENARIO_IDS = new Set(["sim-3", "sim-4", "sim-flood-1", "sim-flood-2"]);

const MATRIX_CASES = simulations.flatMap((sim) =>
  PUBLIC_UNIVERSITY_BLUEPRINTS.map((bp) => ({
    scenarioId: sim.id,
    title: sim.title,
    xp: sim.xp,
    blueprint: bp,
  })),
);

describe("Phase 3 — 12 Scenarios x 2 Universities Egress Integration Matrix (24 Combinations)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it(
    "exposes exactly two demo institutions (Acharya & Northbridge), zero Capstone/Alliance branding, and 12 student simulations",
    async () => {
    const { container } = render(
      <AuthProvider>
        <StudentProgressProvider>
          <StudentSimulationsPage />
        </StudentProgressProvider>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Launch Drill/i)).toHaveLength(12);
    });

    // Exactly two demo institutions (Acharya replacing Alliance, plus Northbridge)
    expect(PUBLIC_UNIVERSITY_BLUEPRINTS).toHaveLength(2);
    expect(screen.getByTestId("select-university-acharya-university")).toBeInTheDocument();
    expect(screen.getByTestId("select-university-northbridge-tech")).toBeInTheDocument();
    expect(screen.queryByText(/Alliance University/i)).toBeNull();
    expect(screen.queryByText(/Capstone Project/i)).toBeNull();

    // Ensure distinct underlying floor architecture dimensions & exit geometries
    expect(ACHARYA_UNIVERSITY_BLUEPRINT.floors[1]!.widthCells).not.toBe(
      NORTHBRIDGE_UNIVERSITY_BLUEPRINT.floors[1]!.widthCells,
    );

    // Ensure no 13th standalone launcher remains
    expect(screen.queryByTestId("building-digital-twin-launcher")).toBeNull();
    expect(screen.queryByTestId("building-digital-twin-workspace")).toBeNull();
    expect(screen.getByTestId("university-building-selector")).toBeInTheDocument();

    // Switch to Northbridge -> locations update across all 12 cards without page reload
    fireEvent.click(screen.getByTestId("select-university-northbridge-tech"));
    expect(screen.getAllByText(/Northbridge University of Technology/i).length).toBeGreaterThanOrEqual(12);

    // Launch Science Lab Fire (sim-2) on Northbridge -> ONE unified building stage, zero duplicate timeline/panel
    fireEvent.click(screen.getByTestId("launch-drill-sim-2"));
    expect(screen.getByTestId("simulation-workspace")).toBeInTheDocument();
    expect(screen.getByTestId("scenario-title")).toHaveTextContent("Science Lab Fire");
    expect(screen.getByTestId("egress-building-heading").textContent).toContain(
      "Northbridge University of Technology",
    );
    expect(screen.getByTestId("unified-simulation-stage").textContent).toContain(
      "Materials & Chemical Lab L1",
    );
    expect(screen.queryByTestId("workspace-egress-building-section")).toBeNull();
    expect(screen.queryByTestId("egress-play-toggle")).toBeNull();
    expect(screen.queryByTestId("egress-reset-btn")).toBeNull();
    expect(screen.queryByTestId("egress-time-scrubber")).toBeNull();
    expect(container.textContent).not.toMatch(/Alliance University/i);

    // Exit cleanly restores catalog view
    fireEvent.click(screen.getByTestId("exit-simulation-btn"));
    expect(screen.queryByTestId("simulation-workspace")).toBeNull();
  },
    15_000,
  );

  it.each(MATRIX_CASES)(
    "executes $scenarioId ($title) on $blueprint.institutionName with valid rooms, routes, hazards, and workspace integration",
    ({ scenarioId, title, xp, blueprint }) => {
      const baseScenario = getInteractiveScenario(scenarioId);
      const hydrated = applyUniversityToScenarioConfig(baseScenario, blueprint);
      const binding = resolveScenarioBinding(scenarioId, blueprint);

      // 1. Exact ID, title, XP reward, and starting room resolution
      expect(hydrated.id).toBe(scenarioId);
      expect(hydrated.title).toBe(title);
      expect(hydrated.xpReward).toBe(xp);
      expect(getScenarioXpReward(title)).toBe(xp);
      expect(
        binding.startingFloor.rooms.some((r) => r.id === binding.startingRoom.id),
      ).toBe(true);

      // 2. Fire vs non-fire physics discipline
      const isFireScenario = COMBUSTION_SCENARIO_IDS.has(scenarioId);
      expect(binding.usesCombustionFire).toBe(isFireScenario);
      if (isFireScenario) {
        expect(binding.fireConfig).toBeDefined();
      } else {
        expect(binding.fireConfig).toBeUndefined();
      }

      // 3. Execute real Egress simulation on selected university topology
      const runtime = runEgressSynchronously({
        blueprint,
        edits: [],
        occupancyByRoomId: binding.occupancyByRoomId,
        durationS: binding.durationS,
        alarmTimeS: binding.alarmTimeS,
        ...(binding.fireConfig ? { fireConfig: binding.fireConfig } : {}),
      });

      expect(runtime.crowdResult.status).toBe("ok");
      expect(runtime.crowdResult.summary?.total).toBeGreaterThan(0);
      expect(runtime.crowdResult.summary?.out).toBe(runtime.crowdResult.summary?.total);

      // Valid traced Dijkstra evacuation route from starting room
      const route = runtime.tracedRoutesByRoomId[binding.startingRoom.id];
      expect(route).not.toBeNull();
      expect(route!.waypoints.length).toBeGreaterThan(2);

      // Multi-floor scenarios traverse floor changes cleanly across StairLinks
      if (MULTI_FLOOR_SCENARIO_IDS.has(scenarioId)) {
        const floorsTraversed = new Set(route!.waypoints.map((w) => w.floorId));
        expect(floorsTraversed.size).toBeGreaterThanOrEqual(2);
      }

      // Verify zero synthetic fire/smoke on non-fire hazards
      if (!isFireScenario) {
        for (const c of runtime.fireResult.compartments) {
          const last = c.upperTempK.length - 1;
          expect(c.upperTempK[last]).toBeCloseTo(DEFAULT_AMBIENT_TEMP_K, 4);
          expect(c.upper.opticalDensityPerM[last]).toBe(0);
        }
      }

      // 4. Verify interactive workspace renders ONE unified building canvas + integrated scenario deck (zero duplicates)
      const onExit = vi.fn();
      const onSaveResult = vi.fn();
      const { unmount } = render(
        <SimulationWorkspace
          scenario={hydrated}
          universityBlueprint={blueprint}
          preferSynchronousEgress
          isGuest={false}
          isPersisted={true}
          onExit={onExit}
          onSaveResult={onSaveResult}
        />,
      );

      expect(screen.getByTestId("scenario-title")).toHaveTextContent(title);
      expect(screen.getAllByTestId("egress-floor-canvas-root")).toHaveLength(1);
      expect(screen.getByTestId("egress-floor-canvas-root")).toHaveAttribute(
        "data-university-id",
        blueprint.id,
      );
      expect(screen.getByTestId("unified-simulation-stage").textContent).toContain(
        blueprint.buildingName,
      );
      expect(screen.queryByTestId("workspace-egress-building-section")).toBeNull();
      expect(screen.queryByTestId("egress-play-toggle")).toBeNull();
      expect(screen.queryByTestId("egress-time-scrubber")).toBeNull();

      // Verify checkpoint options & adapter preservation
      const firstCheckpoint = hydrated.checkpoints[0];
      if (firstCheckpoint) {
        const correctOpt = firstCheckpoint.options.find((o) => o.isCorrect);
        expect(correctOpt).toBeDefined();
        fireEvent.click(screen.getByTestId(`checkpoint-opt-${correctOpt!.id}`));
      }

      const adapter = getScenarioAdapter(scenarioId);
      expect(adapter).toBeDefined();

      unmount();
    },
    15_000,
  );

  it("resets simulation state cleanly when switching between Acharya and Northbridge without leakage", () => {
    const scenario = getInteractiveScenario("sim-3");
    const onExit = vi.fn();
    const onSaveResult = vi.fn();

    const { rerender } = render(
      <SimulationWorkspace
        scenario={scenario}
        universityBlueprint={ACHARYA_UNIVERSITY_BLUEPRINT}
        preferSynchronousEgress
        isGuest={false}
        isPersisted={true}
        onExit={onExit}
        onSaveResult={onSaveResult}
      />,
    );

    expect(screen.getByTestId("egress-building-heading").textContent).toContain("Acharya");

    // Trigger objective and checkpoint progress on Acharya -> then verify full reset on Northbridge switch
    const correctOptId = scenario.checkpoints[0]!.options.find((o) => o.isCorrect)!.id;
    fireEvent.click(screen.getByTestId(`checkpoint-opt-${correctOptId}`));
    fireEvent.click(screen.getByTestId("start-drill-btn"));
    expect(screen.getByTestId("simulation-status-badge")).toHaveTextContent("running");
    expect(screen.getByTestId("egress-floor-canvas-root")).toHaveAttribute(
      "data-university-id",
      "acharya-university",
    );

    // Switch same SimulationWorkspace to Northbridge -> cleanly resets prior checkpoints & university state
    const ntHydrated = applyUniversityToScenarioConfig(scenario, NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    rerender(
      <SimulationWorkspace
        scenario={ntHydrated}
        universityBlueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        preferSynchronousEgress
        isGuest={false}
        isPersisted={true}
        onExit={onExit}
        onSaveResult={onSaveResult}
      />,
    );

    expect(screen.getByTestId("egress-building-heading").textContent).toContain(
      "Northbridge University of Technology",
    );
    expect(screen.getByTestId("objectives-counter")).toHaveTextContent("0 / 3");
    expect(screen.getByTestId("simulation-status-badge")).toHaveTextContent("idle");
  });

  it("derives valid dynamic Egress edits for stairwell blockages, shutters, sandbags, and perimeter exclusions without invalid IDs", () => {
    for (const bp of PUBLIC_UNIVERSITY_BLUEPRINTS) {
      const blockedEdits = deriveEgressEditsFromInteraction(resolveScenarioBinding("sim-3", bp), {
        stairwellABlocked: true,
      });
      expect(blockedEdits).toHaveLength(1);

      const cycloneEdits = deriveEgressEditsFromInteraction(
        resolveScenarioBinding("sim-cyclone-1", bp),
        { shuttersSecured: true },
      );
      expect(cycloneEdits).toHaveLength(1);

      const perimeterEdits = deriveEgressEditsFromInteraction(
        resolveScenarioBinding("sim-cyclone-2", bp),
        { exclusionPerimeterSet: true },
      );
      expect(perimeterEdits).toHaveLength(1);

      const floodEdits = deriveEgressEditsFromInteraction(resolveScenarioBinding("sim-flood-1", bp), {
        sandbagsDeployed: true,
      });
      expect(floodEdits).toHaveLength(1);

      // Verify burner shutoff adjusts fire severity cleanly on sim-2 while keeping non-fire undefined
      const sim2Binding = resolveScenarioBinding("sim-2", bp);
      expect(resolveActiveFireConfig(sim2Binding, { burnerIsolated: false })?.peakKW).toBe(180);
      expect(resolveActiveFireConfig(sim2Binding, { burnerIsolated: true })?.peakKW).toBe(60);

      const quakeBinding = resolveScenarioBinding("sim-quake-1", bp);
      expect(resolveActiveFireConfig(quakeBinding, {})).toBeUndefined();
    }
  });
});
