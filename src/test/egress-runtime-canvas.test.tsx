import React from "react";
import { renderToString } from "react-dom/server";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EgressFloorCanvas } from "@/components/simulation-engine/visual-canvases/EgressFloorCanvas";
import { handleEgressWorkerMessage } from "@/lib/egress/runtime/egress.worker";
import {
  computeRoomOccupanciesAt,
  runEgressAsync,
  runEgressSynchronously,
  samplePlaybackAt,
  validateEditsForBlueprint,
  validateFireConfigForBlueprint,
  type EgressWorkerLike,
} from "@/lib/egress/runtime/egress-runner";
import type { FromEgressWorker, ToEgressWorker } from "@/lib/egress/runtime/worker-protocol";
import {
  ACHARYA_UNIVERSITY_BLUEPRINT,
  NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
} from "@/lib/egress/university-blueprints";

function createInProcessWorkerFactory(options?: { failMessage?: string }): {
  factory: () => EgressWorkerLike;
  terminatedSpy: ReturnType<typeof vi.fn>;
} {
  const terminatedSpy = vi.fn();
  const factory = (): EgressWorkerLike => {
    let terminated = false;
    const w: EgressWorkerLike = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      postMessage(msg: ToEgressWorker) {
        queueMicrotask(() => {
          if (terminated) return;
          if (options?.failMessage) {
            w.onerror?.({ message: options.failMessage } as ErrorEvent);
            return;
          }
          handleEgressWorkerMessage(msg, (outMsg: FromEgressWorker) => {
            if (!terminated) {
              w.onmessage?.({ data: outMsg } as MessageEvent<FromEgressWorker>);
            }
          });
        });
      },
      terminate() {
        terminated = true;
        terminatedSpy();
      },
    };
    return w;
  };
  return { factory, terminatedSpy };
}

describe("Phase 2 — Shared Egress Runtime & EgressFloorCanvas", () => {
  it("produces identical summary counts between synchronous and worker execution", async () => {
    const request = {
      blueprint: ACHARYA_UNIVERSITY_BLUEPRINT,
      edits: [],
      occupancyByRoomId: { "au-g-class-101": 6, "au-f2-library": 4 },
      durationS: 80,
      alarmTimeS: 2,
      seed: 1,
    };

    const syncRes = runEgressSynchronously(request);
    const { factory, terminatedSpy } = createInProcessWorkerFactory();
    const progressEvents: string[] = [];

    const task = runEgressAsync(request, {
      useWorker: true,
      workerFactory: factory,
      onProgress: (stage) => progressEvents.push(stage),
    });

    const workerRes = await task.promise;
    expect(workerRes.crowdResult.summary?.out).toBe(syncRes.crowdResult.summary?.out);
    expect(workerRes.crowdResult.summary?.total).toBe(10);
    expect(workerRes.trajectory.frames).toBe(syncRes.trajectory.frames);
    expect(progressEvents.length).toBeGreaterThanOrEqual(2);
    expect(terminatedSpy).toHaveBeenCalledTimes(1);
  });

  it("handles worker errors, explicit cancellation, and invalid room/door edits safely", async () => {
    // 1. Invalid door ID fails explicitly instead of silent fallback
    const badEditCheck = validateEditsForBlueprint(ACHARYA_UNIVERSITY_BLUEPRINT, [
      { kind: "setDoorOpen", doorId: "nonexistent-door-999", open: false },
    ]);
    expect(badEditCheck.valid).toBe(false);
    expect(badEditCheck.errors[0]).toContain("Unknown door id");

    // 2. Invalid fire room fails explicitly
    const badFireCheck = validateFireConfigForBlueprint(NORTHBRIDGE_UNIVERSITY_BLUEPRINT, {
      compartmentId: "au-g-chem-304",
      floorId: "nt-floor-0",
    });
    expect(badFireCheck.valid).toBe(false);

    // 3. Worker error rejects cleanly and terminates worker
    const errWorker = createInProcessWorkerFactory({ failMessage: "Simulated worker crash" });
    await expect(
      runEgressAsync(
        {
          blueprint: ACHARYA_UNIVERSITY_BLUEPRINT,
          edits: [],
          durationS: 30,
        },
        { useWorker: true, workerFactory: errWorker.factory },
      ).promise,
    ).rejects.toThrow("Simulated worker crash");
    expect(errWorker.terminatedSpy).toHaveBeenCalledTimes(1);

    // 4. Explicit cancellation terminates worker without error
    const slowWorker = createInProcessWorkerFactory();
    const task = runEgressAsync(
      {
        blueprint: ACHARYA_UNIVERSITY_BLUEPRINT,
        edits: [],
        durationS: 30,
      },
      { useWorker: true, workerFactory: slowWorker.factory },
    );
    task.cancel();
    expect(slowWorker.terminatedSpy).toHaveBeenCalledTimes(1);
  });

  it("traces and updates Dijkstra evacuation routes on blockage without losing state", () => {
    const clearRun = runEgressSynchronously({
      blueprint: NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
      edits: [],
      occupancyByRoomId: { "nt-f1-library": 5 },
      durationS: 90,
      alarmTimeS: 2,
    });
    const clearRoute = clearRun.tracedRoutesByRoomId["nt-f1-library"];
    expect(clearRoute).not.toBeNull();
    expect(clearRoute!.waypoints.length).toBeGreaterThan(5);

    // Block West stair on Level 1 -> Library route dynamically shifts via Central stair
    const reroutedRun = runEgressSynchronously({
      blueprint: NORTHBRIDGE_UNIVERSITY_BLUEPRINT,
      edits: [{ kind: "setDoorOpen", doorId: "nt-f1-d-stw", open: false }],
      occupancyByRoomId: { "nt-f1-library": 5 },
      durationS: 90,
      alarmTimeS: 2,
    });
    const rerouted = reroutedRun.tracedRoutesByRoomId["nt-f1-library"];
    expect(rerouted).not.toBeNull();
    expect(reroutedRun.crowdResult.summary?.out).toBe(5);
    expect(rerouted!.costSecondsApprox).not.toBe(clearRoute!.costSecondsApprox);

    // Scrub playback from t=0 to t=90 confirms movement progression
    const startSnap = samplePlaybackAt(reroutedRun, 0, ["nt-floor-b1", "nt-floor-0", "nt-floor-1"]);
    const endSnap = samplePlaybackAt(reroutedRun, 90, ["nt-floor-b1", "nt-floor-0", "nt-floor-1"]);
    expect(startSnap.counts.out).toBe(0);
    expect(endSnap.counts.out).toBe(5);

    const occStart = computeRoomOccupanciesAt(reroutedRun, 0);
    const occEnd = computeRoomOccupanciesAt(reroutedRun, 90);
    expect(occStart.find((r) => r.roomId === "nt-f1-library")?.currentCount).toBe(5);
    expect(occEnd.find((r) => r.roomId === "nt-f1-library")?.currentCount).toBe(0);
  });

  it("is SSR-safe via react-dom/server for both universities", () => {
    const htmlAlliance = renderToString(
      <EgressFloorCanvas
        blueprint={ACHARYA_UNIVERSITY_BLUEPRINT}
        preferSynchronous
      />,
    );
    const htmlNorthbridge = renderToString(
      <EgressFloorCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        preferSynchronous
      />,
    );

    expect(htmlAlliance).toContain("Acharya");
    expect(htmlNorthbridge).toContain("Northbridge University of Technology");
    expect(htmlAlliance).toContain("Educational emergency preparedness simulation only");
    expect(htmlAlliance).toContain("tsang326/egress");
  });

  it("renders non-fire mode without synthetic smoke, switches floors, toggles blockages, and resets across universities", () => {
    const { rerender } = render(
      <EgressFloorCanvas
        blueprint={ACHARYA_UNIVERSITY_BLUEPRINT}
        occupancyByRoomId={{ "au-g-chem-304": 4, "au-f2-library": 4 }}
        durationS={80}
        alarmTimeS={2}
        preferSynchronous
      />,
    );

    expect(screen.getByTestId("egress-building-heading").textContent).toContain("Acharya");
    expect(screen.getByText(/Ambient Crowd Egress Mode \(No Fire\)/i)).toBeTruthy();
    expect(screen.queryByText(/Light smoke/i)).toBeNull();
    expect(screen.getByTestId("kpi-total").textContent).toBe("8");
    expect(screen.getByTestId("kpi-out").textContent).toBe("0");

    // Scrub timeline forward -> occupants evacuate
    fireEvent.change(screen.getByTestId("egress-time-scrubber"), { target: { value: "80" } });
    expect(screen.getByTestId("kpi-out").textContent).toBe("8");

    // Switch to Level 2 tab -> shows Library room controls
    fireEvent.click(screen.getByTestId("egress-floor-tab-au-floor-2"));
    expect(screen.getByTestId("egress-room-item-au-f2-library")).toBeTruthy();

    // Toggle Library door closed -> room switches to Trapped & trapped KPI increases
    fireEvent.click(screen.getByTestId("egress-door-toggle-au-f2-d-lib"));
    expect(screen.getByTestId("kpi-trapped").textContent).toBe("4");

    // Switch blueprint to Northbridge -> prior Alliance state, time & door edits reset cleanly
    rerender(
      <EgressFloorCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        occupancyByRoomId={{ "nt-g-chem-lab": 5 }}
        durationS={80}
        alarmTimeS={2}
        preferSynchronous
      />,
    );

    expect(screen.getByTestId("egress-building-heading").textContent).toContain(
      "Northbridge University of Technology",
    );
    expect(screen.getByTestId("egress-time-display").textContent).toContain("0.0s");
    expect(screen.getByTestId("kpi-total").textContent).toBe("5");
    expect(screen.getByTestId("kpi-trapped").textContent).toBe("0");
    expect(screen.queryByTestId("egress-floor-tab-au-floor-2")).toBeNull();
    expect(screen.getByTestId("egress-floor-tab-nt-floor-1")).toBeTruthy();
  });

  it("renders fire-enabled mode with CFAST smoke legend and worker execution", async () => {
    const { factory } = createInProcessWorkerFactory();
    render(
      <EgressFloorCanvas
        blueprint={ACHARYA_UNIVERSITY_BLUEPRINT}
        fireConfig={{
          compartmentId: "au-g-chem-304",
          floorId: "au-floor-0",
          growth: "fast",
          peakKW: 500,
        }}
        occupancyByRoomId={{ "au-g-chem-304": 5 }}
        durationS={40}
        alarmTimeS={2}
        workerFactory={factory}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId("kpi-total").textContent).toBe("5");
    });

    expect(screen.getByText(/CFAST Two-Zone Fire \+ Crowd Mode/i)).toBeTruthy();
    expect(screen.getByText(/Light smoke \(visibility 5 to 10 m\)/i)).toBeTruthy();
  });

  it("displays accessible error banner on worker crash and cleans up worker safely on unmount", async () => {
    const errWorker = createInProcessWorkerFactory({ failMessage: "Worker OOM during solve" });
    const { unmount } = render(
      <EgressFloorCanvas
        blueprint={ACHARYA_UNIVERSITY_BLUEPRINT}
        occupancyByRoomId={{ "au-g-class-101": 4 }}
        durationS={30}
        workerFactory={errWorker.factory}
      />,
    );

    const alert = await screen.findByTestId("egress-error-banner");
    expect(alert.textContent).toContain("Worker OOM during solve");
    unmount();
    expect(errWorker.terminatedSpy).toHaveBeenCalled();
  });
});
