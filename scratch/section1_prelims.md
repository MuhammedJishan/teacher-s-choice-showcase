# DISASTER PREPAREDNESS AND RESPONSE EDUCATION SYSTEM FOR SCHOOLS AND COLLEGES

## (READYSPHERE)

### A DESIGN PROJECT-1 (E1CSA313 / E1ITA306) REPORT

**Submitted by:**
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])

**Group Name:** [GROUP NAME — TO BE PROVIDED]

**In partial fulfilment for the award of the degree of**  
**BACHELOR OF TECHNOLOGY**  
**In**  
**COMPUTER SCIENCE AND ENGINEERING**

**Under the Supervision of:**  
[MENTOR NAME — TO BE PROVIDED]  
Assistant Professor / Associate Professor / Professor  
Department of Computer Science and Engineering  

**ALLIANCE SCHOOL OF ADVANCED COMPUTING**  
**ALLIANCE UNIVERSITY, BENGALURU**  
**NOVEMBER 2026**

---

## ALLIANCE SCHOOL OF ADVANCED COMPUTING
### ALLIANCE UNIVERSITY, BENGALURU
### DEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING

---

## CERTIFICATE

This is to certify that the Design Project-1 work entitled **"Disaster Preparedness and Response Education System for Schools and Colleges (ReadySphere)"** is the bonafide work carried out by:

- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])

submitted in partial fulfilment of the requirements for the award of the degree of **Bachelor of Technology in Computer Science and Engineering** from the Alliance School of Advanced Computing, Alliance University, Bengaluru, during the academic year 2026–2027.

The project work has been monitored and evaluated periodically, and the report satisfies the academic requirements prescribed by the university for Design Project-1.

<br><br><br>

**[MENTOR NAME — TO BE PROVIDED]**  
Supervisor / Project Mentor  
Assistant Professor / Associate Professor / Professor  
Department of Computer Science and Engineering  
Alliance School of Advanced Computing  
Alliance University, Bengaluru  

<br><br><br>

**Head of the Department**  
Department of Computer Science and Engineering  
Alliance School of Advanced Computing  
Alliance University, Bengaluru  

---

## DECLARATION

We hereby declare that the report titled **"Disaster Preparedness and Response Education System for Schools and Colleges (ReadySphere)"** submitted in partial fulfilment of the requirements for the award of the degree of **Bachelor of Technology in Computer Science and Engineering** to the Alliance School of Advanced Computing, Alliance University, Bengaluru, is an authentic record of our original work carried out under the guidance and supervision of **[MENTOR NAME — TO BE PROVIDED]**, Department of Computer Science and Engineering.

We confirm that this report truly represents our work undertaken as a part of the Design Project-1 curriculum. This work has not been previously submitted in part or full for the award of any other degree, diploma, fellowship, or other similar title at this or any other university or institution.

We also confirm that the contents of this report, the system design, the experimental outcomes, and the interpretations presented herein have been deliberated and discussed with our Project Mentor.

<br>

| Candidate Name | Registration Number | Signature |
| :--- | :--- | :--- |
| [STUDENT NAME — TO BE PROVIDED] | [REGISTRATION NUMBER — TO BE PROVIDED] | _______________________ |
| [STUDENT NAME — TO BE PROVIDED] | [REGISTRATION NUMBER — TO BE PROVIDED] | _______________________ |
| [STUDENT NAME — TO BE PROVIDED] | [REGISTRATION NUMBER — TO BE PROVIDED] | _______________________ |
| [STUDENT NAME — TO BE PROVIDED] | [REGISTRATION NUMBER — TO BE PROVIDED] | _______________________ |

**Date:** [DATE — TO BE PROVIDED, NOVEMBER 2026]  
**Place:** Bengaluru  

---

## ACKNOWLEDGEMENT

The satisfaction and sense of accomplishment that accompany the successful completion of our Design Project-1 would remain incomplete without expressing our sincere gratitude to the people whose continuous guidance, constructive feedback, and encouragement made this work possible.

First and foremost, we express our profound gratitude and heartfelt thanks to our Project Supervisor, **[MENTOR NAME — TO BE PROVIDED]**, Department of Computer Science and Engineering, for their sustained guidance, regular technical reviews, and inspiring encouragement throughout the development of the ReadySphere platform. Their wise counsel, critical suggestions on software design, and meticulous review of our architectural decisions have been invaluable in shaping this project.

We would like to convey our sincere thanks to the **Head of the Department**, Department of Computer Science and Engineering, and to **Dr. Vullikanti Vivek**, Deputy Director, Alliance School of Advanced Computing (ASAC), for their administrative encouragement, cooperation, and provision of academic support at every stage of our project work.

We extend our special thanks to **Dr. M. Selvam** and **Dr. Asha Kurian**, Professors and Design Project-1 Chief Coordinators of the Alliance School of Advanced Computing, for organizing a structured project review framework and ensuring high academic standards. We also express our sincere appreciation to **Dr. R. Rajasekar**, Professor and Department Coordinator for Computer Science and Engineering, for his continuous guidance and department-level coordination.

We avail this opportunity to express our deep sense of gratitude to the **Management of Alliance University**, Bengaluru, for providing state-of-the-art computational infrastructure, access to digital libraries, and a congenial academic atmosphere that fostered our engineering development.

We are equally grateful to the teaching and non-teaching staff of the Department of Computer Science and Engineering who extended their support and cooperation during our laboratory sessions and technical evaluations.

Finally, we place on record our highest regards and deepest gratitude to our parents, family members, friends, and well-wishers for their unwavering moral support, patience, and encouragement throughout the course of this work.

<br>

- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])
- [STUDENT NAME — TO BE PROVIDED] ([REGISTRATION NUMBER — TO BE PROVIDED])

---

## ABSTRACT

Educational institutions, including primary schools, secondary colleges, and university campuses, accommodate dense populations of young students, educators, and administrative staff who are particularly vulnerable during sudden natural and technological emergencies. Traditional disaster preparedness programs in academic environments have historically relied upon passive instruction, such as printed leaflets, classroom lectures, or infrequent physical fire drills. While physical drills provide basic assembly orientation, they are resource-intensive, cannot simulate dangerous dynamic hazards such as toxic smoke spread, structural stairwell blockages, or rapid flash flooding, and offer zero individualized assessment data regarding student spatial decision-making.

To bridge this operational and pedagogical gap, this project presents **ReadySphere**, an interactive, multi-hazard disaster preparedness and response education web platform designed specifically for schools and colleges. Developed using a modern web architecture comprising React 19, TypeScript, Tailwind CSS, Vite, TanStack Router/Start, and Nitro server-side rendering, ReadySphere provides a comprehensive, browser-accessible digital twin environment that couples theoretical knowledge with real-time interactive spatial simulation.

The platform architecture incorporates three cohesive subsystems: (1) a multi-hazard educational curriculum spanning five critical safety domains—Fire Safety & Prevention, Earthquake Preparedness, Flood & Inundation Safety, Cyclone & High-Wind Shelter, and Emergency First Aid & Chemical Triage—encompassing 40 canonical instructional lessons; (2) an indoor evacuation simulation engine implementing continuous 2D flow-field navigation across a 50×27 discretized grid (20 px per cell), calculating breadth-first search (BFS) distance fields and normalized gradient steering vectors, augmented by dynamic Dijkstra shortest-path topological rerouting when primary egress stairwells are compromised; and (3) a virtual multi-hazard Internet of Things (IoT) campus hub simulating telemetry streams from 10 distributed sensor nodes (modeling MQ-2 smoke, DHT22 temperature/humidity, ADXL345 seismic accelerometers, HC-SR04 ultrasonic water depth detectors, and BMP280 barometric pressure sensors).

To ensure high usability during evaluations and low-bandwidth deployments, ReadySphere implements an honest zero-progress guest demonstration workflow persisting student lesson completion and simulation debrief ratings into browser `sessionStorage`, backed by a resilient database query fallback mechanism in `student-progress-context.tsx` that gracefully handles environments where cloud multi-tenant columns are unmigrated. The system has undergone comprehensive technical verification: the TypeScript static type-checker completed with zero errors; the automated regression test suite passed all 18 test files and 186 unit/integration tests with a 100% success rate; and the production build compiled cleanly in 6.30 seconds. End-to-end browser evaluation validated four fully interactive scenarios (Science Lab Fire with dynamic bypass routing, Blocked Stairwell graph navigation, Earthquake Classroom Drop-Cover-Hold drill, and Campus Flood Inundation drill) alongside eight functional prototype scenarios. ReadySphere offers a scalable, accessible, and mathematically grounded foundation for institutional safety training without requiring dedicated gaming hardware or exposing occupants to physical hazards.

**Keywords:** Disaster Preparedness Education, Indoor Evacuation Simulation, Flow-Field Pathfinding, Dijkstra Alternate Routing, Virtual IoT Telemetry, Web-Based Digital Twin, Multi-Hazard Safety Curriculum.

---

## LIST OF SYMBOLS AND ABBREVIATIONS

| Symbol / Abbreviation | Full Expansion / Description |
| :--- | :--- |
| **ADXL345** | 3-Axis Digital Accelerometer Sensor (used for seismic acceleration simulation) |
| **API** | Application Programming Interface |
| **ASAC** | Alliance School of Advanced Computing |
| **BFS** | Breadth-First Search (graph traversal and distance-field algorithm) |
| **BIM** | Building Information Modeling |
| **BMP280** | Digital Barometric Pressure and Temperature Sensor (cyclone simulation) |
| **CA** | Cellular Automata |
| **CAD** | Computer-Aided Design |
| **CDP** | Chrome DevTools Protocol (browser automation test harness) |
| **CSS** | Cascading Style Sheets |
| **DHT22** | Digital Relative Humidity and Temperature Sensor |
| **DOM** | Document Object Model |
| **FPS** | Frames Per Second |
| **HC-SR04** | Ultrasonic Distance Sensor (used for flood inundation level simulation) |
| **HOD** | Head of the Department |
| **HTML** | HyperText Markup Language |
| **HTTP / HTTPS** | Hypertext Transfer Protocol / Hypertext Transfer Protocol Secure |
| **IEEE** | Institute of Electrical and Electronics Engineers |
| **IFC** | Industry Foundation Classes |
| **IoT** | Internet of Things |
| **JSON** | JavaScript Object Notation |
| **JWT** | JSON Web Token (cryptographic user session token) |
| **MMI** | Modified Mercalli Intensity scale |
| **MQ-2** | Metal Oxide Semiconductor Gas and Smoke Sensor |
| **NDMA** | National Disaster Management Authority (India) |
| **PGA** | Peak Ground Acceleration (measured in gal or cm/s²) |
| **PPM** | Parts Per Million (volumetric concentration of smoke / gases) |
| **R.A.C.E.** | Rescue, Alarm, Confine, Extinguish / Evacuate (fire safety protocol) |
| **RBAC** | Role-Based Access Control |
| **RLS** | Row Level Security (PostgreSQL database-level access policy) |
| **RVO** | Reciprocal Velocity Obstacles |
| **SDK** | Software Development Kit |
| **SFM** | Social Force Model |
| **SOS** | Save Our Souls (international distress and emergency call signal) |
| **SSR** | Server-Side Rendering |
| **SVG** | Scalable Vector Graphics |
| **UI / UX** | User Interface / User Experience |
| **VOC** | Volatile Organic Compounds |
| **VR / AR** | Virtual Reality / Augmented Reality |
| **WSN** | Wireless Sensor Network |
| **XP** | Experience Points (gamified educational progression metric) |

---

## CONTENTS

| Section / Chapter | Title | Page No. |
| :---: | :--- | :---: |
| | **Title Page** | i |
| | **Certificate** | ii |
| | **Declaration** | iii |
| | **Acknowledgement** | iv |
| | **Abstract** | v |
| | **List of Symbols and Abbreviations** | vi |
| | **Contents** | vii |
| **Chapter 1** | **Introduction** | **1** |
| 1.1 | Context and Background of Disaster Risk Reduction | 1 |
| 1.2 | The Problem in Educational Institutions | 2 |
| 1.3 | Role of Interactive Simulation and Technology | 3 |
| 1.4 | ReadySphere System Overview and Explicit Scope | 4 |
| 1.5 | Target Stakeholders and Beneficiaries | 5 |
| 1.6 | Report Organization | 6 |
| **Chapter 2** | **Literature Review** | **7** |
| 2.1 | IoT and Sensor-Driven Emergency Evacuation in Smart Buildings | 7 |
| 2.2 | Indoor Evacuation Modelling, Flow Fields, and Crowd Dynamics | 11 |
| 2.3 | Simulation-Based Learning and Serious Games for Disaster Preparedness | 14 |
| 2.4 | School Disaster Preparedness, Curriculum Integration, and Proactive Attitudes | 16 |
| 2.5 | Comparative Synthesis and Research Gap Analysis | 18 |
| **Chapter 3** | **Identification of the Problem / Scope of the Project** | **20** |
| 3.1 | Identification of the Core Problem | 20 |
| 3.2 | Scope of the ReadySphere Platform | 22 |
| 3.3 | Functional Boundaries and Explicit Non-Goals | 23 |
| 3.4 | User Personas and Operational Bounds | 24 |
| **Chapter 4** | **Proposed Idea / Solution** | **26** |
| 4.1 | Conceptual Architectural Overview | 26 |
| 4.2 | The Triad Educational Methodology: Learn, Simulate, Assess | 27 |
| 4.3 | Five Disaster-Preparedness Subsystems | 28 |
| 4.4 | 2D Canvas and SVG Digital Twin Floor-Plan Engine | 30 |
| 4.5 | Virtual IoT Multi-Sensor Telemetry Bus | 31 |
| 4.6 | Resilient Data Persistence Architecture | 32 |
| **Chapter 5** | **Objectives** | **34** |
| 5.1 | Primary Project Objectives | 34 |
| 5.2 | Secondary Technical and Pedagogical Objectives | 35 |
| **Chapter 6** | **Process / Methodology** | **37** |
| 6.1 | Identify Customer and User Needs Through Design Thinking Methods | 37 |
| 6.2 | Translate Customer Needs into the Proposed Product | 41 |
| 6.3 | Specification of the Product | 43 |
| 6.4 | Design the Solution for Customer Needs | 47 |
| 6.5 | Process / Flow / Design Diagrams | 53 |
| **Chapter 7** | **Requirements** | **59** |
| 7.1 | Hardware Requirements | 59 |
| 7.2 | Software Requirements | 60 |
| 7.3 | Datasets and Domain Configurations | 61 |
| 7.4 | Technologies and Tools | 63 |
| **Chapter 8** | **Novelty of the Proposed Idea / Project** | **66** |
| 8.1 | Direct Comparison with Existing Safety Approaches | 66 |
| 8.2 | Key Technical and Architectural Innovations | 68 |
| **Chapter 9** | **Experimentation** | **71** |
| 9.1 | Experimental Setup and Test Strategy | 71 |
| 9.2 | Test Suite 1: TypeScript Static Type Analysis | 72 |
| 9.3 | Test Suite 2: Vitest Automated Regression Test Suite | 73 |
| 9.4 | Test Suite 3: Evacuation Flow-Field Pathfinding & Obstacle Avoidance | 75 |
| 9.5 | Test Suite 4: Dynamic Dijkstra Alternate Route Bypass Recalculation | 77 |
| 9.6 | Test Suite 5: Virtual IoT Sensor Telemetry Responsiveness | 79 |
| 9.7 | Test Suite 6: Database Graceful Fallback & Missing Column Audit | 81 |
| 9.8 | Test Suite 7: Guest SessionStorage Persistence Across Browser Reloads | 83 |
| 9.9 | Test Suite 8: Frontend Route Protection & Security Guards | 85 |
| 9.10 | Test Suite 9: Responsive Viewport Scaling & UI Layout | 86 |
| 9.11 | Test Suite 10: Production SSR Build & Nitro Cloudflare Bundling | 88 |
| **Chapter 10** | **Results and Discussion** | **90** |
| 10.1 | Summary of Verification Outcomes | 90 |
| 10.2 | Simulation Scenario Verification Breakdown (4 Verified vs. 8 Partial) | 92 |
| 10.3 | Computational Latency and Runtime Performance | 95 |
| 10.4 | Discussion of Technical Trade-Offs and Known Limitations | 97 |
| **Chapter 11** | **Conclusion and Future Directions** | **101** |
| 11.1 | Project Summary and Achievements | 101 |
| 11.2 | Key Engineering Insights and Lessons Learned | 102 |
| 11.3 | Future Roadmap and Enhancements | 104 |
| **Chapter 12** | **References (IEEE Format)** | **107** |
| **Chapter 13** | **Source Code** | **111** |
| 13.1 | Repository Structure and Access | 111 |
| 13.2 | Core Representative Implementation Snippets | 113 |
| 13.3 | Security, Integrity, and Safe Credential Handling | 120 |
| **Chapter 14** | **Submission Page of the Paper** | **122** |
| **Chapter 15** | **Plagiarism Report** | **124** |

---

## LIST OF FIGURES

| Figure No. | Caption / Description | Reference Page |
| :---: | :--- | :---: |
| **Figure 4.1** | ReadySphere High-Level System Architecture and Component Layers | 27 |
| **Figure 6.1** | Design Thinking 5-Stage Framework Applied to Campus Disaster Education | 38 |
| **Figure 6.2** | End-to-End System Workflow from Entry to Debrief Completion | 54 |
| **Figure 6.3** | Indoor Evacuation Flow-Field Navigation & Dijkstra Alternate Route Logic | 56 |
| **Figure 6.4** | Multi-Hazard Virtual IoT Sensor Telemetry Bus Architecture | 57 |
| **Figure 6.5** | Relational Entity-Relationship Diagram for Campus Safety Management | 58 |
| **Figure 9.1** | Student Dashboard in Guest Demonstration Mode | 74 |
| **Figure 9.2** | Multi-Hazard Learning Hub Interface | 76 |
| **Figure 9.3** | Science Lab Fire 2D Continuous Flow-Field Simulation with Active Bypass Route | 78 |
| **Figure 9.4** | Post-Simulation Interactive Debrief Modal with Clearance Rating | 84 |
| **Figure 9.5** | Teacher Portal Access Interception and Route Guard Screen | 86 |
| **Figure 9.6** | Mobile Responsive Viewport (375×812 px) on iPhone Dimensions | 87 |

---

## LIST OF TABLES

| Table No. | Title / Description | Reference Page |
| :---: | :--- | :---: |
| **Table 2.1** | Synthesis of Prior Literature and Comparative Feature Matrix | 19 |
| **Table 4.1** | ReadySphere 40-Lesson Canonical Curriculum Structure across 5 Modules | 29 |
| **Table 6.1** | Traceability Matrix: Mapping Customer Needs to System Features | 42 |
| **Table 6.2** | Virtual IoT Telemetry Sensor Specifications and Operational Ranges | 52 |
| **Table 7.1** | Development, Client, and Hosting Hardware Specifications | 59 |
| **Table 7.2** | Production and Development Software Stack Specifications | 61 |
| **Table 8.1** | Feature Comparison: Traditional Methods, High-End VR, and ReadySphere | 67 |
| **Table 9.1** | Vitest Regression Test Suite Breakdown across 18 Test Files | 74 |
| **Table 10.1** | ReadySphere Milestone 7.7 Headline Verification Summary Table | 91 |
| **Table 10.2** | Twelve-Scenario Comprehensive Verification Audit Matrix | 93 |
| **Table 10.3** | Computational Latency Benchmarks for Core Engine Operations | 96 |

