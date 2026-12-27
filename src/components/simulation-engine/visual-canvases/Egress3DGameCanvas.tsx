/**
 * ReadySphere — Interactive 3D Avatar & Game-Controller Evacuation Viewport
 *
 * Implements participant-controlled 3D building navigation (Keyboard WASD/Arrows,
 * Mouse Look, Touch/Pointer Virtual Controller, and HTML5 Gamepad) synchronized with
 * the shared Egress topology, CFAST smoke layer height, NPC crowd trajectories,
 * and scenario-specific emergency objectives (inspired by Rossolov et al. 2026,
 * Safety Science 198, 107140 — adapted without VR headset hardware).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AlertTriangle,
  Accessibility,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bus,
  Camera,
  Compass,
  Eye,
  Footprints,
  Gamepad2,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Sparkles,
  Zap,
} from "lucide-react";
import type { Edit } from "@/lib/egress/core/plan/types";
import type {
  PlaybackSnapshot,
  TracedEgressRoute,
} from "@/lib/egress/runtime/egress-runner";
import { SHOW_MOVING } from "@/lib/egress/runtime/trajectory";
import type { FireScenarioOption } from "@/lib/egress/runtime/worker-protocol";
import type { ScenarioEgressBinding } from "@/lib/egress/scenario-bindings";
import type { UniversityBlueprint } from "@/lib/egress/university-blueprints";
import {
  clampPixelRatio,
  selectAdaptiveQualityProfile,
  type AdaptiveQualityProfile,
  type RenderQualityTier,
} from "@/lib/egress/runtime/render-quality";
import { compileBlueprintToScene3D, type CompiledScene3D } from "@/lib/egress/runtime/scene3d-builder";
type CompiledFloor3D = CompiledScene3D["floors"][number];
import { disposeObjectTree, markObjectTreeStale } from "@/lib/egress/runtime/three-lifecycle";
import {
  createInitialAvatarState,
  MOBILITY_PROFILES,
  stepAvatarPhysics,
  transitionAvatarFloor,
  type AvatarState,
  type CameraPerspective,
  type ControllerInputState,
  type MobilityMode,
} from "@/lib/egress/runtime/avatar-controller";

export type WebGLContextStatus = "active" | "lost" | "restoration_failed" | "unavailable";

export interface Egress3DGameCanvasProps {
  blueprint: UniversityBlueprint;
  binding: ScenarioEgressBinding;
  edits: readonly Edit[];
  activeFloorId: string;
  onActiveFloorChange: (floorId: string) => void;
  playback: PlaybackSnapshot | null;
  tracedRoutesByRoomId?: Readonly<Record<string, TracedEgressRoute | null>>;
  fireConfig?: FireScenarioOption;
  interactionState: Readonly<Record<string, unknown>>;
  completedObjectIds?: ReadonlySet<string>;
  smokePpm?: number;
  pgaG?: number;
  waterLevelCm?: number;
  windKmh?: number;
  isPlaying: boolean;
  onObjectInteract: (objectId: string) => void;
  /** Optional callback to switch the parent stage directly into 2D Blueprint mode. */
  onRequestFallbackTo2D?: () => void;
  /** Optional shared resources owned outside this canvas that must not be disposed on teardown. */
  sharedResources?: ReadonlySet<unknown>;
  /** Optional renderer factory override for WebGL lifecycle and context-loss unit tests. */
  webglRendererFactory?: (options?: {
    antialias: boolean;
    powerPreference: WebGLPowerPreference;
  }) => THREE.WebGLRenderer;
  /** Optional explicit quality tier override for adaptive GPU testing. */
  qualityTier?: RenderQualityTier;
  /** Maximum wait before declaring WebGL restoration failed after context loss (default 4000ms). */
  restorationTimeoutMs?: number;
  onAvatarStatsChange?: (stats: {
    roomName: string;
    distanceTravelledM: number;
    distanceToMusterM: number;
    reachedMuster: boolean;
    mobilityMode: MobilityMode;
  }) => void;
}

export interface Dev3DPerfStats {
  tier: RenderQualityTier;
  initDurationMs: number;
  activeFps: number;
  geometries: number;
  textures: number;
  drawCalls: number;
  renderWidth: number;
  renderHeight: number;
  pixelRatio: number;
  renderedFrames: number;
  idlePausedCount: number;
}

function makeTextSignTexture(
  text: string,
  bgColor: string,
  textColor: string,
  borderColor = "#ffffff",
  width = 512,
  height = 128,
  scale = 1,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return null;
  const scaledW = Math.max(64, Math.round(width * scale));
  const scaledH = Math.max(32, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = scaledW;
  canvas.height = scaledH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, scaledW, scaledH);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(3, Math.round(8 * scale));
  const inset = Math.max(2, Math.round(6 * scale));
  ctx.strokeRect(inset, inset, scaledW - inset * 2, scaledH - inset * 2);

  ctx.fillStyle = textColor;
  ctx.font = `bold ${Math.max(18, Math.round(40 * scale))}px Inter, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const clipped = text.length > 26 ? `${text.slice(0, 24)}..` : text;
  ctx.fillText(clipped, scaledW / 2, scaledH / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createStudentAvatarMesh(
  mobilityMode: MobilityMode,
  radialSegments = 16,
  shadowsEnabled = true,
): {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  wheelGroup: THREE.Group;
  bodyGroup: THREE.Group;
} {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const wheelGroup = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.3 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.22), jacketMat);
  torso.position.y = mobilityMode === "wheelchair" ? 0.68 : 1.08;
  torso.castShadow = shadowsEnabled;
  bodyGroup.add(torso);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), packMat);
  backpack.position.set(0, torso.position.y + 0.02, -0.15);
  bodyGroup.add(backpack);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, radialSegments, Math.max(8, Math.round(radialSegments * 0.75))),
    skinMat,
  );
  head.position.set(0, torso.position.y + 0.39, 0);
  head.castShadow = shadowsEnabled;
  bodyGroup.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.05, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f172a }),
  );
  visor.position.set(0, head.position.y + 0.02, 0.12);
  bodyGroup.add(visor);

  const legGeo = new THREE.BoxGeometry(0.14, 0.54, 0.14);
  const armGeo = new THREE.BoxGeometry(0.11, 0.44, 0.11);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  const leftArm = new THREE.Mesh(armGeo, jacketMat);
  const rightArm = new THREE.Mesh(armGeo, jacketMat);

  if (mobilityMode === "wheelchair") {
    leftLeg.rotation.x = -Math.PI / 2.2;
    rightLeg.rotation.x = -Math.PI / 2.2;
    leftLeg.position.set(-0.1, 0.42, 0.18);
    rightLeg.position.set(0.1, 0.42, 0.18);
    leftArm.position.set(-0.26, 0.66, 0.05);
    rightArm.position.set(0.26, 0.66, 0.05);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), shoeMat);
    seat.position.set(0, 0.42, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.06), shoeMat);
    back.position.set(0, 0.66, -0.2);
    const wheelL = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 10, 24), tireMat);
    wheelL.rotation.y = Math.PI / 2;
    wheelL.position.set(-0.28, 0.3, -0.02);
    const wheelR = wheelL.clone();
    wheelR.position.set(0.28, 0.3, -0.02);
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 8, 20), metalMat);
    rimL.rotation.y = Math.PI / 2;
    rimL.position.set(-0.295, 0.3, -0.02);
    const rimR = rimL.clone();
    rimR.position.set(0.295, 0.3, -0.02);

    wheelGroup.add(seat, back, wheelL, wheelR, rimL, rimR);
  } else {
    leftLeg.position.set(-0.1, 0.48, 0);
    rightLeg.position.set(0.1, 0.48, 0);
    leftArm.position.set(-0.25, 1.05, 0);
    rightArm.position.set(0.25, 1.05, 0);
  }

  bodyGroup.add(leftLeg, rightLeg, leftArm, rightArm);

  // Subtle floor ring halo beneath player avatar for instant spatial clarity
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.44, Math.max(12, radialSegments)),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;

  root.add(wheelGroup, bodyGroup, ring);
  return { root, leftLeg, rightLeg, leftArm, rightArm, wheelGroup, bodyGroup };
}

function createEvacuationBusMesh(
  label: string,
  qualityProfile: AdaptiveQualityProfile,
): THREE.Group {
  const bus = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.4,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.65, 6.2), bodyMat);
  chassis.position.y = 1.25;
  chassis.castShadow = qualityProfile.shadowsEnabled;
  bus.add(chassis);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 5.9), roofMat);
  roof.position.y = 2.14;
  bus.add(roof);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.22, 6.22), trimMat);
  stripe.position.y = 0.85;
  bus.add(stripe);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 0.08), glassMat);
  windshield.position.set(0, 1.55, 3.09);
  bus.add(windshield);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, qualityProfile.radialSegments);
  const wheelCoords: [number, number][] = [
    [-1.1, 1.9],
    [1.1, 1.9],
    [-1.1, -1.85],
    [1.1, -1.85],
  ];
  for (const [wx, wz] of wheelCoords) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.42, wz);
    bus.add(wheel);
  }

  const beaconTex = makeTextSignTexture(
    label,
    "#065f46",
    "#ecfdf5",
    "#34d399",
    512,
    128,
    qualityProfile.signTextureScale,
  );
  if (beaconTex) {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.85),
      new THREE.MeshBasicMaterial({ map: beaconTex, side: THREE.DoubleSide }),
    );
    banner.position.set(0, 3.05, 0);
    bus.add(banner);
  }

  return bus;
}

interface BuiltSceneHandles {
  alarmLight: THREE.PointLight;
  floorGroups: Map<string, THREE.Group>;
  floorById: Map<string, CompiledFloor3D>;
  lowestFloorElevationM: number;
  smokeMeshes: Map<string, { mesh: THREE.Mesh; widthM: number; depthM: number }>;
  wallMeshes: Array<{
    mesh: THREE.Mesh;
    baseElevation: number;
    widthM: number;
    depthM: number;
    fullHeight: number;
    isClosedDoor: boolean;
  }>;
  fireFlameGroup: THREE.Group | null;
  floodMesh: THREE.Mesh | null;
  propGroups: Array<{ objectId: string; mesh: THREE.Group; ring: THREE.Mesh }>;
  clickableMeshes: THREE.Object3D[];
  npcPool: THREE.Group[];
  builtMobility: MobilityMode;
  avatarRig: ReturnType<typeof createStudentAvatarMesh>;
}

function populateThreeScene(
  scene: THREE.Scene,
  params: {
    scene3d: CompiledScene3D;
    binding: ScenarioEgressBinding;
    fireConfig?: FireScenarioOption | undefined;
    tracedRoutesByRoomId?: Readonly<Record<string, TracedEgressRoute | null>> | undefined;
    initialMobility: MobilityMode;
    qualityProfile: AdaptiveQualityProfile;
  },
): BuiltSceneHandles {
  const { scene3d, binding, fireConfig, tracedRoutesByRoomId, initialMobility, qualityProfile } = params;

  const isStormOrFlood =
    binding.scenarioId.includes("cyclone") || binding.scenarioId.includes("flood");
  const skyHex = isStormOrFlood ? 0x1e293b : 0x0f172a;
  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.FogExp2(skyHex, 0.014);

  const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x334155, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.25);
  sun.position.set(22, 32, 18);
  sun.castShadow = qualityProfile.shadowsEnabled;
  sun.shadow.mapSize.set(qualityProfile.shadowMapSize, qualityProfile.shadowMapSize);
  scene.add(sun);

  const alarmLight = new THREE.PointLight(0xef4444, 0, 18);
  alarmLight.position.set(scene3d.buildingWidthM * 0.5, 2.8, scene3d.buildingDepthM * 0.5);
  scene.add(alarmLight);

  const plazaW = scene3d.plazaBounds.maxXM - scene3d.plazaBounds.minXM;
  const plazaD = scene3d.plazaBounds.maxZM - scene3d.plazaBounds.minZM;
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(plazaW, plazaD),
    new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.92 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(
    (scene3d.plazaBounds.minXM + scene3d.plazaBounds.maxXM) / 2,
    -0.06,
    (scene3d.plazaBounds.minZM + scene3d.plazaBounds.maxZM) / 2,
  );
  lawn.receiveShadow = qualityProfile.shadowsEnabled;
  scene.add(lawn);

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(scene3d.buildingWidthM + 6, 0.06, scene3d.buildingDepthM + 6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
  );
  apron.position.set(scene3d.buildingWidthM / 2, -0.03, scene3d.buildingDepthM / 2);
  apron.receiveShadow = qualityProfile.shadowsEnabled;
  scene.add(apron);

  const walkwayLen = Math.max(
    4,
    Math.hypot(
      scene3d.musterSite.xM - scene3d.musterSite.nearExitCenterXM,
      scene3d.musterSite.zM - scene3d.musterSite.nearExitCenterZM,
    ),
  );
  const walkway = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.05, walkwayLen + 2),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 }),
  );
  walkway.position.set(
    (scene3d.musterSite.xM + scene3d.musterSite.nearExitCenterXM) / 2,
    -0.01,
    (scene3d.musterSite.zM + scene3d.musterSite.nearExitCenterZM) / 2,
  );
  walkway.rotation.y = Math.atan2(
    scene3d.musterSite.xM - scene3d.musterSite.nearExitCenterXM,
    scene3d.musterSite.zM - scene3d.musterSite.nearExitCenterZM,
  );
  scene.add(walkway);

  const musterPad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 0.06, Math.max(12, qualityProfile.radialSegments + 4)),
    new THREE.MeshStandardMaterial({
      color: 0x065f46,
      emissive: 0x047857,
      emissiveIntensity: 0.35,
    }),
  );
  musterPad.position.set(scene3d.musterSite.xM, 0.01, scene3d.musterSite.zM);
  scene.add(musterPad);

  const bus = createEvacuationBusMesh(scene3d.musterSite.name, qualityProfile);
  bus.position.set(scene3d.musterSite.busX, 0, scene3d.musterSite.busZ);
  bus.rotation.y = scene3d.musterSite.busYawRad;
  scene.add(bus);

  const floorGroups = new Map<string, THREE.Group>();
  const floorById = new Map<string, CompiledFloor3D>();
  let lowestFloorElevationM = Infinity;
  const smokeMeshes = new Map<string, { mesh: THREE.Mesh; widthM: number; depthM: number }>();
  const wallMeshes: BuiltSceneHandles["wallMeshes"] = [];

  const roomPalette: Record<string, number> = {
    corridor: 0x334155,
    stair: 0x92400e,
    lobby: 0x2563eb,
    room: 0x475569,
    outdoor: 0x15803d,
  };

  // Shared geometries and materials across floors/rooms/walls reduce GPU memory & shader switches
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const closedDoorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });
  const roomMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const [kind, hex] of Object.entries(roomPalette)) {
    roomMats.set(kind, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85 }));
  }
  const defaultRoomMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });

  const hasExitDoors = scene3d.floors.some((fl) => fl.doors.some((d) => d.isExit && !d.isWindow));
  const exitTex = hasExitDoors
    ? makeTextSignTexture(
        "EXIT",
        "#059669",
        "#ffffff",
        "#a7f3d0",
        256,
        96,
        qualityProfile.signTextureScale,
      )
    : null;
  const exitSignGeo = exitTex ? new THREE.PlaneGeometry(1.1, 0.36) : null;
  const exitSignMat = exitTex
    ? new THREE.MeshBasicMaterial({ map: exitTex, side: THREE.DoubleSide })
    : null;

  for (const fl of scene3d.floors) {
    floorById.set(fl.floorId, fl);
    if (fl.elevationM < lowestFloorElevationM) {
      lowestFloorElevationM = fl.elevationM;
    }

    const fGroup = new THREE.Group();
    scene.add(fGroup);
    floorGroups.set(fl.floorId, fGroup);

    const slab = new THREE.Mesh(unitBoxGeo, slabMat);
    slab.scale.set(fl.widthM, 0.16, fl.depthM);
    slab.position.set(fl.widthM / 2, fl.elevationM - 0.08, fl.depthM / 2);
    slab.receiveShadow = qualityProfile.shadowsEnabled;
    fGroup.add(slab);

    for (const rm of fl.rooms) {
      const rw = rm.maxXM - rm.minXM;
      const rd = rm.maxZM - rm.minZM;
      const pad = new THREE.Mesh(unitPlaneGeo, roomMats.get(rm.kind) ?? defaultRoomMat);
      pad.scale.set(rw, rd, 1);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(rm.centerXM, fl.elevationM + 0.01, rm.centerZM);
      pad.receiveShadow = qualityProfile.shadowsEnabled;
      fGroup.add(pad);

      if (fireConfig) {
        const smokeW = Math.max(0.5, rw - 0.15);
        const smokeD = Math.max(0.5, rd - 0.15);
        const smokeBox = new THREE.Mesh(
          unitBoxGeo,
          new THREE.MeshStandardMaterial({
            color: 0x334155,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        );
        smokeBox.visible = false;
        smokeBox.scale.set(smokeW, 1, smokeD);
        smokeBox.position.set(rm.centerXM, fl.elevationM + 2.5, rm.centerZM);
        fGroup.add(smokeBox);
        smokeMeshes.set(rm.id, { mesh: smokeBox, widthM: smokeW, depthM: smokeD });
      }
    }

    for (const w of fl.walls) {
      const mesh = new THREE.Mesh(unitBoxGeo, w.isClosedDoor ? closedDoorMat : wallMat);
      mesh.scale.set(w.widthM, w.heightM, w.depthM);
      mesh.position.set(w.xM, w.yM, w.zM);
      mesh.castShadow = qualityProfile.shadowsEnabled;
      mesh.receiveShadow = qualityProfile.shadowsEnabled;
      fGroup.add(mesh);
      wallMeshes.push({
        mesh,
        baseElevation: fl.elevationM,
        widthM: w.widthM,
        depthM: w.depthM,
        fullHeight: w.heightM,
        isClosedDoor: Boolean(w.isClosedDoor),
      });
    }

    if (exitSignGeo && exitSignMat) {
      for (const d of fl.doors) {
        if (d.isExit && !d.isWindow) {
          const sign = new THREE.Mesh(exitSignGeo, exitSignMat);
          sign.position.set(d.centerXM, fl.elevationM + 2.05, d.centerZM);
          if (d.normalAxis === "x") sign.rotation.y = Math.PI / 2;
          fGroup.add(sign);
        }
      }
    }
  }
  if (!Number.isFinite(lowestFloorElevationM)) {
    lowestFloorElevationM = 0;
  }

  if (scene3d.stairFlights.length > 0) {
    const stepMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
    for (const flight of scene3d.stairFlights) {
      const steps = 10;
      const dy = flight.toElevationM - flight.fromElevationM;
      const sw = Math.max(1.0, flight.maxXM - flight.minXM - 0.3);
      const sd = Math.max(1.2, flight.maxZM - flight.minZM - 0.3);
      for (let i = 0; i < steps; i += 1) {
        const t = (i + 0.5) / steps;
        const tread = new THREE.Mesh(unitBoxGeo, stepMat);
        tread.scale.set(sw, 0.14, sd / steps);
        tread.position.set(
          flight.centerXM,
          flight.fromElevationM + t * dy,
          flight.minZM + 0.2 + t * sd,
        );
        scene.add(tread);
      }
    }
  }

  const activeRoute = tracedRoutesByRoomId?.[binding.startingRoom.id];
  if (activeRoute && activeRoute.waypoints.length >= 2) {
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide });
    const arrowGeo = new THREE.ConeGeometry(0.22, 0.45, 3);
    for (let i = 0; i < activeRoute.waypoints.length - 1; i += 2) {
      const wpA = activeRoute.waypoints[i]!;
      const wpB = activeRoute.waypoints[i + 1]!;
      const fl = floorById.get(wpA.floorId);
      if (!fl) continue;
      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.rotation.x = Math.PI / 2;
      arrow.rotation.z = -Math.atan2(wpB.xM - wpA.xM, wpB.yM - wpA.yM);
      arrow.position.set(wpA.xM, fl.elevationM + 0.04, wpA.yM);
      scene.add(arrow);
    }
  }

  let fireFlameGroup: THREE.Group | null = null;
  if (fireConfig) {
    const originFl = scene3d.floors.find((f) => f.floorId === fireConfig.floorId);
    const originRm = originFl?.rooms.find((r) => r.id === fireConfig.compartmentId);
    if (originFl && originRm) {
      fireFlameGroup = new THREE.Group();
      fireFlameGroup.position.set(originRm.centerXM + 0.4, originFl.elevationM, originRm.centerZM - 0.3);
      const coneMatOuter = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
      });
      const coneMatInner = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.92,
      });
      const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 8), coneMatOuter);
      flame1.position.y = 0.55;
      const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.75, 8), coneMatInner);
      flame2.position.y = 0.4;
      const fireGlow = new THREE.PointLight(0xf97316, 2.8, 10);
      fireGlow.position.y = 1.0;
      fireFlameGroup.add(flame1, flame2, fireGlow);
      scene.add(fireFlameGroup);
    }
  }

  let floodMesh: THREE.Mesh | null = null;
  if (binding.scenarioId.includes("flood")) {
    const baseFl = scene3d.floors.slice().sort((a, b) => a.floorNumber - b.floorNumber)[0];
    if (baseFl) {
      floodMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(baseFl.widthM, baseFl.depthM),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
        }),
      );
      floodMesh.rotation.x = -Math.PI / 2;
      floodMesh.position.set(baseFl.widthM / 2, baseFl.elevationM + 0.25, baseFl.depthM / 2);
      scene.add(floodMesh);
    }
  }

  const propGroups: BuiltSceneHandles["propGroups"] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  if (scene3d.interactiveProps.length > 0) {
    const propPedestalGeo = new THREE.CylinderGeometry(
      0.24,
      0.3,
      0.95,
      qualityProfile.radialSegments,
    );
    const propDiamondGeo = new THREE.OctahedronGeometry(0.22, 0);
    const propRingGeo = new THREE.RingGeometry(
      0.45,
      0.58,
      Math.max(12, qualityProfile.radialSegments),
    );
    const propLabelGeo = new THREE.PlaneGeometry(1.5, 0.38);

    for (const prop of scene3d.interactiveProps) {
      const pGroup = new THREE.Group();
      pGroup.position.set(prop.xM, prop.yM, prop.zM);

      const pedestal = new THREE.Mesh(
        propPedestalGeo,
        new THREE.MeshStandardMaterial({
          color: prop.colorHex,
          emissive: prop.colorHex,
          emissiveIntensity: 0.3,
        }),
      );
      pedestal.position.y = 0.48;
      pedestal.userData = { objectId: prop.objectId };
      pGroup.add(pedestal);
      clickableMeshes.push(pedestal);

      const diamond = new THREE.Mesh(
        propDiamondGeo,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: prop.colorHex,
          emissiveIntensity: 0.8,
        }),
      );
      diamond.position.y = 1.32;
      diamond.userData = { objectId: prop.objectId };
      pGroup.add(diamond);
      clickableMeshes.push(diamond);

      const ring = new THREE.Mesh(
        propRingGeo,
        new THREE.MeshBasicMaterial({ color: prop.colorHex, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      pGroup.add(ring);

      const signTex = makeTextSignTexture(
        prop.actionVerb,
        "#0f172a",
        "#f8fafc",
        "#38bdf8",
        384,
        96,
        qualityProfile.signTextureScale,
      );
      if (signTex) {
        const label = new THREE.Mesh(
          propLabelGeo,
          new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
        );
        label.position.y = 1.75;
        label.userData = { objectId: prop.objectId };
        pGroup.add(label);
        clickableMeshes.push(label);
      }

      scene.add(pGroup);
      propGroups.push({ objectId: prop.objectId, mesh: pGroup, ring });
    }
  }

  const npcPool: THREE.Group[] = [];
  const maxNpcs = 20;
  const npcColors = [0x10b981, 0x0ea5e9, 0x8b5cf6, 0xf59e0b, 0xec4899];
  const npcTorsoGeo = new THREE.BoxGeometry(0.32, 0.48, 0.2);
  const npcHeadGeo = new THREE.SphereGeometry(
    0.13,
    Math.max(8, qualityProfile.radialSegments - 4),
    Math.max(8, qualityProfile.radialSegments - 4),
  );
  const npcLegsGeo = new THREE.BoxGeometry(0.24, 0.65, 0.16);
  const npcHeadMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d });
  const npcLegsMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
  const npcTorsoMats = npcColors.map((hex) => new THREE.MeshStandardMaterial({ color: hex }));

  for (let i = 0; i < maxNpcs; i += 1) {
    const npc = new THREE.Group();
    const torso = new THREE.Mesh(npcTorsoGeo, npcTorsoMats[i % npcTorsoMats.length]!);
    torso.position.y = 0.92;
    const head = new THREE.Mesh(npcHeadGeo, npcHeadMat);
    head.position.y = 1.28;
    const legs = new THREE.Mesh(npcLegsGeo, npcLegsMat);
    legs.position.y = 0.33;
    npc.add(torso, head, legs);
    npc.visible = false;
    scene.add(npc);
    npcPool.push(npc);
  }

  const avatarRig = createStudentAvatarMesh(
    initialMobility,
    qualityProfile.radialSegments,
    qualityProfile.shadowsEnabled,
  );
  scene.add(avatarRig.root);

  return {
    alarmLight,
    floorGroups,
    floorById,
    lowestFloorElevationM,
    smokeMeshes,
    wallMeshes,
    fireFlameGroup,
    floodMesh,
    propGroups,
    clickableMeshes,
    npcPool,
    builtMobility: initialMobility,
    avatarRig,
  };
}

export const Egress3DGameCanvas: React.FC<Egress3DGameCanvasProps> = ({
  blueprint,
  binding,
  edits,
  activeFloorId,
  onActiveFloorChange,
  playback,
  tracedRoutesByRoomId,
  fireConfig,
  interactionState,
  completedObjectIds,
  smokePpm = 0,
  pgaG = 0,
  waterLevelCm = 0,
  windKmh = 0,
  isPlaying,
  onObjectInteract,
  onRequestFallbackTo2D,
  sharedResources,
  webglRendererFactory,
  qualityTier,
  restorationTimeoutMs = 4000,
  onAvatarStatsChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const mountedRef = useRef<boolean>(true);
  const invalidateSceneRef = useRef<(frames?: number) => void>(() => {});

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const scene3d: CompiledScene3D = useMemo(
    () => compileBlueprintToScene3D(blueprint, binding, edits),
    [blueprint, binding, edits],
  );

  const [mobilityMode, setMobilityMode] = useState<MobilityMode>("walking");
  const [perspective, setPerspective] = useState<CameraPerspective>("third_person");
  const [sprintLocked, setSprintLocked] = useState<boolean>(false);
  const [gamepadConnected, setGamepadConnected] = useState<boolean>(false);
  const [webglStatus, setWebglStatus] = useState<WebGLContextStatus>("active");
  const [hudSnapshot, setHudSnapshot] = useState<AvatarState>(() =>
    createInitialAvatarState(scene3d),
  );
  const webglUnavailable = webglStatus === "unavailable";

  const avatarStateRef = useRef<AvatarState>(createInitialAvatarState(scene3d));
  const scene3dRef = useRef<CompiledScene3D>(scene3d);
  scene3dRef.current = scene3d;

  const playbackRef = useRef<PlaybackSnapshot | null>(playback);
  playbackRef.current = playback;

  const activeFloorIdRef = useRef<string>(activeFloorId);
  activeFloorIdRef.current = activeFloorId;

  const interactionRef = useRef(interactionState);
  interactionRef.current = interactionState;

  const onFloorChangeRef = useRef(onActiveFloorChange);
  onFloorChangeRef.current = onActiveFloorChange;

  const onInteractRef = useRef(onObjectInteract);
  onInteractRef.current = onObjectInteract;

  const onStatsRef = useRef(onAvatarStatsChange);
  onStatsRef.current = onAvatarStatsChange;

  const hazardLiveRef = useRef({ smokePpm, pgaG, waterLevelCm, windKmh, isPlaying });
  hazardLiveRef.current = { smokePpm, pgaG, waterLevelCm, windKmh, isPlaying };

  const keySetRef = useRef<Set<string>>(new Set());
  const virtualInputRef = useRef<ControllerInputState>({
    forward: 0,
    strafe: 0,
    turnYaw: 0,
    sprint: false,
  });
  const isCrouchedRef = useRef<boolean>(false);
  const pointerLookRef = useRef<{ dragging: boolean; lastX: number; lastY: number }>({
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  // Reset avatar cleanly whenever university, blueprint, or scenario changes
  useEffect(() => {
    const initial = createInitialAvatarState(scene3d, { mobilityMode, perspective });
    avatarStateRef.current = initial;
    setHudSnapshot(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprint.id, binding.scenarioId]);

  // Sync crouch state during Earthquake Drop-Cover-Hold
  useEffect(() => {
    isCrouchedRef.current = Boolean(interactionState["studentDCHProtected"]);
    avatarStateRef.current = {
      ...avatarStateRef.current,
      isCrouched: isCrouchedRef.current,
    };
    invalidateSceneRef.current(2);
  }, [interactionState]);

  // Sync mobility/perspective switches immediately into live ref
  useEffect(() => {
    avatarStateRef.current = {
      ...avatarStateRef.current,
      mobilityMode,
      perspective,
    };
    setHudSnapshot(avatarStateRef.current);
    invalidateSceneRef.current(2);
  }, [mobilityMode, perspective]);

  // Wake scene whenever live playback, hazards, floor selection, or sprint state updates
  useEffect(() => {
    invalidateSceneRef.current(2);
  }, [playback, smokePpm, pgaG, waterLevelCm, windKmh, isPlaying, activeFloorId, sprintLocked, completedObjectIds]);

  // When user clicks an explicit floor tab in parent HUD, align avatar only if clicking a floor change trigger
  const handleManualFloorClimb = useCallback(
    (targetFloorId: string) => {
      const next = transitionAvatarFloor(avatarStateRef.current, scene3dRef.current, targetFloorId);
      avatarStateRef.current = next;
      setHudSnapshot(next);
      invalidateSceneRef.current(2);
      onFloorChangeRef.current(next.floorId);
    },
    [],
  );

  // Trigger nearest interactive prop in 3D space
  const handleInteractNearest = useCallback(() => {
    const prop = avatarStateRef.current.nearestProp;
    if (prop) {
      onInteractRef.current(prop.objectId);
      invalidateSceneRef.current(2);
    }
  }, []);

  // Keyboard listener (WASD, Arrows, Shift, E interact, V camera, M mobility)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(e.code)) {
        keySetRef.current.add(e.code);
        invalidateSceneRef.current(2);
      }

      if (e.code === "KeyE" && !e.repeat) {
        const prop = avatarStateRef.current.nearestProp;
        if (prop) {
          e.preventDefault();
          onInteractRef.current(prop.objectId);
          invalidateSceneRef.current(2);
        }
      } else if (e.code === "KeyV" && !e.repeat) {
        setPerspective((p) => (p === "third_person" ? "first_person" : "third_person"));
        invalidateSceneRef.current(2);
      } else if (e.code === "KeyM" && !e.repeat) {
        setMobilityMode((m) => (m === "walking" ? "wheelchair" : "walking"));
        invalidateSceneRef.current(2);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (keySetRef.current.delete(e.code)) {
        invalidateSceneRef.current(1);
      }
    };

    const onGamepadConnected = () => {
      if (mountedRef.current) setGamepadConnected(true);
      invalidateSceneRef.current(2);
    };
    const onGamepadDisconnected = () => {
      if (mountedRef.current) setGamepadConnected(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("gamepadconnected", onGamepadConnected);
    window.addEventListener("gamepaddisconnected", onGamepadDisconnected);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("gamepadconnected", onGamepadConnected);
      window.removeEventListener("gamepaddisconnected", onGamepadDisconnected);
    };
  }, []);

  // Build & run Three.js WebGL scene, disposal lifecycle & WebGL context recovery
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isJsdom = typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
    if (isJsdom && !webglRendererFactory) {
      setWebglStatus("unavailable");
      return;
    }

    const initStartMs = performance.now();
    const qualityProfile = selectAdaptiveQualityProfile(undefined, qualityTier);

    let renderer: THREE.WebGLRenderer;
    try {
      const rendererOpts = {
        antialias: qualityProfile.antialias,
        powerPreference: qualityProfile.powerPreference as WebGLPowerPreference,
      };
      renderer = webglRendererFactory
        ? webglRendererFactory(rendererOpts)
        : new THREE.WebGLRenderer(rendererOpts);
    } catch {
      setWebglStatus("unavailable");
      return;
    }

    let cleanedUp = false;
    let contextLost = false;
    let restoreTimer: ReturnType<typeof setTimeout> | null = null;
    const disposedTracker = new WeakSet<object>();
    const staleContextResources = new WeakSet<object>();

    setWebglStatus("active");
    const activePixelRatio = clampPixelRatio(
      typeof window !== "undefined" ? window.devicePixelRatio : 1,
      qualityProfile.maxPixelRatio,
    );
    renderer.setPixelRatio(activePixelRatio);
    renderer.shadowMap.enabled = qualityProfile.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    let width = Math.max(320, container.clientWidth || 720);
    let height = Math.max(320, container.clientHeight || 420);
    renderer.setSize(width, height);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    let scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.12, 160);
    let handles = populateThreeScene(scene, {
      scene3d,
      binding,
      fireConfig,
      tracedRoutesByRoomId,
      initialMobility: avatarStateRef.current.mobilityMode,
      qualityProfile,
    });

    const initDurationMs = Math.round((performance.now() - initStartMs) * 100) / 100;

    // Mouse look & raycast click to interact (reusing scratch Vector2)
    const dom = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragDistancePx = 0;

    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;
    let prevFloorId = avatarStateRef.current.floorId;
    let dirtyFrames = 2;
    let lastWallScaleKey = "";
    let lastFloorVisKey = "";
    let lastMiniKey = "";
    let renderedFrames = 0;
    let idlePausedCount = 0;
    let activeFps = 0;
    let fpsWindowFrames = 0;
    let fpsWindowMs = 0;

    const publishDevPerfStats = () => {
      if (!import.meta.env.DEV || typeof window === "undefined") return;
      const win = window as Window & { __READYSPHERE_3D_PERF__?: Dev3DPerfStats };
      win.__READYSPHERE_3D_PERF__ = {
        tier: qualityProfile.tier,
        initDurationMs,
        activeFps: Math.round(activeFps * 10) / 10,
        geometries: renderer.info?.memory?.geometries ?? 0,
        textures: renderer.info?.memory?.textures ?? 0,
        drawCalls: renderer.info?.render?.calls ?? 0,
        renderWidth: width,
        renderHeight: height,
        pixelRatio: activePixelRatio,
        renderedFrames,
        idlePausedCount,
      };
    };

    const scheduleNextFrame = () => {
      if (cleanedUp || contextLost || rafId !== 0) return;
      if (typeof document !== "undefined" && document.hidden && dirtyFrames === 0) return;
      rafId = requestAnimationFrame(tick);
    };

    const invalidateScene = (frames = 2) => {
      if (cleanedUp || contextLost) return;
      dirtyFrames = Math.max(dirtyFrames, frames);
      lastTs = performance.now();
      publishDevPerfStats();
    scheduleNextFrame();
    };
    invalidateSceneRef.current = invalidateScene;

    const onPointerDown = (ev: PointerEvent) => {
      if (contextLost || cleanedUp) return;
      pointerLookRef.current = { dragging: true, lastX: ev.clientX, lastY: ev.clientY };
      dragDistancePx = 0;
      invalidateScene(2);
    };
    const onPointerMove = (ev: PointerEvent) => {
      if (contextLost || cleanedUp || !pointerLookRef.current.dragging) return;
      const dx = ev.clientX - pointerLookRef.current.lastX;
      const dy = ev.clientY - pointerLookRef.current.lastY;
      dragDistancePx += Math.hypot(dx, dy);
      pointerLookRef.current.lastX = ev.clientX;
      pointerLookRef.current.lastY = ev.clientY;
      avatarStateRef.current = {
        ...avatarStateRef.current,
        yawRad: avatarStateRef.current.yawRad - dx * 0.0055,
        pitchRad: Math.max(-0.55, Math.min(0.45, avatarStateRef.current.pitchRad - dy * 0.0035)),
      };
      invalidateScene(2);
    };
    const onPointerUp = (ev: PointerEvent) => {
      if (contextLost || cleanedUp) {
        pointerLookRef.current.dragging = false;
        return;
      }
      pointerLookRef.current.dragging = false;
      if (dragDistancePx < 6) {
        const rect = dom.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          pointerNdc.set(
            ((ev.clientX - rect.left) / rect.width) * 2 - 1,
            -((ev.clientY - rect.top) / rect.height) * 2 + 1,
          );
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(handles.clickableMeshes, false);
          const hitObj = hits[0]?.object?.userData?.["objectId"] as string | undefined;
          if (hitObj) {
            onInteractRef.current(hitObj);
          }
        }
      }
      invalidateScene(1);
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (cleanedUp || !container) return;
            const rawW = container.clientWidth;
            const rawH = container.clientHeight;
            if (rawW <= 0 || rawH <= 0) return;
            width = Math.max(320, rawW);
            height = Math.max(320, rawH);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(
              clampPixelRatio(
                typeof window !== "undefined" ? window.devicePixelRatio : 1,
                qualityProfile.maxPixelRatio,
              ),
            );
            renderer.setSize(width, height);
            invalidateScene(2);
          })
        : null;
    resizeObserver?.observe(container);

    const tick = (now: number) => {
      rafId = 0;
      if (cleanedUp || contextLost) return;
      if (typeof document !== "undefined" && document.hidden && dirtyFrames === 0) return;

      const elapsedMs = Math.max(0.5, now - lastTs);
      const dt = Math.min(0.06, Math.max(0.004, elapsedMs / 1000));
      lastTs = now;

      // Gather keyboard + virtual controller + hardware gamepad
      const keys = keySetRef.current;
      let fwd = virtualInputRef.current.forward;
      let str = virtualInputRef.current.strafe;
      let turn = virtualInputRef.current.turnYaw;
      let sprint = sprintLocked || keys.has("ShiftLeft") || keys.has("ShiftRight");

      if (keys.has("KeyW") || keys.has("ArrowUp")) fwd += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) fwd -= 1;
      if (keys.has("KeyA")) str -= 1;
      if (keys.has("KeyD")) str += 1;
      if (keys.has("ArrowLeft")) turn += 1;
      if (keys.has("ArrowRight")) turn -= 1;

      let gamepadActive = false;
      if (typeof navigator !== "undefined" && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        const pad = pads?.[0];
        if (pad) {
          gamepadActive = true;
          const ax0 = Math.abs(pad.axes[0] ?? 0) > 0.16 ? pad.axes[0]! : 0;
          const ax1 = Math.abs(pad.axes[1] ?? 0) > 0.16 ? pad.axes[1]! : 0;
          const ax2 = Math.abs(pad.axes[2] ?? 0) > 0.16 ? pad.axes[2]! : 0;
          str += ax0;
          fwd -= ax1;
          turn -= ax2;
          if (pad.buttons[1]?.pressed) sprint = true;
          if (pad.buttons[0]?.pressed && avatarStateRef.current.nearestProp) {
            onInteractRef.current(avatarStateRef.current.nearestProp.objectId);
          }
        }
      }

      const hasMovementInput =
        fwd !== 0 ||
        str !== 0 ||
        turn !== 0 ||
        keys.size > 0 ||
        pointerLookRef.current.dragging ||
        gamepadActive;
      const playbackActive = hazardLiveRef.current.isPlaying;
      const shouldRender = dirtyFrames > 0 || playbackActive || hasMovementInput;

      if (!shouldRender) {
        idlePausedCount += 1;
        publishDevPerfStats();
        return;
      }

      const nextState = stepAvatarPhysics(
        avatarStateRef.current,
        {
          forward: Math.max(-1, Math.min(1, fwd)),
          strafe: Math.max(-1, Math.min(1, str)),
          turnYaw: Math.max(-1, Math.min(1, turn)),
          sprint,
        },
        scene3dRef.current,
        dt,
      );
      avatarStateRef.current = nextState;

      if (nextState.floorId !== prevFloorId) {
        prevFloorId = nextState.floorId;
        onFloorChangeRef.current(nextState.floorId);
      }

      // Rebuild & cleanly dispose previous avatar rig if user switched Walking <-> Wheelchair
      if (handles.builtMobility !== nextState.mobilityMode) {
        scene.remove(handles.avatarRig.root);
        disposeObjectTree(handles.avatarRig.root, {
          disposedTracker,
          staleResources: staleContextResources,
          ...(sharedResources ? { sharedResources } : {}),
        });
        handles.builtMobility = nextState.mobilityMode;
        handles.avatarRig = createStudentAvatarMesh(
          handles.builtMobility,
          qualityProfile.radialSegments,
          qualityProfile.shadowsEnabled,
        );
        scene.add(handles.avatarRig.root);
      }

      // Update player mesh transform & walking limb animation
      handles.avatarRig.root.position.set(nextState.xM, nextState.yM, nextState.zM);
      handles.avatarRig.root.rotation.y = nextState.yawRad;
      handles.avatarRig.root.visible = nextState.perspective === "third_person";
      handles.avatarRig.bodyGroup.scale.y = nextState.isCrouched ? 0.56 : 1;

      const stride = nextState.isMoving ? Math.sin(now * 0.011 * (sprint ? 1.6 : 1)) * 0.45 : 0;
      if (nextState.mobilityMode === "walking") {
        handles.avatarRig.leftLeg.rotation.x = stride;
        handles.avatarRig.rightLeg.rotation.x = -stride;
        handles.avatarRig.leftArm.rotation.x = -stride * 0.7;
        handles.avatarRig.rightArm.rotation.x = stride * 0.7;
      }

      // Position camera (Rossolov Fig. 3 POV or Elevated Architectural Cutaway 3rd-Person)
      const prof = MOBILITY_PROFILES[nextState.mobilityMode];
      const eyeH = nextState.isCrouched ? prof.crouchedEyeHeightM : prof.eyeHeightM;
      const shakeAmp =
        playbackActive && hazardLiveRef.current.pgaG > 0.08
          ? Math.sin(now * 0.045) * 0.04 * Math.min(1, hazardLiveRef.current.pgaG / 0.4)
          : 0;

      const fx = Math.sin(nextState.yawRad);
      const fz = Math.cos(nextState.yawRad);
      const is1P = nextState.perspective === "first_person";

      const wallScaleKey = is1P ? "1p" : "3p";
      if (wallScaleKey !== lastWallScaleKey) {
        lastWallScaleKey = wallScaleKey;
        const wallScaleY = is1P ? 1.0 : 0.52;
        for (const wm of handles.wallMeshes) {
          const effScale = wm.isClosedDoor && !is1P ? 0.62 : wallScaleY;
          wm.mesh.scale.set(wm.widthM, wm.fullHeight * effScale, wm.depthM);
          wm.mesh.position.y = wm.baseElevation + (wm.fullHeight * effScale) / 2;
        }
      }

      if (is1P) {
        camera.position.set(
          nextState.xM + shakeAmp,
          nextState.yM + eyeH + shakeAmp * 0.4,
          nextState.zM,
        );
        camera.lookAt(
          nextState.xM + fx * 6,
          nextState.yM + eyeH + Math.sin(nextState.pitchRad) * 4,
          nextState.zM + fz * 6,
        );
      } else {
        const camBack = 4.4;
        const camHeight = nextState.mobilityMode === "wheelchair" ? 4.1 : 4.65;
        camera.position.set(
          nextState.xM - fx * camBack + shakeAmp,
          nextState.yM + camHeight - Math.sin(nextState.pitchRad) * 1.4,
          nextState.zM - fz * camBack,
        );
        camera.lookAt(nextState.xM + fx * 1.6, nextState.yM + 0.9, nextState.zM + fz * 1.6);
      }

      if (handles.fireFlameGroup && playbackActive) {
        const pulse = 0.85 + Math.sin(now * 0.014) * 0.2;
        handles.fireFlameGroup.scale.set(1, pulse, 1);
      }

      const floorVisKey = `${nextState.floorNumber}:${wallScaleKey}`;
      if (floorVisKey !== lastFloorVisKey) {
        lastFloorVisKey = floorVisKey;
        for (const fl of scene3dRef.current.floors) {
          const grp = handles.floorGroups.get(fl.floorId);
          if (grp) {
            grp.visible = fl.floorNumber <= nextState.floorNumber || is1P;
          }
        }
      }

      if (playbackActive) {
        handles.propGroups.forEach((pg, idx) => {
          const diamond = pg.mesh.children[1];
          if (diamond) {
            diamond.rotation.y += dt * 1.8;
            diamond.position.y = 1.32 + Math.sin(now * 0.004 + idx) * 0.08;
          }
        });
      }

      const pb = playbackRef.current;
      if (pb && fireConfig) {
        for (const fl of scene3dRef.current.floors) {
          for (const rm of fl.rooms) {
            const sEntry = handles.smokeMeshes.get(rm.id);
            const sInfo = pb.smokeByRoomId[rm.id];
            if (!sEntry || !sInfo || sInfo.band === "clear") {
              if (sEntry) sEntry.mesh.visible = false;
              continue;
            }
            const layerDepth =
              sInfo.band === "untenable"
                ? fl.ceilingHeightM * 0.65
                : sInfo.band === "dense"
                  ? fl.ceilingHeightM * 0.45
                  : fl.ceilingHeightM * 0.25;
            sEntry.mesh.visible = true;
            sEntry.mesh.scale.set(sEntry.widthM, layerDepth, sEntry.depthM);
            sEntry.mesh.position.y = fl.elevationM + fl.ceilingHeightM - layerDepth / 2;
            const mat = sEntry.mesh.material as THREE.MeshStandardMaterial;
            mat.opacity = sInfo.band === "untenable" ? 0.65 : sInfo.band === "dense" ? 0.42 : 0.22;
          }
        }
      }

      if (handles.floodMesh) {
        const depthM = Math.max(0.05, (hazardLiveRef.current.waterLevelCm / 100) * 1.1);
        handles.floodMesh.position.y = handles.lowestFloorElevationM + depthM;
      }

      handles.alarmLight.intensity = playbackActive
        ? 0.9 + Math.max(0, Math.sin(now * 0.012)) * 2.1
        : 0.25;

      if (pb) {
        let npcIdx = 0;
        const fl = handles.floorById.get(nextState.floorId);
        const agents = pb.agentsByFloor[nextState.floorId] ?? [];
        for (const ag of agents) {
          if (npcIdx >= handles.npcPool.length - 2) break;
          const npc = handles.npcPool[npcIdx]!;
          npc.visible = true;
          npc.position.set(ag.xM, fl?.elevationM ?? 0, ag.yM);
          npc.position.y +=
            playbackActive && ag.show === SHOW_MOVING
              ? Math.abs(Math.sin(now * 0.012 + npcIdx)) * 0.05
              : 0;
          npcIdx += 1;
        }
        const shownAtBus = Math.min(handles.npcPool.length - npcIdx, pb.counts.out);
        for (let b = 0; b < shownAtBus; b += 1) {
          const npc = handles.npcPool[npcIdx]!;
          const angle = (b / Math.max(1, shownAtBus)) * Math.PI * 1.4;
          npc.visible = true;
          npc.position.set(
            scene3dRef.current.musterSite.xM + Math.cos(angle) * 1.35,
            0,
            scene3dRef.current.musterSite.zM + Math.sin(angle) * 1.35,
          );
          npcIdx += 1;
        }
        for (let r = npcIdx; r < handles.npcPool.length; r += 1) {
          handles.npcPool[r]!.visible = false;
        }
      }

      const mini = minimapRef.current;
      if (mini) {
        const miniKey = `${nextState.floorId}:${Math.round(nextState.xM * 10)}:${Math.round(nextState.zM * 10)}:${Math.round(nextState.yawRad * 12)}:${pb?.timeS ?? -1}`;
        if (miniKey !== lastMiniKey) {
          lastMiniKey = miniKey;
          const mctx = mini.getContext("2d");
          const curFloor = handles.floorById.get(nextState.floorId);
          if (mctx && curFloor) {
            mctx.fillStyle = "#0f172a";
            mctx.fillRect(0, 0, mini.width, mini.height);
            const scale = Math.min(
              (mini.width - 12) / curFloor.widthM,
              (mini.height - 12) / curFloor.depthM,
            );
            const ox = 6;
            const oy = 6;

            mctx.fillStyle = "#1e293b";
            mctx.fillRect(ox, oy, curFloor.widthM * scale, curFloor.depthM * scale);
            for (const w of curFloor.walls) {
              mctx.fillStyle = w.isClosedDoor ? "#f59e0b" : "#cbd5e1";
              mctx.fillRect(
                ox + (w.xM - w.widthM / 2) * scale,
                oy + (w.zM - w.depthM / 2) * scale,
                Math.max(1.5, w.widthM * scale),
                Math.max(1.5, w.depthM * scale),
              );
            }
            if (pb) {
              mctx.fillStyle = "#34d399";
              for (const ag of pb.agentsByFloor[curFloor.floorId] ?? []) {
                mctx.beginPath();
                mctx.arc(ox + ag.xM * scale, oy + ag.yM * scale, 2.5, 0, Math.PI * 2);
                mctx.fill();
              }
            }
            const px = ox + nextState.xM * scale;
            const pz = oy + nextState.zM * scale;
            mctx.fillStyle = "#38bdf8";
            mctx.beginPath();
            mctx.arc(px, pz, 4, 0, Math.PI * 2);
            mctx.fill();
            mctx.strokeStyle = "#38bdf8";
            mctx.lineWidth = 2;
            mctx.beginPath();
            mctx.moveTo(px, pz);
            mctx.lineTo(px + fx * 10, pz + fz * 10);
            mctx.stroke();
          }
        }
      }

      renderer.render(scene, camera);
      renderedFrames += 1;
      if (dirtyFrames > 0) dirtyFrames -= 1;

      if (import.meta.env.DEV) {
        fpsWindowFrames += 1;
        fpsWindowMs += elapsedMs;
        if (fpsWindowMs >= 450) {
          activeFps = (fpsWindowFrames * 1000) / fpsWindowMs;
          fpsWindowFrames = 0;
          fpsWindowMs = 0;
        }
        publishDevPerfStats();
      }

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.14 && mountedRef.current && !cleanedUp) {
        hudSyncAccum = 0;
        setHudSnapshot(nextState);
        onStatsRef.current?.({
          roomName: nextState.currentRoomName,
          distanceTravelledM: Math.round(nextState.distanceTravelledM * 10) / 10,
          distanceToMusterM: Math.round(nextState.distanceToMusterM * 10) / 10,
          reachedMuster: nextState.reachedMuster,
          mobilityMode: nextState.mobilityMode,
        });
      }

      const continueLoop =
        dirtyFrames > 0 ||
        playbackActive ||
        hasMovementInput;
      if (continueLoop) {
        publishDevPerfStats();
        scheduleNextFrame();
      } else {
        idlePausedCount += 1;
        publishDevPerfStats();
      }
    };

    const onContextLost = (ev: Event) => {
      if (cleanedUp) return;
      if (typeof (ev as { preventDefault?: () => void }).preventDefault === "function") {
        ev.preventDefault();
      }
      contextLost = true;
      // Record every GPU resource in the current scene as belonging to the lost context
      // so restoration/unmount detaches them without issuing invalid `gl.delete*` calls.
      markObjectTreeStale(scene, staleContextResources, sharedResources);
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (restoreTimer !== null) {
        clearTimeout(restoreTimer);
      }
      if (mountedRef.current) {
        setWebglStatus("lost");
      }
      restoreTimer = setTimeout(() => {
        restoreTimer = null;
        if (!cleanedUp && contextLost && mountedRef.current) {
          setWebglStatus("restoration_failed");
        }
      }, restorationTimeoutMs);
    };

    const onContextRestored = () => {
      if (cleanedUp) return;
      if (restoreTimer !== null) {
        clearTimeout(restoreTimer);
        restoreTimer = null;
      }
      try {
        const rawCtx = renderer.getContext?.() as { isContextLost?: () => boolean } | null | undefined;
        if (rawCtx && typeof rawCtx.isContextLost === "function" && rawCtx.isContextLost()) {
          throw new Error("WebGL context remained lost after restoration event.");
        }

        // Pre-loss GPU handles were already discarded by the driver; detach old scene objects
        // without calling `.dispose()` so Three.js does not invoke `gl.delete*` on stale handles
        // through the restored WebGL context.
        markObjectTreeStale(scene, staleContextResources, sharedResources);
        scene.clear();
        scene = new THREE.Scene();

        handles = populateThreeScene(scene, {
          scene3d: scene3dRef.current,
          binding,
          fireConfig,
          tracedRoutesByRoomId,
          initialMobility: avatarStateRef.current.mobilityMode,
          qualityProfile,
        });
        contextLost = false;
        lastTs = performance.now();
        lastWallScaleKey = "";
        lastFloorVisKey = "";
        lastMiniKey = "";
        dirtyFrames = 2;
        if (mountedRef.current) {
          setWebglStatus("active");
        }
        publishDevPerfStats();
        scheduleNextFrame();
      } catch {
        contextLost = true;
        if (mountedRef.current) {
          setWebglStatus("restoration_failed");
        }
      }
    };

    const onVisibilityChange = () => {
      if (cleanedUp || contextLost) return;
      if (!document.hidden) {
        invalidateScene(2);
      } else if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    dom.addEventListener("webglcontextlost", onContextLost);
    dom.addEventListener("webglcontextrestored", onContextRestored);
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    publishDevPerfStats();
    scheduleNextFrame();

    return () => {
      cleanedUp = true;
      invalidateSceneRef.current = () => {};
      if (restoreTimer !== null) {
        clearTimeout(restoreTimer);
        restoreTimer = null;
      }
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeObserver?.disconnect();
      dom.removeEventListener("webglcontextlost", onContextLost);
      dom.removeEventListener("webglcontextrestored", onContextRestored);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }

      if (contextLost) {
        markObjectTreeStale(scene, staleContextResources, sharedResources);
      }
      disposeObjectTree(scene, {
        disposedTracker,
        staleResources: staleContextResources,
        ...(sharedResources ? { sharedResources } : {}),
      });
      scene.clear();
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [scene3d, binding, fireConfig, tracedRoutesByRoomId, sharedResources, webglRendererFactory, qualityTier, restorationTimeoutMs]);

  const setVirtualHold = (patch: Partial<ControllerInputState>) => {
    virtualInputRef.current = { ...virtualInputRef.current, ...patch };
    invalidateSceneRef.current(2);
  };

  const clearVirtualHold = () => {
    virtualInputRef.current = { forward: 0, strafe: 0, turnYaw: 0, sprint: sprintLocked };
    invalidateSceneRef.current(1);
  };

  const activeProp = hudSnapshot.nearestProp;
  const activePropDone = activeProp ? completedObjectIds?.has(activeProp.objectId) : false;

  return (
    <div
      className="relative rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 overflow-hidden shadow-lg"
      data-testid="egress-3d-game-viewport"
    >
      {/* Top Game Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3.5 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 border border-blue-500/40 px-2.5 py-0.5 font-bold text-blue-200">
            <Gamepad2 className="size-3.5 text-blue-400" />
            3D Avatar Controller
          </span>
          <span className="font-semibold text-slate-200" data-testid="avatar-current-room">
            <MapPin className="inline size-3 text-emerald-400 mr-1" />
            {hudSnapshot.currentRoomName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono">
          <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200" data-testid="avatar-distance-travelled">
            Moved: {hudSnapshot.distanceTravelledM.toFixed(1)}m
          </span>
          <span
            className={`rounded px-2 py-0.5 font-bold ${
              hudSnapshot.reachedMuster
                ? "bg-emerald-950 text-emerald-300 border border-emerald-700"
                : "bg-slate-800 text-amber-300"
            }`}
            data-testid="avatar-distance-to-muster"
          >
            <Bus className="inline size-3 mr-1" />
            {hudSnapshot.reachedMuster
              ? `At ${scene3d.musterSite.name} ✓`
              : `To ${scene3d.musterSite.name}: ${hudSnapshot.distanceToMusterM.toFixed(1)}m`}
          </span>
          {gamepadConnected && (
            <span className="rounded bg-emerald-900/60 border border-emerald-600 px-2 py-0.5 text-emerald-200">
              Gamepad Active
            </span>
          )}
        </div>
      </div>

      {/* Interactive 3D Canvas Surface */}
      <div className="relative h-[380px] sm:h-[430px] w-full bg-slate-950 select-none">
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

        {webglUnavailable && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/95 p-6 text-center"
            data-testid="egress-3d-fallback-surface"
          >
            <Compass className="size-8 text-blue-400" />
            <p className="text-sm font-bold text-white">
              {blueprint.institutionName} · {blueprint.buildingName} (3D Interactive Avatar Stage)
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              Avatar inside {hudSnapshot.currentRoomName} · Mode: {mobilityMode} ({MOBILITY_PROFILES[mobilityMode].eyeHeightM}m eye level) · Target: {scene3d.musterSite.name}
            </p>
            {onRequestFallbackTo2D && (
              <button
                type="button"
                onClick={onRequestFallbackTo2D}
                data-testid="fallback-2d-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <MapIcon className="size-3.5" />
                Switch to 2D Blueprint
              </button>
            )}
          </div>
        )}

        {webglStatus === "lost" && (
          <div
            role="status"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-6 text-center"
            data-testid="webgl-context-lost-banner"
          >
            <AlertTriangle className="size-8 text-amber-400" />
            <p className="text-sm font-bold text-amber-200">
              WebGL 3D Context Paused — Restoring Graphics
            </p>
            <p className="text-xs text-slate-300 max-w-md">
              Your device or browser temporarily reclaimed the WebGL context. Simulation rendering is
              paused cleanly while automatic restoration is attempted.
            </p>
            {onRequestFallbackTo2D && (
              <button
                type="button"
                onClick={onRequestFallbackTo2D}
                data-testid="fallback-2d-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <MapIcon className="size-3.5" />
                Use 2D Building Fallback
              </button>
            )}
          </div>
        )}

        {webglStatus === "restoration_failed" && (
          <div
            role="alert"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/95 p-6 text-center"
            data-testid="webgl-restoration-failed-banner"
          >
            <AlertTriangle className="size-8 text-rose-400" />
            <p className="text-sm font-bold text-rose-200">
              3D Graphics Context Could Not Be Restored
            </p>
            <p className="text-xs text-slate-300 max-w-md">
              Hardware WebGL context restoration failed or timed out on this device. Switch to the
              2D Blueprint view to continue completing all evacuation objectives safely.
            </p>
            {onRequestFallbackTo2D && (
              <button
                type="button"
                onClick={onRequestFallbackTo2D}
                data-testid="fallback-2d-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <MapIcon className="size-3.5" />
                Switch to 2D Building View
              </button>
            )}
          </div>
        )}

        {/* Overlaid Live 2D Tactical Mini-Radar (Top Right) */}
        <div className="pointer-events-none absolute top-3 right-3 rounded-xl border border-slate-700/90 bg-slate-950/90 p-1.5 shadow-lg">
          <div className="flex items-center justify-between px-1 pb-1 text-[9px] font-mono text-slate-400">
            <span>MINI-RADAR</span>
            <span>{hudSnapshot.mobilityMode === "wheelchair" ? "W-CHAIR" : "WALK"}</span>
          </div>
          <canvas ref={minimapRef} width={132} height={92} className="rounded-md block" />
        </div>

        {/* Context Prompt: Press E or Click when near an Interactive Scenario Object or Blocked Door */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
            {activeProp && (
              <button
                type="button"
                onClick={handleInteractNearest}
                data-testid="avatar-3d-interact-btn"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-lg transition ${
                  activePropDone
                    ? "border-emerald-500 bg-emerald-950/90 text-emerald-200"
                    : "border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400 animate-pulse"
                }`}
              >
                <Zap className="size-3.5" />
                <span>
                  [E] {activeProp.actionVerb} ({activeProp.label})
                </span>
              </button>
            )}

            {hudSnapshot.inStairZone && (
              <div className="flex items-center gap-1 rounded-xl border border-blue-500/60 bg-slate-900/90 px-2.5 py-1.5 text-xs text-blue-200 shadow-lg">
                <Layers className="size-3.5 text-blue-400" />
                <span>At {hudSnapshot.inStairZone.name}:</span>
                <button
                  type="button"
                  onClick={() =>
                    handleManualFloorClimb(
                      hudSnapshot.inStairZone!.fromFloorId === hudSnapshot.floorId
                        ? hudSnapshot.inStairZone!.toFloorId
                        : hudSnapshot.inStairZone!.fromFloorId,
                    )
                  }
                  data-testid="avatar-use-stair-btn"
                  className="rounded-lg bg-blue-600 px-2 py-0.5 font-bold text-white hover:bg-blue-500"
                >
                  Use Stairwell
                </button>
              </div>
            )}

            {hudSnapshot.blockedByDoorId && (
              <span className="rounded-xl border border-red-500/70 bg-red-950/90 px-3 py-1.5 text-xs font-semibold text-red-200">
                Door {hudSnapshot.blockedByDoorId} closed/blocked — reroute to open exit
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Game Controller Bar: D-Pad + Mobility Mode (Walk vs Wheelchair) + Camera POV */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900 px-3.5 py-2.5 text-xs">
        {/* Directional Movement Pad + Camera Turn */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1" aria-label="Avatar Movement Gamepad">
            <button
              type="button"
              onPointerDown={() => setVirtualHold({ forward: 1 })}
              onPointerUp={clearVirtualHold}
              onPointerLeave={clearVirtualHold}
              onClick={() => {
                avatarStateRef.current = stepAvatarPhysics(
                  avatarStateRef.current,
                  { forward: 1, strafe: 0, turnYaw: 0, sprint: sprintLocked },
                  scene3dRef.current,
                  0.1,
                );
                setHudSnapshot(avatarStateRef.current);
                invalidateSceneRef.current(2);
              }}
              data-testid="controller-move-forward"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700 active:bg-blue-600"
              title="Move Forward (W / Up)"
            >
              <ArrowUp className="size-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualHold({ forward: -1 })}
              onPointerUp={clearVirtualHold}
              onPointerLeave={clearVirtualHold}
              data-testid="controller-move-back"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700 active:bg-blue-600"
              title="Move Back (S / Down)"
            >
              <ArrowDown className="size-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualHold({ turnYaw: 1 })}
              onPointerUp={clearVirtualHold}
              onPointerLeave={clearVirtualHold}
              data-testid="controller-turn-left"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700 active:bg-blue-600"
              title="Turn Left (Left Arrow / Drag)"
            >
              <ArrowLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={() => setVirtualHold({ turnYaw: -1 })}
              onPointerUp={clearVirtualHold}
              onPointerLeave={clearVirtualHold}
              data-testid="controller-turn-right"
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700 active:bg-blue-600"
              title="Turn Right (Right Arrow / Drag)"
            >
              <ArrowRight className="size-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSprintLocked((s) => !s)}
            data-testid="controller-sprint-toggle"
            className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
              sprintLocked
                ? "border-amber-500 bg-amber-950/60 text-amber-200"
                : "border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Sparkles className="inline size-3 mr-1" />
            {sprintLocked ? "Urgency Sprint: ON" : "Shift: Sprint"}
          </button>

          <span className="hidden xl:inline text-[11px] text-slate-400">
            WASD Move · Drag / ←→ Look · E Interact
          </span>
        </div>

        {/* Mobility Mode (Rossolov et al. 2026: Walking vs Wheelchair) & Camera POV */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => setMobilityMode("walking")}
              data-testid="mobility-mode-walking"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                mobilityMode === "walking"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Footprints className="size-3" />
              Walk (1.65m)
            </button>
            <button
              type="button"
              onClick={() => setMobilityMode("wheelchair")}
              data-testid="mobility-mode-wheelchair"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                mobilityMode === "wheelchair"
                  ? "bg-cyan-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Accessibility className="size-3" />
              Wheelchair (0.95m)
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setPerspective((p) => (p === "third_person" ? "first_person" : "third_person"))
            }
            data-testid="camera-perspective-toggle"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-semibold text-slate-200 hover:bg-slate-700"
          >
            {perspective === "third_person" ? (
              <>
                <Camera className="size-3.5 text-blue-400" />
                3rd-Person Avatar
              </>
            ) : (
              <>
                <Eye className="size-3.5 text-emerald-400" />
                1st-Person POV
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              const reset = createInitialAvatarState(scene3dRef.current, {
                mobilityMode,
                perspective,
              });
              avatarStateRef.current = reset;
              setHudSnapshot(reset);
              invalidateSceneRef.current(2);
              onFloorChangeRef.current(reset.floorId);
            }}
            data-testid="avatar-recenter-btn"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 font-semibold text-slate-300 hover:bg-slate-700"
            title="Reset Avatar to Starting Room"
          >
            <Navigation className="size-3" />
            Respawn
          </button>
        </div>
      </div>
    </div>
  );
};
