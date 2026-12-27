import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import * as THREE from "three";
import { disposeObjectTree, markObjectTreeStale } from "@/lib/egress/runtime/three-lifecycle";
import {
  Egress3DGameCanvas,
} from "@/components/simulation-engine/visual-canvases/Egress3DGameCanvas";
import { EgressFloorCanvas } from "@/components/simulation-engine/visual-canvases/EgressFloorCanvas";
import { NORTHBRIDGE_UNIVERSITY_BLUEPRINT } from "@/lib/egress/university-blueprints";
import { resolveScenarioBinding } from "@/lib/egress/scenario-bindings";
import type { Edit } from "@/lib/egress/core/plan/types";

interface MockRendererHarness {
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  renderSpy: ReturnType<typeof vi.fn>;
  disposeSpy: ReturnType<typeof vi.fn>;
  setContextLost: (lost: boolean) => void;
}

function createMockWebGLRendererHarness(): MockRendererHarness {
  const canvas = document.createElement("canvas");
  let lost = false;
  const renderSpy = vi.fn();
  const disposeSpy = vi.fn();

  const renderer = {
    domElement: canvas,
    shadowMap: { enabled: false, type: THREE.PCFSoftShadowMap },
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: renderSpy,
    dispose: disposeSpy,
    getContext: () => ({
      isContextLost: () => lost,
    }),
  } as unknown as THREE.WebGLRenderer;

  return {
    renderer,
    canvas,
    renderSpy,
    disposeSpy,
    setContextLost: (nextLost: boolean) => {
      lost = nextLost;
    },
  };
}

describe("Stage 1A — Three.js Lifecycle Cleanup & WebGL Context Recovery", () => {
  const origResizeObserver = globalThis.ResizeObserver;
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  let observeMock: ReturnType<typeof vi.fn>;
  let disconnectMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    observeMock = vi.fn();
    disconnectMock = vi.fn();

    class MockResizeObserver {
      observe = observeMock;
      unobserve = vi.fn();
      disconnect = disconnectMock;
    }

    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  afterEach(() => {
    globalThis.ResizeObserver = origResizeObserver;
    HTMLCanvasElement.prototype.getContext = origGetContext;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("disposes owned BufferGeometry, single Material, Material[] arrays, and textures once", () => {
    const root = new THREE.Group();

    const geoA = new THREE.BoxGeometry(1, 1, 1);
    const geoB = new THREE.PlaneGeometry(2, 2);
    const matSingle = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const texDiffuse = new THREE.Texture();
    const texEmissive = new THREE.Texture();
    const matArray0 = new THREE.MeshBasicMaterial({ map: texDiffuse });
    const matArray1 = new THREE.MeshStandardMaterial({ emissiveMap: texEmissive });

    const geoASpy = vi.spyOn(geoA, "dispose");
    const geoBSpy = vi.spyOn(geoB, "dispose");
    const matSingleSpy = vi.spyOn(matSingle, "dispose");
    const matArr0Spy = vi.spyOn(matArray0, "dispose");
    const matArr1Spy = vi.spyOn(matArray1, "dispose");
    const texDiffSpy = vi.spyOn(texDiffuse, "dispose");
    const texEmissSpy = vi.spyOn(texEmissive, "dispose");

    const mesh1 = new THREE.Mesh(geoA, matSingle);
    // Mesh2 aliases geoA and uses a material array containing textures
    const mesh2 = new THREE.Mesh(geoA, [matArray0, matArray1]);
    const mesh3 = new THREE.Mesh(geoB, matSingle);
    root.add(mesh1, mesh2, mesh3);

    const tracker = new WeakSet<object>();
    const stats = disposeObjectTree(root, { disposedTracker: tracker });

    expect(stats.geometriesDisposed).toBe(2);
    expect(stats.materialsDisposed).toBe(3);
    expect(stats.texturesDisposed).toBe(2);
    expect(stats.skippedShared).toBe(0);

    expect(geoASpy).toHaveBeenCalledTimes(1);
    expect(geoBSpy).toHaveBeenCalledTimes(1);
    expect(matSingleSpy).toHaveBeenCalledTimes(1);
    expect(matArr0Spy).toHaveBeenCalledTimes(1);
    expect(matArr1Spy).toHaveBeenCalledTimes(1);
    expect(texDiffSpy).toHaveBeenCalledTimes(1);
    expect(texEmissSpy).toHaveBeenCalledTimes(1);

    // Second pass with the same tracker performs zero double disposals
    const secondPass = disposeObjectTree(root, { disposedTracker: tracker });
    expect(secondPass).toEqual({
      geometriesDisposed: 0,
      materialsDisposed: 0,
      texturesDisposed: 0,
      skippedShared: 0,
      skippedStale: 0,
    });
  });

  it("skips calling .dispose() on stale lost-context resources while still disposing healthy sibling resources", () => {
    const staleGeo = new THREE.BoxGeometry(1, 1, 1);
    const staleTex = new THREE.Texture();
    const staleMat = new THREE.MeshBasicMaterial({ map: staleTex });

    const healthyGeo = new THREE.SphereGeometry(0.5, 8, 8);
    const healthyTex = new THREE.Texture();
    const healthyMat = new THREE.MeshStandardMaterial({ map: healthyTex });

    const staleGeoSpy = vi.spyOn(staleGeo, "dispose");
    const staleMatSpy = vi.spyOn(staleMat, "dispose");
    const staleTexSpy = vi.spyOn(staleTex, "dispose");
    const healthyGeoSpy = vi.spyOn(healthyGeo, "dispose");
    const healthyMatSpy = vi.spyOn(healthyMat, "dispose");
    const healthyTexSpy = vi.spyOn(healthyTex, "dispose");

    const staleGroup = new THREE.Group();
    staleGroup.add(new THREE.Mesh(staleGeo, staleMat));
    const staleTracker = new WeakSet<object>();
    const marked = markObjectTreeStale(staleGroup, staleTracker);
    expect(marked).toBe(3);

    const mixedScene = new THREE.Scene();
    mixedScene.add(staleGroup, new THREE.Mesh(healthyGeo, healthyMat));

    const stats = disposeObjectTree(mixedScene, { staleResources: staleTracker });
    expect(staleGeoSpy).not.toHaveBeenCalled();
    expect(staleMatSpy).not.toHaveBeenCalled();
    expect(staleTexSpy).not.toHaveBeenCalled();
    expect(healthyGeoSpy).toHaveBeenCalledTimes(1);
    expect(healthyMatSpy).toHaveBeenCalledTimes(1);
    expect(healthyTexSpy).toHaveBeenCalledTimes(1);
    expect(stats.skippedStale).toBe(3);
    expect(stats.geometriesDisposed).toBe(1);
    expect(stats.materialsDisposed).toBe(1);
    expect(stats.texturesDisposed).toBe(1);
  });

  it("protects sharedResources from disposal while still disposing scene-owned resources", () => {
    const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
    const sharedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const sharedTex = new THREE.Texture();
    const sharedMatWithTex = new THREE.MeshBasicMaterial({ map: sharedTex });

    const ownedGeo = new THREE.SphereGeometry(0.5, 8, 8);
    const ownedMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8 });

    const sharedGeoSpy = vi.spyOn(sharedGeo, "dispose");
    const sharedMatSpy = vi.spyOn(sharedMat, "dispose");
    const sharedTexSpy = vi.spyOn(sharedTex, "dispose");
    const sharedMatTexSpy = vi.spyOn(sharedMatWithTex, "dispose");
    const ownedGeoSpy = vi.spyOn(ownedGeo, "dispose");
    const ownedMatSpy = vi.spyOn(ownedMat, "dispose");

    const sharedResources = new Set<unknown>([sharedGeo, sharedMat, sharedTex, sharedMatWithTex]);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(sharedGeo, sharedMat));
    group.add(new THREE.Mesh(ownedGeo, [sharedMatWithTex, ownedMat]));

    const stats = disposeObjectTree(group, { sharedResources });

    expect(sharedGeoSpy).not.toHaveBeenCalled();
    expect(sharedMatSpy).not.toHaveBeenCalled();
    expect(sharedTexSpy).not.toHaveBeenCalled();
    expect(sharedMatTexSpy).not.toHaveBeenCalled();
    expect(ownedGeoSpy).toHaveBeenCalledTimes(1);
    expect(ownedMatSpy).toHaveBeenCalledTimes(1);
    expect(stats.geometriesDisposed).toBe(1);
    expect(stats.materialsDisposed).toBe(1);
    expect(stats.skippedShared).toBeGreaterThanOrEqual(3);
  });

  it("disposes prior GPU resources cleanly across repeated rebuilds without duplicate RAF loops", () => {
    const scheduled = new Map<number, FrameRequestCallback>();
    let nextRafId = 1;
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        const id = nextRafId++;
        scheduled.set(id, cb);
        return id;
      });
    const cancelRafSpy = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation((id: number) => {
        scheduled.delete(id);
      });

    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, "dispose");
    const matDisposeSpy = vi.spyOn(THREE.Material.prototype, "dispose");

    const harness = createMockWebGLRendererHarness();
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    const HarnessWrapper: React.FC = () => {
      const [edits, setEdits] = useState<Edit[]>([]);
      return (
        <div>
          <button
            type="button"
            data-testid="toggle-door-edit"
            onClick={() =>
              setEdits((prev) =>
                prev.length === 0
                  ? [{ kind: "setDoorOpen", doorId: binding.primaryStairDoorId, open: false }]
                  : [],
              )
            }
          />
          <Egress3DGameCanvas
            blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
            binding={binding}
            edits={edits}
            activeFloorId={binding.startingFloor.floorId}
            onActiveFloorChange={vi.fn()}
            playback={null}
            interactionState={{}}
            isPlaying={false}
            onObjectInteract={vi.fn()}
            webglRendererFactory={() => harness.renderer}
          />
        </div>
      );
    };

    const { unmount } = render(<HarnessWrapper />);
    // Only 1 active RAF queued initially
    expect(scheduled.size).toBe(1);
    expect(observeMock).toHaveBeenCalledTimes(1);

    // Trigger 3 consecutive scene rebuilds via door edits
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByTestId("toggle-door-edit"));
    }

    // Prior scenes must have been disposed on every rebuild and RAF count remains strictly 1
    expect(geoDisposeSpy.mock.calls.length).toBeGreaterThan(20);
    expect(matDisposeSpy.mock.calls.length).toBeGreaterThan(20);
    expect(cancelRafSpy.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(scheduled.size).toBe(1);
    expect(rafSpy).toHaveBeenCalled();

    // 1 initial mount + 3 rebuilds => every ResizeObserver instance must be disconnected
    unmount();
    expect(scheduled.size).toBe(0);
    expect(observeMock).toHaveBeenCalledTimes(4);
    expect(disconnectMock).toHaveBeenCalledTimes(4);
    expect(harness.disposeSpy).toHaveBeenCalled();
  });

  it("handles webglcontextlost, pauses rendering, restores on webglcontextrestored, and removes listeners on unmount", () => {
    const scheduled = new Map<number, FrameRequestCallback>();
    let nextRafId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      const id = nextRafId++;
      scheduled.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id: number) => {
      scheduled.delete(id);
    });

    const harness = createMockWebGLRendererHarness();
    const removeListenerSpy = vi.spyOn(harness.canvas, "removeEventListener");
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const onFallback = vi.fn();

    const { unmount } = render(
      <Egress3DGameCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        edits={[]}
        activeFloorId={binding.startingFloor.floorId}
        onActiveFloorChange={vi.fn()}
        playback={null}
        interactionState={{}}
        isPlaying={false}
        onObjectInteract={vi.fn()}
        onRequestFallbackTo2D={onFallback}
        webglRendererFactory={() => harness.renderer}
        restorationTimeoutMs={5000}
      />,
    );

    // Step 1 frame normally
    const firstCb = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => {
      firstCb(100);
    });
    expect(harness.renderSpy).toHaveBeenCalledTimes(1);
    expect(scheduled.size).toBe(1);

    // Fire cancelable webglcontextlost
    harness.setContextLost(true);
    const lostEvent = new Event("webglcontextlost", { cancelable: true });
    act(() => {
      harness.canvas.dispatchEvent(lostEvent);
    });

    expect(lostEvent.defaultPrevented).toBe(true);
    expect(scheduled.size).toBe(0);
    expect(screen.getByTestId("webgl-context-lost-banner")).toBeInTheDocument();
    expect(screen.getByTestId("fallback-2d-btn")).toBeInTheDocument();
    expect(harness.renderSpy).toHaveBeenCalledTimes(1);

    // Restore context cleanly
    harness.setContextLost(false);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextrestored"));
    });

    expect(screen.queryByTestId("webgl-context-lost-banner")).not.toBeInTheDocument();
    expect(screen.queryByTestId("webgl-restoration-failed-banner")).not.toBeInTheDocument();
    expect(scheduled.size).toBe(1);

    // Render resumes cleanly after restoration
    const restoredCb = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => {
      restoredCb(200);
    });
    expect(harness.renderSpy).toHaveBeenCalledTimes(2);

    // Unmount cleans up all listeners and disconnects observer
    unmount();
    expect(scheduled.size).toBe(0);
    expect(disconnectMock).toHaveBeenCalledTimes(1);
    expect(removeListenerSpy).toHaveBeenCalledWith("webglcontextlost", expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith("webglcontextrestored", expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith("pointerdown", expect.any(Function));
    expect(harness.disposeSpy).toHaveBeenCalledTimes(1);

    // Late restored event after unmount must not schedule frames or leak state updates
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(scheduled.size).toBe(0);
  });

  it("displays failed-restoration fallback banner when restoration times out or fails and supports 2D fallback switch", () => {
    vi.useFakeTimers();
    const harness = createMockWebGLRendererHarness();
    const binding = resolveScenarioBinding("sim-2", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    const SwitchableShell: React.FC = () => {
      const [mode, setMode] = useState<"3d" | "2d">("3d");
      return mode === "3d" ? (
        <Egress3DGameCanvas
          blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
          binding={binding}
          edits={[]}
          activeFloorId={binding.startingFloor.floorId}
          onActiveFloorChange={vi.fn()}
          playback={null}
          interactionState={{}}
          isPlaying={false}
          onObjectInteract={vi.fn()}
          onRequestFallbackTo2D={() => setMode("2d")}
          webglRendererFactory={() => harness.renderer}
          restorationTimeoutMs={120}
        />
      ) : (
        <div data-testid="switched-to-2d-view">
          <EgressFloorCanvas
            blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
            preferSynchronous
          />
        </div>
      );
    };

    render(<SwitchableShell />);

    harness.setContextLost(true);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    expect(screen.getByTestId("webgl-context-lost-banner")).toBeInTheDocument();

    // Advance past restorationTimeoutMs without webglcontextrestored arriving
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.getByTestId("webgl-restoration-failed-banner")).toBeInTheDocument();

    // Clicking Switch to 2D Blueprint switches cleanly to usable 2D floor canvas
    fireEvent.click(screen.getByTestId("fallback-2d-btn"));
    expect(screen.getByTestId("switched-to-2d-view")).toBeInTheDocument();
  });

  it("marks restoration_failed when webglcontextrestored fires while getContext().isContextLost() is still true", () => {
    const harness = createMockWebGLRendererHarness();
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    render(
      <Egress3DGameCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        edits={[]}
        activeFloorId={binding.startingFloor.floorId}
        onActiveFloorChange={vi.fn()}
        playback={null}
        interactionState={{}}
        isPlaying={false}
        onObjectInteract={vi.fn()}
        webglRendererFactory={() => harness.renderer}
        restorationTimeoutMs={4000}
      />,
    );

    harness.setContextLost(true);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });

    // Simulate spurious/failed webglcontextrestored while GPU context remains lost
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextrestored"));
    });

    expect(screen.getByTestId("webgl-restoration-failed-banner")).toBeInTheDocument();
  });

  it("restores onto a fresh Scene without calling .dispose() on pre-loss GPU resources across repeated cycles and still cleans up fresh resources afterward", () => {
    const scheduled = new Map<number, FrameRequestCallback>();
    let nextRafId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      const id = nextRafId++;
      scheduled.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id: number) => {
      scheduled.delete(id);
    });

    const geoDisposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, "dispose");
    const matDisposeSpy = vi.spyOn(THREE.Material.prototype, "dispose");
    const texDisposeSpy = vi.spyOn(THREE.Texture.prototype, "dispose");

    const harness = createMockWebGLRendererHarness();
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);
    const addListenerSpy = vi.spyOn(harness.canvas, "addEventListener");
    const removeListenerSpy = vi.spyOn(harness.canvas, "removeEventListener");

    const Harness: React.FC<{ edits: Edit[] }> = ({ edits }) => (
      <Egress3DGameCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        edits={edits}
        activeFloorId={binding.startingFloor.floorId}
        onActiveFloorChange={vi.fn()}
        playback={null}
        interactionState={{}}
        isPlaying={false}
        onObjectInteract={vi.fn()}
        webglRendererFactory={() => harness.renderer}
        restorationTimeoutMs={4000}
      />
    );

    const { rerender, unmount } = render(<Harness edits={[]} />);

    // Render frame 0 before any loss
    const cb0 = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => cb0(50));
    expect(harness.renderSpy).toHaveBeenCalledTimes(1);
    const preLossScene = harness.renderSpy.mock.calls[0]![0];
    expect(scheduled.size).toBe(1);

    // Cycle 1: Lose -> Restore must perform ZERO stale .dispose() calls and swap to a fresh Scene
    harness.setContextLost(true);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    expect(scheduled.size).toBe(0);
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).not.toHaveBeenCalled();
    expect(texDisposeSpy).not.toHaveBeenCalled();

    harness.setContextLost(false);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).not.toHaveBeenCalled();
    expect(texDisposeSpy).not.toHaveBeenCalled();
    expect(scheduled.size).toBe(1);

    const cb1 = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => cb1(100));
    expect(harness.renderSpy).toHaveBeenCalledTimes(2);
    const cycle1Scene = harness.renderSpy.mock.calls[1]![0];
    expect(cycle1Scene).not.toBe(preLossScene);

    // Cycle 2: Repeated Lose -> Restore again performs ZERO stale .dispose() calls and yields another fresh Scene
    harness.setContextLost(true);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    harness.setContextLost(false);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(geoDisposeSpy).not.toHaveBeenCalled();
    expect(matDisposeSpy).not.toHaveBeenCalled();
    expect(texDisposeSpy).not.toHaveBeenCalled();
    expect(scheduled.size).toBe(1);

    const cb2 = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => cb2(150));
    expect(harness.renderSpy).toHaveBeenCalledTimes(3);
    const cycle2Scene = harness.renderSpy.mock.calls[2]![0];
    expect(cycle2Scene).not.toBe(cycle1Scene);
    expect(cycle2Scene).not.toBe(preLossScene);

    // Healthy scene rebuild AFTER restoration MUST dispose the newly created restored-context resources
    rerender(
      <Harness
        edits={[{ kind: "setDoorOpen", doorId: binding.primaryStairDoorId, open: false }]}
      />,
    );
    expect(geoDisposeSpy.mock.calls.length).toBeGreaterThan(10);
    expect(matDisposeSpy.mock.calls.length).toBeGreaterThan(10);
    expect(scheduled.size).toBe(1);

    const geoBeforeUnmount = geoDisposeSpy.mock.calls.length;
    unmount();
    expect(geoDisposeSpy.mock.calls.length).toBeGreaterThan(geoBeforeUnmount);
    expect(scheduled.size).toBe(0);

    // Event listeners registered exactly once and removed cleanly on unmount
    const lostAdds = addListenerSpy.mock.calls.filter(([t]) => t === "webglcontextlost").length;
    const lostRems = removeListenerSpy.mock.calls.filter(([t]) => t === "webglcontextlost").length;
    const resAdds = addListenerSpy.mock.calls.filter(([t]) => t === "webglcontextrestored").length;
    const resRems = removeListenerSpy.mock.calls.filter(([t]) => t === "webglcontextrestored").length;
    expect(lostAdds).toBe(2); // initial + 1 healthy door-edit rebuild
    expect(lostRems).toBe(2);
    expect(resAdds).toBe(2);
    expect(resRems).toBe(2);
  });
});
