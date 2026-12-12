import docx
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls, qn

def test_compact_table4():
    doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx')
    t4 = doc.tables[7] # Table IV
    
    col_widths = [760, 820, 660, 1840, 960] # sum = 5040 dxa (3.50 in)
    assert sum(col_widths) == 5040
    
    tblPr = t4._tbl.tblPr
    tblW_elms = tblPr.xpath('./w:tblW')
    if tblW_elms:
        tblW_elms[0].set(qn('w:w'), '5040')
        tblW_elms[0].set(qn('w:type'), 'dxa')
        
    tblCellMar = tblPr.xpath('./w:tblCellMar')
    for m in tblCellMar:
        tblPr.remove(m)
    new_tblCellMar = parse_xml(
        f'<w:tblCellMar {nsdecls("w")}>'
        f'  <w:top w:w="20" w:type="dxa"/>'
        f'  <w:bottom w:w="20" w:type="dxa"/>'
        f'  <w:left w:w="30" w:type="dxa"/>'
        f'  <w:right w:w="30" w:type="dxa"/>'
        f'</w:tblCellMar>'
    )
    tblPr.append(new_tblCellMar)
    
    tblGrid = t4._tbl.tblGrid
    gridCols = tblGrid.xpath('./w:gridCol')
    for i, gc in enumerate(gridCols):
        gc.set(qn('w:w'), str(col_widths[i]))
        
    compact_data_t4 = [
        ["Scenario ID", "Hazard Category", "Complexity", "Primary Objective", "Execution Mode"],
        ["sim-1", "Fire Safety", "Beginner", "Immediate Alarm Pull & Muster", "Guided Telemetry"],
        ["sim-2", "Fire Safety", "Advanced", "Dynamic Bypass around Stairwell A", "Interactive Digital Twin"],
        ["sim-3", "General Egress", "Intermediate", "Doorway Bottleneck Queue Mgmt", "Interactive Digital Twin"],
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
    
    for r_idx, row in enumerate(t4.rows):
        is_hdr = (r_idx == 0)
        trPr = row._tr.get_or_add_trPr()
        trHeight = trPr.xpath('./w:trHeight')
        if not trHeight:
            th = parse_xml(f'<w:trHeight {nsdecls("w")} w:val="180" w:hRule="atLeast"/>')
            trPr.append(th)
        else:
            trHeight[0].set(qn('w:val'), '180')
            trHeight[0].set(qn('w:hRule'), 'atLeast')
            
        for c_idx, cell in enumerate(row.cells):
            tcPr = cell._tc.get_or_add_tcPr()
            tcW = tcPr.xpath('./w:tcW')
            if tcW:
                tcW[0].set(qn('w:w'), str(col_widths[c_idx]))
                tcW[0].set(qn('w:type'), 'dxa')
                
            shd = tcPr.xpath('./w:shd')
            for s in shd:
                tcPr.remove(s)
            fill_hex = "E8E8E8" if is_hdr else ("FFFFFF" if r_idx % 2 != 0 else "F8FAFC")
            new_shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>')
            tcPr.append(new_shd)
            
            tcMar = tcPr.xpath('./w:tcMar')
            for m in tcMar:
                tcPr.remove(m)
            new_tcMar = parse_xml(
                f'<w:tcMar {nsdecls("w")}>'
                f'  <w:top w:w="15" w:type="dxa"/>'
                f'  <w:bottom w:w="15" w:type="dxa"/>'
                f'  <w:left w:w="25" w:type="dxa"/>'
                f'  <w:right w:w="25" w:type="dxa"/>'
                f'</w:tcMar>'
            )
            tcPr.append(new_tcMar)
            
            cell.text = compact_data_t4[r_idx][c_idx]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if (is_hdr or c_idx in [0, 1, 2, 4]) else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            
            for r in p.runs:
                r.font.name = "Times New Roman"
                r.font.size = Pt(6.5 if is_hdr else 6.0)
                r.bold = is_hdr
                
    # Remove sectPr on P151 and P155 so Table 4 flows in 2-column layout
    p151_sect = doc.paragraphs[151]._p.xpath('./w:pPr/w:sectPr')
    if p151_sect:
        doc.paragraphs[151]._p.pPr.remove(p151_sect[0])
    p155_sect = doc.paragraphs[155]._p.xpath('./w:pPr/w:sectPr')
    if p155_sect:
        doc.paragraphs[155]._p.pPr.remove(p155_sect[0])
        
    doc.save('scratch/test_table4_output.docx')
    print("Saved test_table4_output.docx successfully.")

test_compact_table4()

