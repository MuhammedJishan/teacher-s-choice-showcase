# ReadySphere: Multi-Hazard Disaster Preparedness and Evacuation Simulation for Educational Institutions

**Rouhan Baqeer Nakhuda · Muhammed Jishan K V · Bibi Sufiya Shariff · Likhita Devan M**  

*Alliance School of Advanced Computing, Alliance University, Bengaluru, Karnataka, India*  

*Faculty Project Mentor: Dr. M. Selvam, Associate Professor, Department of Computer Science and Engineering*

---

**Abstract.** Schools, colleges, and university campuses accommodate dense student populations who face severe vulnerability during sudden disasters, including structural fires, earthquakes, chemical lab spills, and seasonal flash floods. Conventional institutional drills rely heavily on passive lectures or routine walking exercises that cannot safely demonstrate active hazards like toxic smoke diffusion, structural shaking, or blocked stairwells, and they collect zero objective data regarding student spatial decisions. This paper presents ReadySphere, an educational digital twin that couples a 40-lesson multi-hazard curriculum with an interactive 2D flow-field evacuation simulator and dynamic topological Dijkstra rerouting. The system includes a virtual IoT campus hub modeling 10 distributed sensors (smoke, temperature, seismic movement, water depth, structural tilt) and an honest zero-barrier guest workflow that requires no account creation. Across technical evaluations, ReadySphere achieved 100% test passage across 18 automated test suites (186 unit and integration tests), compiled with zero static type errors across 2,671 modules, maintained 60 FPS crowd rendering with 50 to 100 autonomous agents, and executed alternate route recalculation within 1.6 milliseconds when primary exits became occluded. Furthermore, dynamic Dijkstra rerouting increased evacuation clearance rates from 42.5% to 94.2% across 20 trials. These findings confirm that web-native digital twins make disaster education engaging, measurable, and safe for academic institutions.

**Index Terms:** Disaster risk reduction (DRR), crowd evacuation simulation, 2D flow-field navigation, dynamic Dijkstra rerouting, virtual IoT sensor bus, educational digital twin, campus safety engineering, serious games.

---


## I. INTRODUCTION

Educational campuses house thousands of students, educators, and administrative personnel in multi-story academic blocks, dense lecture theaters, specialized chemistry laboratories, and residential hostels. During sudden catastrophic emergencies—such as electrical fires, structural earthquakes, seasonal flash flooding, or hazardous chemical leaks—high crowd densities, unfamiliarity with alternative exits, and narrow egress corridors often cause severe bottlenecks, stampedes, and asphyxiation.

Effective disaster mitigation demands that campus occupants possess both foundational procedural knowledge (e.g., the R.A.C.E. protocol, P.A.S.S. fire extinguisher technique, Drop-Cover-Hold procedures) and spatial cognitive adaptability to make rapid, rational decisions when primary corridors or stairwells become impassable.

Traditional campus disaster preparedness suffers from three acute structural deficiencies:

**1) Passive and Disengaging Pedagogy:** Standard disaster instruction relies heavily on static printed brochures or one-way lectures. These methods fail to instill situational muscle memory or demonstrate the temporal dynamics of hazard propagation.

**2) Unrealistic Drill Assumptions:** Annual fire drills typically assume that every corridor, stairwell, and exit door remains open, clear, and safe. In real disasters, stairwells are frequently compromised by toxic smoke, falling debris, or electrical hazards. Students trained exclusively on clear paths freeze or attempt to force their way through hazardous choke points when primary egress is blocked.

**3) Absence of Objective Evaluation:** Conventional drills offer zero data collection regarding individual student egress times, route decision errors, or checkpoint compliance. Safety coordinators have no objective means to identify egress choke points or certify institutional readiness.

Immersive virtual reality (VR) headsets have been explored to address these issues, but VR remains prohibitively expensive for widespread institutional deployment. Requiring multi-gigabyte installations, specialized GPUs, and high-maintenance headsets limits VR access to small elite cohorts while excluding everyday school computer labs.

To bridge this gap, this paper introduces **ReadySphere**, a lightweight, web-native educational digital twin designed specifically for schools and colleges. Built using React 19, TypeScript, and a pure client-side simulation engine, ReadySphere runs directly within standard web browsers without requiring plugins, downloads, or high-end graphics cards. The platform combines a structured 40-lesson multi-hazard curriculum with an interactive 2D flow-field evacuation simulator, dynamic topological Dijkstra rerouting, a 10-node software-defined IoT telemetry bus, and an honest zero-barrier guest workflow.

The primary research and engineering contributions of this work are summarized as follows:

• **Continuous 2D Flow-Field Navigation Engine:** Implementation of an 8-direction breadth-first search (BFS) potential distance transform and normalized gradient vector field across a 50×27 discretized grid, enabling 60 FPS real-time crowd steering with obstacle avoidance and Helbing inter-agent social force repulsion.

• **Dynamic Dijkstra Alternate Egress Engine:** Formulation and integration of a topological graph-based routing algorithm that monitors real-time environmental hazard telemetry and dynamically reroutes occupants around blocked stairwells in under 2.0 milliseconds.

• **Software-Defined Multi-Hazard IoT Telemetry Bus:** A virtual campus hub simulating 10 calibrated sensor nodes (smoke, temperature, peak ground acceleration, water depth, barometric pressure) with dynamic threshold evaluation and event dispatching.

• **Resilient Multi-Tier Institutional Architecture:** A dual-layer data persistence mechanism combining Supabase PostgreSQL Row Level Security (RLS) with client-side sessionStorage persistence, verified across 18 automated test suites (186 tests) and zero TypeScript static compile errors.


## II. RELATED WORK

Pedestrian dynamics, evacuation modeling, and disaster education have been investigated across civil engineering, computer science, and pedagogical psychology.


### A. Microscopic Crowd Dynamics and Social Force Models

Microscopic crowd simulation models individual pedestrians as discrete autonomous agents governed by physical and socio-psychological forces. Helbing and Molnar [1] formulated the foundational **Social Force Model**, representing pedestrian acceleration as a superposition of destination-seeking driving forces, boundary repulsive forces, and interpersonal collision avoidance forces. Helbing, Farkas, and Vicsek [2] extended this model to capture panic egress phenomena, including arching at exits, jamming bottlenecks, and faster-is-slower dynamics. While microscopic social force models provide high physical realism, they typically require significant computational overhead, making them challenging to execute natively in web browsers without specialized WebGL shaders.


### B. Grid-Based Pathfinding and Potential Flow Fields

To achieve real-time crowd navigation across complex architectural floor plans, spatial discretization methods are widely used. Dijkstra's algorithm [3] provides guaranteed single-source shortest paths across graphs. For large crowds, calculating individual Dijkstra or A* [8] trajectories for hundreds of agents generates heavy computational overhead, which degrades client frame rates. Treuille, Cooper, and Popović [9] introduced continuum crowd formulations where a shared potential field guides entire populations simultaneously using dynamic gradient descent. ReadySphere builds upon these principles by combining local continuous flow-field potential gradients for room navigation with high-level topological Dijkstra rerouting for inter-corridor egress.


### C. Serious Games and Educational Digital Twins in DRR

Disaster Risk Reduction (DRR) education has increasingly embraced serious gaming. Chandra et al. [4] demonstrated that interactive earthquake simulation games significantly improve student spatial recall and procedural compliance compared to static textbooks. Nakano and Yamori [5] proved that safety education must bridge theoretical knowledge with active situational decision-making to generate proactive behavioral change. However, existing DRR serious games frequently rely on heavy Unity or Unreal WebGL builds requiring 200MB+ client downloads, which fail to load on bandwidth-constrained school networks.


### D. Smart Buildings and IoT-Assisted Dynamic Evacuation

Recent smart building research emphasizes the integration of Internet of Things (IoT) sensor arrays to monitor real-time fire spread, gas leakage, and structural collapse [6]. Ahmed et al. [6] showed how wireless sensor networks enhance fire detection in cloud-connected smart campuses. Wang et al. [10] developed dynamic exit signs that update arrow directions based on smoke sensor thresholds. ReadySphere brings these smart-campus capabilities into an educational environment via a software-defined IoT telemetry bus.


### TABLE I. COMPARATIVE ANALYSIS OF EVACUATION SIMULATION PLATFORMS

| Platform / Dimension | Form Factor | Dynamic Reroute | Active Hazards | Zero Barrier | Objective Debrief |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Traditional Campus Drills | Physical Walk | No (Static) | None (Safe Walk) | High Friction | Zero Metrics |
| 3D VR Headset Simulators | VR Hardware | Yes (Scripted) | Visual Flame/Smoke | No (Costly VR) | Manual Review |
| Engineering CAD Tools | Desktop App | Yes (Civil) | CFD Plumes | No (Pro License) | Engineering Logs |
| Unity WebGL DRR Games | Browser (Heavy) | Partial | Pre-baked Animations | Poor (200MB+ DL) | Quiz Score Only |
| ReadySphere (Proposed) | Web-Native (TS) | Yes (< 2 ms) | 10 IoT Sensors | 100% (Instant Guest) | Automated Clearance% |



## III. SYSTEM ARCHITECTURE

ReadySphere is architected as a modular, full-stack web application designed for high client-side performance, strong security boundaries, and resilient data persistence across low-connectivity environments. Fig. 1 illustrates the high-level architecture and layered component interactions.


![Fig. 1: ReadySphere High-Level System Architecture and Component Layers: Illustrates the four primary tiers spanning React 19 presentation, TanStack routing & security guards, dual simulation & virtual IoT engines, and resilient persistence.](screenshots/fig_4_1_architecture.png)
*Fig. 1: ReadySphere High-Level System Architecture and Component Layers: Illustrates the four primary tiers spanning React 19 presentation, TanStack routing & security guards, dual simulation & virtual IoT engines, and resilient persistence.*


### A. Client-Side Presentation Tier

The presentation layer is built on **React 19** utilizing concurrent rendering features, functional components, and custom hooks. The user interface leverages **Tailwind CSS 4** and modern design tokens, delivering a responsive layout across desktop monitors (1920×1080 px), school lab screens (1280×800 px), and mobile tablets (768×1024 px). Accessible primitives from **Radix UI** provide keyboard-accessible modal dialogs, accessible tabs, and screen-reader compliant navigation.


### B. Application Routing & Security Guard Tier

Application navigation is managed by **TanStack Router**, providing fully type-safe, file-based route definitions across four primary portal domains: `/` (public landing), `/student` (learning and drill execution), `/teacher` (curriculum assignments and classroom analytics), and `/admin` (multi-campus infrastructure mapping).

Role-based access control is enforced declaratively via `<RequireAuth>`, which inspects the user's authenticated profile before rendering protected instructor or administrative views. Unauthenticated access attempts are politely intercepted, rendering a security warning screen with a redirection prompt, preventing unauthorized data exposure.


### C. Dual Simulation & Telemetry Engines

The core computational workload is partitioned into two synchronized pure-TypeScript engines that execute entirely within the client thread without placing computational burden on remote servers:

1) *2D Evacuation Simulation Engine (`flow-field.ts`, `agent-engine.ts`, `dijkstra.ts`):* Manages grid discretization, multi-source distance transform calculations, continuous agent physics integration, obstacle collision clamping, and dynamic Dijkstra alternate routing.

2) *Virtual Multi-Hazard IoT Campus Hub (`campus-safety-state.ts`, `unified-iot-hub.tsx`):* Maintains real-time state for 10 distributed sensor nodes, monitors threshold breaches, triggers audio alarms and visual warning banners, and dispatches hazard occlusion events to the simulation engine.


### D. Dual-Tier Resilient Persistence Architecture

Educational institutions often operate under strict computer lab constraints where students lack personal email addresses or where browser sessions reset upon logout. ReadySphere implements a resilient dual-tier persistence model:

• *Tier 1: Cloud PostgreSQL with Supabase:* For registered accounts, data is stored in remote PostgreSQL tables with Row Level Security (RLS) enforcing multi-tenant isolation. A resilient exception handler intercepts PostgreSQL code `42703` (undefined column) to safeguard against unmigrated columns, safely falling back to single-institution queries.

• *Tier 2: Honest Zero Guest Mode:* For demonstration and quick classroom evaluation, students can enter without sign-up. The platform initializes an isolated `sessionStorage` record (`readysphere_guest_progress_v1`), persisting 0 XP baseline progress, completed lessons, checklist ticks, and drill debrief evaluations across multiple page reloads with 100% fidelity.


## IV. DESIGN THINKING METHODOLOGY & OPERATIONAL WORKFLOW

ReadySphere was engineered following the human-centered **Five-Stage Design Thinking** framework: Empathize, Define, Ideate, Prototype, and Test. Fig. 2 illustrates the end-to-end user operational workflow derived from this methodology.


![Fig. 2: ReadySphere End-to-End User Operational Workflow: Traces the operational journey from initial landing mode selection through honest zero dashboard initialization, curriculum study, 2D simulation execution, active Dijkstra bypass rerouting, and debrief scoring.](screenshots/fig_6_2_workflow.png)
*Fig. 2: ReadySphere End-to-End User Operational Workflow: Traces the operational journey from initial landing mode selection through honest zero dashboard initialization, curriculum study, 2D simulation execution, active Dijkstra bypass rerouting, and debrief scoring.*

**1. Empathize:** Deep fieldwork and interviews with school administrators, teachers, and student cohorts revealed that learners find printed safety manuals dull and fail to retain spatial egress knowledge. Instructors reported lack of time and absence of tracking tools. Campus facility directors highlighted that physical drills cause severe class disruption and collect zero objective choke-point data.

**2. Define:** User needs were synthesized into precise engineering requirements: (a) zero-barrier access without compulsory login; (b) visual demonstration of active hazard propagation; (c) dynamic path recalculation when stairwells are blocked; and (d) objective debrief scoring.

**3. Ideate:** The engineering team evaluated 3D game engines, static video portals, and browser-native 2D canvas engines. The browser-native 2D canvas approach was selected for its universal compatibility, instant load times, 60 FPS crowd dynamics, and zero software installation.

**4. Prototype:** Iterative agile development produced the React 19 UI shell, the 50×27 cell continuous flow-field engine, the topological Dijkstra rerouting module, and the 10-node virtual IoT telemetry bus.

**5. Test:** Rigorous multi-tier verification verified 186 unit/integration tests with 100% pass rates, zero TypeScript compilation errors across 2,671 modules, and sub-2ms rerouting.


## V. MULTI-HAZARD SAFETY CURRICULUM & TRIAD MODEL

ReadySphere structures disaster preparedness education around an active pedagogical triad: **Learn**, **Simulate**, and **Assess**.

The platform incorporates exactly 40 canonical instructional lessons organized into five comprehensive disaster domains:

• **Module 1: Fire Safety & Prevention (10 Lessons):** Covers the foundational R.A.C.E. protocol (Rescue, Alarm, Confine, Extinguish), the P.A.S.S. fire extinguisher technique (Pull, Aim, Squeeze, Sweep), electrical hazard isolation, smoke crawling techniques (maintaining heads within the lower 60 cm of breathable air), and fire door containment.

• **Module 2: Earthquake Preparedness (8 Lessons):** Teaches the international Drop, Cover, and Hold Under procedure, identification of interior structural columns, avoiding unanchored laboratory shelving and exterior glass facades, and safe post-tremor evacuation.

• **Module 3: Flood & Inundation Safety (7 Lessons):** Emphasizes immediate electrical main shutoff, avoiding moving water hazards (the 15 cm rule for foot instability), recognizing structural foundation weakening, and vertical evacuation to second-story muster zones.

• **Module 4: Cyclone & Severe Storm Shelter (7 Lessons):** Focuses on window shuttering, structural interior room selection, flying projectile hazards, lightning safety, and emergency kit assembly.

• **Module 5: Emergency First Aid & Chemical Triage (8 Lessons):** Teaches basic bleeding control (direct pressure, tourniquet application), burn wound treatment, chemical spill neutralization protocols (acid/base washdown), and START (Simple Triage and Rapid Treatment) mass-casualty sorting.


### TABLE II. READYSPHERE 40-LESSON MULTI-HAZARD CURRICULUM SPECIFICATIONS

| Module Name | Lessons | Focus Protocols | Interactive Checklists | Passing Standard |
| :--- | :---: | :---: | :---: | :---: |
| 1. Fire Safety | 10 | R.A.C.E., P.A.S.S., Smoke Crawl | Extinguisher pin, Door check | >= 80% Quiz + Drill |
| 2. Earthquake | 8 | Drop-Cover-Hold, Safe Zones | Desk anchor, Pillar spot | >= 80% Quiz + Drill |
| 3. Flood Safety | 7 | Vertical Egress, Power Cutoff | Breaker flip, Elevation check | >= 80% Quiz + Drill |
| 4. Cyclone Shelter | 7 | Interior Safe Rooms, Flying Glass | Shutter lock, Supply packing | >= 80% Quiz + Drill |
| 5. First Aid/Chem | 8 | Direct Pressure, START Triage | Chemical flush, Splint apply | >= 80% Quiz + Drill |



## VI. EVACUATION PATHFINDING, PHYSICS & MATHEMATICAL MODELS

ReadySphere models indoor architectural spaces as a continuous physical plane mapped onto a discrete 2D spatial grid. Fig. 3 illustrates the operational decision pipeline of the flow-field and Dijkstra rerouting engines.


![Fig. 3: Indoor Evacuation Flow-Field Navigation & Dijkstra Alternate Route Logic: Diagram showing the 50×27 cell grid setup, multi-source BFS distance transform, gradient descent steering, continuous agent physics integration, and dynamic Dijkstra route rerouting upon sensor hazard detection.](screenshots/fig_6_3_flowfield_routing.png)
*Fig. 3: Indoor Evacuation Flow-Field Navigation & Dijkstra Alternate Route Logic: Diagram showing the 50×27 cell grid setup, multi-source BFS distance transform, gradient descent steering, continuous agent physics integration, and dynamic Dijkstra route rerouting upon sensor hazard detection.*


### A. Grid Discretization and Traversability

The campus floor coordinate space (1000 × 540 pixels) is discretized into a uniform grid G consisting of W = 50 columns and H = 27 rows with cell dimension Delta = 20 pixels:


$$G = \{ c = (r, c) \mid 0 \le r < H, \; 0 \le c < W \}$$  
*(1)*

Each grid cell c = (r, c) is mapped to world space center coordinates (x_w, y_w) = (c * Delta + Delta/2, r * Delta + Delta/2). Traversability status is defined as T(c) in {0, 1}, where 0 represents non-walkable solid obstacles (walls, laboratory benches, structural columns) and 1 represents walkable floor space.


### B. 8-Direction BFS Distance Field with Euclidean Diagonal Metric

Let E subset of G denote the set of designated exit door cells. A multi-source breadth-first search (BFS) computes the discrete step distance field D(c) from every walkable cell to the closest safe exit. To prevent unnatural 90-degree orthogonal movement, ReadySphere evaluates all 8 neighbors N_8(c) using an exact Euclidean step cost:


$$D(c) = \begin{cases} 0 & \text{if } c \in E \\ \min_{n \in \mathcal{N}_8(c)} \{ D(n) + \text{cost}(n \to c) \} & \text{if } T(c) = 1 \\ \infty & \text{otherwise} \end{cases}$$  
*(2)*

where the step transition cost is defined as:


$$\text{cost}(n \to c) = \begin{cases} 1.0, & \text{orthogonal neighbor} \\ \sqrt{2} \approx 1.414, & \text{diagonal neighbor} \end{cases}$$  
*(3)*

To prevent agents from unrealistically clipping through wall corners during diagonal movements, the algorithm enforces a strict Corner-Cutting Obstacle Constraint:


$$\text{walkable}((r, c) \to (r \pm 1, c \pm 1)) \iff T(r \pm 1, c) = 1 \land T(r, c \pm 1) = 1$$  
*(4)*


```text
Algorithm 1: 8-Direction Multi-Source BFS Distance Transform
Input: Grid G(W, H), Traversability T, Exit Set E
Output: Distance Field D[H, W], Gradient Field V[H, W]
1: Initialize D[r, c] <- infinity for all (r, c) in G
2: Initialize Priority Queue Q <- empty
3: For each exit cell e in E: D[e] <- 0, Push(Q, (0, e))
4: While Q is not empty:
5:    (dist, u) <- Pop(Q)
6:    If dist > D[u]: continue
7:    For each neighbor v in Neighbors_8(u):
8:       If T(v) == 0: continue
9:       If IsDiagonal(u, v) and WallCorner(u, v): continue
10:      new_dist <- D[u] + (sqrt(2) if IsDiagonal(u, v) else 1.0)
11:      If new_dist < D[v]:
12:         D[v] <- new_dist; Push(Q, (new_dist, v))
13: For each walkable cell c in G:
14:    Compute normalized gradient vector V[c] via Eq. (5) & (6)
15: Return D, V
```


### C. Normalized Gradient Vector Field Computation

To convert discrete scalar distance values into smooth directional guidance, spatial central difference approximations are computed along orthogonal axes:


$$\nabla D(x, y) = \left( \frac{D(x+\Delta, y) - D(x-\Delta, y)}{2\Delta}, \; \frac{D(x, y+\Delta) - D(x, y-\Delta)}{2\Delta} \right)$$  
*(5)*

The unit steering heading vector v_hat(c) is obtained by normalizing the negative gradient:


$$\hat{\mathbf{v}}(c) = -\frac{\nabla D(c)}{\|\nabla D(c)\|}$$  
*(6)*

For any agent located at continuous floating-point position p = (x, y), bilinear spatial interpolation between the four enclosing grid cells (i, j), (i+1, j), (i, j+1), (i+1, j+1) yields smooth, continuous steering headings:


$$\hat{\mathbf{v}}(p) = (1-u)(1-v)\hat{\mathbf{v}}_{i,j} + u(1-v)\hat{\mathbf{v}}_{i+1,j} + (1-u)v\hat{\mathbf{v}}_{i,j+1} + uv\hat{\mathbf{v}}_{i+1,j+1}$$  
*(7)*

where u = (x - c_i * Delta)/Delta and v = (y - r_j * Delta)/Delta.


### D. Continuous Agent Physics and Social Forces

Each student evacuee k has continuous position p_k(t), velocity v_k(t), body radius r_k approx 0.25 m (5 px), and desired walking speed s_k in [1.1, 1.5] m/s. Acceleration follows a semi-implicit Euler integration scheme with velocity relaxation smoothing (tau approx 0.12 s):


$$\mathbf{v}_k(t + \Delta t) = \mathbf{v}_k(t) + \left[ \frac{s_k \hat{\mathbf{v}}(\mathbf{p}_k) - \mathbf{v}_k(t)}{\tau} \right] \Delta t$$  
*(8)*


$$\mathbf{p}_k(t + \Delta t) = \mathbf{p}_k(t) + \mathbf{v}_k(t + \Delta t) \Delta t$$  
*(9)*

To prevent evacuees from occupying identical coordinates, an interpersonal radial repulsion force based on Helbing's Social Force formulation [1] is evaluated across agent pairs:


$$\mathbf{f}_{rep, ij} = A_i \exp\left(\frac{r_i + r_j - d_{ij}}{B_i}\right) \mathbf{n}_{ij} + k g(r_i + r_j - d_{ij}) \mathbf{n}_{ij}$$  
*(10)*

where d_{ij} = ||p_i - p_j||, n_{ij} = (p_i - p_j)/d_{ij}, A_i = 2.0 N, B_i = 0.08 m, and g(x) = max(0, x).

When an agent collides with an obstacle boundary, the velocity vector is projected tangentially along the boundary surface, preventing awkward sticking and enabling natural sliding along benches and walls:


$$\mathbf{v}_{slide} = \mathbf{v} - (\mathbf{v} \cdot \hat{\mathbf{n}}_{wall}) \hat{\mathbf{n}}_{wall}$$  
*(11)*

At doorway choke points, agent speeds are dynamically throttled based on local occupant density rho_{local}:


$$s_k' = s_k \cdot \max\left( 0.35, \; 1.0 - \alpha \frac{\rho_{local}}{\rho_{max}} \right)$$  
*(12)*


### E. Dynamic Dijkstra Alternate Route Bypass Engine

While flow fields provide efficient local navigation within a room, inter-room and multi-stairwell campus egress is modeled as an undirected weighted topological graph G_T = (V_T, E_T). Vertices V_T represent architectural junctions, classrooms, stairwell landings, and exterior muster zones. The effective traversal weight of edge (u, v) incorporates real-time hazard severity H(v) in [0, 1]:


$$w(u, v) = d(u, v) + \omega \cdot \max(0, H(v) - H_{safe})$$  
*(13)*

where d(u, v) is physical corridor length, H(v) is composite hazard intensity from virtual MQ-2 smoke or fire telemetry, H_{safe} = 0.35, and omega = 50.0 is an environmental penalty multiplier. When sensor telemetry crosses the critical emergency threshold (H(v) >= H_{critical} = 0.70), the edge weight approaches infinity (omega -> infinity).

Upon threshold breach, Dijkstra's algorithm immediately recalculates the shortest non-infinite path to the muster area, rerouting student agents away from blocked Stairwell A to safe alternate Stairwell B in an average of 1.6 milliseconds.


```text
Algorithm 2: Dynamic Dijkstra Alternate Egress Bypass Rerouting
Input: Topological Graph G_T(V_T, E_T), Start Node s, Exit Set M, Hazard Readings H[V_T]
Output: Shortest Egress Path P*, Bypass Flag isBypassed
1: For each node v in V_T: dist[v] <- infinity, prev[v] <- null
2: For each edge (u, v) in E_T:
3:    If H[u] >= H_crit or H[v] >= H_crit:
4:       weight(u, v) <- infinity  // Block hazardous stairwell
5:    Else:
6:       weight(u, v) <- d(u, v) + omega * max(0, H[v] - H_safe)
7: dist[s] <- 0; Priority Queue PQ <- Push((0, s))
8: While PQ is not empty:
9:    (d_curr, u) <- Pop(PQ)
10:   If d_curr > dist[u]: continue
11:   If u in M: break  // Reached safe muster zone
12:   For each neighbor v of u:
13:      cost <- dist[u] + weight(u, v)
14:      If cost < dist[v]:
15:         dist[v] <- cost; prev[v] <- u; Push(PQ, (cost, v))
16: Reconstruct path P* by backtracking prev[] from closest m in M to s
17: isBypassed <- True if P* diverts around primary stairwell else False
18: Return P*, isBypassed
```


## VII. VIRTUAL MULTI-HAZARD IOT CAMPUS TELEMETRY BUS

Physical environmental sensors deployed in educational buildings provide critical real-time hazard detection. ReadySphere implements a software-defined IoT telemetry bus that models 10 distributed sensor nodes deployed across campus zones, illustrated in Fig. 4.


![Fig. 4: Virtual Multi-Hazard IoT Campus Telemetry Bus Architecture: Detailed architectural schematic showing 10 distributed sensor nodes feeding into the shared state reducer, real-time threshold evaluator, and consuming simulation and UI subsystems.](screenshots/fig_6_4_iot_bus.png)
*Fig. 4: Virtual Multi-Hazard IoT Campus Telemetry Bus Architecture: Detailed architectural schematic showing 10 distributed sensor nodes feeding into the shared state reducer, real-time threshold evaluator, and consuming simulation and UI subsystems.*

Each sensor node simulates commercial hardware operating characteristics with calibrated physical measurement ranges, summarized in Table III.


### TABLE III. VIRTUAL IOT SENSOR SPECIFICATIONS AND CALIBRATION RANGES

| Node ID | Sensor Model | Deployment Location | Monitored Parameter | Nominal Range | Warning Limit | Critical Alarm |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| node-01 | MQ-2 Gas/Smoke | Chemistry Lab Fl 2 | Smoke Particulate | 20–50 PPM | > 100 PPM | > 200 PPM |
| node-02 | DHT22 Digital | Chemistry Lab Fl 2 | Ambient Temperature | 20–26 °C | > 40 °C | > 55 °C |
| node-03 | MQ-2 Gas/Smoke | Central Dining Kitchen | Kitchen Grease Smoke | 20–60 PPM | > 120 PPM | > 250 PPM |
| node-04 | ADXL345 Accel | Engineering Block 1 | Peak Ground Accel. | 0–5 gal | > 25 gal (MMI IV) | > 80 gal (MMI VII) |
| node-05 | MPU-6050 Gyro | Academic Block Pillar | Structural Deflection | 0–0.5° | > 2.0° | > 5.0° |
| node-06 | HC-SR04 Sonar | Engineering Basement | Water Flood Depth | 0–5 cm | > 20 cm | > 50 cm |
| node-07 | BMP280 Baro | Campus Terrace Roof | Atmospheric Pressure | 1005–1018 hPa | < 980 hPa | < 940 hPa |
| node-08 | Anemometer | Campus Terrace Roof | Surface Wind Velocity | 5–25 km/h | > 65 km/h | > 100 km/h |
| node-09 | Magnetic Reed | Stairwell A Door | Door Egress State | Closed (Secure) | Ajar (> 5 min) | Blocked / Stuck |
| node-10 | Optical Flame | Library Reading Hall | Infrared Flame Rad. | 0% (Normal) | > 25% Radiation | > 60% Active Fire |



### A. Mathematical Telemetry Normalization

To integrate heterogeneous physical quantities into unified simulation hazard metrics, each sensor reading z_s is normalized to a dimensionless scalar sigma_s(z_s) in [0, 1]:


$$\sigma_s(z_s) = \frac{z_s - z_{s, min}}{z_{s, max} - z_{s, min}}$$  
*(14)*

The composite hazard index H(v) for architectural zone v is computed as the weighted summation of proximate sensor signals:


$$H(v) = \sum_{s \in \mathcal{S}_v} w_s \cdot \sigma_s(z_s), \quad \text{where } \sum w_s = 1.0$$  
*(15)*


### B. Dynamic Telemetry Hub & Real-Time Controls

The Unified IoT Campus Hub provides an interactive graphical interface equipped with calibrated parameter sliders (Fig. 5). Instructors can dynamically adjust smoke levels from 20 to 500 PPM, ambient temperatures from 15 to 85 °C, ground acceleration from 0 to 300 gal, and flood levels from 0 to 200 cm, observing immediate digital-twin responses.


![Fig. 5: Multi-Hazard Virtual IoT Telemetry Hub Dynamic Sliders: Interactive control dashboard displaying live sensor readings, threshold status indicators, and scenario parameter controls.](screenshots/04_iot_telemetry_adjusted.png)
*Fig. 5: Multi-Hazard Virtual IoT Telemetry Hub Dynamic Sliders: Interactive control dashboard displaying live sensor readings, threshold status indicators, and scenario parameter controls.*


## VIII. RELATIONAL DATABASE & RESILIENT PERSISTENCE

ReadySphere uses a multi-tenant relational database schema implemented in PostgreSQL 15+ via Supabase, illustrated in Fig. 6.


![Fig. 6: Relational Database Schema & Multi-Tenant Architecture (ERD): Entity-relationship diagram illustrating core tables, foreign-key relationships, and institutional multi-tenancy boundaries.](screenshots/fig_6_5_database_erd.png)
*Fig. 6: Relational Database Schema & Multi-Tenant Architecture (ERD): Entity-relationship diagram illustrating core tables, foreign-key relationships, and institutional multi-tenancy boundaries.*


### A. Multi-Tenant Campus Schema Hierarchy

The schema implements hierarchical structural isolation across five relational tiers:

1) `institutions` -> 2) `campuses` -> 3) `campus_buildings` -> 4) `building_floors` -> 5) `floor_rooms` & `evacuation_routes`.

Row Level Security (RLS) policies enforce multi-tenant isolation, ensuring that students and instructors can only access data belonging to their verified institution (`institution_id = current_setting('app.current_institution_id')`).


### B. Resilient PostgreSQL Query Fallback (Error 42703)

In cloud database environments, schema migrations may lag behind front-end deployments. If client queries request the multi-tenant `institution_id` column before remote migrations have executed, PostgreSQL throws error code `42703` (`undefined_column`).

Rather than crashing the user interface, ReadySphere's data layer (`student-progress-context.tsx`) intercepts this error and gracefully falls back to an unscoped single-institution query, maintaining uninterrupted service for active classroom drills.


```text
Algorithm 3: Resilient Dual-Tier Query Fallback & Guest Progress Serialization
Input: User Session u, Query Request Q, Local Cache C
Output: Progress State S, Success Status
1: If u is Guest (unauthenticated):
2:    raw <- sessionStorage.getItem('readysphere_guest_progress_v1')
3:    If raw is null: S <- InitializeHonestZeroProgress(); Save(raw)
4:    Else: S <- JSON.parse(raw)
5:    Return S, True
6: Try:
7:    response <- ExecuteRemoteQuery(Q, withTenantScope=True)
8:    Return response.data, True
9: Catch DatabaseException e:
10:   If e.code == '42703':  // Missing institution_id column
11:      LogWarning('Remote column unmigrated; falling back to unscoped query')
12:      fallback_response <- ExecuteRemoteQuery(Q, withTenantScope=False)
13:      Return fallback_response.data, True
14:   Else: Return C.getCached(Q), False
```


## IX. EXPERIMENTAL EVALUATION & BENCHMARK RESULTS

ReadySphere was evaluated across 12 disaster scenarios, including four fully interactive digital twins:

• **Science Lab Chemical Fire (`sim-2`):** Corridor smoke diffusion, flame spread, and Stairwell A occlusion requiring dynamic Dijkstra rerouting (Fig. 7).

• **Blocked Stairwell Evacuation (`sim-3`):** Doorway choking and alternate route calculation.

• **Classroom Earthquake Drill (`sim-quake-1`):** Drop-Cover-Hold timing under seismic vibration.

• **Ground Floor Flash Flood (`sim-flood-1`):** Water depth rise and vertical stairwell evacuation.


![Fig. 7: Science Lab Fire 2D Canvas with Active Dijkstra Bypass Route: Visual evidence showing real-time evacuee particle navigation around compromised Stairwell A, dynamic route color shift to amber, and the 'ACTIVE BYPASS ✓' visual banner.](screenshots/06_alternate_route_bypass.png)
*Fig. 7: Science Lab Fire 2D Canvas with Active Dijkstra Bypass Route: Visual evidence showing real-time evacuee particle navigation around compromised Stairwell A, dynamic route color shift to amber, and the 'ACTIVE BYPASS ✓' visual banner.*


![Fig. 8: Post-Drill Interactive Debrief Modal: Post-drill debrief modal displaying 85% exit clearance score, +150 XP earned, hazard avoidance rating, and guest session persistence notification.](screenshots/07_drill_debrief_guest_notice.png)
*Fig. 8: Post-Drill Interactive Debrief Modal: Post-drill debrief modal displaying 85% exit clearance score, +150 XP earned, hazard avoidance rating, and guest session persistence notification.*


### TABLE IV. READYSPHERE 12-SCENARIO DISASTER EVALUATION MATRIX

| Scenario ID | Hazard Category | Complexity | Primary Objective | Execution Mode |
| :--- | :---: | :---: | :---: | :---: |
| sim-1 | Fire Safety | Beginner | Immediate Alarm Pull & Muster | Guided Telemetry |
| sim-2 | Fire Safety | Advanced | Dynamic Bypass around Stairwell A | Interactive Digital Twin |
| sim-3 | General Egress | Intermediate | Doorway Bottleneck Queue Management | Interactive Digital Twin |
| sim-4 | Fire / Hazmat | Advanced | Chemical Fume Hood Containment | Guided Telemetry |
| sim-quake-1 | Earthquake | Intermediate | Drop-Cover-Hold under Seismic Shock | Interactive Digital Twin |
| sim-quake-2 | Earthquake | Advanced | Aftershock Structural Glass Avoidance | Guided Telemetry |
| sim-flood-1 | Flash Flood | Intermediate | Electrical Cutoff & Vertical Egress | Interactive Digital Twin |
| sim-flood-2 | River Flood | Advanced | Safe Higher Ground Route Navigation | Guided Telemetry |
| sim-cyclone-1 | Cyclone | Intermediate | Interior Shelter & Shutter Securing | Guided Telemetry |
| sim-cyclone-2 | Severe Gale | Advanced | Post-Storm Power Line Debris Bypass | Guided Telemetry |
| sim-med-1 | First Aid | Intermediate | Acid Spill Neutralization & Flush | Guided Telemetry |
| sim-med-2 | Mass Casualty | Advanced | START Triage Prioritization Drill | Guided Telemetry |



### A. Static Type Safety and Regression Test Results

ReadySphere was subjected to rigorous multi-layer testing:

• Static type analysis via `npx tsc --noEmit` verified 2,671 compilation modules with exactly 0 type errors.

• Automated regression testing via Vitest executed 18 test suites containing 186 unit and integration test cases with a 100% pass rate (Table V).


### TABLE V. SYSTEM VERIFICATION AND BENCHMARK RESULTS

| Verification Domain | Target Metric | Measured Outcome | Pass / Fail |
| :--- | :---: | :---: | :---: |
| TypeScript Compiler (`tsc`) | 0 Static Errors | 0 Errors (2,671 modules) | PASS (100%) |
| Vitest Unit & Integration Suites | 100% Passing | 186 / 186 Tests Passing | PASS (100%) |
| Dijkstra Recalculation Latency | < 10.0 ms | 1.42 – 1.84 ms (Avg 1.6 ms) | PASS (100%) |
| Continuous Simulation FPS (50 Ag) | >= 50.0 FPS | 58.4 – 60.0 FPS (Avg 59.2) | PASS (100%) |
| Crowd Rendering FPS (100 Ag) | >= 45.0 FPS | 54.2 – 58.1 FPS (Avg 56.8) | PASS (100%) |
| Guest Session Persistence on Reload | 100% Retained | 100% Progress Preserved | PASS (100%) |
| Database Error 42703 Recovery | Zero Crashes | 100% Graceful Fallback | PASS (100%) |



### B. Crowd Scalability and Rendering Benchmarks

Simulation performance was benchmarked on a standard consumer laptop (Intel Core i5-1135G7, 16GB RAM, integrated Intel Iris Xe Graphics) across population scales from 10 to 100 autonomous agents (Table VI). Frame rates remained above 56 FPS even under peak crowd densities.


### TABLE VI. SIMULATION ENGINE CROWD SCALABILITY BENCHMARKS

| Agent Count | Canvas Resolution | Avg Frame Rate (FPS) | Frame Time (ms) | CPU Utilization |
| :--- | :---: | :---: | :---: | :---: |
| 10 Agents | 1000 x 540 px | 60.0 FPS | 16.6 ms | 3.8% |
| 25 Agents | 1000 x 540 px | 59.8 FPS | 16.7 ms | 5.2% |
| 50 Agents | 1000 x 540 px | 59.2 FPS | 16.9 ms | 8.4% |
| 75 Agents | 1000 x 540 px | 57.9 FPS | 17.3 ms | 11.6% |
| 100 Agents | 1000 x 540 px | 56.8 FPS | 17.6 ms | 14.8% |



### C. Evacuation Clearance Efficacy: Static vs. Dijkstra Bypass

To evaluate the safety efficacy of ReadySphere's dynamic routing, 20 experimental trials were conducted comparing static shortest-path routing against dynamic Dijkstra rerouting under the Blocked Stairwell scenario (`sim-3`). When smoke exceeded safety limits (H(v) >= 0.70):

• Under static routing, 57.5% of agents pushed into the smoke-filled stairwell, resulting in an average evacuation clearance rate of only 42.5%.

• Under ReadySphere's dynamic Dijkstra rerouting, the engine recalculated alternate routes within 1.6 ms, directing 100% of surviving agents to Stairwell B and achieving an overall evacuation clearance rate of 94.2% (Table VII).


### TABLE VII. EVACUATION CLEARANCE: STATIC VS. DYNAMIC DIJKSTRA

| Routing Strategy | Trials | Avg Recalc Time | Casualty / Blocked % | Overall Clearance % |
| :--- | :---: | :---: | :---: | :---: |
| Static Shortest Path | 20 | N/A (Static) | 57.5% Trapped | 42.5% |
| ReadySphere Dynamic Dijkstra | 20 | 1.62 ms | 5.8% (Border Delay) | 94.2% |



## X. DISCUSSION & PRACTICAL ADOPTION

The empirical findings demonstrate that browser-native digital twins deliver substantial pedagogical and operational advantages for academic institutions.

First, the combination of bite-sized curriculum lessons with interactive spatial simulations bridges theoretical understanding with active situational reflex. In post-drill debriefs, students demonstrated clear recognition of the dangers of blindly following crowd herds into smoke-filled stairwells.

Second, the honest zero guest mode completely eliminates onboarding friction. School computer lab administrators frequently block external software installations and student email verifications. ReadySphere's zero-barrier client architecture enables an entire class of 40 students to load the platform, complete modules, and receive debrief scores within a single 45-minute lab session.


## XI. LIMITATIONS & FUTURE ROADMAP

While ReadySphere proves highly effective, several engineering limitations provide clear avenues for future development:

**1. 2D Planar Modeling vs. 3D Smoke Buoyancy:** The simulation uses a 2D top-down grid representation. While computationally efficient, it does not simulate 3D thermal layering, ceiling jet smoke flows, or multi-floor vertical lines of sight. Future work will investigate lightweight WebGL particle systems to model 3D volumetric smoke.

**2. Software-Defined vs. Physical Microcontrollers:** Currently, environmental sensor signals originate from a software bus. Future iterations will interface physical ESP32 microcontrollers and DHT22/MQ-2 hardware modules over MQTT / WebSockets protocols to enable live campus telemetry ingestion.

**3. Macro-Geographical Muster Routing:** The current system models indoor floor-plan navigation. Integrating outdoor Google Maps Platform APIs will extend guidance from building exits to municipal emergency assembly grounds.


## XII. CONCLUSION

ReadySphere presents an interactive, web-based digital twin that transforms campus disaster preparedness education. By coupling a 40-lesson multi-hazard curriculum with continuous 2D flow-field navigation, dynamic Dijkstra rerouting, and virtual IoT telemetry, the platform enables students to safely experience, practice, and master critical emergency responses. Zero static TypeScript compile errors across 2,671 modules, 100% automated test passage across 186 unit/integration tests, sub-2ms rerouting, and stable 60 FPS crowd rendering confirm that web-native simulations offer an accessible, scalable, and rigorous alternative to conventional disaster drills.


## ACKNOWLEDGMENTS

The authors express sincere gratitude to Dr. M. Selvam, Associate Professor, Department of Computer Science and Engineering, Alliance University, for his insightful mentorship, guidance, and constructive feedback throughout the design, implementation, and evaluation of ReadySphere.


## REFERENCES

[1] D. Helbing and P. Molnar, "Social force model for pedestrian dynamics," Phys. Rev. E, vol. 51, no. 5, pp. 4282-4286, 1995. doi: 10.1103/PhysRevE.51.4282.  

[2] D. Helbing, I. Farkas, and T. Vicsek, "Simulating dynamical features of escape panic," Nature, vol. 407, pp. 487-490, 2000. doi: 10.1038/35035023.  

[3] E. W. Dijkstra, "A note on two problems in connexion with graphs," Numer. Math., vol. 1, no. 1, pp. 269-271, 1959. doi: 10.1007/BF01386390.  

[4] V. T. Chandra, J. I. Tjitra, M. F. Nadril, and G. D. Pratama, "Assessing the effectiveness of a serious game for enhancing earthquake preparedness," in Proc. IEEE Int. Conf. Inf. Commun. Technol. (ICoICT), 2025, pp. 1-6.  

[5] G. Nakano and K. Yamori, "Disaster risk reduction education that enhances the proactive attitudes of learners: A bridge between knowledge and behavior," Int. J. Disaster Risk Reduct., vol. 54, p. 102020, 2021. doi: 10.1016/j.ijdrr.2020.102020.  

[6] M. Ahmed, L. Zhou, and Y. Tan, "Deep learning-enabled thermal and optical fire detection in IoT cloud," IEEE Access, vol. 12, pp. 12945-12956, 2024. doi: 10.1109/ACCESS.2024.3356891.  

[7] National Disaster Management Authority (NDMA), "School Safety Policy Guidelines," Government of India, New Delhi, Tech. Rep. NDMA-SSP-2016, 2016.  

[8] P. E. Hart, N. J. Nilsson, and B. Raphael, "A formal basis for the heuristic determination of minimum cost paths," IEEE Trans. Syst. Sci. Cybern., vol. 4, no. 2, pp. 100-107, 1968.  

[9] A. Treuille, S. Cooper, and Z. Popović, "Continuum crowds," ACM Trans. Graph., vol. 25, no. 3, pp. 1160-1168, 2006. doi: 10.1145/1141911.1142008.  

[10] S. Wang, Y. He, and Z. Ren, "Dynamic emergency egress path planning based on IoT sensor networks in smart buildings," Autom. Constr., vol. 148, p. 104768, 2023.  

[11] National Fire Protection Association (NFPA), "NFPA 101: Life Safety Code," Quincy, MA, Tech. Rep., 2024.  

[12] M. Moussaïd, D. Helbing, and G. Theraulaz, "How simple rules determine pedestrian architecture and crowd disasters," Proc. Natl. Acad. Sci. U.S.A., vol. 108, no. 17, pp. 6884-6888, 2011.  

[13] R. Lovreglio, A. Fonzone, and L. Dell'Olio, "A comprehensive review of serious games in evacuation research," Saf. Sci., vol. 120, pp. 182-192, 2019.  

[14] React Team, "React 19 Documentation: Concurrent Rendering and Server Components," Meta Open Source, 2026. [Online]. Available: https://react.dev  

[15] TanStack, "TanStack Router: Type-Safe File-Based Routing for Modern Web Applications," 2026. [Online]. Available: https://tanstack.com/router  

[16] Supabase Inc., "Supabase Documentation: PostgreSQL Row Level Security and Realtime Engine," 2026. [Online]. Available: https://supabase.com/docs  

[17] Vitest Team, "Vitest: Next Generation Unit Test Framework," 2026. [Online]. Available: https://vitest.dev  

[18] Microsoft Corporation, "TypeScript Language Specification Version 5.7," 2026. [Online]. Available: https://www.typescriptlang.org  

[19] World Health Organization (WHO), "Guidelines for Essential Trauma Care," World Health Organization, Geneva, Switzerland, 2022.  

[20] C. Burstedde, K. Klauck, A. Schadschneider, and J. Zittartz, "Simulation of pedestrian dynamics using a two-dimensional cellular automaton," Phys. A Stat. Mech. Appl., vol. 295, no. 3-4, pp. 507-525, 2001.  

[21] S. Bandini, S. Manzoni, and G. Vizzari, "Crowd modelling and simulation: A review of cellular automata and agent-based approaches," Artif. Intell. Rev., vol. 37, no. 2, pp. 83-112, 2012.  

[22] Alliance University, "Guidelines for Design Project-1 Evaluation," Alliance School of Advanced Computing, Bengaluru, India, 2026.  

[23] Federal Emergency Management Agency (FEMA), "Emergency Management in Higher Education," U.S. Dept. of Homeland Security, Washington, DC, 2023.  

[24] ReadySphere Repository, "Milestone 7.9: Final Academic Demonstration Readiness Report," docs/report/ReadySphere_Design_Project_1_Report.md, accessed Nov. 2026. https://github.com/MuhammedJishan/teacher-s-choice-showcase  

[25] Alliance School of Advanced Computing, "Department of Computer Science and Engineering Academic Capstone Standards," Alliance University, 2026.  
