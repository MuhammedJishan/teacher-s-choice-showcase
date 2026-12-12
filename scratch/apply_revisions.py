import copy
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
import re

def revise_paper(input_path, output_path):
    doc = docx.Document(input_path)
    
    # ---------------------------------------------------------
    # 1. TABLE 3 COMPACTION
    # ---------------------------------------------------------
    # Table 3 is table index 5 in doc.tables
    t3 = doc.tables[5]
    
    # Set total table width to 5040 dxa (3.5 inches)
    tblPr = t3._tbl.tblPr
    tblW_elms = tblPr.xpath('./w:tblW')
    if tblW_elms:
        tblW_elms[0].set(qn('w:w'), '5040')
        tblW_elms[0].set(qn('w:type'), 'dxa')
        
    # Table cell margins on tblPr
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
    
    # Set column widths: 460 + 760 + 760 + 720 + 760 + 780 + 800 = 5040 dxa (3.50 in)
    col_widths = [460, 760, 760, 720, 760, 780, 800]
    
    # Adjust tblGrid
    tblGrid = t3._tbl.tblGrid
    gridCols = tblGrid.xpath('./w:gridCol')
    for i, gc in enumerate(gridCols):
        gc.set(qn('w:w'), str(col_widths[i]))
        
    compact_data = [
        ["Node", "Sensor Model", "Location", "Parameter", "Nominal", "Warning", "Critical"],
        ["node-01", "MQ-2 Gas/Smoke", "Chem Lab Fl 2", "Smoke Part.", "20–50 PPM", "> 100 PPM", "> 200 PPM"],
        ["node-02", "DHT22 Digital", "Chem Lab Fl 2", "Ambient Temp", "20–26 °C", "> 40 °C", "> 55 °C"],
        ["node-03", "MQ-2 Gas/Smoke", "Dining Kitchen", "Grease Smoke", "20–60 PPM", "> 120 PPM", "> 250 PPM"],
        ["node-04", "ADXL345 Accel", "Engg Block 1", "Peak Accel.", "0–5 gal", "> 25 gal (IV)", "> 80 gal (VII)"],
        ["node-05", "MPU-6050 Gyro", "Academic Pillar", "Deflection", "0–0.5°", "> 2.0°", "> 5.0°"],
        ["node-06", "HC-SR04 Sonar", "Basement", "Flood Depth", "0–5 cm", "> 20 cm", "> 50 cm"],
        ["node-07", "BMP280 Baro", "Terrace Roof", "Pressure", "1005–1018 hPa", "< 980 hPa", "< 940 hPa"],
        ["node-08", "Anemometer", "Terrace Roof", "Wind Speed", "5–25 km/h", "> 65 km/h", "> 100 km/h"],
        ["node-09", "Magnetic Reed", "Stairwell A", "Door State", "Closed", "Ajar (> 5m)", "Blocked"],
        ["node-10", "Optical Flame", "Library Hall", "Flame Rad.", "0% (Normal)", "> 25%", "> 60% Fire"]
    ]
    
    for r_idx, row in enumerate(t3.rows):
        is_hdr = (r_idx == 0)
        trPr = row._tr.get_or_add_trPr()
        
        # Row height rule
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
                
            # Cell shading
            shd = tcPr.xpath('./w:shd')
            for s in shd:
                tcPr.remove(s)
            fill_hex = "E8E8E8" if is_hdr else ("FFFFFF" if r_idx % 2 != 0 else "F8FAFC")
            new_shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>')
            tcPr.append(new_shd)
            
            # Margins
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
            
            # Text update
            cell.text = compact_data[r_idx][c_idx]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if (is_hdr or c_idx in [0, 4, 5, 6]) else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            
            for r in p.runs:
                r.font.name = "Times New Roman"
                r.font.size = Pt(6.5 if is_hdr else 6.0)
                r.bold = is_hdr
                
    # Also adjust the continuous section break around Table 3 so it flows inside the 2-column layout
    p116_sect = doc.paragraphs[116]._p.xpath('./w:pPr/w:sectPr')
    if p116_sect:
        doc.paragraphs[116]._p.pPr.remove(p116_sect[0])
    p120_sect = doc.paragraphs[120]._p.xpath('./w:pPr/w:sectPr')
    if p120_sect:
        doc.paragraphs[120]._p.pPr.remove(p120_sect[0])

    # ---------------------------------------------------------
    # 2. IN-TEXT CITATIONS INSERTIONS
    # ---------------------------------------------------------
    # We will do exact in-text replacements on the specific runs/paragraphs
    
    # [18]: Paragraph 13: "TypeScript" -> "TypeScript [18]"
    p13 = doc.paragraphs[13]
    assert "TypeScript" in p13.text
    p13.text = p13.text.replace("TypeScript,", "TypeScript [18],")
    
    # [21]: Paragraph 22: "forces." -> "forces [21]."
    p22 = doc.paragraphs[22]
    assert "socio-psychological forces." in p22.text
    p22.text = p22.text.replace("socio-psychological forces.", "socio-psychological forces [21].")
    
    # [20]: Paragraph 24: "widely employed;" -> "widely employed [20];"
    p24 = doc.paragraphs[24]
    assert "spatial discretization methods are widely employed;" in p24.text
    p24.text = p24.text.replace("spatial discretization methods are widely employed;", "spatial discretization methods are widely employed [20];")
    
    # [13]: Paragraph 26: "education." -> "education [13]."
    p26 = doc.paragraphs[26]
    assert "Disaster Risk Reduction (DRR) education." in p26.text
    p26.text = p26.text.replace("Disaster Risk Reduction (DRR) education.", "Disaster Risk Reduction (DRR) education [13].")
    
    # [14]: Paragraph 37: "React 19" -> "React 19 [14]"
    p37 = doc.paragraphs[37]
    assert "React 19" in p37.text
    p37.text = p37.text.replace("React 19 employing", "React 19 [14] employing")
    
    # [15]: Paragraph 39: "TanStack Router," -> "TanStack Router [15],"
    p39 = doc.paragraphs[39]
    assert "TanStack Router," in p39.text
    p39.text = p39.text.replace("TanStack Router,", "TanStack Router [15],")
    
    # [16]: Paragraph 47: "Supabase." -> "Supabase [16]."
    p47 = doc.paragraphs[47]
    assert "Cloud PostgreSQL with Supabase." in p47.text
    p47.text = p47.text.replace("Cloud PostgreSQL with Supabase.", "Cloud PostgreSQL with Supabase [16].")
    
    # [22]: Paragraph 51: "(Empathize, Define, Ideate, Prototype, and Test);" -> "(Empathize, Define, Ideate, Prototype, and Test) [22];"
    p51 = doc.paragraphs[51]
    assert "(Empathize, Define, Ideate, Prototype, and Test);" in p51.text
    p51.text = p51.text.replace("(Empathize, Define, Ideate, Prototype, and Test);", "(Empathize, Define, Ideate, Prototype, and Test) [22];")
    
    # [10]: Paragraph 60: "Assess." -> "Assess [10]."
    p60 = doc.paragraphs[60]
    assert "Learn, Simulate, and Assess." in p60.text
    p60.text = p60.text.replace("Learn, Simulate, and Assess.", "Learn, Simulate, and Assess [10].")
    
    # [11]: Paragraph 61: "containment." -> "containment [11]."
    p61 = doc.paragraphs[61]
    assert "fire door containment." in p61.text
    p61.text = p61.text.replace("fire door containment.", "fire door containment [11].")
    
    # [19]: Paragraph 65: "sorting." -> "sorting [19]."
    p65 = doc.paragraphs[65]
    assert "mass-casualty sorting." in p65.text
    p65.text = p65.text.replace("mass-casualty sorting.", "mass-casualty sorting [19].")
    
    # [23]: Paragraph 8: "deficiencies:" -> "deficiencies [23]:"
    p8 = doc.paragraphs[8]
    assert "deficiencies:" in p8.text
    p8.text = p8.text.replace("deficiencies:", "deficiencies [23]:")
    
    # [12]: Paragraph 103: "density ρlocal:" -> "density ρlocal [12]:"
    p103 = doc.paragraphs[103]
    assert "density ρlocal:" in p103.text
    p103.text = p103.text.replace("density ρlocal:", "density ρlocal [12]:")
    
    # [17]: Paragraph 159: "Vitest" -> "Vitest [17]"
    p159 = doc.paragraphs[159]
    assert "Vitest executed" in p159.text
    p159.text = p159.text.replace("Vitest executed", "Vitest [17] executed")
    
    doc.save(output_path)
    print(f"Revised paper saved successfully to {output_path}")

revise_paper('scratch/ReadySphere_IEEE_Conference_Paper.docx', 'scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx')

