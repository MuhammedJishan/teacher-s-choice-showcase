# Complete update script: Inserts screenshots of our model and important codes into the report
import os
import re
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def insert_image_and_caption(p, img_path, caption_text, width_inches=5.6):
    """Replaces a paragraph with a centered picture and caption."""
    p.text = ''
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run()
    run.add_picture(img_path, width=Inches(width_inches))
    
    # Add caption paragraph after p
    caption_p = p._p.getparent().makeelement(qn('w:p'))
    p._p.addnext(caption_p)
    new_p = docx.text.paragraph.Paragraph(caption_p, p._parent)
    new_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    new_p.paragraph_format.space_before = Pt(2)
    new_p.paragraph_format.space_after = Pt(8)
    c_run = new_p.add_run(caption_text)
    c_run.font.name = 'Times New Roman'
    c_run.font.size = Pt(10)
    c_run.bold = True
    c_run.italic = True
    c_run.font.color.rgb = RGBColor(50, 50, 50)
    return new_p

def add_code_block(doc, title, file_path, code_text, explanation_text):
    """Appends a well-styled code snippet block to the document."""
    # Title
    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_before = Pt(12)
    p_title.paragraph_format.space_after = Pt(2)
    p_title.paragraph_format.keep_with_next = True
    r_title = p_title.add_run(title)
    r_title.font.name = 'Times New Roman'
    r_title.font.size = Pt(12)
    r_title.bold = True
    r_title.font.color.rgb = RGBColor(0, 32, 96) # Dark Navy
    
    # File Path
    p_file = doc.add_paragraph()
    p_file.paragraph_format.space_before = Pt(0)
    p_file.paragraph_format.space_after = Pt(4)
    p_file.paragraph_format.keep_with_next = True
    r_file = p_file.add_run(f"Source File: {file_path}")
    r_file.font.name = 'Times New Roman'
    r_file.font.size = Pt(10)
    r_file.italic = True
    r_file.font.color.rgb = RGBColor(100, 100, 100)
    
    # Code block inside a 1x1 shaded table
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="F8FAFC"/>')
    cell._tc.get_or_add_tcPr().append(shd)
    
    # Border
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'  <w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        f'  <w:left w:val="single" w:sz="18" w:space="0" w:color="3B82F6"/>' # Blue left bar
        f'  <w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        f'  <w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        f'</w:tblBorders>'
    )
    tbl._tbl.tblPr.append(borders)
    
    # Set padding
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', 100), ('w:bottom', 100), ('w:left', 180), ('w:right', 150)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)
    
    cp = cell.paragraphs[0]
    cp.paragraph_format.space_before = Pt(0)
    cp.paragraph_format.space_after = Pt(0)
    cp.paragraph_format.line_spacing = 1.05
    c_run = cp.add_run(code_text.strip())
    c_run.font.name = 'Consolas'
    c_run.font.size = Pt(9.0)
    c_run.font.color.rgb = RGBColor(15, 23, 42)
    
    # Explanation
    p_exp = doc.add_paragraph()
    p_exp.paragraph_format.space_before = Pt(6)
    p_exp.paragraph_format.space_after = Pt(10)
    p_exp.paragraph_format.line_spacing = 1.3
    r_exp_lbl = p_exp.add_run("Technical Walkthrough: ")
    r_exp_lbl.font.name = 'Times New Roman'
    r_exp_lbl.font.size = Pt(11)
    r_exp_lbl.bold = True
    
    r_exp = p_exp.add_run(explanation_text.strip())
    r_exp.font.name = 'Times New Roman'
    r_exp.font.size = Pt(11)
    r_exp.font.color.rgb = RGBColor(51, 65, 85)

print("Starting document update process...")
doc_path = 'docs/report/ReadySphere_Design_Project_1_Report_Alliance_Format.docx'
doc = docx.Document(doc_path)

# Map placeholders to images and captions
figure_map = {
    '[Insert Figure 4.1': ('docs/report/screenshots/fig_4_1_architecture.png', 'Figure 4.1: ReadySphere High-Level System Architecture and Component Layers', 5.6),
    '[Insert Figure 6.1': ('docs/report/screenshots/fig_6_1_design_thinking.png', 'Figure 6.1: The Five-Stage Design Thinking Framework Applied to Campus Disaster Education', 5.6),
    '[Insert Figure 6.2': ('docs/report/screenshots/fig_6_2_workflow.png', 'Figure 6.2: End-to-End System Operational Workflow from Entry to Debrief Completion', 5.6),
    '[Insert Figure 6.3': ('docs/report/screenshots/fig_6_3_flowfield_routing.png', 'Figure 6.3: Indoor Evacuation Flow-Field Navigation & Dynamic Dijkstra Alternate Route Logic', 5.6),
    '[Insert Figure 6.4': ('docs/report/screenshots/fig_6_4_iot_bus.png', 'Figure 6.4: Multi-Hazard Virtual IoT Sensor Telemetry Bus Architecture', 5.6),
    '[Insert Figure 6.5': ('docs/report/screenshots/fig_6_5_database_erd.png', 'Figure 6.5: Relational Entity-Relationship Diagram (ERD) for Campus Safety Management', 5.6),
    '[Insert Figure 9.1': ('docs/report/screenshots/02_guest_honest_zero_dashboard.png', 'Figure 9.1: Student Dashboard in Guest Demonstration Mode showing Honest Zero Progress (0 XP Baseline)', 5.5),
    '[Insert Figure 9.2': ('docs/report/screenshots/08_learning_hub_persisted.png', 'Figure 9.2: Multi-Hazard Learning Hub Interface with 40-Lesson Canonical Curriculum and Progress Persistence', 5.5),
    '[Insert Figure 9.3': ('docs/report/screenshots/06_alternate_route_bypass.png', 'Figure 9.3: Science Lab Fire 2D Continuous Simulation Canvas with Active Dijkstra Bypass Route around Blocked Stairwell A', 5.5),
    '[Insert Figure 9.4': ('docs/report/screenshots/07_drill_debrief_guest_notice.png', 'Figure 9.4: Post-Simulation Interactive Debrief Modal displaying 85% Clearance Rating and XP Allocation', 5.5),
    '[Insert Figure 9.5': ('docs/report/screenshots/09_teacher_portal_unauth_guard.png', 'Figure 9.5: Teacher Portal Access Interception Screen rendered by <RequireAuth> Route Guard', 5.5),
    '[Insert Figure 9.6': ('docs/report/screenshots/checklist_mobile_responsive.png', 'Figure 9.6: Mobile Responsive Viewport (375×812 px) showing Card Stacking and Hamburger Navigation', 3.4),
}

replaced_count = 0
for p in doc.paragraphs:
    for placeholder, (img_path, caption, w_in) in figure_map.items():
        if placeholder in p.text:
            if os.path.exists(img_path):
                insert_image_and_caption(p, img_path, caption, width_inches=w_in)
                replaced_count += 1
                print(f"Replaced {placeholder} with {img_path}")
            else:
                print(f"Warning: {img_path} not found for {placeholder}!")

print(f"Total placeholders replaced: {replaced_count}")

# Save updated doc
out_alliance = 'docs/report/ReadySphere_Design_Project_1_Report_Alliance_Format.docx'
out_primary = 'docs/report/ReadySphere_Design_Project_1_Report.docx'
doc.save(out_alliance)
doc.save(out_primary)
print(f"Saved updated reports to {out_alliance} and {out_primary}!")

