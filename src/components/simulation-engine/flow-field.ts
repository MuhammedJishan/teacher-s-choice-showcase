/**
 * ReadySphere – 2D Flow-Field Pathfinding Engine
 * Milestone 7.4 – Genuine 2D Evacuation Movement
 *
 * Pure TypeScript implementation independent of React:
 * - 50x27 cell grid covering 1000x540 canvas (20px per cell)
 * - Static obstacle mapping (perimeter walls, lab benches, fume hoods, structural pillars)
 * - Dynamic obstacle support (blocking North Stairwell A redirects egress via Stairwell B)
 * - BFS distance transform from active exits / Central Lawn muster area
 * - Normalized gradient vector field calculation for continuous 2D steering
 */

export interface Vector2D {
  x: number;
  y: number;
}

export interface GridCell {
  col: number;
  row: number;
  worldX: number;
  worldY: number;
  walkable: boolean;
  distance: number;
  vector: Vector2D;
}

export interface RectBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class FlowFieldGrid {
  public readonly width: number = 1000;
  public readonly height: number = 540;
  public readonly cellSize: number = 20;
  public readonly cols: number = 50;
  public readonly rows: number = 27;

  private cells: GridCell[][];
  private stairwellABlocked: boolean = false;

  // Static Obstacles matching CAD demonstration schematic
  public static readonly LAB_BENCH_REAGENTS: RectBounds = {
    minX: 65,
    minY: 110,
    maxX: 200,
    maxY: 195,
  };
  public static readonly LAB_BENCH_SOLVENT: RectBounds = {
    minX: 225,
    minY: 180,
    maxX: 395,
    maxY: 295,
  };
  public static readonly LAB_FUME_HOOD: RectBounds = { minX: 65, minY: 280, maxX: 200, maxY: 425 };
  public static readonly LAB_EXTINGUISHER_WALL: RectBounds = {
    minX: 395,
    minY: 100,
    maxX: 470,
    maxY: 170,
  };
  public static readonly LAB_EYEWASH_WALL: RectBounds = {
    minX: 395,
    minY: 380,
    maxX: 470,
    maxY: 450,
  };

  // Core pillar between Stairwell A and Stairwell B
  public static readonly CORE_PILLAR: RectBounds = { minX: 615, minY: 245, maxX: 745, maxY: 310 };

  // Stairwell A Hazard Area
  public static readonly STAIRWELL_A_BOUNDS: RectBounds = {
    minX: 615,
    minY: 90,
    maxX: 730,
    maxY: 240,
  };

  constructor() {
    this.cells = [];
    this.initializeGrid();
    this.recalculate();
  }

  /**
   * Initializes grid cells with world coordinates and baseline walkability.
   */
  private initializeGrid(): void {
    this.cells = [];
    for (let r = 0; r < this.rows; r++) {
      const row: GridCell[] = [];
      for (let c = 0; c < this.cols; c++) {
        const worldX = c * this.cellSize + this.cellSize / 2;
        const worldY = r * this.cellSize + this.cellSize / 2;
        row.push({
          col: c,
          row: r,
          worldX,
          worldY,
          walkable: true,
          distance: Infinity,
          vector: { x: 0, y: 0 },
        });
      }
      this.cells.push(row);
    }
  }

  /**
   * Checks whether a specific world point is inside a rectangular bounding box.
   */
  private isPointInRect(x: number, y: number, r: RectBounds): boolean {
    return x >= r.minX && x <= r.maxX && y >= r.minY && y <= r.maxY;
  }

  /**
   * Evaluates if a given grid cell is statically walkable.
   */
  private checkCellWalkable(c: number, r: number): boolean {
    const worldX = c * this.cellSize + this.cellSize / 2;
    const worldY = r * this.cellSize + this.cellSize / 2;

    // 1. Perimeter boundary walls
    if (worldX < 35 || worldX > 965 || worldY < 45 || worldY > 485) {
      return false;
    }

    // 2. Interior dividing wall at x = 480 (between Lab 304 and Corridor)
    // Door 15 opening is at y in [210, 290] (Rows 11-14 are open)
    if (worldX >= 472 && worldX <= 490) {
      if (worldY < 205 || worldY > 295) {
        return false;
      }
    }

    // 3. Lab furniture and wall stations
    if (this.isPointInRect(worldX, worldY, FlowFieldGrid.LAB_BENCH_REAGENTS)) return false;
    if (this.isPointInRect(worldX, worldY, FlowFieldGrid.LAB_BENCH_SOLVENT)) return false;
    if (this.isPointInRect(worldX, worldY, FlowFieldGrid.LAB_FUME_HOOD)) return false;
    if (this.isPointInRect(worldX, worldY, FlowFieldGrid.LAB_EXTINGUISHER_WALL)) return false;
    if (this.isPointInRect(worldX, worldY, FlowFieldGrid.LAB_EYEWASH_WALL)) return false;

    // 4. Central structural core between stairwells
    if (this.isPointInRect(worldX, worldY, FlowFieldGrid.CORE_PILLAR)) return false;

    // 5. Dynamic North Stairwell A blockage
    if (
      this.stairwellABlocked &&
      this.isPointInRect(worldX, worldY, FlowFieldGrid.STAIRWELL_A_BOUNDS)
    ) {
      return false;
    }

    return true;
  }

  /**
   * Recalculates the BFS distance field from destination goals and computes gradient flow vectors.
   */
  public recalculate(): void {
    // 1. Reset walkability and distances
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r]![c]!;
        cell.walkable = this.checkCellWalkable(c, r);
        cell.distance = Infinity;
        cell.vector = { x: 0, y: 0 };
      }
    }

    // 2. Queue destination cells (Central Lawn Muster Area: x >= 810, walkable)
    const queue: Array<[number, number]> = [];
    for (let r = 2; r < this.rows - 2; r++) {
      for (let c = 41; c < this.cols - 1; c++) {
        const cell = this.cells[r]![c]!;
        if (cell.walkable && cell.worldX >= 820) {
          cell.distance = 0;
          queue.push([c, r]);
        }
      }
    }

    // 3. 8-direction BFS flood-fill distance transform
    const neighbors = [
      { dc: 1, dr: 0, cost: 1.0 },
      { dc: -1, dr: 0, cost: 1.0 },
      { dc: 0, dr: 1, cost: 1.0 },
      { dc: 0, dr: -1, cost: 1.0 },
      { dc: 1, dr: 1, cost: 1.414 },
      { dc: -1, dr: 1, cost: 1.414 },
      { dc: 1, dr: -1, cost: 1.414 },
      { dc: -1, dr: -1, cost: 1.414 },
    ];

    let head = 0;
    while (head < queue.length) {
      const [currC, currR] = queue[head++]!;
      const currDist = this.cells[currR]![currC]!.distance;

      for (const n of neighbors) {
        const nc = currC + n.dc;
        const nr = currR + n.dr;

        if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
          const neighborCell = this.cells[nr]![nc]!;
          if (!neighborCell.walkable) continue;

          // For diagonal movement, ensure adjacent orthogonal cells are walkable to prevent corner cutting
          if (n.dc !== 0 && n.dr !== 0) {
            const adj1 = this.cells[currR]![currC + n.dc]!;
            const adj2 = this.cells[currR + n.dr]![currC]!;
            if (!adj1.walkable || !adj2.walkable) continue;
          }

          const newDist = currDist + n.cost;
          if (newDist < neighborCell.distance) {
            neighborCell.distance = newDist;
            queue.push([nc, nr]);
          }
        }
      }
    }

    // 4. Compute gradient directional vector for each walkable cell
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r]![c]!;
        if (!cell.walkable || cell.distance === 0 || cell.distance === Infinity) {
          cell.vector = { x: 0, y: 0 };
          continue;
        }

        let bestNc = c;
        let bestNr = r;
        let minNeighborDist = cell.distance;

        for (const n of neighbors) {
          const nc = c + n.dc;
          const nr = r + n.dr;
          if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
            const nCell = this.cells[nr]![nc]!;
            if (nCell.walkable && nCell.distance < minNeighborDist) {
              minNeighborDist = nCell.distance;
              bestNc = nc;
              bestNr = nr;
            }
          }
        }

        const vx = bestNc - c;
        const vy = bestNr - r;
        const mag = Math.sqrt(vx * vx + vy * vy);
        if (mag > 0.0001) {
          cell.vector = { x: vx / mag, y: vy / mag };
        } else {
          cell.vector = { x: 0, y: 0 };
        }
      }
    }
  }

  /**
   * Sets whether North Stairwell A is blocked by smoke and triggers dynamic recalculation.
   */
  public setStairwellABlocked(blocked: boolean): void {
    if (this.stairwellABlocked !== blocked) {
      this.stairwellABlocked = blocked;
      this.recalculate();
    }
  }

  public isStairwellABlocked(): boolean {
    return this.stairwellABlocked;
  }

  /**
   * Returns cell at given column and row.
   */
  public getCell(col: number, row: number): GridCell | undefined {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return undefined;
    return this.cells[row]![col];
  }

  /**
   * Returns cell for given world coordinates.
   */
  public getCellAt(x: number, y: number): GridCell | undefined {
    const col = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    return this.getCell(col, row);
  }

  /**
   * Samples directional vector at world (x, y) with boundary clamping.
   */
  public getVectorAt(x: number, y: number): Vector2D {
    const cell = this.getCellAt(x, y);
    if (!cell) return { x: 0, y: 0 };
    return cell.vector;
  }

  /**
   * Checks whether a circular entity of radius r at (x, y) is in a walkable collision-free location.
   */
  public isPositionWalkable(x: number, y: number, radius: number = 10): boolean {
    // Check cardinal test points around circle
    const testOffsets = [
      { dx: 0, dy: 0 },
      { dx: radius, dy: 0 },
      { dx: -radius, dy: 0 },
      { dx: 0, dy: radius },
      { dx: 0, dy: -radius },
    ];

    for (const offset of testOffsets) {
      const cell = this.getCellAt(x + offset.dx, y + offset.dy);
      if (!cell || !cell.walkable) {
        return false;
      }
    }
    return true;
  }
}
