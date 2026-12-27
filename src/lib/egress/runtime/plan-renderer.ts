// Source: https://github.com/tsang326/egress (MIT License, Copyright (c) 2026 Sang Vo)
// Adapted for ReadySphere (`src/lib/egress/runtime/plan-renderer.ts`) with exact MIT notice
// and import paths updated to ReadySphere's vendored `core/` & `trajectory.ts`.
// Canvas 2D floor plan for interactive floor plans. Draws nothing (and never throws) when
// the canvas has no 2D context, as in SSR or DOM tests.
import type { CompartmentSeries, Result } from '../core/fire/types';
import {
  CELL_SIZE_M,
  EYE_HEIGHT_M,
  VIS_LIMIT_AREA_M2,
  VIS_LIMIT_LARGE_M,
  VIS_LIMIT_SMALL_M,
} from '../core/people/constants';
import { CELL_DOOR, CELL_EXIT, CELL_STAIR, CELL_WALL, type FloorInput } from '../core/people/types';
import type { BuildingModel, Door } from '../core/plan/types';
import {
  SHOW_INCAPACITATED,
  SHOW_MOVING,
  SHOW_OUT,
  SHOW_QUEUED,
  SHOW_STAIR,
  SHOW_WAITING,
} from './trajectory';

export interface Geometry {
  cellPx: number;
  originX: number;
  originY: number;
}

export function geometryFor(f: FloorInput, canvasW: number, canvasH: number): Geometry {
  const cellPx = Math.max(1, Math.min(canvasW / f.widthCells, canvasH / f.heightCells));
  return {
    cellPx,
    originX: (canvasW - f.widthCells * cellPx) / 2,
    originY: (canvasH - f.heightCells * cellPx) / 2,
  };
}

/** Canvas size for a floor: the width fits `maxW`, the height `maxH`, at a whole number of pixels per cell (at least 3). */
export function canvasSizeFor(f: FloorInput, maxW: number, maxH: number): { w: number; h: number } {
  const cellPx = Math.max(3, Math.floor(Math.min(maxW / f.widthCells, maxH / f.heightCells)));
  return { w: f.widthCells * cellPx, h: f.heightCells * cellPx };
}

export function cellIndexAt(f: FloorInput, g: Geometry, px: number, py: number): number | null {
  const x = Math.floor((px - g.originX) / g.cellPx);
  const y = Math.floor((py - g.originY) / g.cellPx);
  if (x < 0 || y < 0 || x >= f.widthCells || y >= f.heightCells) return null;
  return y * f.widthCells + x;
}

export type SmokeBand = 'clear' | 'light' | 'dense' | 'untenable';

export const SMOKE_FILL: Record<SmokeBand, string> = {
  clear: '#ffffff',
  light: 'rgba(255, 150, 50, 0.30)',
  dense: 'rgba(255, 100, 0, 0.60)',
  untenable: 'rgba(180, 20, 0, 0.90)',
};

export const SMOKE_ABOVE_HEAD = 'rgba(110, 110, 110, 0.14)';

export const SMOKE_LABEL: Record<SmokeBand, string> = {
  clear: 'Clear',
  light: 'Light smoke (visibility 5 to 10 m)',
  dense: 'Dense smoke (visibility 1 to 5 m)',
  untenable: 'Visibility under 1 m',
};

/** Conditions a person breathes and sees through: upper layer once smoke interface is below eye height (1.6 m). */
export function atEyeHeight(c: CompartmentSeries, i: number): { visibilityM: number; tempK: number; inSmoke: boolean } {
  const inSmoke = c.interfaceHeightM[i]! < EYE_HEIGHT_M;
  const layer = inSmoke ? c.upper : c.lower;
  return { visibilityM: layer.visibilityM[i]!, tempK: inSmoke ? c.upperTempK[i]! : c.lowerTempK[i]!, inSmoke };
}

export function smokeBand(visibilityM: number): SmokeBand {
  if (!(visibilityM < 10)) return 'clear';
  if (visibilityM >= 5) return 'light';
  if (visibilityM >= 1) return 'dense';
  return 'untenable';
}

export function visibilityLimitM(areaM2: number): number {
  return areaM2 > VIS_LIMIT_AREA_M2 ? VIS_LIMIT_LARGE_M : VIS_LIMIT_SMALL_M;
}

export function sampleIndexAt(timesS: ArrayLike<number>, t: number): number {
  const n = timesS.length;
  if (n === 0) return 0;
  if (!(t >= timesS[0]!)) return 0;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timesS[mid]! <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function seriesLookup(
  fire: Result,
  scenarioStairIds: readonly string[],
): (cellCompId: string) => CompartmentSeries | undefined {
  const byId = new Map(fire.compartments.map((c) => [c.id, c]));
  const stair = scenarioStairIds.map((id) => byId.get(id)).find((c) => c !== undefined);
  return (id) => byId.get(id) ?? (id.endsWith(':stair') ? stair : undefined);
}

const furnitureCache = new WeakMap<FloorInput, Uint8Array>();

export function furnitureMask(f: FloorInput): Uint8Array {
  const hit = furnitureCache.get(f);
  if (hit) return hit;
  const n = f.widthCells * f.heightCells;
  const w = f.widthCells;
  const mask = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const isWall = (c: number): boolean => Number(f.cells[c]) === CELL_WALL && (f.compartmentIds[c] ?? null) === null;
  const stack: number[] = [];
  for (let s = 0; s < n; s++) {
    if (seen[s] || !isWall(s)) continue;
    const group: number[] = [];
    let room: string | null | undefined;
    let ok = true;
    stack.push(s);
    seen[s] = 1;
    while (stack.length > 0) {
      const c = stack.pop()!;
      group.push(c);
      const x = c % w;
      const y = Math.floor(c / w);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= f.heightCells) {
            ok = false;
            continue;
          }
          const k = ny * w + nx;
          if (isWall(k)) {
            if (!seen[k]) {
              seen[k] = 1;
              stack.push(k);
            }
            continue;
          }
          const id = f.compartmentIds[k] ?? null;
          const t = Number(f.cells[k]);
          if (id === null || t !== 1) ok = false;
          else if (room === undefined) room = id;
          else if (room !== id) ok = false;
        }
      }
    }
    if (ok && room) for (const c of group) mask[c] = 1;
  }
  furnitureCache.set(f, mask);
  return mask;
}

const COLOURS = {
  wall: '#3e4c59',
  furniture: '#c3cad4',
  floor: '#ffffff',
  stair: '#d9e2ec',
  stairLine: '#9aa5b1',
  exit: '#2f855a',
  doorOpen: '#7cc4a4',
  doorClosed: '#c05621',
  window: '#4299e1',
  windowOpen: '#90cdf4',
  selected: '#2b6cb0',
  label: '#52606d',
};

export const AGENT_FILL: Record<number, string> = {
  [SHOW_WAITING]: '#2b6cb0',
  [SHOW_MOVING]: '#2ecc71',
  [SHOW_STAIR]: '#2ecc71',
  [SHOW_QUEUED]: '#f1c40f',
  [SHOW_OUT]: '#95a5a6',
  [SHOW_INCAPACITATED]: '#e74c3c',
};

export const AGENT_LABEL: Record<number, string> = {
  [SHOW_WAITING]: 'Not moving yet',
  [SHOW_MOVING]: 'Moving',
  [SHOW_QUEUED]: 'Queued at a door',
  [SHOW_INCAPACITATED]: 'Incapacitated',
};

export interface AgentDot {
  xM: number;
  yM: number;
  show: number;
}

export interface RoomLabelSpec {
  text: string;
  xM: number;
  yM: number;
  maxWidthM?: number;
  compactText?: string;
}

export interface FloorDrawing {
  floor: FloorInput;
  doors: readonly Door[];
  roomLabels?: readonly RoomLabelSpec[];
  fillOf?: (compId: string) => string | undefined;
  selectedRoomId?: string | null;
  fireSite?: { xM: number; yM: number; size: number } | null;
  agents?: readonly AgentDot[];
  hoverDoorId?: string | null;
  routeWaypoints?: readonly { xM: number; yM: number }[];
}

export function drawFloor(canvas: HTMLCanvasElement, d: FloorDrawing): Geometry {
  const f = d.floor;
  const g = geometryFor(f, canvas.width, canvas.height);
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (ctx === null || typeof ctx.fillRect !== 'function') return g;
  const p = g.cellPx;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f5f7fa';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cells = f.cells;
  const ids = f.compartmentIds;
  const furniture = furnitureMask(f);
  for (let y = 0; y < f.heightCells; y++) {
    for (let x = 0; x < f.widthCells; x++) {
      const c = y * f.widthCells + x;
      const t = Number(cells[c]);
      const id = ids[c] ?? null;
      let fill: string | undefined;
      if (t === CELL_WALL) fill = id === null ? undefined : COLOURS.wall;
      else if (t === CELL_EXIT) fill = COLOURS.exit;
      else if (t === CELL_STAIR) fill = COLOURS.stair;
      else fill = COLOURS.floor;
      if (furniture[c]) fill = COLOURS.furniture;
      else if (t === CELL_WALL && id === null) {
        const inside = (k: number): boolean => k >= 0 && k < cells.length && (ids[k] ?? null) !== null;
        if (
          inside(c - 1) ||
          inside(c + 1) ||
          inside(c - f.widthCells) ||
          inside(c + f.widthCells) ||
          inside(c - f.widthCells - 1) ||
          inside(c - f.widthCells + 1) ||
          inside(c + f.widthCells - 1) ||
          inside(c + f.widthCells + 1)
        ) {
          fill = COLOURS.wall;
        }
      }
      if (fill === undefined) continue;
      ctx.fillStyle = fill;
      ctx.fillRect(g.originX + x * p, g.originY + y * p, Math.ceil(p), Math.ceil(p));
      if (id !== null && t !== CELL_WALL && t !== CELL_EXIT && d.fillOf) {
        const over = d.fillOf(id);
        if (over !== undefined && over !== '#ffffff') {
          ctx.fillStyle = over;
          ctx.fillRect(g.originX + x * p, g.originY + y * p, Math.ceil(p), Math.ceil(p));
        }
      }
      if (t === CELL_STAIR && (x + y) % 2 === 0) {
        ctx.fillStyle = COLOURS.stairLine;
        ctx.fillRect(g.originX + x * p + p * 0.35, g.originY + y * p + p * 0.35, p * 0.3, p * 0.3);
      }
      if (t === CELL_DOOR) {
        ctx.fillStyle = COLOURS.doorOpen;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(g.originX + x * p, g.originY + y * p, Math.ceil(p), Math.ceil(p));
        ctx.globalAlpha = 1;
      }
    }
  }
  for (const door of d.doors) {
    const colour = door.isWindow ? (door.open ? COLOURS.windowOpen : COLOURS.window) : door.open ? null : COLOURS.doorClosed;
    const hover = d.hoverDoorId === door.id;
    if (colour === null && !hover) continue;
    ctx.fillStyle = hover ? COLOURS.selected : colour!;
    for (const c of door.cells) {
      const x = c % f.widthCells;
      const y = Math.floor(c / f.widthCells);
      const inset = door.isWindow ? p * 0.25 : 0;
      ctx.fillRect(
        g.originX + x * p + inset,
        g.originY + y * p + inset,
        Math.ceil(p - 2 * inset),
        Math.ceil(p - 2 * inset),
      );
    }
  }
  if (d.selectedRoomId) {
    ctx.fillStyle = 'rgba(43, 108, 176, 0.13)';
    for (let c = 0; c < ids.length; c++) {
      if (ids[c] !== d.selectedRoomId || Number(cells[c]) === CELL_WALL) continue;
      ctx.fillRect(
        g.originX + (c % f.widthCells) * p,
        g.originY + Math.floor(c / f.widthCells) * p,
        Math.ceil(p),
        Math.ceil(p),
      );
    }
  }
  // Highlighted Dijkstra egress route polyline on this floor
  if (d.routeWaypoints && d.routeWaypoints.length > 1 && typeof ctx.stroke === 'function') {
    ctx.save();
    ctx.beginPath();
    const first = d.routeWaypoints[0]!;
    ctx.moveTo(g.originX + (first.xM / CELL_SIZE_M) * p, g.originY + (first.yM / CELL_SIZE_M) * p);
    for (let i = 1; i < d.routeWaypoints.length; i++) {
      const pt = d.routeWaypoints[i]!;
      ctx.lineTo(g.originX + (pt.xM / CELL_SIZE_M) * p, g.originY + (pt.yM / CELL_SIZE_M) * p);
    }
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = Math.max(2, p * 0.45);
    ctx.setLineDash([p * 0.8, p * 0.5]);
    ctx.stroke();
    ctx.restore();
  }
  if (d.roomLabels && p >= 5) {
    ctx.fillStyle = COLOURS.label;
    const baseFontPx = Math.max(10, Math.min(13, p * 1.4));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const l of d.roomLabels) {
      const lx = g.originX + (l.xM / CELL_SIZE_M) * p;
      const ly = g.originY + (l.yM / CELL_SIZE_M) * p;
      const maxWidthPx = l.maxWidthM ? Math.max(28, (l.maxWidthM / CELL_SIZE_M) * p - 6) : undefined;
      ctx.font = `${baseFontPx}px system-ui, sans-serif`;
      let displayText = l.text;
      if (maxWidthPx !== undefined && ctx.measureText(displayText).width > maxWidthPx) {
        if (l.compactText) {
          displayText = l.compactText;
        }
        ctx.font = `${Math.max(8.5, baseFontPx - 2)}px system-ui, sans-serif`;
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      if (maxWidthPx !== undefined) {
        ctx.strokeText(displayText, lx, ly, maxWidthPx);
        ctx.fillText(displayText, lx, ly, maxWidthPx);
      } else {
        ctx.strokeText(displayText, lx, ly);
        ctx.fillText(displayText, lx, ly);
      }
    }
  }
  if (d.agents) {
    const r = Math.max(2.5, p * 0.9);
    for (const a of d.agents) {
      if (a.show === SHOW_OUT) continue;
      ctx.beginPath();
      ctx.arc(g.originX + (a.xM / CELL_SIZE_M) * p, g.originY + (a.yM / CELL_SIZE_M) * p, r, 0, Math.PI * 2);
      ctx.fillStyle = AGENT_FILL[a.show] ?? '#2ecc71';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(31, 41, 51, 0.6)';
      ctx.stroke();
    }
  }
  if (d.fireSite) {
    const cx = g.originX + (d.fireSite.xM / CELL_SIZE_M) * p;
    const cy = g.originY + (d.fireSite.yM / CELL_SIZE_M) * p;
    const s = Math.max(10, p * 1.6) * (0.55 + 0.9 * Math.max(0, Math.min(1, d.fireSite.size)));
    drawFlame(ctx, cx, cy, s);
  }
  return g;
}

function drawFlame(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  const flame = (scale: number, colour: string): void => {
    const h = s * 1.6 * scale;
    const w = s * scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.75);
    ctx.bezierCurveTo(cx + w * 0.9, cy - h * 0.2, cx + w * 0.7, cy + h * 0.35, cx, cy + h * 0.35);
    ctx.bezierCurveTo(cx - w * 0.7, cy + h * 0.35, cx - w * 0.9, cy - h * 0.2, cx, cy - h * 0.75);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  flame(1, '#c53030');
  flame(0.68, '#ed8936');
  flame(0.38, '#faf089');
}

export function roomLabelsFor(model: BuildingModel, floorId: string): RoomLabelSpec[] {
  const g = model.grids[floorId];
  if (!g) return [];
  return model.rooms
    .filter((r) => r.floorId === floorId)
    .map((r) => {
      let sx = 0;
      let sy = 0;
      let minX = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      for (const c of r.cells) {
        const cx = c % g.widthCells;
        const cy = Math.floor(c / g.widthCells);
        sx += cx + 0.5;
        sy += cy + 0.5;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
      }
      const n = Math.max(1, r.cells.length);
      const spanCells = Number.isFinite(minX) ? maxX - minX + 1 : g.widthCells;
      const compactText =
        r.kind === 'stair'
          ? r.name
              .replace(/West Innovation Fire Stair/i, 'Stair W')
              .replace(/Central Atrium Enclosed Stair/i, 'Stair C')
              .replace(/North Stairwell A/i, 'Stair A')
              .replace(/South-East Stairwell B/i, 'Stair B')
              .replace(/\s*\([^)]*\)/g, '')
              .trim()
          : undefined;
      return {
        text: r.name,
        xM: (sx / n) * CELL_SIZE_M,
        yM: (sy / n) * CELL_SIZE_M,
        maxWidthM: spanCells * CELL_SIZE_M,
        ...(compactText ? { compactText } : {}),
      };
    });
}
