import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import * as THREE from "three";
import {
  clampPixelRatio,
  selectAdaptiveQualityProfile,
} from "@/lib/egress/runtime/render-quality";
import { EgressFloorCanvas } from "@/components/simulation-engine/visual-canvases/EgressFloorCanvas";
import { Egress3DGameCanvas } from "@/components/simulation-engine/visual-canvases/Egress3DGameCanvas";
import { NORTHBRIDGE_UNIVERSITY_BLUEPRINT } from "@/lib/egress/university-blueprints";
import { resolveScenarioBinding } from "@/lib/egress/scenario-bindings";

function createRendererHarness() {
  const canvas = document.createElement("canvas");
  let lost = false;
  const renderSpy = vi.fn();
  const setSizeSpy = vi.fn();
  const setPixelRatioSpy = vi.fn();
  const disposeSpy = vi.fn();

  const renderer = {
    domElement: canvas,
    shadowMap: { enabled: false, type: THREE.PCFShadowMap },
    info: {
      memory: { geometries: 12, textures: 2 },
      render: { calls: 48 },
    },
    setPixelRatio: setPixelRatioSpy,
    setSize: setSizeSpy,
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
    setSizeSpy,
    setPixelRatioSpy,
    disposeSpy,
    setContextLost: (nextLost: boolean) => {
      lost = nextLost;
    },
  };
}

describe("Stage 1B — Three.js Performance Optimization, Lazy Loading & Adaptive Quality", () => {
  const origResizeObserver = globalThis.ResizeObserver;
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  let lastResizeCallback: (() => void) | null = null;
  let disconnectSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    lastResizeCallback = null;
    disconnectSpy = vi.fn();
    class MockResizeObserver {
      constructor(cb: () => void) {
        lastResizeCallback = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnectSpy;
    }
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  afterEach(() => {
    globalThis.ResizeObserver = origResizeObserver;
    HTMLCanvasElement.prototype.getContext = origGetContext;
    vi.restoreAllMocks();
  });

  it("selects appropriate adaptive quality profiles across desktop, laptop/tablet, and constrained mobile GPUs", () => {
    const high = selectAdaptiveQualityProfile({
      viewportWidth: 1440,
      deviceMemoryGb: 16,
      hardwareConcurrency: 12,
      isMobileUserAgent: false,
      coarsePointer: false,
      saveData: false,
    });
    expect(high.tier).toBe("high");
    expect(high.maxPixelRatio).toBe(2);
    expect(high.antialias).toBe(true);
    expect(high.shadowsEnabled).toBe(true);
    expect(high.signTextureScale).toBe(1);

    const medium = selectAdaptiveQualityProfile({
      viewportWidth: 820,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      isMobileUserAgent: true,
      coarsePointer: true,
      saveData: false,
    });
    expect(medium.tier).toBe("medium");
    expect(medium.maxPixelRatio).toBe(1.5);
    expect(medium.shadowsEnabled).toBe(true);
    expect(medium.shadowMapSize).toBe(1024);

    const low = selectAdaptiveQualityProfile({
      viewportWidth: 390,
      deviceMemoryGb: 4,
      hardwareConcurrency: 4,
      isMobileUserAgent: true,
      coarsePointer: true,
      saveData: false,
    });
    expect(low.tier).toBe("low");
    expect(low.maxPixelRatio).toBe(1.25);
    expect(low.antialias).toBe(false);
    expect(low.shadowsEnabled).toBe(false);
    expect(low.signTextureScale).toBe(0.75);

    const saveDataProfile = selectAdaptiveQualityProfile({
      viewportWidth: 1440,
      saveData: true,
    });
    expect(saveDataProfile.tier).toBe("low");
    expect(clampPixelRatio(3, low.maxPixelRatio)).toBe(1.25);
    expect(clampPixelRatio(3, high.maxPixelRatio)).toBe(2);
  });

  it("keeps 2D mode completely functional without mounting the lazy 3D canvas until 3D mode is selected, and remains SSR-safe", () => {
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    // SSR output synchronously produces safe fallback placeholder for 3D or clean 2D markup without Suspense failure
    const ssrHtml = renderToString(
      <EgressFloorCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        preferSynchronous
        onObjectInteract={vi.fn()}
      />,
    );
    expect(ssrHtml).toContain("egress-3d-loading-fallback");

    // Client initialViewMode="2d" keeps 2D functional and avoids mounting the 3D viewport
    render(
      <EgressFloorCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        initialViewMode="2d"
        preferSynchronous
        onObjectInteract={vi.fn()}
      />,
    );

    expect(screen.getByTestId("egress-2d-canvas")).toBeInTheDocument();
    expect(screen.queryByTestId("egress-3d-game-viewport")).not.toBeInTheDocument();
    expect(screen.queryByTestId("egress-3d-loading-fallback")).not.toBeInTheDocument();
  });

  it("loads lazy 3D engine on demand when switching from 2D to 3D mode", async () => {
    const binding = resolveScenarioBinding("sim-2", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    render(
      <EgressFloorCanvas
        blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
        binding={binding}
        initialViewMode="2d"
        preferSynchronous
        onObjectInteract={vi.fn()}
      />,
    );

    expect(screen.getByTestId("egress-2d-canvas")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("view-mode-3d-btn"));

    expect(await screen.findByTestId("egress-3d-game-viewport")).toBeInTheDocument();
  });

  it("pauses rendering when idle, wakes cleanly during active gameplay/input, and prevents duplicate RAF loops", () => {
    const scheduled = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      const id = nextId++;
      scheduled.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id: number) => {
      scheduled.delete(id);
    });

    const harness = createRendererHarness();
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    const Shell: React.FC = () => {
      const [playing, setPlaying] = useState(false);
      return (
        <div>
          <button
            type="button"
            data-testid="toggle-play"
            onClick={() => setPlaying((p) => !p)}
          />
          <Egress3DGameCanvas
            blueprint={NORTHBRIDGE_UNIVERSITY_BLUEPRINT}
            binding={binding}
            edits={[]}
            activeFloorId={binding.startingFloor.floorId}
            onActiveFloorChange={vi.fn()}
            playback={null}
            interactionState={{}}
            isPlaying={playing}
            onObjectInteract={vi.fn()}
            webglRendererFactory={() => harness.renderer}
          />
        </div>
      );
    };

    render(<Shell />);

    // Initial dirty frames (2) render and then RAF stops while idle
    expect(scheduled.size).toBe(1);
    const cb1 = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => cb1(16));
    expect(harness.renderSpy).toHaveBeenCalledTimes(1);
    expect(scheduled.size).toBe(1);

    const cb2 = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => cb2(32));
    expect(harness.renderSpy).toHaveBeenCalledTimes(2);
    // Settled idle -> loop stops queueing unnecessary frames
    expect(scheduled.size).toBe(0);

    // Pressing movement key wakes loop continuously while held without duplicate RAF loops
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", bubbles: true }));
    });
    expect(scheduled.size).toBe(1);
    const moveCb = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => moveCb(48));
    expect(harness.renderSpy).toHaveBeenCalledTimes(3);
    expect(scheduled.size).toBe(1);

    // Releasing movement key lets loop settle cleanly
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", bubbles: true }));
    });
    const settleCb = Array.from(scheduled.values())[0]!;
    scheduled.clear();
    act(() => settleCb(64));
    expect(harness.renderSpy).toHaveBeenCalledTimes(4);
    expect(scheduled.size).toBe(0);

    // Toggling active playback runs continuously every frame without duplicates
    fireEvent.click(screen.getByTestId("toggle-play"));
    expect(scheduled.size).toBe(1);
    for (let i = 0; i < 3; i += 1) {
      const playCb = Array.from(scheduled.values())[0]!;
      scheduled.clear();
      act(() => playCb(80 + i * 16));
      expect(scheduled.size).toBe(1);
    }
    expect(harness.renderSpy).toHaveBeenCalledTimes(7);
  });

  it("configures renderer according to qualityTier, stabilizes resize updates, and preserves WebGL context restoration", () => {
    const scheduled = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      const id = nextId++;
      scheduled.set(id, cb);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id: number) => {
      scheduled.delete(id);
    });

    const factoryOptionsSeen: Array<{ antialias: boolean; powerPreference: WebGLPowerPreference } | undefined> = [];
    const harness = createRendererHarness();
    const binding = resolveScenarioBinding("sim-1", NORTHBRIDGE_UNIVERSITY_BLUEPRINT);

    const { container, unmount } = render(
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
        qualityTier="low"
        webglRendererFactory={(opts) => {
          factoryOptionsSeen.push(opts);
          return harness.renderer;
        }}
      />,
    );

    expect(factoryOptionsSeen[0]).toEqual({ antialias: false, powerPreference: "default" });
    expect(harness.renderer.shadowMap.enabled).toBe(false);
    expect(harness.setPixelRatioSpy).toHaveBeenCalledWith(1);

    // Simulate resize container dimensions safely (ignores zero size, resizes valid dimensions)
    const canvasHost = harness.canvas.parentElement as HTMLElement;
    Object.defineProperty(canvasHost, "clientWidth", { configurable: true, value: 0 });
    Object.defineProperty(canvasHost, "clientHeight", { configurable: true, value: 0 });
    act(() => {
      lastResizeCallback?.();
    });
    // Only initial setSize happened (zero size ignored)
    expect(harness.setSizeSpy).toHaveBeenCalledTimes(1);

    Object.defineProperty(canvasHost, "clientWidth", { configurable: true, value: 390 });
    Object.defineProperty(canvasHost, "clientHeight", { configurable: true, value: 380 });
    act(() => {
      lastResizeCallback?.();
    });
    expect(harness.setSizeSpy).toHaveBeenCalledWith(390, 380);
    expect(scheduled.size).toBe(1);

    // Context loss & restoration still recovers cleanly with optimized renderer
    harness.setContextLost(true);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    expect(screen.getByTestId("webgl-context-lost-banner")).toBeInTheDocument();
    expect(scheduled.size).toBe(0);

    harness.setContextLost(false);
    act(() => {
      harness.canvas.dispatchEvent(new Event("webglcontextrestored"));
    });
    expect(screen.queryByTestId("webgl-context-lost-banner")).not.toBeInTheDocument();
    expect(scheduled.size).toBe(1);

    unmount();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(harness.disposeSpy).toHaveBeenCalledTimes(1);
  });
});
