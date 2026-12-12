# CHAPTER 6: PROCESS / METHODOLOGY

### 6.1 Identify Customer and User Needs Through Design Thinking Methods

The development of ReadySphere was governed by the five-stage **Design Thinking** framework: **Empathize**, **Define**, **Ideate**, **Prototype**, and **Test**. This human-centered methodology ensured that every architectural feature, simulation mechanic, and user interface component directly addresses the real-world operational and pedagogical challenges faced by educational stakeholders.

Figure 6.1 illustrates the iterative 5-stage Design Thinking process applied throughout the development of ReadySphere.

```
[Insert Figure 6.1: Design Thinking 5-Stage Framework Applied to Campus Disaster Education]
```

*Figure 6.1: The Five-Stage Design Thinking Framework (Empathize, Define, Ideate, Prototype, Test) utilized to translate institutional safety challenges into the ReadySphere platform architecture.*

```
+----------------+      +----------------+      +----------------+      +----------------+      +----------------+
|   EMPATHIZE    |      |     DEFINE     |      |     IDEATE     |      |   PROTOTYPE    |      |      TEST      |
| Deep analysis  | ───► | Core problem   | ───► | Architectural  | ───► | Iterative web  | ───► | Multi-layered  |
| of students,   |      | statements for |      | brainstorming, |      | development of |      | verification,  |
| teachers, &    |      | learners &     |      | 2D flow fields,|      | React 19, 2D   |      | Vitest suites, |
| administrators |      | administrators |      | virtual IoT    |      | Canvas, & RLS  |      | & CDP harness  |
+----------------+      +----------------+      +----------------+      +----------------+      +----------------+
        ▲                                                                                                │
        └────────────────────────────────────────────────────────────────────────────────────────────────┘
                                  Continuous Engineering Feedback Loop
```

#### 1. Stage 1: Empathize (Understanding Stakeholder Realities)
The engineering team conducted a thorough domain analysis of campus safety practices, evaluating existing guidelines from the National Disaster Management Authority (NDMA), international safety standards from the National Fire Protection Association (NFPA), and higher education campus drill observations. The empathy phase revealed critical user realities across three stakeholder groups:
- **Students (Learners):** Students find traditional safety lectures dull and difficult to retain. They struggle to visualize how smoke obscures vision or how crowds form bottlenecks at exits. When confronted with an emergency alarm, their primary instinct is to follow the immediate group without verifying whether the route is safe. They require visual, hands-on, and interactive learning mechanisms that simulate dynamic danger without physical risk.
- **Teachers (Drill Masters):** Instructors have limited classroom time to dedicate to disaster education. They lack engaging educational tools and have no convenient way to assign safety homework, schedule interactive drills, or assess whether their students have mastered core safety principles.
- **Institutional Administrators (Safety Officers):** Campus facility managers and safety committees struggle to monitor compliance across large, multi-building institutions. They lack unified audit dashboards, have no data on egress choke points, and cannot afford millions of rupees for proprietary physical IoT testbeds or specialized high-end virtual reality headsets.

#### 2. Stage 2: Define (Formulating Problem Statements)
Based on stakeholder insights, the core challenges were crystallized into three precise problem statements:
- *Learner Problem Statement:* "Students require an engaging, zero-installation interactive simulation tool that demonstrates real-time hazard propagation and allows them to practice spatial decision-making during compromised evacuations."
- *Instructor Problem Statement:* "Teachers require a structured, modular multi-hazard curriculum with built-in assessment metrics to assign, monitor, and verify student safety competencies."
- *Administrator Problem Statement:* "Campus safety officers require a unified, multi-campus platform that provides institutional compliance analytics, models environmental sensor telemetry, and enables virtual evacuation testing without costly physical infrastructure."

#### 3. Stage 3: Ideate (Brainstorming Architectural Solutions)
During the ideation phase, the team explored several technological approaches:
- *Approach A (Immersive 3D Game Engine in Unity/Unreal):* High visual fidelity, but rejected due to heavy multi-gigabyte client downloads, high hardware requirements, and incompatibility with standard school lab computers.
- *Approach B (Static Web Portal with Video Clips):* Highly accessible, but rejected because pre-rendered videos do not provide interactive spatial agency or dynamic pathfinding practice.
- *Approach C (Selected: Browser-Native 2D Canvas Digital Twin with Flow-Field Pathfinding):* An optimal balance between accessibility and technical depth. A custom HTML5 Canvas / SVG simulation engine running pure TypeScript algorithms directly in the browser provides 60 FPS interactive crowd dynamics, dynamic Dijkstra route recalculation, and virtual IoT sensor sliders on any consumer device.

#### 4. Stage 4: Prototype (Iterative Development)
The platform was engineered in progressive milestones:
- *Milestone 1–4:* Core application shell, route definitions with TanStack Router, Tailwind CSS design system, and multi-hazard curriculum data structures.
- *Milestone 5–6:* Development of the 2D flow-field navigation grid (`flow-field.ts`), continuous multi-agent physics engine (`agent-engine.ts`), and topological Dijkstra alternate routing engine (`dijkstra.ts`).
- *Milestone 7:* Virtual IoT Campus Hub with 10 simulated sensor nodes (`unified-iot-hub.tsx`), Supabase database integration with Row Level Security, client-side guest session storage persistence, and automated regression test suites.

#### 5. Stage 5: Test (Rigorous Multi-Layered Verification)
The final prototype was subjected to multi-tiered verification:
- Static type checking via `tsc --noEmit`.
- Automated unit and integration testing via Vitest (18 test files, 186 test cases).
- Automated end-to-end browser testing using Chrome DevTools Protocol (CDP) to validate user flows, 2D canvas controls, and viewport responsiveness.

---

### 6.2 Translate Customer Needs into the Proposed Product

The qualitative needs identified during Design Thinking were systematically translated into quantitative functional modules. Table 6.1 presents the Traceability Matrix mapping customer requirements to concrete software features.

**Table 6.1: Traceability Matrix: Mapping Customer Needs to System Features**

| Stakeholder | Identified Customer Need | Translated Engineering Requirement | Implemented Feature in ReadySphere |
| :--- | :--- | :--- | :--- |
| **Student** | Interactive learning, not boring text handbooks | Gamified, modular curriculum with bite-sized lessons and instant feedback | 40-lesson canonical curriculum with XP, achievement badges, and interactive quizzes (`/student/learn`) |
| **Student** | Practice navigating dynamic, blocked exits safely | Real-time 2D spatial simulation with autonomous crowds and dynamic hazard rerouting | Continuous 2D Canvas engine with Dijkstra bypass route recalculation (`sim-2`, `sim-3`) |
| **Student** | Explore platform without account setup delays | Immediate, zero-friction access without network email verification | Guest Demonstration Mode with isolated browser `sessionStorage` (`readysphere_guest_progress_v1`) |
| **Teacher** | Assign specific disaster topics and monitor completion | Instructor portal for assignment creation, drill scheduling, and student tracking | Teacher management dashboard (`/teacher/assignments`, `/teacher/students`, `/teacher/analytics`) |
| **Teacher** | Demonstrate how hazard levels affect safety | Visual, adjustable environmental sensor parameters | Interactive Virtual IoT Telemetry Hub with real-time sliders for smoke, heat, water, and tilt |
| **Admin** | Campus-wide overview of safety readiness | Multi-building infrastructure management and compliance analytics | Institution administrator portal with multi-campus structural overview (`/admin`) |
| **Admin** | Data security and institutional isolation | Prevent cross-campus data leakage and enforce strict access boundaries | PostgreSQL 15+ Row Level Security (RLS) policies and Role-Based Access Control (`auth-guard.tsx`) |

---

### 6.3 Specification of the Product

#### 6.3.1 Functional Specifications

1. **Curriculum Management Module (FR-01 to FR-04):**
   - *FR-01:* The system shall organize instructional content across five canonical disaster domains: Fire, Earthquake, Flood, Cyclone, and General Emergency/First Aid.
   - *FR-02:* The system shall provide exactly 40 canonical lessons, each featuring conceptual text, procedural checklists, and safety diagrams.
   - *FR-03:* The system shall track individual student lesson completion and calculate overall preparedness percentages.
   - *FR-04:* The system shall allow students to filter lessons by hazard category, difficulty level, and completion status.

2. **2D Evacuation Simulation Engine (FR-05 to FR-09):**
   - *FR-05:* The simulation engine shall discretize the canvas into a regular 50×27 cell grid (20 px per cell) covering a 1000×540 pixel coordinate space.
   - *FR-06:* The engine shall compute breadth-first search (BFS) potential distance fields and normalized gradient vectors toward designated safe exit zones.
   - *FR-07:* The engine shall simulate continuous floating-point movement for at least 8 autonomous evacuee particles with obstacle collision clamping and doorway bottlenecking.
   - *FR-08:* The engine shall support real-time player steering via keyboard inputs (WASD / Arrow keys).
   - *FR-09:* When a primary egress node is blocked, the engine shall dynamically execute Dijkstra's algorithm to compute an alternate bypass route and display an `ACTIVE BYPASS ✓` visual indicator.

3. **Virtual IoT Telemetry Bus (FR-10 to FR-13):**
   - *FR-10:* The system shall model 10 distributed virtual IoT nodes across campus buildings.
   - *FR-11:* The hub shall provide interactive UI sliders for smoke (20–500 PPM), temperature (15–85 °C), seismic acceleration (0–300 gal), water level (0–200 cm), and wind speed (0–160 km/h).
   - *FR-12:* When sensor values exceed defined hazard thresholds, the system shall dynamically transition device states (`nominal`, `warning`, `critical`).
   - *FR-13:* Critical sensor transitions shall trigger campus-wide visual alert banners and audio siren simulations.

4. **User Authentication & Role-Based Access Control (FR-14 to FR-17):**
   - *FR-14:* The system shall enforce role-based route protection using `<RequireAuth>`, restricting `/teacher` and `/admin` routes to authorized users.
   - *FR-15:* The system shall distinguish four user roles: Student, Teacher, Institution Admin, and Global Admin.
   - *FR-16:* The platform shall provide an unauthenticated Guest Demonstration Mode that stores progress in browser `sessionStorage`.
   - *FR-17:* The database layer shall enforce PostgreSQL Row Level Security (RLS) policies to prevent cross-institution data access.

#### 6.3.2 Non-Functional Specifications

1. **Performance (NFR-01 to NFR-03):**
   - *NFR-01:* The 2D continuous simulation engine shall maintain a stable rendering frame rate of 60 frames per second (FPS) on standard desktop browsers.
   - *NFR-02:* Dynamic Dijkstra route recalculation upon stairwell blockage shall execute in less than 10 milliseconds.
   - *NFR-03:* Initial application load time (Largest Contentful Paint) shall not exceed 2.0 seconds on standard broadband connections.

2. **Usability & Accessibility (NFR-04 to NFR-06):**
   - *NFR-04:* The user interface shall be fully responsive, scaling without horizontal overflow across desktop displays (1280×800 px) and mobile viewports (375×812 px).
   - *NFR-05:* All interactive UI components shall adhere to Radix UI accessibility standards, supporting keyboard navigation and ARIA labeling.
   - *NFR-06:* Color contrast ratios across all text and graphical elements shall comply with WCAG 2.1 Level AA standards.

3. **Reliability & Resilience (NFR-07 to NFR-08):**
   - *NFR-07:* The application shall gracefully handle missing database columns (PostgreSQL error code `42703`) without crashing, falling back to unscoped single-institution queries.
   - *NFR-08:* Guest mode shall maintain state integrity across page reloads using browser `sessionStorage`.

4. **Security & Maintainability (NFR-09 to NFR-10):**
   - *NFR-09:* Zero sensitive credentials, service-role keys, or administrative passwords shall be embedded in client-side code or public repositories.
   - *NFR-10:* The entire codebase shall maintain strict TypeScript type safety, compiling with zero errors under `npx tsc --noEmit`.

---

### 6.4 Design the Solution for Customer Needs

#### 6.4.1 Evacuation Flow-Field Algorithm Design

The continuous 2D flow-field pathfinding engine (`src/components/simulation-engine/flow-field.ts`) is designed to navigate evacuees through complex indoor environments without requiring computationally expensive individual agent path replanning.

The spatial domain is discretized into a grid of cells:
$$\text{Columns} = 50, \quad \text{Rows} = 27, \quad \text{Cell Size} = 20\text{ px}$$
covering a coordinate space of $1000 \times 540$ pixels.

##### Step 1: Discretization and Static Obstacle Mapping
Each cell $C(i, j)$ (where $0 \le i < 50$ and $0 \le j < 27$) is initialized with:
- World coordinates: $W_x = i \cdot 20 + 10$, $W_y = j \cdot 20 + 10$.
- Walkability flag: $\text{walkable} \in \{\text{true}, \text{false}\}$. Solid walls, laboratory benches, structural pillars, and fume hoods are mapped as static non-walkable cells.

##### Step 2: Breadth-First Search (BFS) Distance Transform
To generate the potential field, a multi-source breadth-first search is initialized from all designated exit cells $E = \{C_1, C_2, \dots, C_k\}$:
1. For each exit cell $e \in E$, set $\text{distance}(e) = 0$ and push $e$ into a FIFO queue $Q$.
2. For all non-exit walkable cells, initialize $\text{distance}(C) = \infty$.
3. While $Q$ is not empty, pop the front cell $u = (i_u, j_u)$:
   For each orthogonal neighbor $v = (i_v, j_v) \in \text{Neighbors}(u)$:
   $$\text{If } v \text{ is walkable and } \text{distance}(v) == \infty:$$
   $$\text{distance}(v) = \text{distance}(u) + 1$$
   $$\text{Push } v \text{ into } Q$$

##### Step 3: Normalized Gradient Vector Field Generation
Once the scalar distance field $D(i, j)$ is computed across the grid, the directional steering vector $\vec{V}(i, j) = (V_x, V_y)$ for each cell is determined by evaluating the spatial gradient across adjacent cells:
$$V_x(i, j) = \frac{D(i-1, j) - D(i+1, j)}{2}$$
$$V_y(i, j) = \frac{D(i, j-1) - D(i, j+1)}{2}$$

If both $V_x$ and $V_y$ are zero or the cell is an obstacle, $\vec{V} = (0, 0)$. Otherwise, the vector is normalized:
$$\hat{V}(i, j) = \frac{\vec{V}}{\sqrt{V_x^2 + V_y^2}}$$

Any agent located at world position $(x, y)$ samples the grid cell $i = \lfloor x / 20 \rfloor$, $j = \lfloor y / 20 \rfloor$ and receives a continuous unit steering vector $\hat{V}$ pointing directly along the path of steepest descent toward safety.

#### 6.4.2 Continuous Agent Physics and Obstacle Avoidance

The agent physics engine (`src/components/simulation-engine/agent-engine.ts`) models continuous occupant movement:
- **Velocity Integration:** Each agent $k$ maintains continuous position $\vec{P}_k = (x_k, y_k)$ and velocity $\vec{V}_k = (v_{xk}, v_{yk})$. Given desired velocity $\vec{V}_{\text{desired}} = \hat{V}(\vec{P}_k) \cdot \text{speed}_{\text{base}}$, velocity is smoothly integrated over delta-time $\Delta t$:
  $$\vec{V}_k(t + \Delta t) = \vec{V}_k(t) + \frac{\vec{V}_{\text{desired}} - \vec{V}_k(t)}{\tau} \cdot \Delta t$$
  where $\tau$ is the velocity smoothing relaxation time (typically $0.15\text{ s}$).
- **Wall Collision and Sliding:** If proposed position $\vec{P}_{\text{next}} = \vec{P}_k + \vec{V}_k \Delta t$ collides with an obstacle bounding box, the normal velocity component is cancelled while the tangential component is preserved:
  $$\vec{V}_{\text{slide}} = \vec{V}_k - (\vec{V}_k \cdot \hat{n}) \hat{n}$$
  allowing agents to smoothly slide along laboratory walls and corridor partitions without snagging.
- **Inter-Agent Repulsion:** To prevent agents from collapsing into a single point, a soft repulsive force is applied between pairs of agents whose distance $d_{km} = \|\vec{P}_k - \vec{P}_m\|$ falls below $2 \cdot r_{\text{agent}}$:
  $$\vec{F}_{\text{repulse}} = k_{\text{repulse}} \cdot (2r - d_{km}) \cdot \frac{\vec{P}_k - \vec{P}_m}{d_{km}}$$
- **Doorway Bottleneck Slowdown:** When the local density of agents in the vicinity of a doorway exceeds safe thresholds, individual agent speeds are scaled down proportionally to model physical queuing delays.

#### 6.4.3 Topological Dijkstra Alternate Route Bypass Engine

While the flow field handles local continuous movement within a room, inter-room and multi-stairwell campus egress is modeled as an undirected weighted topological graph $G = (V, E)$ in `src/components/simulation-engine/dijkstra.ts`.

- **Graph Structure:** Nodes $V$ represent architectural decision junctions (classrooms, corridor intersections, stairwell landings, and outdoor muster points). Edges $E$ represent connecting pathways, with edge weights $w(u, v)$ corresponding to physical distance in meters.
- **Dynamic Re-weighting on Hazard Detection:** Under nominal conditions, the shortest path from the Science Lab ($N_1$) to the Central Lawn Muster Area ($M$) passes through North Stairwell A ($S_A$). When simulated smoke or heat sensors detect a critical threshold breach at Stairwell A:
  1. The engine marks node $S_A$ as `blocked = true`.
  2. All connecting edges $e = (u, S_A)$ are assigned infinite cost: $w(u, S_A) = \infty$.
  3. Dijkstra’s single-source shortest path algorithm is executed from the student’s current location.
  4. The algorithm discovers that the alternate path via South Stairwell B ($S_B$) has the minimum finite cost.
  5. The UI dynamically highlights the alternate path in vibrant amber, rendering an `ACTIVE BYPASS ✓` routing indicator that visually instructs the student to divert away from Stairwell A.

#### 6.4.4 Virtual IoT Campus Sensor Hub Design

Table 6.2 outlines the technical specifications of the 10 virtual IoT sensor nodes modeled in `src/components/campus/unified-iot-hub.tsx`.

**Table 6.2: Virtual IoT Telemetry Sensor Specifications and Operational Ranges**

| Node ID | Simulated Hardware | Target Location | Monitored Parameter | Baseline Nominal Range | Warning Threshold | Critical Evacuate Threshold |
| :---: | :--- | :--- | :--- | :---: | :---: | :---: |
| **node-01** | MQ-2 Gas/Smoke | Chemistry Lab Floor 2 | Smoke Particulate | 20–50 PPM | > 100 PPM | > 200 PPM |
| **node-02** | DHT22 Temp/Humidity | Chemistry Lab Floor 2 | Ambient Temperature | 20–26 °C | > 40 °C | > 55 °C |
| **node-03** | MQ-2 Gas/Smoke | Central Dining Kitchen | Kitchen Grease Smoke | 20–60 PPM | > 120 PPM | > 250 PPM |
| **node-04** | ADXL345 Accelerometer | Engineering Block 1 | Peak Ground Accel. | 0–5 gal | > 25 gal (MMI IV) | > 80 gal (MMI VII) |
| **node-05** | MPU-6050 Gyro/Tilt | Academic Block A Pillar | Structural Deflection | 0–0.5° | > 2.0° | > 5.0° |
| **node-06** | HC-SR04 Ultrasonic | Engineering Basement | Water Inundation Depth | 0–5 cm | > 20 cm | > 50 cm |
| **node-07** | BMP280 Barometer | Central Campus Terrace | Atmospheric Pressure | 1005–1018 hPa | < 980 hPa | < 940 hPa |
| **node-08** | Digital Anemometer | Central Campus Terrace | Surface Wind Velocity | 5–25 km/h | > 65 km/h | > 100 km/h |
| **node-09** | Magnetic Reed Switch | North Stairwell Door | Door Security Status | Closed (Secure) | Open (> 5 min) | Tampered / Blocked |
| **node-10** | Photoelectric Flame | Library Reading Hall | Infrared Flame Radiation | 0% (Nominal) | > 25% Radiation | > 60% Active Flame |

---

### 6.5 Process / Flow / Design Diagrams

#### 1. End-to-End System Workflow Diagram
Figure 6.2 illustrates the end-to-end user journey within ReadySphere, tracing the flow from entry through guest or authenticated modes, curriculum study, simulation execution, and debrief scoring.

```
[Insert Figure 6.2: End-to-End System Workflow from Entry to Debrief Completion]
```

*Figure 6.2: End-to-End System Workflow Diagram showing user pathing from landing page to guest mode, modular curriculum learning, interactive 2D simulation execution, and post-drill debrief scoring.*

```mermaid
flowchart TD
    Start([User Visits ReadySphere: /]) --> ModeSelect{Choose Entry Path}
    
    ModeSelect -->|Guest Demo Mode| GuestPath[Initialize sessionStorage: readysphere_guest_progress_v1]
    ModeSelect -->|Sign In / Onboarding| AuthPath[Authenticate via Supabase Auth]
    
    GuestPath --> StudentDash[Student Dashboard: Honest Zero / Progress Overview]
    AuthPath --> RoleCheck{Verify Role via AuthGuard}
    
    RoleCheck -->|Student| StudentDash
    RoleCheck -->|Teacher| TeacherPortal[Teacher Portal: Assignments & Analytics]
    RoleCheck -->|Institution Admin| AdminPortal[Admin Portal: Multi-Campus Infrastructure]
    
    StudentDash --> ActionSelect{Select Activity}
    ActionSelect -->|Curriculum Study| LearnHub[Learning Hub: 40 Canonical Lessons]
    ActionSelect -->|Spatial Drill| SimCatalog[Simulation Catalog: 12 Scenarios]
    ActionSelect -->|Campus Safety| IoTHub[Virtual IoT Campus Hub & Map]
    
    LearnHub --> ReadLesson[Complete Lesson & Quiz]
    ReadLesson --> UpdateProgress[Update Progress: XP & Badges]
    
    SimCatalog --> LaunchSim[Launch 2D Digital Twin Canvas]
    LaunchSim --> SimRun[Execute Flow-Field Simulation & Avatar Steering]
    SimRun --> HazardTrigger{Hazard Blockage Detected?}
    
    HazardTrigger -->|Yes: Stairwell Blocked| DijkstraBypass[Dynamic Dijkstra Recalculates Alternate Bypass Route]
    HazardTrigger -->|No: Path Clear| ReachExit[Agents & Avatar Reach Safe Assembly Area]
    
    DijkstraBypass --> ReachExit
    ReachExit --> DebriefModal[Render Interactive Debrief: Clearance Score & XP Earned]
    DebriefModal --> PersistScore[Persist State to sessionStorage or Supabase DB]
    PersistScore --> StudentDash
```

#### 2. Indoor Evacuation Flow-Field & Dijkstra Bypass Routing Logic
Figure 6.3 details the algorithmic decision pipeline governing local flow-field steering and dynamic graph rerouting upon hazard detection.

```
[Insert Figure 6.3: Indoor Evacuation Flow-Field Navigation & Dijkstra Alternate Route Logic]
```

*Figure 6.3: Flow-Field Navigation and Dynamic Dijkstra Alternate Route Recalculation Algorithm Flowchart.*

```mermaid
flowchart TD
    Init[Initialize 50x27 Discretized Grid] --> StaticObs[Map Static Obstacles: Walls & Lab Benches]
    StaticObs --> IdentifyExits[Identify Active Primary Exits: Stairwell A & B]
    IdentifyExits --> BFS[Execute Multi-Source BFS Distance Transform from Exits]
    BFS --> GradCalc[Compute Spatial Gradient Vectors: Vx, Vy per Cell]
    GradCalc --> NormVec[Normalize Vectors to Generate Continuous Steering Field]
    
    AgentSpawn[Spawn 8 Autonomous Agents & Player Avatar] --> SampleField[Agents Sample Grid Cell Gradient Vector]
    SampleField --> EulerInt[Apply Velocity Smoothing & Delta-Time Euler Integration]
    EulerInt --> CollisionCheck{Wall or Obstacle Collision?}
    
    CollisionCheck -->|Yes| SlideCalc[Cancel Normal Velocity, Apply Tangential Slide]
    CollisionCheck -->|No| RepulseCheck{Inter-Agent Distance < 2r?}
    SlideCalc --> RepulseCheck
    
    RepulseCheck -->|Yes| ApplyRepulse[Apply Soft Repulsive Force Vector]
    RepulseCheck -->|No| HazardDetect{Sensor Detects Smoke Spike at Stairwell A?}
    ApplyRepulse --> HazardDetect
    
    HazardDetect -->|Yes: Hazard Active| BlockNode[Set Stairwell A Node Weight = Infinity in Topological Graph]
    BlockNode --> RunDijkstra[Run Dijkstra Shortest Path to Secondary Exit: Stairwell B]
    RunDijkstra --> SetBypassFlag[Set ACTIVE BYPASS Indicator & Re-target Flow Field]
    SetBypassFlag --> EvacComplete
    
    HazardDetect -->|No: Clear| EvacComplete{All Agents Reach Outdoor Muster Area?}
    EvacComplete -->|No| SampleField
    EvacComplete -->|Yes| CalcScore[Calculate Clearance Percentage & Trigger Debrief]
```

#### 3. Virtual IoT Sensor Telemetry Bus Architecture
Figure 6.4 illustrates the architecture of the 10-node Virtual IoT Telemetry Bus, showing how simulated hardware sensors update shared state, trigger UI alerts, and inform evacuation path calculations.

```
[Insert Figure 6.4: Multi-Hazard Virtual IoT Sensor Telemetry Bus Architecture]
```

*Figure 6.4: Virtual IoT Sensor Telemetry Bus Architecture showing data dispatch from simulated sensors to campus hazard controllers, visual alerts, and dynamic graph re-weighting.*

```mermaid
flowchart LR
    subgraph Virtual_Sensors [10 Simulated Virtual Sensor Nodes]
        S1[Node 1: MQ-2 Smoke]
        S2[Node 2: DHT22 Temp]
        S3[Node 4: ADXL345 PGA]
        S4[Node 6: HC-SR04 Water]
        S5[Node 8: Anemometer Wind]
    end

    subgraph Telemetry_Bus [Campus Safety State & Dispatch Bus]
        BusController[useCampusSafety Hook & State Reducer]
        ThresholdEngine[Real-Time Hazard Threshold Evaluator]
    end

    subgraph Platform_Consumers [Consuming UI & Simulation Subsystems]
        UIBanner[Emergency Alert Banners & Audio Siren Modal]
        FloorPlan[Campus SVG Floor Plan Hazard Overlay]
        SimEngine[Dijkstra Evacuation Graph Edge Re-weighter]
        StudentDash[Student Safety Monitor Gauge Cards]
    end

    S1 & S2 & S3 & S4 & S5 -->|Dispatch Telemetry Stream| BusController
    BusController --> ThresholdEngine
    ThresholdEngine -->|Status: Warning / Critical| UIBanner
    ThresholdEngine -->|Update Room Heatmap Color| FloorPlan
    ThresholdEngine -->|Penalize Compromised Edge Weights| SimEngine
    ThresholdEngine -->|Render Live MMI / PPM Gauges| StudentDash
```

#### 4. Relational Database Entity-Relationship Diagram (ERD)
Figure 6.5 details the relational schema architected for ReadySphere’s database tier, highlighting profile roles, student learning progress, simulation audit records, and prepared multi-institution relationships.

```
[Insert Figure 6.5: Relational Entity-Relationship Diagram for Campus Safety Management]
```

*Figure 6.5: Entity-Relationship Diagram illustrating user profiles, progress records, quiz assessments, simulation debriefs, and multi-tenant institutional isolation.*

```
+------------------------+             +----------------------------------+
|      auth.users        |             |         public.institutions      |
|------------------------|             |----------------------------------|
| id (UUID, PK)          |             | id (UUID, PK)                    |
| email (VARCHAR)        |             | name (VARCHAR)                   |
| created_at (TIMESTAMP) |             | slug (VARCHAR, UNIQUE)           |
+------------------------+             | address (TEXT)                   |
           │ 1:1                       +----------------------------------+
           ▼                                            │ 1:N
+------------------------+                              │
|    public.profiles     |                              │
|------------------------|                              │
| id (UUID, PK, FK)      |                              │
| full_name (TEXT)       |                              ▼
| role (TEXT: std/tch/adm)             +----------------------------------+
| created_at (TIMESTAMP) |◄────────────|  public.institution_memberships  |
+------------------------+ 1:N         |----------------------------------|
           │                           | id (UUID, PK)                    |
           ├─────────────────────┐     | institution_id (UUID, FK)        |
           │ 1:N                 │ 1:N | user_id (UUID, FK)               |
           ▼                     ▼     | role (TEXT: admin/teacher/student|
+--------------------------+   +-------------------------------+
| student_module_progress  |   | student_simulation_progress   |
|--------------------------|   |-------------------------------|
| id (UUID, PK)            |   | id (UUID, PK)                 |
| student_id (UUID, FK)    |   | student_id (UUID, FK)         |
| module_slug (VARCHAR)    |   | scenario_id (VARCHAR)         |
| completed_lessons (INT[])|   | status (VARCHAR: completed)   |
| progress_percentage (NUM)|   | clearance_score (INT: 0-100)  |
| updated_at (TIMESTAMP)   |   | xp_earned (INT)               |
+--------------------------+   +-------------------------------+
           │                                   │
           │ 1:N                               │ 1:N
           ▼                                   ▼
+--------------------------+   +-------------------------------+
|    public.quiz_results   |   |  public.simulation_results    |
|  (Immutable Assessment)  |   |    (Immutable Audit Log)      |
|--------------------------|   |-------------------------------|
| id (UUID, PK)            |   | id (UUID, PK)                 |
| student_id (UUID, FK)    |   | student_id (UUID, FK)         |
| module_id (VARCHAR)      |   | scenario_id (VARCHAR)         |
| score (INT)              |   | clearance_score (INT)         |
| passed (BOOLEAN)         |   | debrief_data (JSONB)          |
| created_at (TIMESTAMP)   |   | created_at (TIMESTAMP)        |
+--------------------------+   +-------------------------------+
```

