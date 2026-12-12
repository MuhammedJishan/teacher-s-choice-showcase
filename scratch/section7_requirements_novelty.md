# CHAPTER 7: REQUIREMENTS

### 7.1 Hardware Requirements

To guarantee broad educational accessibility, ReadySphere is engineered to run smoothly on standard consumer hardware without requiring specialized graphical processing units (GPUs) or dedicated virtual reality headsets.

Table 7.1 details the minimum and recommended hardware specifications across development, client, and hosting environments.

**Table 7.1: Development, Client, and Hosting Hardware Specifications**

| Component | Minimum Specification (Client / Learner) | Recommended Specification (Client / Learner) | Development & Testing Workstation |
| :--- | :--- | :--- | :--- |
| **Processor (CPU)** | Dual-Core 1.8 GHz (Intel Celeron / Core i3 or ARM equivalent) | Quad-Core 2.4 GHz (Intel Core i5 / AMD Ryzen 5 or Apple Silicon) | Hexa-Core 3.2 GHz (Intel Core i7 / AMD Ryzen 7) |
| **System Memory (RAM)** | 4 GB DDR3 / DDR4 | 8 GB DDR4 / LPDDR4 | 16 GB DDR4 / DDR5 |
| **Graphics Processing** | Integrated Graphics (Intel HD 4000 / WebGL 1.0 compatible) | Integrated / Dedicated GPU (Intel Iris Xe / AMD Radeon / WebGL 2.0) | Dedicated GPU (NVIDIA RTX / AMD Radeon) |
| **Storage Space** | 500 MB free disk space (browser cache only) | 1 GB free disk space | 20 GB SSD storage (for node_modules, build artifacts, test suites) |
| **Display Resolution** | 1366 × 768 px (Desktop) or 375 × 667 px (Mobile) | 1920 × 1080 px Full HD | 1920 × 1080 px or dual-monitor setup |
| **Network Interface** | Standard 3G / 4G cellular or 2 Mbps broadband Wi-Fi | 10 Mbps broadband / campus Wi-Fi | 50 Mbps high-speed internet |
| **Input Peripherals** | Standard keyboard and two-button mouse or touchscreen | Standard full-size keyboard and optical mouse | Full keyboard, mouse, and development peripherals |

---

### 7.2 Software Requirements

ReadySphere operates entirely within modern web standards, eliminating the need for client-side software installations, device drivers, or browser plugins.

Table 7.2 details the software stack utilized across development, testing, and production runtime environments.

**Table 7.2: Production and Development Software Stack Specifications**

| Category | Component / Software Tool | Supported Version | Role in ReadySphere Architecture |
| :--- | :--- | :---: | :--- |
| **Operating System** | Microsoft Windows / macOS / Ubuntu Linux | Win 10/11, macOS 12+, Ubuntu 20.04+ | Host environment for developers and end users |
| **Runtime Environment** | Node.js | v20.18.0 LTS or v22.x | Server runtime, package manager, and build toolchain |
| **Package Manager** | npm / bun | npm v10.8.2+ / bun v1.1+ | Dependency resolution and script execution |
| **Compiler & Language** | TypeScript | v5.8.3 | Static typing, interface definitions, and compile-time verification |
| **Web Browsers (Client)** | Google Chrome / Microsoft Edge / Mozilla Firefox / Safari | Latest 3 major releases (Chromium 110+, Safari 16+) | Client-side execution of 2D Canvas, WebGL, SVG, and DOM UI |
| **Testing Framework** | Vitest & @testing-library/react | Vitest v4.1.10, React Testing Library v16.0 | Unit, integration, and security mock test execution |
| **Browser Test Harness** | Chrome DevTools Protocol (CDP) / Puppeteer | Headless Chromium | Automated end-to-end browser verification and screenshot auditing |
| **Code Quality Tools** | ESLint & Prettier | ESLint v9.32.0, Prettier v3.7.3 | Linting, syntax rules, and automated code formatting |

---

### 7.3 Datasets and Domain Configurations

ReadySphere incorporates four structured domain datasets that govern its educational curriculum, simulation scenarios, campus geometry, and sensor telemetry:

1. **Canonical Multi-Hazard Curriculum Dataset (`src/lib/curriculum-data.ts` & `curriculum-canonical.ts`):**
   - *Size and Scope:* Exactly 40 canonical instructional lessons spanning five disaster categories.
   - *Data Fields:* Unique lesson ID (1–12 for Fire, 101–107 for Earthquake, 201–207 for Flood, 301–307 for Cyclone, 401–407 for First Aid), title, reading time (e.g., "5 min"), difficulty level ("Beginner", "Intermediate", "Advanced"), conceptual markdown content, actionable survival checklists, illustrated SVG media paths, and comprehension quiz objects with multiple-choice questions, answer keys, and rationales.

2. **Simulation Scenario Specification Dataset (`src/components/simulation-engine/scenario-data.ts`):**
   - *Size and Scope:* Exactly 12 simulation scenario profiles.
   - *Data Fields:* Scenario ID (`sim-1` to `sim-med-2`), title, target hazard subsystem, assigned canvas engine (`science_lab`, `blocked_stairwell`, `earthquake_classroom`, `campus_flood`), difficulty, duration, base XP reward, occupant count, initial player spawn position, initial hazard source location, and educational objective definitions with verification criteria.

3. **Campus Spatial Floor-Plan Coordinate Dataset (`src/components/simulation-engine/flow-field.ts` & `dijkstra.ts`):**
   - *Size and Scope:* Architectural CAD demonstration coordinates modeled on a 50×27 cell grid.
   - *Data Fields:* Static obstacle bounding boxes (representing 8 laboratory benches, fume hoods, perimeter walls, structural pillars), egress door positions, stairwell landings (North Stairwell A, South Stairwell B), and outdoor muster assembly coordinates (Central Lawn Muster Area).

4. **Simulated IoT Sensor Telemetry Range Dataset (`src/lib/campus-safety-state.ts`):**
   - *Size and Scope:* Multi-hazard parameter profiles for 10 virtual sensor nodes.
   - *Data Fields:* Device identifiers, sensor types (MQ-2, DHT22, ADXL345, MPU-6050, HC-SR04, BMP280), physical metric units (PPM, °C, % RH, gal, degrees, cm, hPa, km/h), nominal operating ranges, warning threshold values, and critical alarm thresholds.

---

### 7.4 Technologies and Tools

ReadySphere leverages a modern, production-grade web development stack:

- **React 19 (`react` ^19.2.0):** Utilized as the core reactive component framework. React 19 provides enhanced rendering efficiency, concurrent mode capabilities, and streamlined hook execution for managing active simulation loops and telemetry dispatchers.
- **TypeScript (`typescript` ^5.8.3):** Enforces strict static type safety across the entire repository. TypeScript guarantees that complex spatial vectors, agent physics states, and database schemas remain strictly validated at compile time, eliminating runtime undefined-variable crashes.
- **TanStack Router & TanStack Start (`@tanstack/react-router` 1.170.41, `@tanstack/react-start` 1.168.60):** Delivers fully type-safe, file-based routing and isomorphic server-side rendering (SSR). It cleanly separates student, teacher, and administrative route trees while supporting route-level data loaders.
- **Nitro SSR Engine (`nitro` 3.0.260603-beta):** Serves as the high-performance application server and bundler. Nitro compiles the application into an optimized SSR bundle compatible with Node.js and modern edge computing platforms (such as Cloudflare Workers).
- **Vite 8 (`vite` 8.1.5):** Powers the lightning-fast frontend development server and production bundler, transforming over 2,670 modules in seconds via native ES modules and Rollup.
- **Tailwind CSS 4 (`tailwindcss` ^4.2.1) & Lucide Icons (`lucide-react` ^0.575.0):** Provides a clean, modern aesthetic utilizing a cohesive utility-first design system. Paired with Lucide React icons and `tw-animate-css`, the interface delivers clear, intuitive hazard indicators, visual status badges, and responsive layouts.
- **Radix UI Primitives (`@radix-ui/react-*`):** Unstyled, fully accessible UI components (accordions, dialogs, dropdowns, tabs, progress bars, tooltips) that provide rock-solid WCAG 2.1 compliance and keyboard accessibility.
- **Recharts (`recharts` ^2.15.4):** A composable charting library built on React components and SVG, used in the teacher and administrative portals to render interactive student progress charts, drill completion rates, and historical safety metrics.
- **Supabase JavaScript Client (`@supabase/supabase-js` ^2.118.0):** Interfaces with the remote PostgreSQL database, managing user authentication, row-level security tokens, and progress mutations.
- **Vitest (`vitest` ^4.1.10):** A native, Vite-powered automated test runner that executes unit and integration tests with high speed and zero configuration drift.

---

# CHAPTER 8: NOVELTY OF THE PROPOSED IDEA / PROJECT

### 8.1 Direct Comparison with Existing Safety Approaches

To clearly delineate the contributions of ReadySphere, Table 8.1 contrasts the proposed platform against traditional school disaster training methods and high-end commercial virtual reality simulators.

**Table 8.1: Feature Comparison: Traditional Methods, High-End VR, and ReadySphere**

| Capability / Attribute | Traditional School Safety Drills (Printed Pamphlets & Physical Drills) | Commercial / Academic 3D VR Simulators (Unity / Unreal Engine) | ReadySphere Educational Platform (Proposed System) |
| :--- | :--- | :--- | :--- |
| **Delivery Medium** | Printed posters, paper leaflets, annual physical walking drill | Head-mounted VR displays (Oculus / HTC Vive) or native desktop apps | Zero-installation modern web browser (HTML5, React 19, TypeScript) |
| **Hardware Accessibility** | High (No digital hardware required) | Very Low (Requires expensive gaming PCs, VR headsets, dedicated space) | **Very High** (Runs on existing school PCs, laptops, tablets, smartphones) |
| **Infrastructural Cost** | Low direct cost, but high lost instructional time | Extremely High (₹1,50,000+ per VR station, maintenance costs) | **Zero Additional Hardware Cost** (Leverages existing school devices) |
| **Dynamic Hazard Simulation** | **None** (Cannot safely simulate active fires, smoke, or toxic gas) | High visual immersion, but limited crowd pathfinding flexibility | **High** (Real-time dynamic flow fields, smoke hazards, blocked stairwells) |
| **Crowd Dynamics & Pathfinding** | Static walking in single file | Pre-scripted NPC animations; high computational rendering overhead | **Algorithmic Flow Fields & Dijkstra** (Continuous 2D agent dynamics) |
| **Environmental IoT Integration** | None | Rare (Static pre-baked visual hazard states) | **Interactive Virtual IoT Bus** (10 nodes, real-time telemetry sliders) |
| **Multi-Hazard Scope** | Almost exclusively structural fire evacuation | Typically single-hazard (Fire or Earthquake only) | **Comprehensive 5-Hazard Coverage** (Fire, Quake, Flood, Cyclone, First Aid) |
| **Curricular Integration** | Fragmented, non-standardized lecture handbooks | Pure simulation; lacks structured lesson curriculum and theory | **Unified 40-Lesson Curriculum** coupled directly with simulation drills |
| **Assessment & Audit Trails** | None (Headcount at outdoor lawn only) | Local session score; lacks multi-institution cloud management | **Granular Metrics** (Honest zero dashboard, debrief scores, XP, RLS RBAC) |

---

### 8.2 Key Technical and Architectural Innovations

ReadySphere introduces five core innovations that distinguish it from prior academic and commercial works:

1. **Browser-Native 2D Continuous Flow-Field Evacuation Engine:**
   Unlike traditional simulators that rely on heavy 3D game engines or simplistic 2D tile-hopping grid games, ReadySphere implements a pure TypeScript continuous flow-field engine executing directly within standard web browsers. By discretizing campus spaces into a 50×27 cell grid, calculating multi-source BFS distance transforms, and computing normalized spatial gradient vectors, the engine steers autonomous agents smoothly around laboratory walls and furniture at 60 FPS without requiring individual agent path replanning.

2. **Dynamic Dijkstra Alternate Route Recalculation:**
   ReadySphere bridges continuous 2D room navigation with discrete graph-based campus egress. When simulated environmental sensors detect a critical hazard at a primary exit (such as North Stairwell A), the topological graph immediately sets the compromised node’s weight to infinity. The engine re-executes Dijkstra’s algorithm within milliseconds, displays an `ACTIVE BYPASS ✓` visual indicator, and dynamically updates the flow-field vector directions, teaching students how to identify and execute alternate bypass routes when primary exits are blocked.

3. **Software-Defined Virtual IoT Campus Telemetry Hub:**
   Recognizing that physical IoT sensor testbeds (Ojha et al., 2024; Sasirekha et al., 2024) are financially out of reach for most educational institutions, ReadySphere introduces a virtualized 10-node IoT telemetry bus. The hub models physical sensor behaviors (MQ-2 smoke, DHT22 heat, ADXL345 seismic acceleration, HC-SR04 flood depth) through interactive software sliders. Students can manipulate environmental variables in real time to observe how sensor thresholds trigger building alarms and alter evacuation routes.

4. **The Honest Zero-Progress Guest Demonstration Architecture:**
   Many cloud-backed educational platforms fail during evaluations due to network timeouts, unconfirmed email accounts, or missing database columns. ReadySphere implements an honest zero-progress guest demonstration architecture. Evaluators enter the platform immediately without login friction; progress is tracked from an honest 0% baseline in browser `sessionStorage`; and an intelligent database query fallback handler in `student-progress-context.tsx` catches PostgreSQL code `42703` errors, allowing the platform to run seamlessly even when remote multi-tenant migrations are unapplied.

5. **Multi-Hazard Curriculum Unification:**
   ReadySphere ends the historical dominance of single-hazard fire drills by unifying 40 canonical instructional lessons across five major disaster domains into a single progressive learning experience. Students learn the distinct scientific principles and survival rules for fires, earthquakes, floods, cyclones, and medical triage, breaking the dangerous habit of applying fire evacuation rules to non-fire emergencies.

