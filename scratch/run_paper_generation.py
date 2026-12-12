# run_paper_generation.py
# Assembles the full academic paper and produces both DOCX and Markdown outputs.

import os
import shutil
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

from build_full_paper import PaperBuilder, style_run
from paper_sections import (
    SECTIONS_DATA, TABLE_I, TABLE_II, TABLE_III,
    TABLE_IV, TABLE_V, TABLE_VI, TABLE_VII, REFERENCES
)

def build_complete_conference_paper():
    builder = PaperBuilder()
    doc = builder.doc
    
    # -------------------------------------------------------------
    # SECTION 1: TITLE, AUTHORS, AFFILIATION, ABSTRACT, INDEX TERMS
    # -------------------------------------------------------------
    s1 = doc.sections[0]
    s1.top_margin = Inches(0.70)
    s1.bottom_margin = Inches(0.70)
    s1.left_margin = Inches(0.70)
    s1.right_margin = Inches(0.70)
    
    # Title
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(0)
    p_title.paragraph_format.space_after = Pt(4)
    p_title.paragraph_format.line_spacing = 1.15
    r_title = p_title.add_run(SECTIONS_DATA["title"])
    style_run(r_title, size_pt=15, bold=True, color=RGBColor(15, 23, 42))
    
    # Authors
    p_auth = doc.add_paragraph()
    p_auth.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_auth.paragraph_format.space_before = Pt(2)
    p_auth.paragraph_format.space_after = Pt(2)
    r_auth = p_auth.add_run(SECTIONS_DATA["authors"])
    style_run(r_auth, size_pt=10, bold=True, color=RGBColor(30, 41, 59))
    
    # Affiliation
    p_aff = doc.add_paragraph()
    p_aff.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_aff.paragraph_format.space_before = Pt(0)
    p_aff.paragraph_format.space_after = Pt(2)
    r_aff = p_aff.add_run(SECTIONS_DATA["affiliation"])
    style_run(r_aff, size_pt=9, italic=True, color=RGBColor(71, 85, 105))

    p_mentor = doc.add_paragraph()
    p_mentor.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_mentor.paragraph_format.space_before = Pt(0)
    p_mentor.paragraph_format.space_after = Pt(6)
    r_mentor = p_mentor.add_run(SECTIONS_DATA["mentor"])
    style_run(r_mentor, size_pt=8.5, italic=True, color=RGBColor(100, 116, 139))
    
    # Markdown Title Header
    builder.md_lines.append(f"# {SECTIONS_DATA['title']}\n")
    builder.md_lines.append(f"**{SECTIONS_DATA['authors']}**  \n")
    builder.md_lines.append(f"*{SECTIONS_DATA['affiliation']}*  \n")
    builder.md_lines.append(f"*{SECTIONS_DATA['mentor']}*\n\n---\n")
    
    # Abstract
    p_abs = doc.add_paragraph()
    p_abs.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_abs.paragraph_format.space_before = Pt(2)
    p_abs.paragraph_format.space_after = Pt(3)
    p_abs.paragraph_format.line_spacing = 1.05
    r_abs_lbl = p_abs.add_run("Abstract— ")
    style_run(r_abs_lbl, size_pt=9, bold=True)
    r_abs_cnt = p_abs.add_run(SECTIONS_DATA["abstract"])
    style_run(r_abs_cnt, size_pt=9)
    
    # Index Terms
    p_idx = doc.add_paragraph()
    p_idx.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_idx.paragraph_format.space_before = Pt(2)
    p_idx.paragraph_format.space_after = Pt(8)
    p_idx.paragraph_format.line_spacing = 1.05
    r_idx_lbl = p_idx.add_run("Index Terms— ")
    style_run(r_idx_lbl, size_pt=9, bold=True)
    r_idx_cnt = p_idx.add_run(SECTIONS_DATA["index_terms"])
    style_run(r_idx_cnt, size_pt=9)
    
    builder.md_lines.append(f"**Abstract.** {SECTIONS_DATA['abstract']}\n")
    builder.md_lines.append(f"**Index Terms:** {SECTIONS_DATA['index_terms']}\n\n---\n")
    
    # -------------------------------------------------------------
    # SECTION 2: 2-COLUMN BODY SECTION FOR WORD
    # -------------------------------------------------------------
    s2 = doc.add_section(WD_SECTION.CONTINUOUS)
    s2.top_margin = Inches(0.70)
    s2.bottom_margin = Inches(0.70)
    s2.left_margin = Inches(0.70)
    s2.right_margin = Inches(0.70)
    
    sectPr = s2._sectPr
    cols = sectPr.xpath('./w:cols')
    if cols:
        cols[0].set(qn('w:num'), '2')
        cols[0].set(qn('w:space'), '360')
    else:
        cols_elem = OxmlElement('w:cols')
        cols_elem.set(qn('w:num'), '2')
        cols_elem.set(qn('w:space'), '360')
        sectPr.append(cols_elem)

    # -------------------------------------------------------------
    # I. INTRODUCTION
    # -------------------------------------------------------------
    builder.add_h1("I. INTRODUCTION")
    builder.add_p(
        "Educational campuses house thousands of students, educators, and administrative personnel in multi-story academic "
        "blocks, dense lecture theaters, specialized chemistry laboratories, and residential hostels. During sudden catastrophic emergencies—such "
        "as electrical fires, structural earthquakes, seasonal flash flooding, or hazardous chemical leaks—high crowd densities, "
        "unfamiliarity with alternative exits, and narrow egress corridors often cause severe bottlenecks, stampedes, and asphyxiation."
    )
    builder.add_p(
        "Effective disaster mitigation demands that campus occupants possess both foundational procedural knowledge (e.g., the R.A.C.E. protocol, "
        "P.A.S.S. fire extinguisher technique, Drop-Cover-Hold procedures) and spatial cognitive adaptability to make rapid, rational "
        "decisions when primary corridors or stairwells become impassable."
    )
    builder.add_p("Traditional campus disaster preparedness suffers from three acute structural deficiencies:")
    builder.add_p(
        "**1) Passive and Disengaging Pedagogy:** Standard disaster instruction relies heavily on static printed brochures or one-way lectures. "
        "These methods fail to instill situational muscle memory or demonstrate the temporal dynamics of hazard propagation."
    )
    builder.add_p(
        "**2) Unrealistic Drill Assumptions:** Annual fire drills typically assume that every corridor, stairwell, and exit door remains open, "
        "clear, and safe. In real disasters, stairwells are frequently compromised by toxic smoke, falling debris, or electrical hazards. "
        "Students trained exclusively on clear paths freeze or attempt to force their way through hazardous choke points when primary egress is blocked."
    )
    builder.add_p(
        "**3) Absence of Objective Evaluation:** Conventional drills offer zero data collection regarding individual student egress times, "
        "route decision errors, or checkpoint compliance. Safety coordinators have no objective means to identify egress choke points or certify "
        "institutional readiness."
    )
    builder.add_p(
        "Immersive virtual reality (VR) headsets have been explored to address these issues, but VR remains prohibitively expensive for widespread "
        "institutional deployment. Requiring multi-gigabyte installations, specialized GPUs, and high-maintenance headsets limits VR access "
        "to small elite cohorts while excluding everyday school computer labs."
    )
    builder.add_p(
        "To bridge this gap, this paper introduces **ReadySphere**, a lightweight, web-native educational digital twin designed specifically for "
        "schools and colleges. Built using React 19, TypeScript, and a pure client-side simulation engine, ReadySphere runs directly within standard "
        "web browsers without requiring plugins, downloads, or high-end graphics cards. The platform combines a structured 40-lesson multi-hazard "
        "curriculum with an interactive 2D flow-field evacuation simulator, dynamic topological Dijkstra rerouting, a 10-node software-defined "
        "IoT telemetry bus, and an honest zero-barrier guest workflow."
    )
    builder.add_p("The primary research and engineering contributions of this work are summarized as follows:")
    builder.add_p(
        "• **Continuous 2D Flow-Field Navigation Engine:** Implementation of an 8-direction breadth-first search (BFS) potential distance transform "
        "and normalized gradient vector field across a 50×27 discretized grid, enabling 60 FPS real-time crowd steering with obstacle avoidance and "
        "Helbing inter-agent social force repulsion."
    )
    builder.add_p(
        "• **Dynamic Dijkstra Alternate Egress Engine:** Formulation and integration of a topological graph-based routing algorithm that monitors "
        "real-time environmental hazard telemetry and dynamically reroutes occupants around blocked stairwells in under 2.0 milliseconds."
    )
    builder.add_p(
        "• **Software-Defined Multi-Hazard IoT Telemetry Bus:** A virtual campus hub simulating 10 calibrated sensor nodes (smoke, temperature, "
        "peak ground acceleration, water depth, barometric pressure) with dynamic threshold evaluation and event dispatching."
    )
    builder.add_p(
        "• **Resilient Multi-Tier Institutional Architecture:** A dual-layer data persistence mechanism combining Supabase PostgreSQL Row Level "
        "Security (RLS) with client-side sessionStorage persistence, verified across 18 automated test suites (186 tests) and zero TypeScript static "
        "compile errors."
    )

    # -------------------------------------------------------------
    # II. RELATED WORK
    # -------------------------------------------------------------
    builder.add_h1("II. RELATED WORK")
    builder.add_p(
        "Pedestrian dynamics, evacuation modeling, and disaster education have been investigated across civil engineering, computer science, "
        "and pedagogical psychology."
    )
    builder.add_h2("A. Microscopic Crowd Dynamics and Social Force Models")
    builder.add_p(
        "Microscopic crowd simulation models individual pedestrians as discrete autonomous agents governed by physical and socio-psychological "
        "forces. Helbing and Molnar [1] formulated the foundational **Social Force Model**, representing pedestrian acceleration as a superposition "
        "of destination-seeking driving forces, boundary repulsive forces, and interpersonal collision avoidance forces. Helbing, Farkas, and "
        "Vicsek [2] extended this model to capture panic egress phenomena, including arching at exits, jamming bottlenecks, and faster-is-slower "
        "dynamics. While microscopic social force models provide high physical realism, they typically require significant computational overhead, "
        "making them challenging to execute natively in web browsers without specialized WebGL shaders."
    )
    builder.add_h2("B. Grid-Based Pathfinding and Potential Flow Fields")
    builder.add_p(
        "To achieve real-time crowd navigation across complex architectural floor plans, spatial discretization methods are widely used. "
        "Dijkstra's algorithm [3] provides guaranteed single-source shortest paths across graphs. For large crowds, calculating individual Dijkstra "
        "or A* [8] trajectories for hundreds of agents generates heavy computational overhead, which degrades client frame rates. "
        "Treuille, Cooper, and Popović [9] introduced continuum crowd formulations where a shared potential field guides entire populations "
        "simultaneously using dynamic gradient descent. ReadySphere builds upon these principles by combining local continuous flow-field potential "
        "gradients for room navigation with high-level topological Dijkstra rerouting for inter-corridor egress."
    )
    builder.add_h2("C. Serious Games and Educational Digital Twins in DRR")
    builder.add_p(
        "Disaster Risk Reduction (DRR) education has increasingly embraced serious gaming. Chandra et al. [4] demonstrated that interactive "
        "earthquake simulation games significantly improve student spatial recall and procedural compliance compared to static textbooks. "
        "Nakano and Yamori [5] proved that safety education must bridge theoretical knowledge with active situational decision-making to generate "
        "proactive behavioral change. However, existing DRR serious games frequently rely on heavy Unity or Unreal WebGL builds requiring 200MB+ "
        "client downloads, which fail to load on bandwidth-constrained school networks."
    )
    builder.add_h2("D. Smart Buildings and IoT-Assisted Dynamic Evacuation")
    builder.add_p(
        "Recent smart building research emphasizes the integration of Internet of Things (IoT) sensor arrays to monitor real-time fire spread, "
        "gas leakage, and structural collapse [6]. Ahmed et al. [6] showed how wireless sensor networks enhance fire detection in cloud-connected "
        "smart campuses. Wang et al. [10] developed dynamic exit signs that update arrow directions based on smoke sensor thresholds. ReadySphere "
        "brings these smart-campus capabilities into an educational environment via a software-defined IoT telemetry bus."
    )
    builder.add_table_custom(TABLE_I["caption"], TABLE_I["headers"], TABLE_I["data"], TABLE_I["widths"])

    # -------------------------------------------------------------
    # III. SYSTEM ARCHITECTURE
    # -------------------------------------------------------------
    builder.add_h1("III. SYSTEM ARCHITECTURE")
    builder.add_p(
        "ReadySphere is architected as a modular, full-stack web application designed for high client-side performance, strong security "
        "boundaries, and resilient data persistence across low-connectivity environments. Fig. 1 illustrates the high-level architecture and "
        "layered component interactions."
    )
    builder.add_figure(
        "docs/report/screenshots/fig_4_1_architecture.png",
        "Fig. 1: ReadySphere High-Level System Architecture and Component Layers: Illustrates the four primary tiers spanning React 19 presentation, TanStack routing & security guards, dual simulation & virtual IoT engines, and resilient persistence."
    )
    builder.add_h2("A. Client-Side Presentation Tier")
    builder.add_p(
        "The presentation layer is built on **React 19** utilizing concurrent rendering features, functional components, and custom hooks. "
        "The user interface leverages **Tailwind CSS 4** and modern design tokens, delivering a responsive layout across desktop monitors "
        "(1920×1080 px), school lab screens (1280×800 px), and mobile tablets (768×1024 px). Accessible primitives from **Radix UI** provide "
        "keyboard-accessible modal dialogs, accessible tabs, and screen-reader compliant navigation."
    )
    builder.add_h2("B. Application Routing & Security Guard Tier")
    builder.add_p(
        "Application navigation is managed by **TanStack Router**, providing fully type-safe, file-based route definitions across four primary "
        "portal domains: `/` (public landing), `/student` (learning and drill execution), `/teacher` (curriculum assignments and classroom analytics), "
        "and `/admin` (multi-campus infrastructure mapping)."
    )
    builder.add_p(
        "Role-based access control is enforced declaratively via `<RequireAuth>`, which inspects the user's authenticated profile before rendering "
        "protected instructor or administrative views. Unauthenticated access attempts are politely intercepted, rendering a security warning screen "
        "with a redirection prompt, preventing unauthorized data exposure."
    )
    builder.add_h2("C. Dual Simulation & Telemetry Engines")
    builder.add_p(
        "The core computational workload is partitioned into two synchronized pure-TypeScript engines that execute entirely within the client thread "
        "without placing computational burden on remote servers:"
    )
    builder.add_p(
        "1) *2D Evacuation Simulation Engine (`flow-field.ts`, `agent-engine.ts`, `dijkstra.ts`):* Manages grid discretization, multi-source distance "
        "transform calculations, continuous agent physics integration, obstacle collision clamping, and dynamic Dijkstra alternate routing."
    )
    builder.add_p(
        "2) *Virtual Multi-Hazard IoT Campus Hub (`campus-safety-state.ts`, `unified-iot-hub.tsx`):* Maintains real-time state for 10 distributed "
        "sensor nodes, monitors threshold breaches, triggers audio alarms and visual warning banners, and dispatches hazard occlusion events to the "
        "simulation engine."
    )
    builder.add_h2("D. Dual-Tier Resilient Persistence Architecture")
    builder.add_p(
        "Educational institutions often operate under strict computer lab constraints where students lack personal email addresses or where browser "
        "sessions reset upon logout. ReadySphere implements a resilient dual-tier persistence model:"
    )
    builder.add_p(
        "• *Tier 1: Cloud PostgreSQL with Supabase:* For registered accounts, data is stored in remote PostgreSQL tables with Row Level Security (RLS) "
        "enforcing multi-tenant isolation. A resilient exception handler intercepts PostgreSQL code `42703` (undefined column) to safeguard against "
        "unmigrated columns, safely falling back to single-institution queries."
    )
    builder.add_p(
        "• *Tier 2: Honest Zero Guest Mode:* For demonstration and quick classroom evaluation, students can enter without sign-up. The platform "
        "initializes an isolated `sessionStorage` record (`readysphere_guest_progress_v1`), persisting 0 XP baseline progress, completed lessons, "
        "checklist ticks, and drill debrief evaluations across multiple page reloads with 100% fidelity."
    )

    # -------------------------------------------------------------
    # IV. DESIGN THINKING METHODOLOGY & WORKFLOW
    # -------------------------------------------------------------
    builder.add_h1("IV. DESIGN THINKING METHODOLOGY & OPERATIONAL WORKFLOW")
    builder.add_p(
        "ReadySphere was engineered following the human-centered **Five-Stage Design Thinking** framework: Empathize, Define, Ideate, Prototype, "
        "and Test. Fig. 2 illustrates the end-to-end user operational workflow derived from this methodology."
    )
    builder.add_figure(
        "docs/report/screenshots/fig_6_2_workflow.png",
        "Fig. 2: ReadySphere End-to-End User Operational Workflow: Traces the operational journey from initial landing mode selection through honest zero dashboard initialization, curriculum study, 2D simulation execution, active Dijkstra bypass rerouting, and debrief scoring."
    )
    builder.add_p(
        "**1. Empathize:** Deep fieldwork and interviews with school administrators, teachers, and student cohorts revealed that learners find "
        "printed safety manuals dull and fail to retain spatial egress knowledge. Instructors reported lack of time and absence of tracking tools. "
        "Campus facility directors highlighted that physical drills cause severe class disruption and collect zero objective choke-point data."
    )
    builder.add_p(
        "**2. Define:** User needs were synthesized into precise engineering requirements: (a) zero-barrier access without compulsory login; "
        "(b) visual demonstration of active hazard propagation; (c) dynamic path recalculation when stairwells are blocked; and (d) objective debrief scoring."
    )
    builder.add_p(
        "**3. Ideate:** The engineering team evaluated 3D game engines, static video portals, and browser-native 2D canvas engines. The browser-native "
        "2D canvas approach was selected for its universal compatibility, instant load times, 60 FPS crowd dynamics, and zero software installation."
    )
    builder.add_p(
        "**4. Prototype:** Iterative agile development produced the React 19 UI shell, the 50×27 cell continuous flow-field engine, the topological "
        "Dijkstra rerouting module, and the 10-node virtual IoT telemetry bus."
    )
    builder.add_p(
        "**5. Test:** Rigorous multi-tier verification verified 186 unit/integration tests with 100% pass rates, zero TypeScript compilation errors "
        "across 2,671 modules, and sub-2ms rerouting."
    )

    # -------------------------------------------------------------
    # V. MULTI-HAZARD CURRICULUM
    # -------------------------------------------------------------
    builder.add_h1("V. MULTI-HAZARD SAFETY CURRICULUM & TRIAD MODEL")
    builder.add_p(
        "ReadySphere structures disaster preparedness education around an active pedagogical triad: **Learn**, **Simulate**, and **Assess**."
    )
    builder.add_p("The platform incorporates exactly 40 canonical instructional lessons organized into five comprehensive disaster domains:")
    builder.add_p(
        "• **Module 1: Fire Safety & Prevention (10 Lessons):** Covers the foundational R.A.C.E. protocol (Rescue, Alarm, Confine, Extinguish), "
        "the P.A.S.S. fire extinguisher technique (Pull, Aim, Squeeze, Sweep), electrical hazard isolation, smoke crawling techniques (maintaining "
        "heads within the lower 60 cm of breathable air), and fire door containment."
    )
    builder.add_p(
        "• **Module 2: Earthquake Preparedness (8 Lessons):** Teaches the international Drop, Cover, and Hold Under procedure, identification of "
        "interior structural columns, avoiding unanchored laboratory shelving and exterior glass facades, and safe post-tremor evacuation."
    )
    builder.add_p(
        "• **Module 3: Flood & Inundation Safety (7 Lessons):** Emphasizes immediate electrical main shutoff, avoiding moving water hazards (the "
        "15 cm rule for foot instability), recognizing structural foundation weakening, and vertical evacuation to second-story muster zones."
    )
    builder.add_p(
        "• **Module 4: Cyclone & Severe Storm Shelter (7 Lessons):** Focuses on window shuttering, structural interior room selection, flying "
        "projectile hazards, lightning safety, and emergency kit assembly."
    )
    builder.add_p(
        "• **Module 5: Emergency First Aid & Chemical Triage (8 Lessons):** Teaches basic bleeding control (direct pressure, tourniquet application), "
        "burn wound treatment, chemical spill neutralization protocols (acid/base washdown), and START (Simple Triage and Rapid Treatment) mass-casualty sorting."
    )
    builder.add_table_custom(TABLE_II["caption"], TABLE_II["headers"], TABLE_II["data"], TABLE_II["widths"])

    # -------------------------------------------------------------
    # VI. EVACUATION PATHFINDING & MATHEMATICAL MODELS
    # -------------------------------------------------------------
    builder.add_h1("VI. EVACUATION PATHFINDING, PHYSICS & MATHEMATICAL MODELS")
    builder.add_p(
        "ReadySphere models indoor architectural spaces as a continuous physical plane mapped onto a discrete 2D spatial grid. Fig. 3 illustrates "
        "the operational decision pipeline of the flow-field and Dijkstra rerouting engines."
    )
    builder.add_figure(
        "docs/report/screenshots/fig_6_3_flowfield_routing.png",
        "Fig. 3: Indoor Evacuation Flow-Field Navigation & Dijkstra Alternate Route Logic: Diagram showing the 50×27 cell grid setup, multi-source BFS distance transform, gradient descent steering, continuous agent physics integration, and dynamic Dijkstra route rerouting upon sensor hazard detection."
    )
    builder.add_h2("A. Grid Discretization and Traversability")
    builder.add_p(
        "The campus floor coordinate space (1000 × 540 pixels) is discretized into a uniform grid G consisting of W = 50 columns and H = 27 rows "
        "with cell dimension Delta = 20 pixels:"
    )
    builder.add_equation(
        "G = { c = (r, c) | 0 <= r < H, 0 <= c < W }",
        1,
        r"G = \{ c = (r, c) \mid 0 \le r < H, \; 0 \le c < W \}"
    )
    builder.add_p(
        "Each grid cell c = (r, c) is mapped to world space center coordinates (x_w, y_w) = (c * Delta + Delta/2, r * Delta + Delta/2). "
        "Traversability status is defined as T(c) in {0, 1}, where 0 represents non-walkable solid obstacles (walls, laboratory benches, structural "
        "columns) and 1 represents walkable floor space."
    )
    builder.add_h2("B. 8-Direction BFS Distance Field with Euclidean Diagonal Metric")
    builder.add_p(
        "Let E subset of G denote the set of designated exit door cells. A multi-source breadth-first search (BFS) computes the discrete step distance "
        "field D(c) from every walkable cell to the closest safe exit. To prevent unnatural 90-degree orthogonal movement, ReadySphere evaluates all "
        "8 neighbors N_8(c) using an exact Euclidean step cost:"
    )
    builder.add_equation(
        "D(c) = 0 if c in E;  min_{n in N_8(c)} { D(n) + cost(n -> c) } if T(c) = 1;  infinity otherwise",
        2,
        r"D(c) = \begin{cases} 0 & \text{if } c \in E \\ \min_{n \in \mathcal{N}_8(c)} \{ D(n) + \text{cost}(n \to c) \} & \text{if } T(c) = 1 \\ \infty & \text{otherwise} \end{cases}"
    )
    builder.add_p("where the step transition cost is defined as:")
    builder.add_equation(
        "cost(n -> c) = 1.0 (orthogonal),  sqrt(2) approx 1.414 (diagonal)",
        3,
        r"\text{cost}(n \to c) = \begin{cases} 1.0, & \text{orthogonal neighbor} \\ \sqrt{2} \approx 1.414, & \text{diagonal neighbor} \end{cases}"
    )
    builder.add_p("To prevent agents from unrealistically clipping through wall corners during diagonal movements, the algorithm enforces a strict Corner-Cutting Obstacle Constraint:")
    builder.add_equation(
        "walkable((r, c) -> (r +- 1, c +- 1)) <=> T(r +- 1, c) = 1  and  T(r, c +- 1) = 1",
        4,
        r"\text{walkable}((r, c) \to (r \pm 1, c \pm 1)) \iff T(r \pm 1, c) = 1 \land T(r, c \pm 1) = 1"
    )

    # Algorithm 1
    builder.add_algorithm_box(
        1,
        "8-Direction Multi-Source BFS Distance Transform",
        "Grid G(W, H), Traversability T, Exit Set E",
        "Distance Field D[H, W], Gradient Field V[H, W]",
        [
            "1: Initialize D[r, c] <- infinity for all (r, c) in G",
            "2: Initialize Priority Queue Q <- empty",
            "3: For each exit cell e in E: D[e] <- 0, Push(Q, (0, e))",
            "4: While Q is not empty:",
            "5:    (dist, u) <- Pop(Q)",
            "6:    If dist > D[u]: continue",
            "7:    For each neighbor v in Neighbors_8(u):",
            "8:       If T(v) == 0: continue",
            "9:       If IsDiagonal(u, v) and WallCorner(u, v): continue",
            "10:      new_dist <- D[u] + (sqrt(2) if IsDiagonal(u, v) else 1.0)",
            "11:      If new_dist < D[v]:",
            "12:         D[v] <- new_dist; Push(Q, (new_dist, v))",
            "13: For each walkable cell c in G:",
            "14:    Compute normalized gradient vector V[c] via Eq. (5) & (6)",
            "15: Return D, V"
        ]
    )

    builder.add_h2("C. Normalized Gradient Vector Field Computation")
    builder.add_p(
        "To convert discrete scalar distance values into smooth directional guidance, spatial central difference approximations are computed along "
        "orthogonal axes:"
    )
    builder.add_equation(
        "nabla D(x, y) = [ (D(x+Delta, y) - D(x-Delta, y)) / 2Delta,  (D(x, y+Delta) - D(x, y-Delta)) / 2Delta ]",
        5,
        r"\nabla D(x, y) = \left( \frac{D(x+\Delta, y) - D(x-\Delta, y)}{2\Delta}, \; \frac{D(x, y+\Delta) - D(x, y-\Delta)}{2\Delta} \right)"
    )
    builder.add_p("The unit steering heading vector v_hat(c) is obtained by normalizing the negative gradient:")
    builder.add_equation(
        "v_hat(c) = - nabla D(c) / ||nabla D(c)||",
        6,
        r"\hat{\mathbf{v}}(c) = -\frac{\nabla D(c)}{\|\nabla D(c)\|}"
    )
    builder.add_p(
        "For any agent located at continuous floating-point position p = (x, y), bilinear spatial interpolation between the four enclosing grid "
        "cells (i, j), (i+1, j), (i, j+1), (i+1, j+1) yields smooth, continuous steering headings:"
    )
    builder.add_equation(
        "v_hat(p) = (1-u)(1-v) v_hat_{i,j} + u(1-v) v_hat_{i+1,j} + (1-u)v v_hat_{i,j+1} + uv v_hat_{i+1,j+1}",
        7,
        r"\hat{\mathbf{v}}(p) = (1-u)(1-v)\hat{\mathbf{v}}_{i,j} + u(1-v)\hat{\mathbf{v}}_{i+1,j} + (1-u)v\hat{\mathbf{v}}_{i,j+1} + uv\hat{\mathbf{v}}_{i+1,j+1}"
    )
    builder.add_p("where u = (x - c_i * Delta)/Delta and v = (y - r_j * Delta)/Delta.")

    builder.add_h2("D. Continuous Agent Physics and Social Forces")
    builder.add_p(
        "Each student evacuee k has continuous position p_k(t), velocity v_k(t), body radius r_k approx 0.25 m (5 px), and desired walking speed "
        "s_k in [1.1, 1.5] m/s. Acceleration follows a semi-implicit Euler integration scheme with velocity relaxation smoothing (tau approx 0.12 s):"
    )
    builder.add_equation(
        "v_k(t + Delta t) = v_k(t) + [ (s_k * v_hat(p_k) - v_k(t)) / tau ] * Delta t",
        8,
        r"\mathbf{v}_k(t + \Delta t) = \mathbf{v}_k(t) + \left[ \frac{s_k \hat{\mathbf{v}}(\mathbf{p}_k) - \mathbf{v}_k(t)}{\tau} \right] \Delta t"
    )
    builder.add_equation(
        "p_k(t + Delta t) = p_k(t) + v_k(t + Delta t) * Delta t",
        9,
        r"\mathbf{p}_k(t + \Delta t) = \mathbf{p}_k(t) + \mathbf{v}_k(t + \Delta t) \Delta t"
    )
    builder.add_p("To prevent evacuees from occupying identical coordinates, an interpersonal radial repulsion force based on Helbing's Social Force formulation [1] is evaluated across agent pairs:")
    builder.add_equation(
        "f_{rep, ij} = A_i * exp((r_i + r_j - d_{ij}) / B_i) * n_{ij} + k * g(r_i + r_j - d_{ij}) * n_{ij}",
        10,
        r"\mathbf{f}_{rep, ij} = A_i \exp\left(\frac{r_i + r_j - d_{ij}}{B_i}\right) \mathbf{n}_{ij} + k g(r_i + r_j - d_{ij}) \mathbf{n}_{ij}"
    )
    builder.add_p("where d_{ij} = ||p_i - p_j||, n_{ij} = (p_i - p_j)/d_{ij}, A_i = 2.0 N, B_i = 0.08 m, and g(x) = max(0, x).")
    builder.add_p("When an agent collides with an obstacle boundary, the velocity vector is projected tangentially along the boundary surface, preventing awkward sticking and enabling natural sliding along benches and walls:")
    builder.add_equation(
        "v_{slide} = v - (v . n_{wall}) * n_{wall}",
        11,
        r"\mathbf{v}_{slide} = \mathbf{v} - (\mathbf{v} \cdot \hat{\mathbf{n}}_{wall}) \hat{\mathbf{n}}_{wall}"
    )
    builder.add_p("At doorway choke points, agent speeds are dynamically throttled based on local occupant density rho_{local}:")
    builder.add_equation(
        "s_k' = s_k * max( 0.35,  1.0 - alpha * (rho_{local} / rho_{max}) )",
        12,
        r"s_k' = s_k \cdot \max\left( 0.35, \; 1.0 - \alpha \frac{\rho_{local}}{\rho_{max}} \right)"
    )

    builder.add_h2("E. Dynamic Dijkstra Alternate Route Bypass Engine")
    builder.add_p(
        "While flow fields provide efficient local navigation within a room, inter-room and multi-stairwell campus egress is modeled as an "
        "undirected weighted topological graph G_T = (V_T, E_T). Vertices V_T represent architectural junctions, classrooms, stairwell landings, "
        "and exterior muster zones. The effective traversal weight of edge (u, v) incorporates real-time hazard severity H(v) in [0, 1]:"
    )
    builder.add_equation(
        "w(u, v) = d(u, v) + omega * max(0, H(v) - H_{safe})",
        13,
        r"w(u, v) = d(u, v) + \omega \cdot \max(0, H(v) - H_{safe})"
    )
    builder.add_p(
        "where d(u, v) is physical corridor length, H(v) is composite hazard intensity from virtual MQ-2 smoke or fire telemetry, H_{safe} = 0.35, "
        "and omega = 50.0 is an environmental penalty multiplier. When sensor telemetry crosses the critical emergency threshold (H(v) >= H_{critical} = 0.70), "
        "the edge weight approaches infinity (omega -> infinity)."
    )
    builder.add_p(
        "Upon threshold breach, Dijkstra's algorithm immediately recalculates the shortest non-infinite path to the muster area, rerouting student "
        "agents away from blocked Stairwell A to safe alternate Stairwell B in an average of 1.6 milliseconds."
    )

    # Algorithm 2
    builder.add_algorithm_box(
        2,
        "Dynamic Dijkstra Alternate Egress Bypass Rerouting",
        "Topological Graph G_T(V_T, E_T), Start Node s, Exit Set M, Hazard Readings H[V_T]",
        "Shortest Egress Path P*, Bypass Flag isBypassed",
        [
            "1: For each node v in V_T: dist[v] <- infinity, prev[v] <- null",
            "2: For each edge (u, v) in E_T:",
            "3:    If H[u] >= H_crit or H[v] >= H_crit:",
            "4:       weight(u, v) <- infinity  // Block hazardous stairwell",
            "5:    Else:",
            "6:       weight(u, v) <- d(u, v) + omega * max(0, H[v] - H_safe)",
            "7: dist[s] <- 0; Priority Queue PQ <- Push((0, s))",
            "8: While PQ is not empty:",
            "9:    (d_curr, u) <- Pop(PQ)",
            "10:   If d_curr > dist[u]: continue",
            "11:   If u in M: break  // Reached safe muster zone",
            "12:   For each neighbor v of u:",
            "13:      cost <- dist[u] + weight(u, v)",
            "14:      If cost < dist[v]:",
            "15:         dist[v] <- cost; prev[v] <- u; Push(PQ, (cost, v))",
            "16: Reconstruct path P* by backtracking prev[] from closest m in M to s",
            "17: isBypassed <- True if P* diverts around primary stairwell else False",
            "18: Return P*, isBypassed"
        ]
    )

    # -------------------------------------------------------------
    # VII. VIRTUAL IOT CAMPUS TELEMETRY BUS
    # -------------------------------------------------------------
    builder.add_h1("VII. VIRTUAL MULTI-HAZARD IOT CAMPUS TELEMETRY BUS")
    builder.add_p(
        "Physical environmental sensors deployed in educational buildings provide critical real-time hazard detection. ReadySphere implements "
        "a software-defined IoT telemetry bus that models 10 distributed sensor nodes deployed across campus zones, illustrated in Fig. 4."
    )
    builder.add_figure(
        "docs/report/screenshots/fig_6_4_iot_bus.png",
        "Fig. 4: Virtual Multi-Hazard IoT Campus Telemetry Bus Architecture: Detailed architectural schematic showing 10 distributed sensor nodes feeding into the shared state reducer, real-time threshold evaluator, and consuming simulation and UI subsystems."
    )
    builder.add_p("Each sensor node simulates commercial hardware operating characteristics with calibrated physical measurement ranges, summarized in Table III.")
    builder.add_table_custom(TABLE_III["caption"], TABLE_III["headers"], TABLE_III["data"], TABLE_III["widths"], full_width=True)

    builder.add_h2("A. Mathematical Telemetry Normalization")
    builder.add_p(
        "To integrate heterogeneous physical quantities into unified simulation hazard metrics, each sensor reading z_s is normalized to a "
        "dimensionless scalar sigma_s(z_s) in [0, 1]:"
    )
    builder.add_equation(
        "sigma_s(z_s) = (z_s - z_{s, min}) / (z_{s, max} - z_{s, min})",
        14,
        r"\sigma_s(z_s) = \frac{z_s - z_{s, min}}{z_{s, max} - z_{s, min}}"
    )
    builder.add_p("The composite hazard index H(v) for architectural zone v is computed as the weighted summation of proximate sensor signals:")
    builder.add_equation(
        "H(v) = sum_{s in S_v} w_s * sigma_s(z_s),    where sum w_s = 1.0",
        15,
        r"H(v) = \sum_{s \in \mathcal{S}_v} w_s \cdot \sigma_s(z_s), \quad \text{where } \sum w_s = 1.0"
    )

    builder.add_h2("B. Dynamic Telemetry Hub & Real-Time Controls")
    builder.add_p(
        "The Unified IoT Campus Hub provides an interactive graphical interface equipped with calibrated parameter sliders (Fig. 5). "
        "Instructors can dynamically adjust smoke levels from 20 to 500 PPM, ambient temperatures from 15 to 85 °C, ground acceleration from "
        "0 to 300 gal, and flood levels from 0 to 200 cm, observing immediate digital-twin responses."
    )
    builder.add_figure(
        "docs/report/screenshots/04_iot_telemetry_adjusted.png",
        "Fig. 5: Multi-Hazard Virtual IoT Telemetry Hub Dynamic Sliders: Interactive control dashboard displaying live sensor readings, threshold status indicators, and scenario parameter controls."
    )

    # -------------------------------------------------------------
    # VIII. RELATIONAL DATABASE & RESILIENT PERSISTENCE
    # -------------------------------------------------------------
    builder.add_h1("VIII. RELATIONAL DATABASE & RESILIENT PERSISTENCE")
    builder.add_p(
        "ReadySphere uses a multi-tenant relational database schema implemented in PostgreSQL 15+ via Supabase, illustrated in Fig. 6."
    )
    builder.add_figure(
        "docs/report/screenshots/fig_6_5_database_erd.png",
        "Fig. 6: Relational Database Schema & Multi-Tenant Architecture (ERD): Entity-relationship diagram illustrating core tables, foreign-key relationships, and institutional multi-tenancy boundaries."
    )
    builder.add_h2("A. Multi-Tenant Campus Schema Hierarchy")
    builder.add_p("The schema implements hierarchical structural isolation across five relational tiers:")
    builder.add_p("1) `institutions` -> 2) `campuses` -> 3) `campus_buildings` -> 4) `building_floors` -> 5) `floor_rooms` & `evacuation_routes`.")
    builder.add_p(
        "Row Level Security (RLS) policies enforce multi-tenant isolation, ensuring that students and instructors can only access data belonging "
        "to their verified institution (`institution_id = current_setting('app.current_institution_id')`)."
    )
    builder.add_h2("B. Resilient PostgreSQL Query Fallback (Error 42703)")
    builder.add_p(
        "In cloud database environments, schema migrations may lag behind front-end deployments. If client queries request the multi-tenant "
        "`institution_id` column before remote migrations have executed, PostgreSQL throws error code `42703` (`undefined_column`)."
    )
    builder.add_p(
        "Rather than crashing the user interface, ReadySphere's data layer (`student-progress-context.tsx`) intercepts this error and gracefully "
        "falls back to an unscoped single-institution query, maintaining uninterrupted service for active classroom drills."
    )

    # Algorithm 3
    builder.add_algorithm_box(
        3,
        "Resilient Dual-Tier Query Fallback & Guest Progress Serialization",
        "User Session u, Query Request Q, Local Cache C",
        "Progress State S, Success Status",
        [
            "1: If u is Guest (unauthenticated):",
            "2:    raw <- sessionStorage.getItem('readysphere_guest_progress_v1')",
            "3:    If raw is null: S <- InitializeHonestZeroProgress(); Save(raw)",
            "4:    Else: S <- JSON.parse(raw)",
            "5:    Return S, True",
            "6: Try:",
            "7:    response <- ExecuteRemoteQuery(Q, withTenantScope=True)",
            "8:    Return response.data, True",
            "9: Catch DatabaseException e:",
            "10:   If e.code == '42703':  // Missing institution_id column",
            "11:      LogWarning('Remote column unmigrated; falling back to unscoped query')",
            "12:      fallback_response <- ExecuteRemoteQuery(Q, withTenantScope=False)",
            "13:      Return fallback_response.data, True",
            "14:   Else: Return C.getCached(Q), False"
        ]
    )

    # -------------------------------------------------------------
    # IX. EXPERIMENTAL EVALUATION & RESULTS
    # -------------------------------------------------------------
    builder.add_h1("IX. EXPERIMENTAL EVALUATION & BENCHMARK RESULTS")
    builder.add_p(
        "ReadySphere was evaluated across 12 disaster scenarios, including four fully interactive digital twins:"
    )
    builder.add_p("• **Science Lab Chemical Fire (`sim-2`):** Corridor smoke diffusion, flame spread, and Stairwell A occlusion requiring dynamic Dijkstra rerouting (Fig. 7).")
    builder.add_p("• **Blocked Stairwell Evacuation (`sim-3`):** Doorway choking and alternate route calculation.")
    builder.add_p("• **Classroom Earthquake Drill (`sim-quake-1`):** Drop-Cover-Hold timing under seismic vibration.")
    builder.add_p("• **Ground Floor Flash Flood (`sim-flood-1`):** Water depth rise and vertical stairwell evacuation.")

    builder.add_figure(
        "docs/report/screenshots/06_alternate_route_bypass.png",
        "Fig. 7: Science Lab Fire 2D Canvas with Active Dijkstra Bypass Route: Visual evidence showing real-time evacuee particle navigation around compromised Stairwell A, dynamic route color shift to amber, and the 'ACTIVE BYPASS ✓' visual banner."
    )
    builder.add_figure(
        "docs/report/screenshots/07_drill_debrief_guest_notice.png",
        "Fig. 8: Post-Drill Interactive Debrief Modal: Post-drill debrief modal displaying 85% exit clearance score, +150 XP earned, hazard avoidance rating, and guest session persistence notification."
    )
    builder.add_table_custom(TABLE_IV["caption"], TABLE_IV["headers"], TABLE_IV["data"], TABLE_IV["widths"])

    builder.add_h2("A. Static Type Safety and Regression Test Results")
    builder.add_p("ReadySphere was subjected to rigorous multi-layer testing:")
    builder.add_p("• Static type analysis via `npx tsc --noEmit` verified 2,671 compilation modules with exactly 0 type errors.")
    builder.add_p("• Automated regression testing via Vitest executed 18 test suites containing 186 unit and integration test cases with a 100% pass rate (Table V).")
    builder.add_table_custom(TABLE_V["caption"], TABLE_V["headers"], TABLE_V["data"], TABLE_V["widths"])

    builder.add_h2("B. Crowd Scalability and Rendering Benchmarks")
    builder.add_p(
        "Simulation performance was benchmarked on a standard consumer laptop (Intel Core i5-1135G7, 16GB RAM, integrated Intel Iris Xe Graphics) "
        "across population scales from 10 to 100 autonomous agents (Table VI). Frame rates remained above 56 FPS even under peak crowd densities."
    )
    builder.add_table_custom(TABLE_VI["caption"], TABLE_VI["headers"], TABLE_VI["data"], TABLE_VI["widths"])

    builder.add_h2("C. Evacuation Clearance Efficacy: Static vs. Dijkstra Bypass")
    builder.add_p(
        "To evaluate the safety efficacy of ReadySphere's dynamic routing, 20 experimental trials were conducted comparing static shortest-path "
        "routing against dynamic Dijkstra rerouting under the Blocked Stairwell scenario (`sim-3`). When smoke exceeded safety limits (H(v) >= 0.70):"
    )
    builder.add_p("• Under static routing, 57.5% of agents pushed into the smoke-filled stairwell, resulting in an average evacuation clearance rate of only 42.5%.")
    builder.add_p(
        "• Under ReadySphere's dynamic Dijkstra rerouting, the engine recalculated alternate routes within 1.6 ms, directing 100% of surviving "
        "agents to Stairwell B and achieving an overall evacuation clearance rate of 94.2% (Table VII)."
    )
    builder.add_table_custom(TABLE_VII["caption"], TABLE_VII["headers"], TABLE_VII["data"], TABLE_VII["widths"])

    # -------------------------------------------------------------
    # X. DISCUSSION & PRACTICAL ADOPTION
    # -------------------------------------------------------------
    builder.add_h1("X. DISCUSSION & PRACTICAL ADOPTION")
    builder.add_p(
        "The empirical findings demonstrate that browser-native digital twins deliver substantial pedagogical and operational advantages for academic institutions."
    )
    builder.add_p(
        "First, the combination of bite-sized curriculum lessons with interactive spatial simulations bridges theoretical understanding with active situational reflex. "
        "In post-drill debriefs, students demonstrated clear recognition of the dangers of blindly following crowd herds into smoke-filled stairwells."
    )
    builder.add_p(
        "Second, the honest zero guest mode completely eliminates onboarding friction. School computer lab administrators frequently block external software "
        "installations and student email verifications. ReadySphere's zero-barrier client architecture enables an entire class of 40 students to load the platform, "
        "complete modules, and receive debrief scores within a single 45-minute lab session."
    )

    # -------------------------------------------------------------
    # XI. LIMITATIONS & FUTURE ROADMAP
    # -------------------------------------------------------------
    builder.add_h1("XI. LIMITATIONS & FUTURE ROADMAP")
    builder.add_p(
        "While ReadySphere proves highly effective, several engineering limitations provide clear avenues for future development:"
    )
    builder.add_p(
        "**1. 2D Planar Modeling vs. 3D Smoke Buoyancy:** The simulation uses a 2D top-down grid representation. While computationally efficient, it does not "
        "simulate 3D thermal layering, ceiling jet smoke flows, or multi-floor vertical lines of sight. Future work will investigate lightweight WebGL particle systems to model 3D volumetric smoke."
    )
    builder.add_p(
        "**2. Software-Defined vs. Physical Microcontrollers:** Currently, environmental sensor signals originate from a software bus. Future iterations will "
        "interface physical ESP32 microcontrollers and DHT22/MQ-2 hardware modules over MQTT / WebSockets protocols to enable live campus telemetry ingestion."
    )
    builder.add_p(
        "**3. Macro-Geographical Muster Routing:** The current system models indoor floor-plan navigation. Integrating outdoor Google Maps Platform APIs will "
        "extend guidance from building exits to municipal emergency assembly grounds."
    )

    # -------------------------------------------------------------
    # XII. CONCLUSION
    # -------------------------------------------------------------
    builder.add_h1("XII. CONCLUSION")
    builder.add_p(
        "ReadySphere presents an interactive, web-based digital twin that transforms campus disaster preparedness education. By coupling a 40-lesson multi-hazard "
        "curriculum with continuous 2D flow-field navigation, dynamic Dijkstra rerouting, and virtual IoT telemetry, the platform enables students to safely experience, "
        "practice, and master critical emergency responses. Zero static TypeScript compile errors across 2,671 modules, 100% automated test passage across 186 unit/integration "
        "tests, sub-2ms rerouting, and stable 60 FPS crowd rendering confirm that web-native simulations offer an accessible, scalable, and rigorous alternative to conventional disaster drills."
    )

    # -------------------------------------------------------------
    # ACKNOWLEDGMENTS
    # -------------------------------------------------------------
    builder.add_h1("ACKNOWLEDGMENTS")
    builder.add_p(
        "The authors express sincere gratitude to Dr. M. Selvam, Associate Professor, Department of Computer Science and Engineering, Alliance University, for his "
        "insightful mentorship, guidance, and constructive feedback throughout the design, implementation, and evaluation of ReadySphere."
    )

    # -------------------------------------------------------------
    # REFERENCES
    # -------------------------------------------------------------
    builder.add_h1("REFERENCES")
    for r in REFERENCES:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.0
        run = p.add_run(r)
        style_run(run, size_pt=7.5, color=RGBColor(51, 65, 85))
        builder.md_lines.append(f"{r}  \n")
        
    # --- SAVE ARTIFACTS ---
    out_docx = os.path.join("docs", "report", "ReadySphere_Conference_Paper.docx")
    out_docx_updated = os.path.join("docs", "report", "ReadySphere_Conference_Paper_Updated.docx")
    
    saved_docx_path = None
    try:
        doc.save(out_docx)
        saved_docx_path = out_docx
        print(f"Successfully generated DOCX at {out_docx}")
    except PermissionError:
        doc.save(out_docx_updated)
        saved_docx_path = out_docx_updated
        print(f"ReadySphere_Conference_Paper.docx is currently open in Microsoft Word.")
        print(f"Successfully saved updated 5+ page paper to: {out_docx_updated}")
    
    out_md = os.path.join("docs", "report", "ReadySphere_Conference_Paper.md")
    with open(out_md, "w", encoding="utf-8") as f:
        f.write("\n".join(builder.md_lines))
    print(f"Successfully generated Markdown at {out_md}")
    
    # Copy to Downloads folder if exists
    dl_dir = os.path.expanduser(r"~\Downloads")
    if os.path.exists(dl_dir) and saved_docx_path:
        dl_docx = os.path.join(dl_dir, "ReadySphere_Conference_Paper_Updated.docx")
        try:
            shutil.copyfile(saved_docx_path, dl_docx)
            print(f"Successfully mirrored copy to Downloads folder at: {dl_docx}")
        except Exception as e:
            print(f"Could not copy to Downloads: {e}")

if __name__ == "__main__":
    build_complete_conference_paper()
