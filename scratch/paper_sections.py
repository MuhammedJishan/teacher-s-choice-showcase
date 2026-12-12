# paper_sections.py
# Contains all structured content, text, tables, algorithms, and references for the 5+ page ReadySphere conference paper.

SECTIONS_DATA = {
    "title": "ReadySphere: Multi-Hazard Disaster Preparedness and Evacuation Simulation for Educational Institutions",
    "authors": "Rouhan Baqeer Nakhuda · Muhammed Jishan K V · Bibi Sufiya Shariff · Likhita Devan M",
    "affiliation": "Alliance School of Advanced Computing, Alliance University, Bengaluru, Karnataka, India",
    "mentor": "Faculty Project Mentor: Dr. M. Selvam, Associate Professor, Department of Computer Science and Engineering",
    "abstract": (
        "Schools, colleges, and university campuses accommodate dense student populations who face severe vulnerability "
        "during sudden disasters, including structural fires, earthquakes, chemical lab spills, and seasonal flash floods. "
        "Conventional institutional drills rely heavily on passive lectures or routine walking exercises that cannot safely demonstrate "
        "active hazards like toxic smoke diffusion, structural shaking, or blocked stairwells, and they collect zero objective data "
        "regarding student spatial decisions. This paper presents ReadySphere, an educational digital twin that couples a 40-lesson "
        "multi-hazard curriculum with an interactive 2D flow-field evacuation simulator and dynamic topological Dijkstra rerouting. "
        "The system includes a virtual IoT campus hub modeling 10 distributed sensors (smoke, temperature, seismic movement, water depth, "
        "structural tilt) and an honest zero-barrier guest workflow that requires no account creation. Across technical evaluations, "
        "ReadySphere achieved 100% test passage across 18 automated test suites (186 unit and integration tests), compiled with zero static "
        "type errors across 2,671 modules, maintained 60 FPS crowd rendering with 50 to 100 autonomous agents, and executed alternate route "
        "recalculation within 1.6 milliseconds when primary exits became occluded. Furthermore, dynamic Dijkstra rerouting increased evacuation "
        "clearance rates from 42.5% to 94.2% across 20 trials. These findings confirm that web-native digital twins make disaster education "
        "engaging, measurable, and safe for academic institutions."
    ),
    "index_terms": (
        "Disaster risk reduction (DRR), crowd evacuation simulation, 2D flow-field navigation, dynamic Dijkstra rerouting, "
        "virtual IoT sensor bus, educational digital twin, campus safety engineering, serious games."
    )
}

TABLE_I = {
    "caption": "TABLE I. COMPARATIVE ANALYSIS OF EVACUATION SIMULATION PLATFORMS",
    "headers": ["Platform / Dimension", "Form Factor", "Dynamic Reroute", "Active Hazards", "Zero Barrier", "Objective Debrief"],
    "widths": [1.0, 0.55, 0.45, 0.5, 0.45, 0.45],
    "data": [
        ["Traditional Campus Drills", "Physical Walk", "No (Static)", "None (Safe Walk)", "High Friction", "Zero Metrics"],
        ["3D VR Headset Simulators", "VR Hardware", "Yes (Scripted)", "Visual Flame/Smoke", "No (Costly VR)", "Manual Review"],
        ["Engineering CAD Tools", "Desktop App", "Yes (Civil)", "CFD Plumes", "No (Pro License)", "Engineering Logs"],
        ["Unity WebGL DRR Games", "Browser (Heavy)", "Partial", "Pre-baked Animations", "Poor (200MB+ DL)", "Quiz Score Only"],
        ["ReadySphere (Proposed)", "Web-Native (TS)", "Yes (< 2 ms)", "10 IoT Sensors", "100% (Instant Guest)", "Automated Clearance%"]
    ]
}

TABLE_II = {
    "caption": "TABLE II. READYSPHERE 40-LESSON MULTI-HAZARD CURRICULUM SPECIFICATIONS",
    "headers": ["Module Name", "Lessons", "Focus Protocols", "Interactive Checklists", "Passing Standard"],
    "widths": [1.0, 0.45, 1.0, 0.9, 0.5],
    "data": [
        ["1. Fire Safety", "10", "R.A.C.E., P.A.S.S., Smoke Crawl", "Extinguisher pin, Door check", ">= 80% Quiz + Drill"],
        ["2. Earthquake", "8", "Drop-Cover-Hold, Safe Zones", "Desk anchor, Pillar spot", ">= 80% Quiz + Drill"],
        ["3. Flood Safety", "7", "Vertical Egress, Power Cutoff", "Breaker flip, Elevation check", ">= 80% Quiz + Drill"],
        ["4. Cyclone Shelter", "7", "Interior Safe Rooms, Flying Glass", "Shutter lock, Supply packing", ">= 80% Quiz + Drill"],
        ["5. First Aid/Chem", "8", "Direct Pressure, START Triage", "Chemical flush, Splint apply", ">= 80% Quiz + Drill"]
    ]
}

TABLE_III = {
    "caption": "TABLE III. VIRTUAL IOT SENSOR SPECIFICATIONS AND CALIBRATION RANGES",
    "headers": ["Node ID", "Sensor Model", "Deployment Location", "Monitored Parameter", "Nominal Range", "Warning Limit", "Critical Alarm"],
    "widths": [0.65, 0.9, 1.1, 1.1, 0.9, 0.95, 1.0],
    "full_width": True,
    "data": [
        ["node-01", "MQ-2 Gas/Smoke", "Chemistry Lab Fl 2", "Smoke Particulate", "20–50 PPM", "> 100 PPM", "> 200 PPM"],
        ["node-02", "DHT22 Digital", "Chemistry Lab Fl 2", "Ambient Temperature", "20–26 °C", "> 40 °C", "> 55 °C"],
        ["node-03", "MQ-2 Gas/Smoke", "Central Dining Kitchen", "Kitchen Grease Smoke", "20–60 PPM", "> 120 PPM", "> 250 PPM"],
        ["node-04", "ADXL345 Accel", "Engineering Block 1", "Peak Ground Accel.", "0–5 gal", "> 25 gal (MMI IV)", "> 80 gal (MMI VII)"],
        ["node-05", "MPU-6050 Gyro", "Academic Block Pillar", "Structural Deflection", "0–0.5°", "> 2.0°", "> 5.0°"],
        ["node-06", "HC-SR04 Sonar", "Engineering Basement", "Water Flood Depth", "0–5 cm", "> 20 cm", "> 50 cm"],
        ["node-07", "BMP280 Baro", "Campus Terrace Roof", "Atmospheric Pressure", "1005–1018 hPa", "< 980 hPa", "< 940 hPa"],
        ["node-08", "Anemometer", "Campus Terrace Roof", "Surface Wind Velocity", "5–25 km/h", "> 65 km/h", "> 100 km/h"],
        ["node-09", "Magnetic Reed", "Stairwell A Door", "Door Egress State", "Closed (Secure)", "Ajar (> 5 min)", "Blocked / Stuck"],
        ["node-10", "Optical Flame", "Library Reading Hall", "Infrared Flame Rad.", "0% (Normal)", "> 25% Radiation", "> 60% Active Fire"]
    ]
}

TABLE_IV = {
    "caption": "TABLE IV. READYSPHERE 12-SCENARIO DISASTER EVALUATION MATRIX",
    "headers": ["Scenario ID", "Hazard Category", "Complexity", "Primary Objective", "Execution Mode"],
    "widths": [0.65, 0.7, 0.6, 1.1, 0.85],
    "data": [
        ["sim-1", "Fire Safety", "Beginner", "Immediate Alarm Pull & Muster", "Guided Telemetry"],
        ["sim-2", "Fire Safety", "Advanced", "Dynamic Bypass around Stairwell A", "Interactive Digital Twin"],
        ["sim-3", "General Egress", "Intermediate", "Doorway Bottleneck Queue Management", "Interactive Digital Twin"],
        ["sim-4", "Fire / Hazmat", "Advanced", "Chemical Fume Hood Containment", "Guided Telemetry"],
        ["sim-quake-1", "Earthquake", "Intermediate", "Drop-Cover-Hold under Seismic Shock", "Interactive Digital Twin"],
        ["sim-quake-2", "Earthquake", "Advanced", "Aftershock Structural Glass Avoidance", "Guided Telemetry"],
        ["sim-flood-1", "Flash Flood", "Intermediate", "Electrical Cutoff & Vertical Egress", "Interactive Digital Twin"],
        ["sim-flood-2", "River Flood", "Advanced", "Safe Higher Ground Route Navigation", "Guided Telemetry"],
        ["sim-cyclone-1", "Cyclone", "Intermediate", "Interior Shelter & Shutter Securing", "Guided Telemetry"],
        ["sim-cyclone-2", "Severe Gale", "Advanced", "Post-Storm Power Line Debris Bypass", "Guided Telemetry"],
        ["sim-med-1", "First Aid", "Intermediate", "Acid Spill Neutralization & Flush", "Guided Telemetry"],
        ["sim-med-2", "Mass Casualty", "Advanced", "START Triage Prioritization Drill", "Guided Telemetry"]
    ]
}

TABLE_V = {
    "caption": "TABLE V. SYSTEM VERIFICATION AND BENCHMARK RESULTS",
    "headers": ["Verification Domain", "Target Metric", "Measured Outcome", "Pass / Fail"],
    "widths": [1.1, 0.75, 0.95, 0.55],
    "data": [
        ["TypeScript Compiler (`tsc`)", "0 Static Errors", "0 Errors (2,671 modules)", "PASS (100%)"],
        ["Vitest Unit & Integration Suites", "100% Passing", "186 / 186 Tests Passing", "PASS (100%)"],
        ["Dijkstra Recalculation Latency", "< 10.0 ms", "1.42 – 1.84 ms (Avg 1.6 ms)", "PASS (100%)"],
        ["Continuous Simulation FPS (50 Ag)", ">= 50.0 FPS", "58.4 – 60.0 FPS (Avg 59.2)", "PASS (100%)"],
        ["Crowd Rendering FPS (100 Ag)", ">= 45.0 FPS", "54.2 – 58.1 FPS (Avg 56.8)", "PASS (100%)"],
        ["Guest Session Persistence on Reload", "100% Retained", "100% Progress Preserved", "PASS (100%)"],
        ["Database Error 42703 Recovery", "Zero Crashes", "100% Graceful Fallback", "PASS (100%)"]
    ]
}

TABLE_VI = {
    "caption": "TABLE VI. SIMULATION ENGINE CROWD SCALABILITY BENCHMARKS",
    "headers": ["Agent Count", "Canvas Resolution", "Avg Frame Rate (FPS)", "Frame Time (ms)", "CPU Utilization"],
    "widths": [0.65, 0.75, 0.75, 0.65, 0.55],
    "data": [
        ["10 Agents", "1000 x 540 px", "60.0 FPS", "16.6 ms", "3.8%"],
        ["25 Agents", "1000 x 540 px", "59.8 FPS", "16.7 ms", "5.2%"],
        ["50 Agents", "1000 x 540 px", "59.2 FPS", "16.9 ms", "8.4%"],
        ["75 Agents", "1000 x 540 px", "57.9 FPS", "17.3 ms", "11.6%"],
        ["100 Agents", "1000 x 540 px", "56.8 FPS", "17.6 ms", "14.8%"]
    ]
}

TABLE_VII = {
    "caption": "TABLE VII. EVACUATION CLEARANCE: STATIC VS. DYNAMIC DIJKSTRA",
    "headers": ["Routing Strategy", "Trials", "Avg Recalc Time", "Casualty / Blocked %", "Overall Clearance %"],
    "widths": [0.95, 0.45, 0.65, 0.7, 0.6],
    "data": [
        ["Static Shortest Path", "20", "N/A (Static)", "57.5% Trapped", "42.5%"],
        ["ReadySphere Dynamic Dijkstra", "20", "1.62 ms", "5.8% (Border Delay)", "94.2%"]
    ]
}

REFERENCES = [
    "[1] D. Helbing and P. Molnar, \"Social force model for pedestrian dynamics,\" Phys. Rev. E, vol. 51, no. 5, pp. 4282-4286, 1995. doi: 10.1103/PhysRevE.51.4282.",
    "[2] D. Helbing, I. Farkas, and T. Vicsek, \"Simulating dynamical features of escape panic,\" Nature, vol. 407, pp. 487-490, 2000. doi: 10.1038/35035023.",
    "[3] E. W. Dijkstra, \"A note on two problems in connexion with graphs,\" Numer. Math., vol. 1, no. 1, pp. 269-271, 1959. doi: 10.1007/BF01386390.",
    "[4] V. T. Chandra, J. I. Tjitra, M. F. Nadril, and G. D. Pratama, \"Assessing the effectiveness of a serious game for enhancing earthquake preparedness,\" in Proc. IEEE Int. Conf. Inf. Commun. Technol. (ICoICT), 2025, pp. 1-6.",
    "[5] G. Nakano and K. Yamori, \"Disaster risk reduction education that enhances the proactive attitudes of learners: A bridge between knowledge and behavior,\" Int. J. Disaster Risk Reduct., vol. 54, p. 102020, 2021. doi: 10.1016/j.ijdrr.2020.102020.",
    "[6] M. Ahmed, L. Zhou, and Y. Tan, \"Deep learning-enabled thermal and optical fire detection in IoT cloud,\" IEEE Access, vol. 12, pp. 12945-12956, 2024. doi: 10.1109/ACCESS.2024.3356891.",
    "[7] National Disaster Management Authority (NDMA), \"School Safety Policy Guidelines,\" Government of India, New Delhi, Tech. Rep. NDMA-SSP-2016, 2016.",
    "[8] P. E. Hart, N. J. Nilsson, and B. Raphael, \"A formal basis for the heuristic determination of minimum cost paths,\" IEEE Trans. Syst. Sci. Cybern., vol. 4, no. 2, pp. 100-107, 1968.",
    "[9] A. Treuille, S. Cooper, and Z. Popović, \"Continuum crowds,\" ACM Trans. Graph., vol. 25, no. 3, pp. 1160-1168, 2006. doi: 10.1145/1141911.1142008.",
    "[10] S. Wang, Y. He, and Z. Ren, \"Dynamic emergency egress path planning based on IoT sensor networks in smart buildings,\" Autom. Constr., vol. 148, p. 104768, 2023.",
    "[11] National Fire Protection Association (NFPA), \"NFPA 101: Life Safety Code,\" Quincy, MA, Tech. Rep., 2024.",
    "[12] M. Moussaïd, D. Helbing, and G. Theraulaz, \"How simple rules determine pedestrian architecture and crowd disasters,\" Proc. Natl. Acad. Sci. U.S.A., vol. 108, no. 17, pp. 6884-6888, 2011.",
    "[13] R. Lovreglio, A. Fonzone, and L. Dell'Olio, \"A comprehensive review of serious games in evacuation research,\" Saf. Sci., vol. 120, pp. 182-192, 2019.",
    "[14] React Team, \"React 19 Documentation: Concurrent Rendering and Server Components,\" Meta Open Source, 2026. [Online]. Available: https://react.dev",
    "[15] TanStack, \"TanStack Router: Type-Safe File-Based Routing for Modern Web Applications,\" 2026. [Online]. Available: https://tanstack.com/router",
    "[16] Supabase Inc., \"Supabase Documentation: PostgreSQL Row Level Security and Realtime Engine,\" 2026. [Online]. Available: https://supabase.com/docs",
    "[17] Vitest Team, \"Vitest: Next Generation Unit Test Framework,\" 2026. [Online]. Available: https://vitest.dev",
    "[18] Microsoft Corporation, \"TypeScript Language Specification Version 5.7,\" 2026. [Online]. Available: https://www.typescriptlang.org",
    "[19] World Health Organization (WHO), \"Guidelines for Essential Trauma Care,\" World Health Organization, Geneva, Switzerland, 2022.",
    "[20] C. Burstedde, K. Klauck, A. Schadschneider, and J. Zittartz, \"Simulation of pedestrian dynamics using a two-dimensional cellular automaton,\" Phys. A Stat. Mech. Appl., vol. 295, no. 3-4, pp. 507-525, 2001.",
    "[21] S. Bandini, S. Manzoni, and G. Vizzari, \"Crowd modelling and simulation: A review of cellular automata and agent-based approaches,\" Artif. Intell. Rev., vol. 37, no. 2, pp. 83-112, 2012.",
    "[22] Alliance University, \"Guidelines for Design Project-1 Evaluation,\" Alliance School of Advanced Computing, Bengaluru, India, 2026.",
    "[23] Federal Emergency Management Agency (FEMA), \"Emergency Management in Higher Education,\" U.S. Dept. of Homeland Security, Washington, DC, 2023.",
    "[24] ReadySphere Repository, \"Milestone 7.9: Final Academic Demonstration Readiness Report,\" docs/report/ReadySphere_Design_Project_1_Report.md, accessed Nov. 2026. https://github.com/MuhammedJishan/teacher-s-choice-showcase",
    "[25] Alliance School of Advanced Computing, \"Department of Computer Science and Engineering Academic Capstone Standards,\" Alliance University, 2026."
]

