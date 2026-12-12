# CHAPTER 13: SOURCE CODE

### 13.1 Repository Structure and Access

The complete source code, test suites, database migration scripts, and documentation for ReadySphere are maintained in a secure Git repository.

- **Public GitHub Repository URL:** [https://github.com/MuhammedJishan/teacher-s-choice-showcase](https://github.com/MuhammedJishan/teacher-s-choice-showcase)
- **Primary Branch:** `main`
- **Build Toolchain:** Vite 8.1.5, TypeScript 5.8.3, Nitro SSR, TanStack Router
- **Testing Framework:** Vitest 4.1.10 (18 test files, 186 passed tests)

The project’s physical directory structure is organized into modular layers:

```
teacher-s-choice-showcase/
├── docs/                                  # Architectural reports and documentation
│   ├── MULTI_INSTITUTION_ARCHITECTURE.md  # Multi-tenant PostgreSQL RLS specification
│   ├── SECURITY_AUDIT.md                  # Database security and policy audit report
│   └── report/                            # Official Design Project-1 final reports
├── public/                                # Static client assets (favicon, robots.txt)
├── src/                                   # Application source code
│   ├── components/                        # React presentation and simulation components
│   │   ├── app-shell.tsx                  # Responsive navigation frame & header
│   │   ├── auth-guard.tsx                 # Role-based route guard (<RequireAuth>)
│   │   ├── campus/                        # Campus safety views & floor plans
│   │   │   ├── school-floor-plan.tsx      # Interactive SVG demonstration floor plan
│   │   │   └── unified-iot-hub.tsx        # 10-Node Virtual IoT Telemetry Hub
│   │   ├── disasters/                     # Five dedicated hazard centers
│   │   │   ├── cyclone-centre.tsx         # Cyclone & high-wind shelter view
│   │   │   ├── earthquake-centre.tsx      # Earthquake Drop-Cover-Hold drill view
│   │   │   ├── emergency-first-aid-centre.tsx # Triage & first aid view
│   │   │   └── flood-centre.tsx           # Flood inundation & sandbagging view
│   │   ├── simulation-engine/             # Core 2D evacuation simulation engine
│   │   │   ├── agent-engine.ts            # Continuous agent physics & collision slide
│   │   │   ├── dijkstra.ts                # Graph shortest path & alternate bypass
│   │   │   ├── flow-field.ts              # 50x27 Grid BFS distance transform & gradient
│   │   │   ├── scenario-data.ts           # 12 Simulation scenario profile configurations
│   │   │   ├── simulation-workspace.tsx   # Canvas controller & debrief trigger
│   │   │   └── visual-canvases/           # Specialized 2D visual canvas renderers
│   │   └── ui/                            # Radix UI primitives & Tailwind components
│   ├── lib/                               # Core libraries, state stores, and utilities
│   │   ├── auth-context.tsx               # Authentication state & role validation
│   │   ├── campus-safety-state.ts         # Shared multi-hazard telemetry state hook
│   │   ├── curriculum-canonical.ts        # Canonical 40-lesson module mapping
│   │   ├── curriculum-data.ts             # Instructional text, checklists, and quizzes
│   │   ├── student-progress-context.tsx   # Dual persistence & error 42703 fallback
│   │   └── supabase.ts                    # Supabase cloud client initialization
│   ├── routes/                            # TanStack Router file-based route definitions
│   │   ├── __root.tsx                     # Root application container & error boundary
│   │   ├── index.tsx                      # Landing page with Guest & Login entry
│   │   ├── student.*.tsx                  # Student portal (dashboard, learn, sim, map)
│   │   ├── teacher.*.tsx                  # Teacher portal (assignments, analytics)
│   │   ├── admin.tsx                      # Institutional administration portal
│   │   └── onboarding.tsx                 # Multi-campus registration flow
│   ├── styles.css                         # Global CSS & Tailwind design tokens
│   └── test/                              # 18 Vitest automated test suites
├── supabase/                              # Database schemas and migrations
│   ├── migrations/                        # Prepared SQL multi-institution migration scripts
│   └── schema.sql                         # Verified single-institution base schema
├── package.json                           # Dependencies, scripts, and overrides
├── tsconfig.json                          # Strict TypeScript compiler options
└── vite.config.ts                         # Vite bundler and TanStack plugin configuration
```

---

### 13.2 Core Representative Implementation Snippets

To illustrate the technical implementation of ReadySphere without pasting unnecessary boilerplate, five representative code snippets are presented below with detailed architectural walkthroughs.

#### Snippet 1: Flow-Field 2D Grid Discretization and BFS Distance Calculation
*File: `src/components/simulation-engine/flow-field.ts`*

This pure TypeScript function calculates the scalar potential distance field across a 50×27 cell grid using multi-source Breadth-First Search (BFS) starting from designated outdoor muster exit cells:

```typescript
export function computeDistanceField(grid: FlowFieldGrid, exitCells: CellCoord[]): void {
  // Step 1: Reset all grid cell distances to infinity
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      grid.cells[r][c].distance = Infinity;
      grid.cells[r][c].vector = { x: 0, y: 0 };
    }
  }

  const queue: CellCoord[] = [];

  // Step 2: Seed the multi-source BFS queue with active exit cells
  for (const exit of exitCells) {
    if (grid.cells[exit.row] && grid.cells[exit.row][exit.col]) {
      grid.cells[exit.row][exit.col].distance = 0;
      queue.push(exit);
    }
  }

  // Step 3: Orthogonal expansion (Up, Down, Left, Right)
  const dr = [-1, 1, 0, 0];
  const dc = [0, 0, -1, 1];

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const currentDist = grid.cells[current.row][current.col].distance;

    for (let i = 0; i < 4; i++) {
      const nr = current.row + dr[i];
      const nc = current.col + dc[i];

      // Validate boundary conditions and obstacle walkability
      if (nr >= 0 && nr < grid.rows && nc >= 0 && nc < grid.cols) {
        const neighbor = grid.cells[nr][nc];
        if (neighbor.walkable && neighbor.distance === Infinity) {
          neighbor.distance = currentDist + 1;
          queue.push({ row: nr, col: nc });
        }
      }
    }
  }
}
```
*Technical Walkthrough:* The algorithm initializes all 1,350 grid cells with an infinite distance metric. By seeding the queue with exit coordinates ($d=0$), the breadth-first search expands outward through walkable cells, assigning integer step values. Because BFS guarantees shortest-path discovery in unweighted grids, every cell receives its exact topological distance to safety, avoiding obstacles entirely.

---

#### Snippet 2: Dynamic Dijkstra Alternate Route Bypass Engine
*File: `src/components/simulation-engine/dijkstra.ts`*

This snippet implements Dijkstra's shortest-path algorithm across the topological campus graph, dynamically computing an alternate bypass path when a primary stairwell is marked as blocked by sensors:

```typescript
export function findShortestPath(
  nodes: EvacuationGraphNode[],
  edges: EvacuationGraphEdge[],
  startId: string,
  targetId: string,
  blockedNodeIds: Set<string> = new Set()
): { path: string[]; distance: number; isBypassActive: boolean } {
  const distances = new Map<string, number>();
  const previous = new Map<string, string | null>();
  const unvisited = new Set<string>();

  for (const node of nodes) {
    distances.set(node.id, Infinity);
    previous.set(node.id, null);
    unvisited.add(node.id);
  }

  distances.set(startId, 0);

  while (unvisited.size > 0) {
    // Select unvisited node with minimum distance
    let currentId: string | null = null;
    let minDist = Infinity;
    for (const id of unvisited) {
      const d = distances.get(id)!;
      if (d < minDist) {
        minDist = d;
        currentId = id;
      }
    }

    if (!currentId || minDist === Infinity || currentId === targetId) break;
    unvisited.delete(currentId);

    // Evaluate outbound edges
    for (const edge of edges) {
      if (edge.from !== currentId && edge.to !== currentId) continue;
      const neighborId = edge.from === currentId ? edge.to : edge.from;

      // Penalize blocked hazard nodes with infinite cost
      if (blockedNodeIds.has(neighborId)) continue;
      if (!unvisited.has(neighborId)) continue;

      const alt = distances.get(currentId)! + edge.weight;
      if (alt < distances.get(neighborId)!) {
        distances.set(neighborId, alt);
        previous.set(neighborId, currentId);
      }
    }
  }

  // Reconstruct path
  const path: string[] = [];
  let curr: string | null = targetId;
  while (curr) {
    path.unshift(curr);
    curr = previous.get(curr) || null;
  }

  const isBypass = blockedNodeIds.size > 0 && path.length > 0;
  return { path, distance: distances.get(targetId) || Infinity, isBypassActive: isBypass };
}
```
*Technical Walkthrough:* The function treats compromised nodes (such as North Stairwell A during a chemical fire) as impassable by skipping them during neighbor evaluation. If a path to the target muster area exists through an uncompromised secondary stairwell, the algorithm discovers the alternate path and returns `isBypassActive: true`, allowing the user interface to display an active rerouting banner.

---

#### Snippet 3: Continuous Agent Physics and Tangential Obstacle Slide
*File: `src/components/simulation-engine/agent-engine.ts`*

This function updates agent positions using delta-time Euler integration, resolves static obstacle collisions, and applies a tangential velocity slide:

```typescript
export function updateAgentPhysics(
  agent: AgentPhysicsState,
  flowField: FlowFieldGrid,
  obstacles: ObstacleBoundingBox[],
  deltaTime: number
): void {
  // Sample normalized steering vector from flow field
  const col = Math.floor(agent.x / flowField.cellSize);
  const row = Math.floor(agent.y / flowField.cellSize);
  let targetVx = 0;
  let targetVy = 0;

  if (row >= 0 && row < flowField.rows && col >= 0 && col < flowField.cols) {
    const vec = flowField.cells[row][col].vector;
    targetVx = vec.x * agent.baseSpeed;
    targetVy = vec.y * agent.baseSpeed;
  }

  // Velocity relaxation smoothing
  const tau = 0.15;
  agent.vx += ((targetVx - agent.vx) / tau) * deltaTime;
  agent.vy += ((targetVy - agent.vy) / tau) * deltaTime;

  // Proposed next position
  let nextX = agent.x + agent.vx * deltaTime;
  let nextY = agent.y + agent.vy * deltaTime;

  // Collision detection and smooth slide along obstacles
  for (const obs of obstacles) {
    if (
      nextX + agent.radius > obs.x &&
      nextX - agent.radius < obs.x + obs.width &&
      nextY + agent.radius > obs.y &&
      nextY - agent.radius < obs.y + obs.height
    ) {
      // Resolve horizontal penetration
      if (agent.x + agent.radius <= obs.x || agent.x - agent.radius >= obs.x + obs.width) {
        nextX = agent.x; // Block horizontal movement
      }
      // Resolve vertical penetration
      if (agent.y + agent.radius <= obs.y || agent.y - agent.radius >= obs.y + obs.height) {
        nextY = agent.y; // Block vertical movement
      }
    }
  }

  agent.x = nextX;
  agent.y = nextY;
}
```
*Technical Walkthrough:* Rather than snapping agents to discrete grid tiles, this function maintains smooth continuous floating-point movement. When an agent approaches a laboratory bench diagonally, the component of velocity perpendicular to the bench is zeroed while the parallel velocity component is preserved, resulting in an instinctive, natural sliding motion along walls.

---

#### Snippet 4: Graceful Database Fallback and Missing Column Handler
*File: `src/lib/student-progress-context.tsx`*

This snippet catches PostgreSQL error code `42703` when remote multi-tenant migrations are missing, gracefully retrying unscoped queries to prevent application crashes:

```typescript
function isMissingInstitutionColumnError(error: any): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    (typeof error.message === "string" && error.message.includes("institution_id"))
  );
}

// Resilient fetch handler
let { data, error } = await supabase
  .from("student_module_progress")
  .select("*")
  .eq("student_id", userId)
  .eq("institution_id", currentInstitutionId);

// Graceful fallback to single-institution unscoped query
if (error && isMissingInstitutionColumnError(error)) {
  console.warn("ReadySphere: institution_id column not migrated in production DB. Falling back safely.");
  const fallback = await supabase
    .from("student_module_progress")
    .select("*")
    .eq("student_id", userId);

  data = fallback.data;
  error = fallback.error;
}
```
*Technical Walkthrough:* This exception-handling logic guarantees enterprise-grade resilience. If the production database has not yet executed the multi-institution migration (`institution_id` column missing), the client transparently degrades into single-institution mode without presenting error screens to the student.

---

#### Snippet 5: Frontend Authentication Route Guard
*File: `src/components/auth-guard.tsx`*

This React component protects faculty and administrative portals against unauthorized access:

```typescript
export function RequireAuth({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: ("admin" | "teacher" | "student")[];
}) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return <div className="flex h-screen items-center justify-center">Verifying session...</div>;
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
        <ShieldAlert className="h-16 w-16 text-destructive mb-4" />
        <h2 className="text-2xl font-bold tracking-tight">Access Denied</h2>
        <p className="text-muted-foreground mt-2 max-w-md">
          This portal requires authorized credentials. Please sign in or register through your institution.
        </p>
        <Button asChild className="mt-6">
          <Link to="/login">Sign In to Continue</Link>
        </Button>
      </div>
    );
  }

  if (allowedRoles && profile && !allowedRoles.includes(profile.role)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
        <AlertTriangle className="h-16 w-16 text-warning mb-4" />
        <h2 className="text-2xl font-bold">Insufficient Permissions</h2>
        <p className="text-muted-foreground mt-2">Your current account role does not have access to this area.</p>
      </div>
    );
  }

  return <>{children}</>;
}
```
*Technical Walkthrough:* The `<RequireAuth>` component wraps privileged routes (`/teacher`, `/admin`). It verifies active session tokens and checks user roles against permissible authorization levels, intercepting unauthorized visits with clean access-denial screens and preventing data leakage.

---

### 13.3 Security, Integrity, and Safe Credential Handling

In accordance with strict academic integrity guidelines and software engineering best practices:
- **No Embedded Credentials:** Zero production passwords, service-role secret keys, database credentials, or administrative authentication tokens are committed to the repository or printed in this report.
- **Environment Isolation:** Supabase connectivity relies strictly on public anonymous keys (`VITE_SUPABASE_ANON_KEY`) constrained by database-level Row Level Security (RLS) policies.
- **Repository Availability:** The full codebase is maintained in a clean, working state on GitHub at `https://github.com/MuhammedJishan/teacher-s-choice-showcase`.

---

# CHAPTER 14: SUBMISSION PAGE OF THE PAPER

### Academic Research Paper Submission Overview

In conjunction with the development of ReadySphere for Design Project-1, a formal academic conference paper has been drafted and prepared for submission to an IEEE/Springer-indexed conference in the domain of Educational Technology, Smart Campuses, and Disaster Risk Reduction.

#### Manuscript Metadata

- **Paper Title:** *ReadySphere: An Interactive Multi-Hazard Disaster Education and Evacuation Simulation Platform for Academic Campuses*
- **Authors:** [STUDENT NAME(S) — TO BE PROVIDED], [MENTOR NAME — TO BE PROVIDED]
- **Target Publication Venue:** IEEE International Conference on Advanced Learning Technologies (ICALT) / IEEE Conference on Information and Communication Technologies for Disaster Management (ICT-DM).
- **Academic Affiliation:** Department of Computer Science and Engineering, Alliance School of Advanced Computing, Alliance University, Bengaluru, Karnataka, India.
- **Current Status:** Manuscript Draft Prepared for Internal Mentor Review and Conference Submission (Submission Cycle 2026–2027).

#### Paper Abstract Summary

> Educational institutions house dense, vulnerable populations that require proactive, continuous disaster preparedness training. Traditional evacuation drills and printed leaflets fail to build spatial muscle memory or replicate dynamic emergency conditions such as toxic smoke spread and structural stairwell blockages. This paper presents **ReadySphere**, a lightweight, browser-native multi-hazard disaster education and simulation platform. ReadySphere unifies a 40-lesson canonical curriculum spanning five hazard categories (Fire, Earthquake, Flood, Cyclone, First Aid) with a 2D continuous flow-field evacuation simulator and an interactive 10-node Virtual IoT Telemetry Hub. Running pure TypeScript spatial algorithms directly in standard web browsers, the platform computes breadth-first search potential distance fields and dynamic Dijkstra shortest paths to execute real-time alternate route recalculations when primary exits are compromised. Empirical testing across 18 automated regression test suites (186 unit/integration tests) and browser automation validates high performance (60 FPS rendering, < 5 ms path recalculation) and robust client-side session persistence. ReadySphere provides an accessible, zero-cost foundation for scalable campus safety education.

```
+-----------------------------------------------------------------------------------+
|                        PAPER SUBMISSION METRIC PLACEHOLDER                        |
|                                                                                   |
|  [Target Conference / Journal Call for Papers — To Be Finalized with Mentor]      |
|  Manuscript Tracking Number: [PENDING SUBMISSION CONFIRMATION]                    |
|  Submission Portal: [IEEE / Springer EquinOCS / EasyChair — To Be Uploaded]       |
+-----------------------------------------------------------------------------------+
```

---

# CHAPTER 15: PLAGIARISM REPORT

### Official University Plagiarism Verification Page

In compliance with the academic evaluation standards prescribed by the Alliance School of Advanced Computing, Alliance University, Bengaluru, this report and its associated project artifacts are required to undergo automated plagiarism screening using the university-approved software tool (such as Turnitin or DrillBit).

The official similarity certificate, report summary, and percentage breakdown generated by the university coordinator will be appended to this section prior to final institutional archiving.

```
+-----------------------------------------------------------------------------------+
|                     UNIVERSITY-APPROVED PLAGIARISM REPORT                         |
|                                                                                   |
|  Tool Used: [Turnitin / DrillBit — University Approved Coordinator Tool]          |
|  Submission ID / Paper ID: [TO BE GENERATED UPON COORDINATOR SCAN]                |
|  Submission Date: [NOVEMBER 2026]                                                 |
|  Similarity Index: [OFFICIAL PERCENTAGE — TO BE ATTACHED BY ASAC OFFICE]          |
|  Internet Sources: [PERCENTAGE — PENDING SCAN]                                    |
|  Publications: [PERCENTAGE — PENDING SCAN]                                        |
|  Student Papers: [PERCENTAGE — PENDING SCAN]                                      |
|                                                                                   |
|                                                                                   |
|                                                                                   |
|  _____________________________               _____________________________         |
|   Signature of Chief Coordinator               Signature of Project Mentor         |
|        Design Project-1                           Dept. of CSE, ASAC              |
+-----------------------------------------------------------------------------------+
```

*Note: In accordance with university instructions, this section is prepared and formatted to receive the official digital similarity sheet generated by the department's authorized evaluation portal. No artificial or fabricated similarity percentage has been inserted.*

