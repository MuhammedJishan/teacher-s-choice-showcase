# CHAPTER 4: PROPOSED IDEA / SOLUTION

### 4.1 Conceptual Architectural Overview

To solve the systemic deficiencies of traditional disaster training and provide an accessible, scalable educational tool, this project proposes **ReadySphere**—a multi-hazard disaster preparedness and response education web platform built specifically for schools and colleges. 

ReadySphere replaces passive, sporadic safety instruction with an active, continuous, and multi-layered digital twin learning environment. The platform is engineered from the ground up as a zero-installation, modern web application that operates seamlessly on any device equipped with a modern web browser, including low-specification desktop PCs, Chromebooks, iPads, and mobile smartphones.

Figure 4.1 illustrates the high-level system architecture of ReadySphere, highlighting the interaction between the client-side presentation and simulation layers, the state management and routing pipeline, and the persistence tiers.

```
[Insert Figure 4.1: ReadySphere High-Level System Architecture and Component Layers]
```

*Figure 4.1: ReadySphere System Architecture Diagram illustrating the presentation tier (TanStack Router, React 19, Tailwind CSS), client-side simulation engines (Canvas/SVG Flow-Field, Agent Physics, Dijkstra Bypass), Virtual IoT Telemetry Bus, and dual-layer data persistence (sessionStorage Fallback vs. Supabase PostgreSQL Backend).*

```
+-----------------------------------------------------------------------------------+
|                            CLIENT-SIDE PRESENTATION TIER                          |
|  - TanStack Start / React 19 UI Shell          - Tailwind CSS 4 & tw-animate-css  |
|  - Radix UI Accessible Component Primitives   - Lucide React Iconography          |
+-----------------------------------------------------------------------------------+
                                         │
                                         ▼
+-----------------------------------------------------------------------------------+
|                        APPLICATION LOGIC & ROUTING TIER                           |
|  - TanStack Router (File-based routing: /student, /teacher, /admin)               |
|  - Route Guards & RBAC Context (<RequireAuth>, role validation)                   |
|  - Canonical Multi-Hazard State Store (curriculum-canonical.ts)                   |
+-----------------------------------------------------------------------------------+
                                         │
        ┌────────────────────────────────┴────────────────────────────────┐
        ▼                                                                 ▼
+----------------------------------+            +----------------------------------+
|    2D SIMULATION ENGINE TIER     |            |     VIRTUAL IOT TELEMETRY BUS    |
| - Flow-Field 50x27 Grid Engine   |            | - 10-Node Sensor State Dispatch  |
| - Agent Physics & Obstacle Slide |            | - Sensor Telemetry Sliders       |
| - Dijkstra Topological Graph     |            |   (MQ-2, DHT22, ADXL345, HC-SR04)|
| - Dynamic Alternate Bypass Route |            | - Real-time Alert Threshold Eval |
+----------------------------------+            +----------------------------------+
        │                                                                 │
        └────────────────────────────────┬────────────────────────────────┘
                                         ▼
+-----------------------------------------------------------------------------------+
|                          RESILIENT DATA PERSISTENCE TIER                          |
|  [Guest Mode: Isolated Browser sessionStorage ('readysphere_guest_progress_v1')]  |
|                                        OR                                         |
|  [Authenticated Mode: Supabase PostgreSQL Client with Error 42703 Graceful Fallback]|
+-----------------------------------------------------------------------------------+
```

---

### 4.2 The Triad Educational Methodology: Learn, Simulate, Assess

ReadySphere structures student engagement through a three-stage pedagogical methodology designed to close the "knowledge-action gap":

1. **Phase 1: Learn (Foundational Understanding):**
   Students engage with the canonical multi-hazard curriculum. Each lesson integrates bite-sized conceptual explanations, illustrated safety diagrams, and interactive comprehension quizzes. Theoretical instruction emphasizes cause-and-effect relationships (e.g., how thermal convection drives smoke upward, why doorways become jammed during panic, and how water conductively spreads electrical current).

2. **Phase 2: Simulate (Spatial Decision-Making and Practice):**
   Students enter the 2D digital-twin simulation workspace. Rather than observing a pre-rendered video, the learner directly interacts with the evacuation environment. The student controls an on-screen avatar using keyboard controls (WASD / Arrow keys) amidst a crowd of autonomous evacuee agents. The student must navigate around static structural obstacles (walls, lab benches, fume hoods), react to dynamic environmental blockages (e.g., an active fire blocking Stairwell A), and successfully reach designated outdoor assembly points.

3. **Phase 3: Assess (Quantitative Feedback and Debriefing):**
   Upon concluding an evacuation drill, the platform immediately generates an interactive debrief modal. The debrief provides an objective clearance score (e.g., "85% Evacuation Clearance Achieved"), calculates gamified experience points (XP), identifies missed safety actions (e.g., failing to shut off electrical gas valves before exiting the chemistry lab), and updates the student’s overall institutional preparedness badge rating.

---

### 4.3 Five Disaster-Preparedness Subsystems

ReadySphere breaks away from traditional single-hazard training by providing dedicated educational and simulation centers across five disaster domains:

1. **Fire Safety & Prevention Subsystem:**
   - *Curricular Scope:* 12 lessons covering fire chemistry, fuel classifications (Class A to F), fire extinguisher operation using the P.A.S.S. technique (Pull, Aim, Squeeze, Sweep), the R.A.C.E. protocol, electrical fire prevention, and toxic smoke inhalation dynamics.
   - *Simulations:* Science Lab Fire (`sim-2`), Blocked Stairwell (`sim-3`), Classroom Evacuation (`sim-1`), and Library Smoke Escape (`sim-4`).

2. **Earthquake Preparedness Subsystem:**
   - *Curricular Scope:* 7 lessons covering tectonic fault dynamics, seismic wave propagation (P-waves vs. S-waves), Peak Ground Acceleration (PGA) metrics, the "Drop, Cover, and Hold" protocol, structural vulnerability identification, and safe outdoor muster rules.
   - *Simulations:* Earthquake Classroom Drill (`sim-quake-1`) and Campus Seismic Evacuation (`sim-quake-2`).

3. **Flood & Inundation Safety Subsystem:**
   - *Curricular Scope:* 7 lessons covering monsoon flash flooding, urban stormwater runoff, basement electrical hazards, waterborne pathogen risks, sandbagging techniques, and vertical evacuation principles.
   - *Simulations:* Campus Flood Inundation Drill (`sim-flood-1`) and Basement Vertical Evacuation (`sim-flood-2`).

4. **Cyclone & High-Wind Shelter Subsystem:**
   - *Curricular Scope:* 7 lessons covering cyclonic storm formation, central barometric pressure drops, gale-force wind hazards, airborne glass debris protection, interior windowless shelter selection, and post-storm electrical hazard egress.
   - *Simulations:* Severe Cyclonic Storm Shelter (`sim-cyclone-1`) and Post-Cyclone Hazard Egress (`sim-cyclone-2`).

5. **Emergency First Aid & Chemical Triage Subsystem:**
   - *Curricular Scope:* 7 lessons covering primary triage protocols (START triage methodology), severe bleeding control, CPR basics, chemical splash decontamination, burn management, and emergency campus dispatch communication.
   - *Simulations:* Science Lab Chemical Triage (`sim-med-1`) and Campus Dispatch Emergency Report (`sim-med-2`).

Table 4.1 summarizes the canonical curriculum structure across all five disaster preparedness modules.

**Table 4.1: ReadySphere 40-Lesson Canonical Curriculum Structure across 5 Modules**

| Hazard Module | Canonical Slug | Canonical Lesson Range | Total Lessons | Associated Interactive Simulations |
| :--- | :--- | :---: | :---: | :--- |
| **Fire Safety & Prevention** | `fire` | Lessons 1 to 12 | 12 | `sim-1`, `sim-2`, `sim-3`, `sim-4` |
| **Earthquake Preparedness** | `earthquake` | Lessons 101 to 107 | 7 | `sim-quake-1`, `sim-quake-2` |
| **Flood & Inundation Safety** | `flood` | Lessons 201 to 207 | 7 | `sim-flood-1`, `sim-flood-2` |
| **Cyclone & High-Wind Shelter** | `cyclone` | Lessons 301 to 307 | 7 | `sim-cyclone-1`, `sim-cyclone-2` |
| **Emergency First Aid & Triage** | `general-safety` | Lessons 401 to 407 | 7 | `sim-med-1`, `sim-med-2` |
| **Total Canonical Curriculum** | **5 Modules** | **40 Canonical Lessons** | **40** | **12 Simulation Scenarios** |

---

### 4.4 2D Canvas and SVG Digital Twin Floor-Plan Engine

To deliver high-performance spatial simulation directly inside the browser, ReadySphere implements a custom 2D Canvas and SVG digital-twin engine.

Key architectural features include:

- **Grid Discretization:** The simulation workspace discretizes architectural layouts into a 50×27 cell grid covering a 1000×540 pixel canvas (20 pixels per cell). Each cell maintains metadata regarding walkability, obstacle presence, static exit distance, and dynamic directional vectors.
- **Continuum Flow-Field Pathfinding:** Running breadth-first search (BFS) inward from active exit zones, the engine generates a scalar distance field. Calculating the spatial gradient of this distance field produces a continuous 2D vector field that smoothly guides autonomous agents around static room obstacles toward safety.
- **Continuous Multi-Agent Physics:** Agents move with continuous floating-point $(x, y)$ coordinates. The physics engine updates velocities using delta-time ($\Delta t$) Euler integration, applies velocity smoothing, resolves inter-agent soft repulsion to prevent unnatural stacking, clamps movement against solid obstacles with a tangential slide vector, and models doorway deceleration.
- **Dynamic Dijkstra Bypass Routing:** The topological network connecting rooms, corridors, and stairwells is modeled as an undirected weighted graph. When a hazard is detected at a primary egress node (e.g., North Stairwell A fire), the engine sets the node’s incoming edge weights to infinity, recomputes Dijkstra’s shortest path to the secondary exit (South Stairwell B), and renders an immediate visual `ACTIVE BYPASS ✓` routing indicator on screen.

---

### 4.5 Virtual IoT Multi-Sensor Telemetry Bus

To enable hands-on experimentation without physical hardware costs, ReadySphere features an interactive **Virtual IoT Campus Hub**.

The virtual telemetry bus models 10 distributed sensor nodes deployed across campus buildings (including the Engineering Block, Science Block, Central Dining Hall, and Administrative Courtyard). The virtual bus exposes real-time telemetry sliders for:
- Smoke concentration (MQ-2 simulation: 20–500 PPM)
- Temperature and humidity (DHT22 simulation: 15–85 °C; 10–95% RH)
- Ground shaking and tilt (ADXL345 simulation: 0–300 gal; MPU-6050: 0–10°)
- Water inundation depth (HC-SR04 simulation: 0–200 cm)
- Cyclone wind velocity and barometric pressure (Anemometer: 0–160 km/h; BMP280: 920–1020 hPa)

When telemetry sliders are adjusted beyond safe baseline thresholds, the virtual IoT engine dynamically triggers building-level hazard states (`nominal`, `warning`, `critical`), displays contextual warning banners, and re-evaluates evacuation route safety.

---

### 4.6 Resilient Data Persistence Architecture

To ensure ReadySphere can be demonstrated smoothly during academic reviews while laying a solid foundation for production multi-tenant deployments, the system implements a resilient dual-tier persistence architecture:

1. **Client-Side Guest Demonstration Mode:**
   Unauthenticated visitors and academic evaluators can immediately access all platform features in Guest Mode. Student progress (completed lessons, earned XP, simulation clearance scores) is serialized and persisted in browser `sessionStorage` under the key `readysphere_guest_progress_v1`. This provides 100% functional fidelity across page reloads without requiring third-party cloud authentication or network availability.

2. **Cloud PostgreSQL Backend with Graceful Degradation:**
   For authenticated users, ReadySphere connects to a Supabase PostgreSQL instance. In `src/lib/student-progress-context.tsx`, the platform implements an intelligent error-fallback mechanism. When queries to student progress tables fail with PostgreSQL error code `42703` (undefined column) or mention `"institution_id"`—indicating that multi-institution database migrations have not yet been applied to production—the client automatically catches the exception and retries the query in single-institution compatibility mode. This ensures that the application remains fully functional and never crashes due to schema discrepancies.

---

# CHAPTER 5: OBJECTIVES

### 5.1 Primary Project Objectives

The overarching goal of the ReadySphere project is to design, implement, and verify an accessible, engaging, and technically robust web-based disaster education and evacuation simulation system for academic institutions.

The primary project objectives are:

1. **Develop a Multi-Hazard Educational Platform:** Design and build an interactive web platform covering five essential campus disaster domains (Fire Safety, Earthquake Preparedness, Flood Safety, Cyclone Shelter, and First Aid/Chemical Triage) to replace fragmented, single-hazard training.
2. **Implement an Interactive 2D Evacuation Simulation Engine:** Develop a browser-native 2D continuous flow-field pathfinding engine capable of simulating autonomous crowd movement, obstacle avoidance, doorway bottlenecking, and real-time alternate route recalculation around blocked stairwells at 60 FPS.
3. **Build a Virtual Multi-Sensor IoT Telemetry Hub:** Construct an interactive virtual IoT sensor bus that simulates environmental readings from 10 distributed nodes across campus buildings, enabling students and teachers to observe how environmental parameter shifts trigger emergency alerts.
4. **Engineer Role-Based Stakeholder Workflows:** Implement dedicated operational interfaces for Students (learning modules, simulation drills, gamified achievements), Teachers (assignment dispatch, drill scheduling, class analytics), and Institutional Administrators (campus oversight, multi-building infrastructure).
5. **Ensure High Availability and Zero-Friction Usability:** Implement a robust guest demonstration mode utilizing client-side session storage alongside an intelligent database fallback mechanism, guaranteeing that the platform can be evaluated seamlessly without network authentication dependencies.

---

### 5.2 Secondary Technical and Pedagogical Objectives

In support of the primary objectives, the following specific technical and educational goals were established:

1. **Mathematical Egress Optimization:** Formulate and implement breadth-first search (BFS) potential distance fields across a 50×27 discretized grid to generate normalized 2D vector steering fields for crowd evacuation.
2. **Topological Graph Routing:** Formulate an undirected weighted graph representing campus corridors and exits, executing Dijkstra’s shortest-path algorithm to dynamically compute bypass routes when primary egress nodes are blocked.
3. **Continuous Agent Dynamics:** Implement floating-point $(x, y)$ agent physics with velocity smoothing, wall collision clamping, smooth tangential obstacle sliding, and soft inter-agent collision repulsion.
4. **Pedagogical Assessment & Gamification:** Create an objective debrief scoring algorithm that evaluates evacuation clearance time and hazard avoidance, awarding experience points (XP) and badges to incentivize student mastery.
5. **Architectural Security & Multi-Tenant Design:** Design enterprise-grade PostgreSQL database schemas, Row Level Security (RLS) policies, and role-based access control (RBAC) mechanisms to support secure tenant isolation across multiple academic institutions.
6. **Rigorous Quality Assurance & Verification:** Establish a comprehensive testing pipeline comprising static TypeScript compilation (`npx tsc --noEmit`), Vitest automated unit/integration test suites (18 test files, 186 test cases), and browser-level automation using the Chrome DevTools Protocol.
7. **Responsive Cross-Device Layout:** Ensure that all application views render cleanly without horizontal overflow across desktop displays (1280×800 px) and mobile viewports (375×812 px).

