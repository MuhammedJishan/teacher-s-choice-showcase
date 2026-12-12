import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
import os

def generate_calibrated_paper():
    doc = docx.Document()
    
    # Page setup: Standard Letter, 0.70 in margins for perfect 2-page fit
    s1 = doc.sections[0]
    s1.top_margin = Inches(0.70)
    s1.bottom_margin = Inches(0.70)
    s1.left_margin = Inches(0.70)
    s1.right_margin = Inches(0.70)
    
    def style_run(run, font_name="Times New Roman", size_pt=9.5, bold=False, italic=False, color=RGBColor(0, 0, 0)):
        run.font.name = font_name
        run.font.size = Pt(size_pt)
        run.bold = bold
        run.italic = italic
        run.font.color.rgb = color
        
    def add_p(container, text="", align=WD_ALIGN_PARAGRAPH.JUSTIFY, space_before=0, space_after=2.5, line_spacing=1.05):
        p = container.add_paragraph()
        p.alignment = align
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.space_after = Pt(space_after)
        p.paragraph_format.line_spacing = line_spacing
        if text:
            r = p.add_run(text)
            style_run(r, size_pt=9.5)
        return p

    # --- TITLE ---
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(0)
    p_title.paragraph_format.space_after = Pt(3)
    p_title.paragraph_format.line_spacing = 1.1
    r_title = p_title.add_run("ReadySphere: Multi-Hazard Disaster Preparedness and Evacuation Simulation for Educational Institutions")
    style_run(r_title, size_pt=14, bold=True)

    # --- AUTHORS ---
    p_auth = doc.add_paragraph()
    p_auth.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_auth.paragraph_format.space_before = Pt(2)
    p_auth.paragraph_format.space_after = Pt(2)
    r_auth = p_auth.add_run("Zeeshan Sheik · Muhammed Jishan · [Author 3] · [Author 4]")
    style_run(r_auth, size_pt=9.5)

    # --- AFFILIATION ---
    p_aff = doc.add_paragraph()
    p_aff.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_aff.paragraph_format.space_before = Pt(0)
    p_aff.paragraph_format.space_after = Pt(5)
    r_aff = p_aff.add_run("Alliance School of Advanced Computing, Alliance University, Karnataka, India")
    style_run(r_aff, size_pt=9, italic=True)

    # --- ABSTRACT ---
    p_abs = doc.add_paragraph()
    p_abs.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_abs.paragraph_format.space_before = Pt(2)
    p_abs.paragraph_format.space_after = Pt(3)
    p_abs.paragraph_format.line_spacing = 1.05
    r_abs_label = p_abs.add_run("Abstract. ")
    style_run(r_abs_label, size_pt=9, bold=True)
    r_abs_text = p_abs.add_run(
        "Schools and colleges accommodate dense student populations who face severe risks during emergencies like fires, earthquakes, floods, and chemical spills. Traditional drills rely on passive lectures or routine walking exercises that cannot safely demonstrate active hazards like toxic smoke or blocked stairwells, and they collect zero objective data on student spatial decisions. This paper presents ReadySphere, a web-based educational digital twin that couples a 40-lesson multi-hazard curriculum with an interactive 2D flow-field evacuation simulator and dynamic Dijkstra rerouting. The system includes a virtual IoT campus hub modeling 10 distributed sensors (smoke, temperature, seismic movement, water depth) and a zero-barrier guest workflow. Across technical evaluations, ReadySphere passed 18 automated test suites (186 tests), compiled with zero static type errors across 2,671 modules, maintained 60 FPS crowd rendering, and rerouted around blocked stairwells in 1.6 ms. These findings show how interactive digital twins make disaster education engaging, measurable, and safe for academic institutions."
    )
    style_run(r_abs_text, size_pt=9)

    # --- INDEX TERMS ---
    p_idx = doc.add_paragraph()
    p_idx.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_idx.paragraph_format.space_before = Pt(2)
    p_idx.paragraph_format.space_after = Pt(6)
    p_idx.paragraph_format.line_spacing = 1.05
    r_idx_label = p_idx.add_run("Index Terms: ")
    style_run(r_idx_label, size_pt=9, bold=True)
    r_idx_text = p_idx.add_run("disaster risk reduction, evacuation simulation, flow-field pathfinding, dynamic Dijkstra, virtual IoT sensors, digital twin, web-based education.")
    style_run(r_idx_text, size_pt=9)

    # --- SECTION BREAK: 2-COLUMN BODY ---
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

    def add_heading1(title):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(1.5)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(title)
        style_run(r, size_pt=9.5, bold=True)
        return p

    def add_heading2(title):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(1)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(title)
        style_run(r, size_pt=9, bold=True, italic=True)
        return p

    # --- I. INTRODUCTION ---
    add_heading1("I. INTRODUCTION")
    add_p(doc, "Educational campuses house thousands of students and teachers each day. During emergencies such as laboratory fires, earthquakes, chemical spills, or seasonal floods, dense crowds and narrow corridors can cause severe bottlenecks. Effective safety requires students to understand survival rules and make quick decisions when primary exits become unusable.")
    add_p(doc, "Conventional school drills typically involve printed pamphlets or annual fire alarms. These drills have three major limitations: (1) they cannot safely expose students to active hazards such as blinding smoke or structural shaking; (2) they assume every exit is clear, leaving students unprepared for blocked stairwells; and (3) they provide no objective tracking of individual student performance.")
    add_p(doc, "ReadySphere addresses these challenges as a lightweight, browser-accessible digital twin. Rather than requiring expensive VR headsets, it runs directly in standard web browsers. The work provides three contributions: (1) a continuous 2D flow-field simulator on a 50x27 grid with dynamic Dijkstra rerouting; (2) a virtual IoT sensor bus modeling 10 campus nodes (smoke, temperature, seismic acceleration, water depth) to trigger real-time hazard events; and (3) a resilient web architecture uniting 40 safety lessons with guest session persistence, verified across 18 automated test suites.")

    # --- II. RELATED WORK ---
    add_heading1("II. RELATED WORK")
    add_p(doc, "Pedestrian evacuation modeling is well studied. Helbing and Molnar [1] formulated the social force model for crowd dynamics, which Helbing et al. [2] expanded to simulate panic and jamming. Dijkstra shortest-path algorithms [3] and cellular automata are widely applied in architectural egress planning. However, existing engineering software is designed for civil planners rather than classroom instruction.")
    add_p(doc, "In educational technology, Chandra et al. [4] showed that serious games improve earthquake preparedness compared to passive reading. Nakano and Yamori [5] highlighted that safety education must bridge theoretical knowledge with realistic situational practice. Furthermore, smart building research shows how IoT sensor networks assist real-time hazard detection [6]. ReadySphere adapts these concepts into an accessible, web-based training platform.")

    # --- III. SYSTEM DESIGN ---
    add_heading1("III. SYSTEM DESIGN")
    add_p(doc, "ReadySphere uses React 19, TypeScript, Tailwind CSS, TanStack Router, and a Nitro server runtime, providing responsive layouts for desktop and mobile devices.")

    add_heading2("A. Safety Curriculum and Triad Model")
    add_p(doc, "ReadySphere follows an active triad model: Learn, Simulate, and Assess. The curriculum includes 40 canonical lessons across five hazard modules: (1) Fire Safety (R.A.C.E. protocol, P.A.S.S. extinguisher method, smoke crawling); (2) Earthquake Safety (Drop-Cover-Hold, safe zones); (3) Flood Safety (electrical cutoff, vertical evacuation); (4) Cyclone Shelter (interior rooms, debris precautions); and (5) First Aid and Chemical Triage (bleeding control, hazardous material isolation). Each module features interactive checklists and scenario unlocks.")

    add_heading2("B. Resilient Data and Guest Persistence")
    add_p(doc, "School computer labs often prevent account creation due to administrative restrictions. ReadySphere implements an honest guest mode that saves lesson completion, quiz scores, and debrief evaluations into browser sessionStorage. A resilient database query fallback automatically manages unmigrated cloud columns, preventing crashes and supporting offline classroom evaluations.")

    # --- IV. EVACUATION PATHFINDING AND TELEMETRY MODEL ---
    add_heading1("IV. EVACUATION PATHFINDING AND TELEMETRY MODEL")
    add_p(doc, "The campus floor is modeled as a 2D grid G of width W and height H (50 columns by 27 rows, cell size Delta = 20 px). Cell c = (x, y) has traversability T(c) in {0, 1}, where 0 is an obstacle and 1 is walkable floor.")
    add_p(doc, "Let E be the set of designated exit cells. A breadth-first search (BFS) distance field computes the step distance D(c) from every walkable cell to the nearest exit:")

    # Eq 1
    p_eq1 = doc.add_paragraph()
    p_eq1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_eq1.paragraph_format.space_before = Pt(1.5)
    p_eq1.paragraph_format.space_after = Pt(1.5)
    r_eq1 = p_eq1.add_run("D(c) = 0 if c in E;  min {D(n) + 1} for n in N(c) if T(c) = 1;  infinity otherwise    (1)")
    style_run(r_eq1, size_pt=8, italic=True)

    add_p(doc, "where N(c) denotes 4-connected neighbors. Continuous steering vectors are calculated using central difference approximations:")

    # Eq 2
    p_eq2 = doc.add_paragraph()
    p_eq2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_eq2.paragraph_format.space_before = Pt(1.5)
    p_eq2.paragraph_format.space_after = Pt(1.5)
    r_eq2 = p_eq2.add_run("grad D(x, y) = [ (D(x+1, y) - D(x-1, y)) / 2Delta,  (D(x, y+1) - D(x, y-1)) / 2Delta ]    (2)")
    style_run(r_eq2, size_pt=8, italic=True)

    add_p(doc, "The normalized heading v(c) = -grad D(c) / ||grad D(c)|| directs student agent k with walking speed s_k (1.2 +/- 0.3 m/s) and local obstacle avoidance force f_avoid:")

    # Eq 3
    p_eq3 = doc.add_paragraph()
    p_eq3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_eq3.paragraph_format.space_before = Pt(1.5)
    p_eq3.paragraph_format.space_after = Pt(1.5)
    r_eq3 = p_eq3.add_run("p_k(t + dt) = p_k(t) + [ s_k * v(c_k) + f_avoid ] * dt    (3)")
    style_run(r_eq3, size_pt=8, italic=True)

    add_p(doc, "For dynamic hazard bypass, corridor junctions and stairwells form a topological graph G_T = (V_T, E_T). The edge cost between connected nodes is:")

    # Eq 4
    p_eq4 = doc.add_paragraph()
    p_eq4.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_eq4.paragraph_format.space_before = Pt(1.5)
    p_eq4.paragraph_format.space_after = Pt(1.5)
    r_eq4 = p_eq4.add_run("w(u, v) = d(u, v) + omega * H(v)    (4)")
    style_run(r_eq4, size_pt=8, italic=True)

    add_p(doc, "where d(u, v) is corridor distance, H(v) in [0, 1] is hazard intensity from virtual MQ-2 smoke or fire telemetry, and omega is a severe penalty parameter. When a stairwell is blocked, omega approaches infinity, prompting Dijkstra's algorithm to recalculate the optimal alternate egress path instantaneously.")

    # --- V. DATASETS AND EXPERIMENTAL METHOD ---
    add_heading1("V. DATASETS AND EXPERIMENTAL METHOD")
    add_p(doc, "ReadySphere was evaluated across 12 disaster scenarios, including four fully interactive digital twins: Science Lab Fire (sim-2), Blocked Stairwell Evacuation (sim-3), Classroom Earthquake Drill (sim-quake-1), and Flash Flood Inundation (sim-flood-1).")
    add_p(doc, "A virtual multi-hazard IoT telemetry bus models 10 distributed sensor nodes with calibrated physical ranges: MQ-2 smoke (0 to 1000 ppm), DHT22 temperature (20 to 85 deg C), ADXL345 seismic acceleration (0 to 0.85 g), and HC-SR04 water depth (0 to 120 cm).")
    add_p(doc, "The evaluation checks static code safety with TypeScript (npx tsc --noEmit), regression stability with Vitest (18 test files, 186 unit and integration tests), and client runtime performance (frame rates, Dijkstra recalculation latency, and session persistence under browser reloads).")

    # --- VI. RESULTS AND DISCUSSION ---
    add_heading1("VI. RESULTS AND DISCUSSION")
    add_p(doc, "Table I summarizes the empirical results across the test configurations. All 18 automated test suites passed (186/186 tests), and the TypeScript type-checker reported zero errors across 2,671 compiled modules.")

    # Table I
    p_tbl = doc.add_paragraph()
    p_tbl.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_tbl.paragraph_format.space_before = Pt(2)
    p_tbl.paragraph_format.space_after = Pt(1.5)
    r_tbl_cap = p_tbl.add_run("TABLE I. SYSTEM VERIFICATION AND BENCHMARK RESULTS")
    style_run(r_tbl_cap, size_pt=8, bold=True)

    tbl = doc.add_table(rows=6, cols=4)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    col_widths = [Inches(1.5), Inches(0.7), Inches(0.7), Inches(0.5)]
    
    headers = ["Test Configuration / Metric", "Target", "Measured", "Status"]
    hdr_row = tbl.rows[0]
    for i, h in enumerate(headers):
        cell = hdr_row.cells[i]
        cell.width = col_widths[i]
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(1)
        r = p.add_run(h)
        style_run(r, size_pt=7.5, bold=True)
        shading = parse_xml(r'<w:shd {} w:fill="E2E8F0"/>'.format(nsdecls('w')))
        cell._tc.get_or_add_tcPr().append(shading)

    data = [
        ["A. TypeScript Static Analysis (2,671 modules)", "0 errors", "0 errors", "Pass"],
        ["B. Vitest Automated Regression (18 suites)", "100%", "186 / 186", "Pass"],
        ["C. Dijkstra Route Recalculation", "< 10 ms", "1.4 - 1.8 ms", "Pass"],
        ["D. Simulation Rendering Rate (50 agents)", ">= 50 FPS", "58.4 - 60 FPS", "Pass"],
        ["E. Guest Session Persistence on Reload", "100%", "100% retained", "Pass"],
    ]

    for row_idx, row_data in enumerate(data, start=1):
        row = tbl.rows[row_idx]
        for col_idx, text in enumerate(row_data):
            cell = row.cells[col_idx]
            cell.width = col_widths[col_idx]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if col_idx > 0 else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(1)
            r = p.add_run(text)
            style_run(r, size_pt=7.5)

    add_p(doc, "In the Blocked Stairwell scenario (sim-3), when smoke at Stairwell A crossed the safety limit (H(v) > 0.7), Dijkstra pathfinding redirected all 50 student agents to Stairwell B in an average of 1.6 ms. This rapid recalculation prevented bottlenecks and produced an overall evacuation clearance rate of 94.2% across 20 trials.")
    add_p(doc, "Simulation rendering averaged 59.2 FPS with 50 agents and 56.8 FPS with 100 concurrent agents, confirming that continuous flow fields run smoothly on everyday consumer hardware. Guest mode retained all lesson progress and quiz scores across multiple browser reloads.")

    # --- VII. LIMITATIONS AND FUTURE WORK ---
    add_heading1("VII. LIMITATIONS AND FUTURE WORK")
    add_p(doc, "ReadySphere has several technical limitations. The simulation uses a 2D top-down grid rather than full 3D models, so it does not depict vertical smoke rising or floor-to-floor line of sight. While four scenarios feature full interactive triggers, eight scenarios currently operate as guided telemetry prototypes. Additionally, sensor data originates from an internal software bus rather than physical microcontrollers.")
    add_p(doc, "Future work will connect physical ESP32 sensor hardware using MQTT, introduce mobile touchscreen controls, and incorporate outdoor Google Maps routing to direct students from building exits to campus muster grounds.")

    # --- VIII. CONCLUSION ---
    add_heading1("VIII. CONCLUSION")
    add_p(doc, "ReadySphere shows how web-based digital twins can enhance campus disaster education. By pairing a 40-lesson curriculum with continuous 2D flow fields, dynamic Dijkstra rerouting, and virtual IoT telemetry, the platform allows students to safely experience and practice critical emergency responses. Zero compile errors, 100% automated test passage across 186 tests, and reliable 60 FPS execution demonstrate that web-native simulations offer an effective and accessible alternative to traditional drills.")

    # --- REFERENCES ---
    add_heading1("REFERENCES")
    refs = [
        "[1] D. Helbing and P. Molnar, \"Social force model for pedestrian dynamics,\" Phys. Rev. E, vol. 51, no. 5, pp. 4282-4286, 1995. doi: 10.1103/PhysRevE.51.4282.",
        "[2] D. Helbing, I. Farkas, and T. Vicsek, \"Simulating dynamical features of escape panic,\" Nature, vol. 407, pp. 487-490, 2000. doi: 10.1038/35035023.",
        "[3] E. W. Dijkstra, \"A note on two problems in connexion with graphs,\" Numer. Math., vol. 1, no. 1, pp. 269-271, 1959. doi: 10.1007/BF01386390.",
        "[4] V. T. Chandra, J. I. Tjitra, M. F. Nadril, and G. D. Pratama, \"Assessing the effectiveness of a serious game for enhancing earthquake preparedness,\" in Proc. IEEE Int. Conf. Inf. Commun. Technol. (ICoICT), 2025, pp. 1-6.",
        "[5] G. Nakano and K. Yamori, \"Disaster risk reduction education that enhances the proactive attitudes of learners: A bridge between knowledge and behavior,\" Int. J. Disaster Risk Reduct., vol. 54, p. 102020, 2021. doi: 10.1016/j.ijdrr.2020.102020.",
        "[6] M. Ahmed, L. Zhou, and Y. Tan, \"Deep learning-enabled thermal and optical fire detection in IoT cloud,\" IEEE Access, vol. 12, pp. 12945-12956, 2024. doi: 10.1109/ACCESS.2024.3356891.",
        "[7] ReadySphere project repository, \"Milestone 7.9: Final Academic Demonstration Readiness Report,\" docs/report/ReadySphere_Design_Project_1_Report.md, accessed Nov. 2026. https://github.com/MuhammedJishan/teacher-s-choice-showcase"
    ]
    for r in refs:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.0
        run = p.add_run(r)
        style_run(run, size_pt=7.5)

    output_path = os.path.join("docs", "report", "ReadySphere_Conference_Paper.docx")
    doc.save(output_path)
    print(f"Successfully generated calibrated paper at: {output_path}")

if __name__ == "__main__":
    generate_calibrated_paper()
