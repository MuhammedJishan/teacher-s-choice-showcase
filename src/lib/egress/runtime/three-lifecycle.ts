/**
 * ReadySphere — Three.js Resource Ownership, Disposal & WebGL Context Lifecycle Helpers
 *
 * Guarantees deterministic cleanup of BufferGeometries, Materials (single or Material[]),
 * and Textures (including procedural CanvasTexture signs) while protecting shared assets
 * and preventing double-disposal during scene rebuilds, avatar rig switches, and unmounts.
 */

import type * as THREE from "three";

const TEXTURE_SLOTS = [
  "map",
  "alphaMap",
  "aoMap",
  "bumpMap",
  "clearcoatMap",
  "clearcoatNormalMap",
  "clearcoatRoughnessMap",
  "displacementMap",
  "emissiveMap",
  "envMap",
  "iridescenceMap",
  "lightMap",
  "metalnessMap",
  "normalMap",
  "roughnessMap",
  "sheenColorMap",
  "sheenRoughnessMap",
  "specularColorMap",
  "specularIntensityMap",
  "specularMap",
  "thicknessMap",
  "transmissionMap",
] as const;

export interface DisposalStats {
  geometriesDisposed: number;
  materialsDisposed: number;
  texturesDisposed: number;
  skippedShared: number;
  skippedStale: number;
}

export interface StaleResourceSet {
  has(value: object): boolean;
}

export interface StaleResourceTracker extends StaleResourceSet {
  add(value: object): unknown;
}

export interface DisposeOptions {
  /**
   * Optional set of shared resources (geometries, materials, textures) still owned by
   * another active scene or long-lived cache that MUST NOT be disposed here.
   */
  sharedResources?: ReadonlySet<unknown>;
  /**
   * Optional WeakSet tracking already-disposed resources across subtrees so shared/aliased
   * references within a scene are disposed at most once.
   */
  disposedTracker?: WeakSet<object>;
  /**
   * Resources created under a WebGL context that was subsequently lost. Calling `.dispose()`
   * on these after context restoration causes Three.js's prior cache listeners to issue
   * `gl.delete*` calls with stale handles on the restored context (`INVALID_OPERATION`).
   */
  staleResources?: StaleResourceSet;
}

function collectMaterialTextures(mat: Record<string, unknown>, onTex: (tex: object) => void): void {
  for (const slot of TEXTURE_SLOTS) {
    const val = mat[slot];
    if (val && typeof val === "object") {
      onTex(val);
    }
  }

  for (const key of Object.keys(mat)) {
    const val = mat[key];
    if (
      val &&
      typeof val === "object" &&
      "isTexture" in (val as Record<string, unknown>) &&
      typeof (val as { dispose?: unknown }).dispose === "function"
    ) {
      onTex(val);
    }
  }
}

/**
 * Records all GPU-backed geometries, materials, and textures in `root` into `staleTracker`
 * when a WebGL context is lost so restoration/unmount cleanup detaches the old scene without
 * issuing invalid `gl.delete*` calls into the restored WebGL context.
 */
export function markObjectTreeStale(
  root: THREE.Object3D | null | undefined,
  staleTracker: StaleResourceTracker,
  sharedResources?: ReadonlySet<unknown>,
): number {
  if (!root) return 0;
  let marked = 0;

  const mark = (item: unknown) => {
    if (!item || typeof item !== "object") return;
    if (sharedResources?.has(item)) return;
    if (!staleTracker.has(item)) {
      staleTracker.add(item);
      marked += 1;
    }
  };

  root.traverse((obj) => {
    const meshLike = obj as THREE.Object3D & {
      geometry?: unknown;
      material?: unknown;
    };

    mark(meshLike.geometry);

    const mat = meshLike.material;
    if (Array.isArray(mat)) {
      for (const item of mat) {
        mark(item);
        if (item && typeof item === "object") {
          collectMaterialTextures(item as Record<string, unknown>, mark);
        }
      }
    } else if (mat && typeof mat === "object") {
      mark(mat);
      collectMaterialTextures(mat as Record<string, unknown>, mark);
    }
  });

  return marked;
}

function disposeTextureSafe(
  tex: unknown,
  stats: DisposalStats,
  tracker: WeakSet<object>,
  shared?: ReadonlySet<unknown>,
  stale?: StaleResourceSet,
): void {
  if (!tex || typeof tex !== "object") return;
  if (shared?.has(tex)) {
    stats.skippedShared += 1;
    return;
  }
  if (tracker.has(tex)) return;
  if (stale?.has(tex)) {
    tracker.add(tex);
    stats.skippedStale += 1;
    return;
  }

  const candidate = tex as { dispose?: () => void };
  if (typeof candidate.dispose === "function") {
    tracker.add(tex);
    candidate.dispose();
    stats.texturesDisposed += 1;
  }
}

function disposeMaterialSafe(
  mat: unknown,
  stats: DisposalStats,
  tracker: WeakSet<object>,
  shared?: ReadonlySet<unknown>,
  stale?: StaleResourceSet,
): void {
  if (!mat || typeof mat !== "object") return;
  if (Array.isArray(mat)) {
    for (const item of mat) {
      disposeMaterialSafe(item, stats, tracker, shared, stale);
    }
    return;
  }
  if (shared?.has(mat)) {
    stats.skippedShared += 1;
    return;
  }
  if (tracker.has(mat)) return;

  const matObj = mat as Record<string, unknown> & { dispose?: () => void };
  collectMaterialTextures(matObj, (tex) => {
    disposeTextureSafe(tex, stats, tracker, shared, stale);
  });

  if (stale?.has(matObj)) {
    tracker.add(matObj);
    stats.skippedStale += 1;
    return;
  }

  if (typeof matObj.dispose === "function") {
    tracker.add(matObj);
    matObj.dispose();
    stats.materialsDisposed += 1;
  }
}

/**
 * Traverses a Three.js Object3D subtree (`Scene`, `Group`, avatar rig, etc.) and disposes
 * all owned `BufferGeometry`, `Material` (single or `Material[]`), and `Texture` / `CanvasTexture`
 * instances without double-disposing, touching shared external resources, or calling `.dispose()`
 * on resources belonging to an already-lost WebGL context.
 */
export function disposeObjectTree(
  root: THREE.Object3D | null | undefined,
  options: DisposeOptions = {},
): DisposalStats {
  const stats: DisposalStats = {
    geometriesDisposed: 0,
    materialsDisposed: 0,
    texturesDisposed: 0,
    skippedShared: 0,
    skippedStale: 0,
  };
  if (!root) return stats;

  const tracker = options.disposedTracker ?? new WeakSet<object>();
  const shared = options.sharedResources;
  const stale = options.staleResources;

  root.traverse((obj) => {
    const meshLike = obj as THREE.Object3D & {
      geometry?: { dispose?: () => void } | undefined;
      material?: unknown;
    };

    const geo = meshLike.geometry;
    if (geo && typeof geo === "object") {
      if (shared?.has(geo)) {
        stats.skippedShared += 1;
      } else if (!tracker.has(geo)) {
        if (stale?.has(geo)) {
          tracker.add(geo);
          stats.skippedStale += 1;
        } else if (typeof geo.dispose === "function") {
          tracker.add(geo);
          geo.dispose();
          stats.geometriesDisposed += 1;
        }
      }
    }

    if (meshLike.material !== undefined && meshLike.material !== null) {
      disposeMaterialSafe(meshLike.material, stats, tracker, shared, stale);
    }
  });

  return stats;
}
