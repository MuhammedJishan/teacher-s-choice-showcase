/**
 * ReadySphere — Adaptive WebGL Quality Selection for Desktop, Laptop, and Mobile GPUs
 *
 * Selects device pixel ratio, shadow maps, antialiasing, signage texture resolution,
 * and mesh detail tiers without ever removing buildings, exits, occupants, or gameplay.
 */

export type RenderQualityTier = "high" | "medium" | "low";

export interface QualityEnvironment {
  viewportWidth?: number;
  devicePixelRatio?: number;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  saveData?: boolean;
  isMobileUserAgent?: boolean;
  coarsePointer?: boolean;
}

export interface AdaptiveQualityProfile {
  tier: RenderQualityTier;
  maxPixelRatio: number;
  antialias: boolean;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  powerPreference: "high-performance" | "default" | "low-power";
  signTextureScale: number;
  radialSegments: number;
}

export const QUALITY_PROFILES: Record<RenderQualityTier, AdaptiveQualityProfile> = {
  high: {
    tier: "high",
    maxPixelRatio: 2,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    powerPreference: "high-performance",
    signTextureScale: 1,
    radialSegments: 16,
  },
  medium: {
    tier: "medium",
    maxPixelRatio: 1.5,
    antialias: true,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    powerPreference: "default",
    signTextureScale: 0.85,
    radialSegments: 12,
  },
  low: {
    tier: "low",
    maxPixelRatio: 1.25,
    antialias: false,
    shadowsEnabled: false,
    shadowMapSize: 512,
    powerPreference: "default",
    signTextureScale: 0.75,
    radialSegments: 8,
  },
};

export function detectQualityEnvironment(): QualityEnvironment {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { viewportWidth: 1280, devicePixelRatio: 1 };
  }

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };

  let coarsePointer = false;
  try {
    coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  } catch {
    coarsePointer = false;
  }

  return {
    viewportWidth: window.innerWidth || 1280,
    devicePixelRatio: window.devicePixelRatio || 1,
    ...(typeof nav.deviceMemory === "number" ? { deviceMemoryGb: nav.deviceMemory } : {}),
    ...(typeof navigator.hardwareConcurrency === "number"
      ? { hardwareConcurrency: navigator.hardwareConcurrency }
      : {}),
    saveData: Boolean(nav.connection?.saveData),
    isMobileUserAgent: /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ""),
    coarsePointer,
  };
}

export function selectAdaptiveQualityProfile(
  env: QualityEnvironment = detectQualityEnvironment(),
  overrideTier?: RenderQualityTier,
): AdaptiveQualityProfile {
  if (overrideTier) {
    return QUALITY_PROFILES[overrideTier];
  }

  if (env.saveData) {
    return QUALITY_PROFILES.low;
  }

  const width = env.viewportWidth ?? 1280;
  const mobileLike = Boolean(env.isMobileUserAgent || env.coarsePointer || width <= 640);
  const lowMemory = env.deviceMemoryGb !== undefined && env.deviceMemoryGb <= 4;
  const lowCores = env.hardwareConcurrency !== undefined && env.hardwareConcurrency <= 4;

  if (mobileLike && (lowMemory || lowCores || width <= 430)) {
    return QUALITY_PROFILES.low;
  }

  if (
    mobileLike ||
    width <= 1024 ||
    lowMemory ||
    (env.hardwareConcurrency !== undefined && env.hardwareConcurrency <= 6)
  ) {
    return QUALITY_PROFILES.medium;
  }

  return QUALITY_PROFILES.high;
}

export function clampPixelRatio(devicePixelRatio: number | undefined, maxPixelRatio: number): number {
  const safeDpr = Number.isFinite(devicePixelRatio) && (devicePixelRatio ?? 0) > 0 ? devicePixelRatio! : 1;
  return Math.max(1, Math.min(safeDpr, maxPixelRatio));
}
