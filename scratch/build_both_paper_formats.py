# Complete generator for ReadySphere 5+ Page Academic Conference Paper
# Generates both ReadySphere_Conference_Paper.docx and ReadySphere_Conference_Paper.md
# Uses raw strings and clean_xml_string to prevent any XML or control character errors.

import os
import re
import shutil
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

def clean_xml_string(s):
    if not s:
        return ""
    # Filter out illegal XML control characters (keep tab, LF, CR, and ord >= 32)
    return "".join(ch for ch in s if ch in "\t\n\r" or (ord(ch) >= 32 and ord(ch) <= 0x10FFFF))

def set_cell_margins(cell, top=60, bottom=60, left=80, right=80):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', top), ('w:bottom', bottom), ('w:left', left), ('w:right', right)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_cell_shading(cell, color_hex="F1F5F9"):
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def set_table_borders(table, color="CBD5E1", sz="4", val="single"):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'  <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:left w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:right w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)

def style_run(run, font_name="Times New Roman", size_pt=9.0, bold=False, italic=False, color=RGBColor(15, 23, 42)):
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = color

def add_p(container, text="", align=WD_ALIGN_PARAGRAPH.JUSTIFY, space_before=0, space_after=2.5, line_spacing=1.05, size_pt=9.0):
    text = clean_xml_string(text)
    p = container.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = line_spacing
    if text:
        parts = re.split(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)', text)
        for part in parts:
            if not part:
                continue
            r = p.add_run()
            if part.startswith('**') and part.endswith('**'):
                r.text = clean_xml_string(part[2:-2])
                style_run(r, size_pt=size_pt, bold=True)
            elif part.startswith('*') and part.endswith('*'):
                r.text = clean_xml_string(part[1:-1])
                style_run(r, size_pt=size_pt, italic=True)
            elif part.startswith('`') and part.endswith('`'):
                r.text = clean_xml_string(part[1:-1])
                style_run(r, font_name="Consolas", size_pt=size_pt - 0.5)
            else:
                r.text = clean_xml_string(part)
                style_run(r, size_pt=size_pt)
    return p

def add_heading1(doc, title):
    title = clean_xml_string(title)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(title)
    style_run(r, size_pt=9.5, bold=True, color=RGBColor(15, 23, 42))
    return p

def add_heading2(doc, title):
    title = clean_xml_string(title)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(1.5)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(title)
    style_run(r, size_pt=9.0, bold=True, italic=True, color=RGBColor(30, 41, 59))
    return p

def add_heading3(doc, title):
    title = clean_xml_string(title)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(title)
    style_run(r, size_pt=8.5, italic=True, color=RGBColor(51, 65, 85))
    return p

def add_equation(doc, eq_text, eq_num):
    eq_text = clean_xml_string(eq_text)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.05
    
    r_eq = p.add_run(eq_text)
    style_run(r_eq, font_name="Times New Roman", size_pt=8.5, italic=True)
    
    r_num = p.add_run(f"    ({eq_num})")
    style_run(r_num, font_name="Times New Roman", size_pt=8.5, bold=True)
    return p

def add_figure(doc, img_rel_path, caption_text, width_inches=3.35):
    img_path = os.path.join(img_rel_path)
    caption_text = clean_xml_string(caption_text)
    if os.path.exists(img_path):
        p_img = doc.add_paragraph()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.paragraph_format.space_before = Pt(4)
        p_img.paragraph_format.space_after = Pt(1)
        r_img = p_img.add_run()
        r_img.add_picture(img_path, width=Inches(width_inches))
        
        p_cap = doc.add_paragraph()
        p_cap.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p_cap.paragraph_format.space_before = Pt(1)
        p_cap.paragraph_format.space_after = Pt(4)
        p_cap.paragraph_format.line_spacing = 1.0
        
        parts = caption_text.split(":", 1)
        r_label = p_cap.add_run(clean_xml_string(parts[0]) + ":")
        style_run(r_label, size_pt=8.0, bold=True)
        if len(parts) > 1:
            r_desc = p_cap.add_run(clean_xml_string(parts[1]))
            style_run(r_desc, size_pt=8.0)
    else:
        print(f"Warning: Figure image {img_path} not found.")

def add_algorithm_box(doc, alg_num, title, inputs, outputs, steps):
    title = clean_xml_string(title)
    inputs = clean_xml_string(inputs)
    outputs = clean_xml_string(outputs)
    
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = Inches(3.35)
    set_cell_margins(cell, top=60, bottom=60, left=80, right=80)
    set_cell_shading(cell, "F8FAFC")
    
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'  <w:top w:val="single" w:sz="6" w:color="0284C7"/>'
        f'  <w:left w:val="single" w:sz="12" w:color="0284C7"/>'
        f'  <w:bottom w:val="single" w:sz="6" w:color="0284C7"/>'
        f'  <w:right w:val="single" w:sz="6" w:color="0284C7"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(tcBorders)
    
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    r_hdr = p.add_run(f"Algorithm {alg_num}: {title}\n")
    style_run(r_hdr, font_name="Consolas", size_pt=8.0, bold=True, color=RGBColor(3, 105, 161))
    
    r_io = p.add_run(f"Input: {inputs}\nOutput: {outputs}\n")
    style_run(r_io, font_name="Consolas", size_pt=7.5, italic=True, color=RGBColor(51, 65, 85))
    
    for s in steps:
        p_step = cell.add_paragraph()
        p_step.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p_step.paragraph_format.space_before = Pt(0)
        p_step.paragraph_format.space_after = Pt(1)
        p_step.paragraph_format.line_spacing = 1.0
        r_step = p_step.add_run(clean_xml_string(s))
        style_run(r_step, font_name="Consolas", size_pt=7.5, color=RGBColor(30, 41, 59))
        
    p_spacer = doc.add_paragraph()
    p_spacer.paragraph_format.space_before = Pt(0)
    p_spacer.paragraph_format.space_after = Pt(2)

def add_table_custom(doc, caption_text, headers, data, col_widths=None, full_width=False):
    caption_text = clean_xml_string(caption_text)
    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(4)
    p_cap.paragraph_format.space_after = Pt(2)
    p_cap.paragraph_format.keep_with_next = True
    r_cap = p_cap.add_run(caption_text)
    style_run(r_cap, size_pt=8.0, bold=True)
    
    tbl = doc.add_table(rows=len(data) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl, color="CBD5E1", sz="4", val="single")
    
    if not col_widths:
        w_per_col = (3.35 if not full_width else 6.8) / len(headers)
        col_widths = [w_per_col] * len(headers)
        
    hdr_row = tbl.rows[0]
    for i, h in enumerate(headers):
        cell = hdr_row.cells[i]
        cell.width = Inches(col_widths[i])
        set_cell_margins(cell, top=50, bottom=50, left=50, right=50)
        set_cell_shading(cell, "1E293B")
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.space_after = Pt(1)
        r = p.add_run(clean_xml_string(h))
        style_run(r, size_pt=7.5, bold=True, color=RGBColor(255, 255, 255))
        
    for r_idx, row_data in enumerate(data, start=1):
        row = tbl.rows[r_idx]
        shd_color = "FFFFFF" if r_idx % 2 != 0 else "F8FAFC"
        for c_idx, val in enumerate(row_data):
            cell = row.cells[c_idx]
            cell.width = Inches(col_widths[c_idx])
            set_cell_margins(cell, top=35, bottom=35, left=50, right=50)
            set_cell_shading(cell, shd_color)
            p = cell.paragraphs[0]
            val_clean = clean_xml_string(str(val))
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT if c_idx == 0 or len(val_clean) > 15 else WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(1)
            r = p.add_run(val_clean)
            style_run(r, size_pt=7.2, color=RGBColor(30, 41, 59))
            
    p_sp = doc.add_paragraph()
    p_sp.paragraph_format.space_before = Pt(0)
    p_sp.paragraph_format.space_after = Pt(3)

print("Setup completed successfully.")

