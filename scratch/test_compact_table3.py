import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

def create_compact_table3(doc, target_table):
    # Set table width to 5040 dxa (3.5 in)
    tblPr = target_table._tbl.tblPr
    tblW = tblPr.xpath('./w:tblW')
    if tblW:
        tblW[0].set(qn('w:w'), '5040')
        tblW[0].set(qn('w:type'), 'dxa')
    
    col_widths = [460, 760, 760, 720, 760, 780, 800] # sum = 5040 dxa
    
    # Adjust tblGrid
    tblGrid = target_table._tbl.tblGrid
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
    
    for r_idx, row in enumerate(target_table.rows):
        is_hdr = (r_idx == 0)
        # Row height rule
        trPr = row._tr.get_or_add_trPr()
        trHeight = trPr.xpath('./w:trHeight')
        if not trHeight:
            th = parse_xml(f'<w:trHeight {nsdecls("w")} w:val="200" w:hRule="atLeast"/>')
            trPr.append(th)
            
        for c_idx, cell in enumerate(row.cells):
            # Set width on tcPr
            tcPr = cell._tc.get_or_add_tcPr()
            tcW = tcPr.xpath('./w:tcW')
            if tcW:
                tcW[0].set(qn('w:w'), str(col_widths[c_idx]))
                tcW[0].set(qn('w:type'), 'dxa')
            
            # Margins
            tcMar = tcPr.xpath('./w:tcMar')
            for m in tcMar:
                tcPr.remove(m)
            new_tcMar = parse_xml(
                f'<w:tcMar {nsdecls("w")}>'
                f'  <w:top w:w="20" w:type="dxa"/>'
                f'  <w:bottom w:w="20" w:type="dxa"/>'
                f'  <w:left w:w="30" w:type="dxa"/>'
                f'  <w:right w:w="30" w:type="dxa"/>'
                f'</w:tcMar>'
            )
            tcPr.append(new_tcMar)
            
            # Text content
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

# Test script
doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')
create_compact_table3(doc, doc.tables[5])
doc.save('scratch/test_table3_output.docx')
print("Saved test document successfully.")

