# CHAPTER 3: IDENTIFICATION OF THE PROBLEM / SCOPE OF THE PROJECT

### 3.1 Identification of the Core Problem

Disaster risk reduction in educational institutions is currently hindered by four foundational problems that compromise student safety and institutional preparedness:

1. **Failure of Theoretical Rote Learning to Build Spatial Muscle Memory:**
   Standard disaster preparedness instruction in schools and colleges relies heavily on static, passive instructional media, including printed safety handbooks, classroom posters, and occasional verbal lectures. While students may succeed in reciting procedural steps on written examinations (e.g., memorizing fire extinguisher classifications or reciting the "Drop, Cover, and Hold" protocol), this theoretical knowledge does not translate into rapid, instinctive spatial actions during high-stress emergencies. Under real crisis conditions, sensory overload, darkness, and panic frequently cause students to freeze or make fatal navigational errors.

2. **The Sterile, Unrealistic Nature of Physical Evacuation Drills:**
   Mandatory physical fire drills in educational institutions are universally orchestrated under sterile, controlled conditions. Corridors are clear of obstructions, all primary doors and fire escapes are unlocked, weather conditions are benign, and alarms are announced in advance. These drills teach occupants only a single, static egress path. In an actual catastrophe—such as an electrical fire generating thick smoke in a stairwell, an earthquake causing structural debris to block the main exit, or a flash flood inundating ground-level pathways—the predetermined primary route is often the most dangerous path. Physical drills cannot safely simulate blocked routes, dynamic smoke spread, or structural hazards without putting participants at physical risk.

3. **Curricular Fragmentation and the Single-Hazard Fallacy:**
   The vast majority of school emergency drills focus exclusively on structural fires. Non-fire hazards—such as seismic events, urban flash floods, severe tropical cyclones, chemical spills in science laboratories, and mass-casualty first aid emergencies—are either treated as minor theoretical footnotes or ignored entirely. In reality, modern educational campuses are vulnerable to a wide array of natural and technological hazards. When a non-fire emergency strikes, students and teachers frequently attempt to apply fire evacuation rules inappropriately (e.g., rushing outside into falling glass and powerlines during an earthquake, or attempting to evacuate through ground-level courtyards during electrical flood surges).

4. **Absence of Objective, Quantitative Assessment and Audit Trails:**
   Traditional physical drills treat the student body as a homogeneous crowd. Once the building is evacuated and everyone gathers at the assembly ground, the drill is declared complete. Institutional safety committees receive zero quantitative data regarding:
   - Which students took hazardous routes or ignored blocked exit indicators?
   - How many occupants hesitated at critical spatial decision checkpoints?
   - Whether students understand how environmental sensor metrics (e.g., toxic smoke PPM or flood water depth) should dictate evacuation behavior?
   Without objective learning analytics and audit logs, campus administrators cannot measure institutional preparedness or identify safety blind spots across different academic departments.

---

### 3.2 Scope of the ReadySphere Platform

ReadySphere was conceptualized, designed, and developed to address these specific systemic problems through an interactive, browser-native digital platform.

The functional scope of the ReadySphere platform encompasses:

1. **A Canonical Multi-Hazard Curriculum:**
   ReadySphere delivers a structured, progressive curriculum consisting of 40 lessons organized across five canonical disaster domains:
   - *Fire Safety & Prevention* (12 lessons)
   - *Earthquake Preparedness* (7 lessons)
   - *Flood & Inundation Safety* (7 lessons)
   - *Cyclone & High-Wind Shelter* (7 lessons)
   - *Emergency First Aid & Chemical Triage* (7 lessons)
   Each lesson provides structured, illustrated theoretical instruction, real-world case studies, and practical procedural checklists.

2. **Interactive 2D Digital Twin Evacuation Simulator:**
   ReadySphere incorporates a 2D continuous flow-field evacuation simulation engine that models campus floor plans (such as the Science Laboratory, Academic Corridors, and Central Dining Hall). The engine simulates:
   - Discretized grid spatial navigation (50×27 grid, 20 px per cell).
   - Autonomous crowd particles following breadth-first search (BFS) potential gradients toward active exits.
   - Interactive player avatar steering via keyboard (WASD / Arrow keys).
   - Doorway bottleneck queuing and deceleration.
   - Dynamic topological Dijkstra shortest-path recalculation when primary stairwells are blocked (triggering active bypass routes).

3. **Virtual IoT Campus Telemetry Hub:**
   The platform features an interactive virtual IoT sensor bus modeling 10 distributed nodes across campus academic blocks. The hub simulates realistic sensor readings for:
   - Smoke obscuration (MQ-2 gas/smoke sensor: 20–500 PPM).
   - Ambient temperature and humidity (DHT22 sensor: 15–85 °C, 10–95% RH).
   - Seismic ground acceleration and structural tilt (ADXL345: 0–300 gal; MPU-6050: 0–10° tilt).
   - Flood inundation water level (HC-SR04 ultrasonic sensor: 0–200 cm).
   - Barometric pressure and wind velocity (BMP280: 920–1020 hPa; Anemometer: 0–160 km/h).
   - Magnetic door status contacts (secure, open, tampered/blocked).
   Students and instructors can interactively manipulate telemetry sliders to observe how environmental parameter spikes trigger visual alert banners, change building risk states, and force evacuees to alter egress decisions.

4. **Multi-Role Stakeholder Workflows:**
   ReadySphere implements distinct operational portals for Students (cadet dashboard, learning hub, simulation catalog, achievements, profile), Teachers (curriculum assigner, drill scheduling, scenario controls, class analytics), and Institutional Administrators (multi-campus infrastructure overview, safety compliance metrics).

5. **Resilient Dual-Tier Data Persistence Architecture:**
   The platform implements an immediate, zero-barrier guest demonstration mode that persists student lesson completions and simulation debrief ratings into browser `sessionStorage` (`readysphere_guest_progress_v1`), alongside a fully architected cloud PostgreSQL backend with Supabase Row Level Security (RLS) policies and database error-fallback handling.

---

### 3.3 Functional Boundaries and Explicit Non-Goals

To maintain strict academic integrity and avoid misrepresenting system capabilities, the following explicit non-goals and boundaries are documented:

- **Not a Production Emergency Dispatch System:** ReadySphere does not connect to municipal 911, 112, or local fire/police dispatch centers. SOS modals, alert sirens, and broadcast notifications are educational simulation components designed to teach students how distress protocols operate.
- **Not a Physical Hardware IoT Installation:** ReadySphere does not include physical microcontrollers (e.g., Arduino, ESP32) or live physical sensors deployed on the physical Alliance University campus. All sensor values and telemetry streams are generated in software.
- **Floor Plans are Demonstration Layouts:** The 2D floor plans, room numbers, and egress corridors rendered in the platform are illustrative educational demonstration layouts. They have not been certified by civil engineering authorities as official structural CAD evacuation schematics for the physical buildings.
- **Simulations are Educational, Not Physics-Engine Certifications:** The 2D flow-field and crowd movement models are tailored for real-time interactive browser execution (60 FPS) to build student spatial awareness. They are not intended to serve as certified architectural egress computational fluid dynamics (CFD) packages (such as FDS or Pathfinder).
- **Production Multi-Tenant Migration Status:** While multi-institution database migration scripts have been created and validated through automated Vitest mock test suites, they have intentionally not been applied to the production Supabase cloud database in adherence to strict project safety protocols.

---

### 3.4 User Personas and Operational Bounds

ReadySphere is designed around four primary operational user personas:

1. **Persona A: Student Cadet (The Learner)**
   - *Profile:* Primary, secondary, or undergraduate student accessing the system from personal laptops, school lab computers, or mobile smartphones.
   - *Primary Goals:* Learn hazard survival rules, complete safety quizzes, practice simulated evacuations, and earn gamified achievements.
   - *Operational Bounds:* Read access to curriculum lessons; execute simulation scenarios; write access to own quiz attempts and debrief scores; zero access to other students' personal records or administrative campus configurations.

2. **Persona B: Teacher / Drill Master (The Educator)**
   - *Profile:* Classroom teacher, laboratory instructor, or faculty safety warden.
   - *Primary Goals:* Assign specific disaster modules to class sections, schedule virtual drills, adjust environmental hazard parameters during live sessions, and track class completion percentages.
   - *Operational Bounds:* Read/write access to curricular assignments; read access to aggregated class performance analytics; manage drill parameters; zero access to global multi-institution platform settings.

3. **Persona C: Institutional Safety Administrator (The Campus Coordinator)**
   - *Profile:* University safety director, campus facility manager, or school principal.
   - *Primary Goals:* Oversee institutional safety compliance, review campus-wide drill statistics, configure academic building structures, and analyze simulated egress bottlenecks.
   - *Operational Bounds:* Full administrative control within the scope of their assigned institution; manage campus buildings, rooms, and teacher assignments; strictly isolated from data belonging to other educational institutions via PostgreSQL Row Level Security.

4. **Persona D: Unauthenticated Guest Reviewer (The Evaluator)**
   - *Profile:* Academic evaluator, external examiner, or prospective student visiting the platform.
   - *Primary Goals:* Explore platform features, navigate the curriculum, run 2D simulations, and evaluate the user experience without requiring an authenticated account or email confirmation link.
   - *Operational Bounds:* Immediate access to all 40 lessons and 12 simulations via Guest Demonstration Mode; progress tracked locally in browser `sessionStorage`; zero write access to remote cloud database tables.

