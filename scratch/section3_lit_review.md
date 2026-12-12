# CHAPTER 2: LITERATURE REVIEW

The development of an effective educational disaster preparedness and evacuation platform requires insights from multiple computer science and engineering disciplines: Wireless Sensor Networks (WSNs), the Internet of Things (IoT), crowd evacuation dynamics, graph pathfinding algorithms, and computer-assisted pedagogical serious gaming. This chapter reviews 11 credible, peer-reviewed academic publications from IEEE, Elsevier, and other authoritative sources, examining their contributions, limitations, and direct relevance to ReadySphere.

### 2.1 IoT and Sensor-Driven Emergency Evacuation in Smart Buildings

#### Paper 1: An Intelligent Indoor Emergency Evacuation System Using IoT-Enabled WSNs for Smart Buildings
- **Authors:** Archana Ojha, Anshul Jindal, and Prasenjit Chanak
- **Publication Details:** *IEEE Internet of Things Journal*, vol. 11, no. 5, pp. 8838–8847, March 1, 2024, doi: 10.1109/JIOT.2023.3321646.
- **Abstract and Purpose:** This paper addresses the acute danger of fire outbreaks in complex multi-story buildings where traditional static exit signs often guide evacuees directly toward active hazard zones. The authors propose an intelligent emergency evacuation system that integrates a low-power wireless sensor network (WSN) with a dynamic pathfinding framework. Sensors continuously measure temperature, smoke concentration, and flame presence, feeding live environmental metrics into an edge-computing cluster that dynamically recalculates safest egress routes for building occupants.
- **Accomplishments:** The proposed framework achieved a 28% reduction in total evacuation time compared to static Dijkstra-based benchmarks in multi-floor simulation models. The authors developed an adaptive edge-weighting cost function that penalizes paths passing through high-temperature corridors and successfully avoids bottlenecks by distributing evacuees across multiple available exits.
- **Limitations:** The system relies entirely on a continuous physical WSN hardware deployment and constant internet connectivity. The authors assume building occupants possess dedicated mobile tracking hardware or smartphones capable of receiving local RF beacons. Furthermore, the framework does not provide an interactive educational interface to train occupants prior to an incident; it functions purely as a reactive runtime guidance engine.
- **Scope and Relation to ReadySphere:** Ojha et al.'s mathematical formulation of dynamic edge-weight penalties based on environmental sensor thresholds directly informs ReadySphere’s dynamic rerouting logic. In ReadySphere, when simulated sensor nodes report critical smoke or temperature spikes, the evacuation graph immediately re-weights edge costs, demonstrating to students how automated hazard detection alters safe egress routes.

#### Paper 2: Emergency Evacuation System for Clogging-Free and Shortest-Safe Path Navigation With IoT-Enabled WSNs
- **Authors:** Anshul Jindal, Vaibhav Agarwal, and Prasenjit Chanak
- **Publication Details:** *IEEE Internet of Things Journal*, vol. 9, no. 13, pp. 10424–10433, July 1, 2022, doi: 10.1109/JIOT.2021.3135541.
- **Abstract and Purpose:** In rapid building evacuations, the shortest geometric path to an exit frequently suffers from severe human congestion and bottlenecking at narrow doorways and stairwells. This paper proposes a clogging-free shortest-safe path navigation algorithm. By deploying IoT nodes equipped with passive infrared (PIR) and environmental sensors, the system estimates localized occupant density and hazard intensity simultaneously, computing alternative evacuation routes that balance travel distance against queue delays.
- **Accomplishments:** The algorithm successfully prevented physical crushing and severe stampede conditions in simulated high-density building models. Through dynamic flow balancing, the system minimized the maximum exit clearance time by up to 34% compared to standard shortest-path algorithms.
- **Limitations:** The framework focuses exclusively on the algorithmic optimization of crowd flow and assumes perfect occupant compliance with digital signage instructions. It does not address human behavioral panic, irrational backtracking, or the psychological training required to prepare individuals for crisis conditions.
- **Scope and Relation to ReadySphere:** Jindal et al.’s insights into doorway bottlenecking and queue formation are directly implemented in ReadySphere’s 2D continuous simulation engine. ReadySphere models doorway deceleration and lateral queue formation when multiple evacuee agents attempt to traverse narrow classroom exits simultaneously, providing learners with a clear visual demonstration of why orderly egress is vital.

#### Paper 3: Emergency Management in Smart Campus: Case Studies and Future Directions
- **Authors:** Giovanni Delnevo, Silvia Mirri, Paola Salomoni, and Vittorio Ghini
- **Publication Details:** In *Proceedings of the 2023 International Conference on Information and Communication Technologies for Disaster Management (ICT-DM)*, Cosenza, Italy, 2023, pp. 1–6, doi: 10.1109/ICT-DM58371.2023.10286927.
- **Abstract and Purpose:** This study investigates emergency management systems specifically tailored for higher education smart campuses. The authors analyze multiple real-world university deployment case studies, examining how campus-wide IoT sensor networks, web-based central dashboards, and mobile notification systems can be integrated to handle structural fires, severe weather, and medical emergencies across geographically dispersed academic buildings.
- **Accomplishments:** The paper articulates a comprehensive reference architecture for smart campus emergency management. It emphasizes the necessity of web-based cross-platform portals that allow institutional safety administrators to monitor multiple blocks simultaneously while broadcasting actionable alerts to students.
- **Limitations:** The paper presents high-level architectural surveys and case studies rather than a single unified open-source implementation. It highlights that high infrastructural costs and integration friction between legacy university databases often hinder production adoption.
- **Scope and Relation to ReadySphere:** Delnevo et al.’s smart campus architecture strongly validates ReadySphere’s institutional design. ReadySphere adopts their recommended multi-role paradigm (distinguishing students, teachers, and campus administrators) and implements an integrated multi-hazard campus dashboard centered around the Alliance University Central Campus demonstration model.

#### Paper 4: Intelligent Campus Safety Management Using IoT and CNNs for Surveillance, Access, and Emergency Response
- **Authors:** V. Sasirekha, S. Hemalatha, R. Rajmohan, and P. Pavithra
- **Publication Details:** In *Proceedings of the 2024 3rd International Conference for Innovation in Technology (INOCON)*, Bangalore, India, 2024, pp. 1–6.
- **Abstract and Purpose:** This paper presents an integrated campus safety framework combining edge IoT sensor nodes with Convolutional Neural Networks (CNNs) to enhance campus surveillance, unauthorized access detection, and automated emergency response. The system uses microcontrollers tied to flame and smoke sensors alongside IP cameras to detect early signs of fire and trigger automated campus alerts.
- **Accomplishments:** The authors demonstrated an automated alert pipeline that detects localized fire hazards within 3.2 seconds of sensor threshold breach and transmits automated SMS/email alerts to campus security teams.
- **Limitations:** The computer vision and deep learning inference modules demand substantial edge computing hardware (GPUs/TPUs) across campus nodes, making full deployment cost-prohibitive for standard public schools and colleges. Additionally, the system lacks any student-facing educational or drill simulation components.
- **Scope and Relation to ReadySphere:** Sasirekha et al. establish the importance of rapid threshold detection and multi-sensor alert pipelines in academic environments. ReadySphere simulates this sensor alert pipeline through its Virtual IoT Telemetry Hub, allowing students to observe how sensor threshold breaches instantly trigger campus-wide visual alert banners and audio alarms.

#### Paper 5: Design and Implementation of a LoRa & IoT-Based Fire Detection and Alert System
- **Authors:** Praveen Kumar Malik, Richard Roges, B. V. Kumar, Mayank Shukla, Isha Gupta, and Saurabh Pandey
- **Publication Details:** In *Proceedings of the 2023 3rd International Conference on Advancement in Electronics and Communication Engineering (AECE)*, Ghaziabad, India, 2023, pp. 115–119.
- **Abstract and Purpose:** In large campus environments, standard Wi-Fi or cellular networks can fail during structural fires due to power grid failure or physical damage to networking equipment. This paper develops a fire detection and alert system utilizing Long Range (LoRa) radio frequency communication coupled with MQ-2 smoke and DHT11 temperature sensors, ensuring robust telemetry transmission over several kilometers without internet dependency.
- **Accomplishments:** The authors successfully transmitted fire alert packets over an 8-kilometer non-line-of-sight range on a university campus with under 2 seconds of latency, proving that low-bandwidth radio networks can survive local infrastructure collapse.
- **Limitations:** The system is restricted to raw sensor transmission and hardware alerting (buzzers and LED indicators). It does not provide any indoor spatial mapping, dynamic evacuation path calculation, or student training software.
- **Scope and Relation to ReadySphere:** Malik et al. highlight that disaster systems must remain operational even when cloud or network infrastructure is compromised. ReadySphere mirrors this design philosophy by implementing client-side persistence in `sessionStorage` and local flow-field pathfinding that run entirely in the user’s browser without requiring continuous server connectivity during drills.

#### Paper 6: A Privacy-Preserving IoT-Based Fire Detector
- **Authors:** Abdulaziz H. Altowaijri, Mohammed S. Alfaifi, Tariq A. Alshawi, Ayyub B. Ibrahim, and Saleh A. Alshebeili
- **Publication Details:** *IEEE Access*, vol. 9, pp. 51393–51402, 2021, doi: 10.1109/ACCESS.2021.3069588.
- **Abstract and Purpose:** As educational and commercial buildings deploy dense networks of environmental and occupancy sensors, serious privacy concerns arise regarding the tracking of individual occupant movements and room occupancy. This paper proposes a lightweight, privacy-preserving cryptographic framework for IoT fire detectors that aggregates environmental telemetry (smoke, temperature, optical flame) without exposing personal occupant identifiers.
- **Accomplishments:** The proposed cryptographic scheme achieved robust end-to-end authentication and integrity verification of sensor packets with minimal computational overhead on resource-constrained microcontrollers.
- **Limitations:** The research is strictly confined to cryptographic protocol design and network security metrics. It does not address building evacuation dynamics, user interface design, or disaster education.
- **Scope and Relation to ReadySphere:** Altowaijri et al.’s emphasis on user privacy and data security aligns with ReadySphere’s security architecture. ReadySphere strictly enforces database Row Level Security (RLS) policies and role-based access control, ensuring that student learning data and campus telemetry cannot be accessed across tenant boundaries.

---

### 2.2 Indoor Evacuation Modelling, Flow Fields, and Crowd Dynamics

#### Paper 7: Directing Crowd Simulations Using Navigation Fields
- **Authors:** Sachin Patil, Jur van den Berg, Sean Curtis, Ming C. Lin, and Dinesh Manocha
- **Publication Details:** *IEEE Transactions on Visualization and Computer Graphics*, vol. 17, no. 2, pp. 244–254, Feb. 2011, doi: 10.1109/TVCG.2010.33.
- **Abstract and Purpose:** Simulating thousands of individual evacuees in complex architectural environments using individual pathfinding algorithms (such as repeated $A^*$ queries) creates prohibitive computational bottlenecks. This landmark paper presents a continuum navigation field framework. By discretizing the spatial environment into a regular 2D grid and calculating global potential fields and directional flow vectors toward goal exits, large heterogeneous crowds can be steered smoothly in real time while local collision avoidance is handled via reactive velocity obstacles.
- **Accomplishments:** The authors demonstrated real-time steering of crowds exceeding 10,000 agents around complex static and dynamic obstacles at interactive frame rates (>30 FPS) without requiring individual agent path replanning.
- **Limitations:** The paper focuses on high-end desktop workstation graphics simulation. It does not consider lightweight web browser execution, educational gamification, or integration with environmental IoT hazard telemetry.
- **Scope and Relation to ReadySphere:** Patil et al.’s continuum navigation field methodology forms the theoretical and algorithmic backbone of ReadySphere’s 2D continuous simulation engine (`flow-field.ts`). ReadySphere discretizes the campus canvas into a 50×27 cell grid, calculates breadth-first distance fields from active exits, and computes normalized gradient vectors that smoothly steer autonomous evacuee particles around lab benches and walls.

#### Paper 8: Social Force Model for Pedestrian Dynamics & Simulating Dynamical Features of Escape Panic
- **Authors:** Dirk Helbing and Peter Molnar (1995); Dirk Helbing, Illés Farkas, and Tamás Vicsek (2000)
- **Publication Details:** 
  1. *Physical Review E*, vol. 51, no. 5, pp. 4282–4286, May 1995, doi: 10.1103/PhysRevE.51.4282.
  2. *Nature*, vol. 407, pp. 487–490, Sept. 2000, doi: 10.1038/35035023.
- **Abstract and Purpose:** These foundational works introduced the Social Force Model (SFM) to describe pedestrian movement and panic escape dynamics. Helbing et al. model human movement as a balance of physical forces (body compression, friction) and socio-psychological forces (desire to reach a destination at a preferred velocity, repulsion from walls and other pedestrians). The 2000 *Nature* paper revealed critical emergent phenomena during panic, such as the "faster-is-slower" effect, jamming at exits, and arching bottleneck patterns.
- **Accomplishments:** The SFM successfully reproduced real-world crowd phenomena that discrete cellular automata could not capture, establishing a mathematical basis for evaluating building doorway widths, escape corridor capacities, and emergency egress bottlenecks.
- **Limitations:** Full continuous numerical integration of the SFM differential equations across dense crowds is computationally expensive and susceptible to numerical instability when executed within standard client-side JavaScript runtimes.
- **Scope and Relation to ReadySphere:** ReadySphere incorporates the core behavioral principles of the Social Force Model into its client-side agent physics engine (`agent-engine.ts`). ReadySphere implements soft inter-agent repulsion forces, obstacle collision clamping with smooth lateral slide, and doorway bottleneck deceleration, allowing students to observe visual congestion and understand why pushing during an evacuation actually impedes exit velocity.

---

### 2.3 Simulation-Based Learning and Serious Games for Disaster Preparedness

#### Paper 9: Assessing the Effectiveness of a Serious Game for Enhancing Earthquake Preparedness
- **Authors:** Vincentius Tristan Chandra, Justin Ignatius Tjitra, Muhamad Fajar Nadril, and Galih Dea Pratama
- **Publication Details:** In *Proceedings of the 2025 International Conference on Information and Communication Technology (ICoICT)*, IEEE, 2025.
- **Abstract and Purpose:** Physical earthquake drills often fail to instill proper behavioral reflexes among young students. This study assesses the educational effectiveness of an interactive 3D serious game titled *D.C.H.S* (Drop, Cover, Hold, Swing) designed to teach primary and secondary students the fundamental actions required during sudden seismic shaking. The authors conducted pre-test and post-test empirical evaluations to measure knowledge retention and spatial decision accuracy.
- **Accomplishments:** The empirical evaluation demonstrated a statistically significant 38% increase in safety knowledge retention and protocol recognition among students who engaged with the serious game compared to a control group that received standard paper-based lecture instruction.
- **Limitations:** The serious game was developed in the Unity 3D engine, requiring multi-gigabyte client installations and dedicated graphics hardware, which severely restricts deployment in resource-constrained schools with low-spec computers or tablets.
- **Scope and Relation to ReadySphere:** Chandra et al.’s findings confirm that interactive simulation dramatically outperforms static instruction for disaster safety training. ReadySphere takes this pedagogical insight and translates it into a zero-installation, browser-native web platform. ReadySphere’s Earthquake Classroom drill (`sim-quake-1`) interactively guides students through the exact "Drop, Cover, and Hold" sequence, main electrical shutoff, and door wedge placement without requiring any external game engine installation.

---

### 2.4 School Disaster Preparedness, Curriculum Integration, and Proactive Attitudes

#### Paper 10: Pathways to Disaster Risk Reduction Education Integration in Schools: Insights from SPAB Evaluation
- **Authors:** Avianto Amri, Jonatan A. Lassa, Yusra Tebe, Nuraini Rahma Hanifa, Joy Jacqueline Pereira, and S. Sagala
- **Publication Details:** *International Journal of Disaster Risk Reduction*, vol. 74, p. 102914, May 2022, doi: 10.1016/j.ijdrr.2022.102914.
- **Abstract and Purpose:** Integrating disaster risk reduction (DRR) education into formal school curricula is recognized globally as vital, yet implementation often faces systemic barriers. This study evaluates the Safe Schools (SPAB) program, analyzing how disaster education can transition from sporadic extracurricular activities into structured, continuous academic curricula that actively engage teachers, school heads, and local communities.
- **Accomplishments:** The authors identified three core structural pathways for sustainable disaster education: institutional policy integration, teacher capacity building, and experiential, child-centered learning activities. They demonstrated that continuous curricular exposure yields significantly higher institutional resilience than standalone annual drills.
- **Limitations:** The paper focuses on policy frameworks and qualitative institutional analysis. It does not provide digital software tools, simulation platforms, or technical architectures to support schools in executing continuous digital disaster training.
- **Scope and Relation to ReadySphere:** Amri et al. emphasize that safety training must be integrated into a structured, modular curriculum rather than treated as a one-time demonstration. ReadySphere embodies this principle by providing a comprehensive 40-lesson canonical curriculum covering five distinct hazard areas, complete with progress tracking, teacher monitoring, and student achievements.

#### Paper 11: Disaster Risk Reduction Education That Enhances the Proactive Attitudes of Learners: A Bridge Between Knowledge and Behavior
- **Authors:** Genta Nakano and Katsuya Yamori
- **Publication Details:** *International Journal of Disaster Risk Reduction*, vol. 54, p. 102020, Feb. 2021, doi: 10.1016/j.ijdrr.2020.102020.
- **Abstract and Purpose:** A major paradox in disaster education is the "knowledge-action gap": individuals who score highly on theoretical safety quizzes frequently fail to take appropriate, timely action when a real disaster occurs. This study investigates instructional methodologies designed to bridge this gap by cultivating proactive, autonomous decision-making attitudes among students through scenario-based dilemma workshops and interactive exercises.
- **Accomplishments:** The authors demonstrated that confronting students with ambiguous, evolving scenario choices (such as choosing between an immediate primary exit vs. an alternative route when smoke is reported) builds situational risk perception and proactive behavioral readiness far more effectively than passive rote memorization.
- **Limitations:** The workshops evaluated in the study were conducted manually in physical classrooms using paper cards and verbal discussion, which limits scalability and prevents automated quantitative tracking across thousands of learners.
- **Scope and Relation to ReadySphere:** Nakano and Yamori’s focus on closing the knowledge-action gap directly inspires ReadySphere’s simulation debrief and checkpoint mechanics. In ReadySphere’s Blocked Stairwell and Science Lab Fire drills, students encounter interactive decision checkpoints (such as `chk_smoke_behavior`), where they must choose whether to crawl low under smoke or divert to an alternative stairwell, directly cultivating proactive spatial reflexes.

---

### 2.5 Comparative Synthesis and Research Gap Analysis

Table 2.1 synthesizes the reviewed literature and compares existing academic and commercial paradigms against ReadySphere across six critical capabilities.

**Table 2.1: Synthesis of Prior Literature and Comparative Feature Matrix**

| Reference / Study | Primary Domain | Browser-Native Zero Install | Multi-Hazard Scope (5 Hazards) | Dynamic Rerouting Engine | Virtual IoT Telemetry Bus | Multi-Tenant RBAC/RLS | Interactive Gamified Debrief |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Ojha et al. (2024)** [1] | IoT Smart Evacuation | No (Hardware) | No (Fire Only) | Yes (Dijkstra) | Physical WSN | No | No |
| **Jindal et al. (2022)** [2] | Clogging-Free Egress | No (Hardware) | No (Fire Only) | Yes (Queue Bal) | Physical WSN | No | No |
| **Delnevo et al. (2023)** [3] | Smart Campus Safety | Partial (Dashboard) | Partial (Multi) | No | Physical IoT | No | No |
| **Patil et al. (2011)** [7] | Navigation Fields | No (C++ / GPU) | No (General) | Yes (Nav Fields) | No | No | No |
| **Chandra et al. (2025)** [9] | Serious Games | No (Unity 3D) | No (Quake Only) | No | No | No | Yes (XP/Scores) |
| **Amri et al. (2022)** [10] | School Curriculum | No (Manual Policy) | Yes (Multi) | No | No | No | No |
| **ReadySphere (Proposed)** | Integrated EdTech Platform | **Yes (React/Vite)** | **Yes (Fire, Quake, Flood, Cyclone, First Aid)** | **Yes (Flow-Field + Dijkstra Bypass)** | **Yes (10-Node Virtual Bus)** | **Yes (PostgreSQL RLS / RBAC)** | **Yes (Honest Zero + Debrief)** |

#### Identified Research Gaps

The literature survey reveals three critical research and engineering gaps:

1. **The Infrastructure Barrier:** Prior IoT and smart evacuation systems (Ojha et al., Jindal et al., Malik et al.) require costly physical sensor hardware and continuous wireless infrastructure. No existing framework provides a virtualized, software-driven sensor bus that allows students to experiment with environmental hazard thresholds directly within a web browser without hardware investment.
2. **The Hardware-Heavy Simulation Divide:** State-of-the-art evacuation simulators and serious games (Patil et al., Chandra et al.) rely on heavy native C++ engines or commercial 3D game packages (Unity, Unreal Engine). These tools cannot run within standard school computer lab web browsers or on mobile devices.
3. **The Disconnect Between Curriculum and Simulation:** Educational studies (Amri et al., Nakano & Yamori) emphasize structured curricular progression, while technical studies (Ojha et al., Patil et al.) focus purely on mathematical pathfinding. Existing platforms fail to unify canonical multi-hazard classroom lessons with real-time, interactive 2D spatial simulations and objective debrief assessments.

ReadySphere directly addresses these research gaps by delivering an accessible, browser-native platform that unifies a 40-lesson curriculum, a continuous 2D flow-field evacuation simulator with dynamic Dijkstra bypass rerouting, and an interactive virtual IoT telemetry bus.

