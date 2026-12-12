# Assembler and DOCX Generator for ReadySphere Design Project-1 Report

import os
import re
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    """Set inner margins (padding) for a table cell in twips."""
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('w:top', top), ('w:bottom', bottom), ('w:left', left), ('w:right', right)]:
        node = OxmlElement(m)
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def set_cell_shading(cell, color_hex="F2F2F2"):
    """Set background color of a cell."""
    shading_elm = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading_elm)

def set_table_borders(table, color="D3D3D3", sz="4", val="single"):
    """Set neat subtle borders for a table."""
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

def add_styled_paragraph(doc, text, style_name='Normal', align=WD_ALIGN_PARAGRAPH.LEFT, bold=False, italic=False, size_pt=12, space_after=6, space_before=0, color=None):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.line_spacing = 1.5
    
    # Process markdown bold and italic formatting if any
    parts = re.split(r'(\*\*.*?\*\*|\*.*?\*)', text)
    for part in parts:
        if not part:
            continue
        run = p.add_run()
        run.font.name = 'Times New Roman'
        run.font.size = Pt(size_pt)
        if color:
            run.font.color.rgb = color
            
        if part.startswith('**') and part.endswith('**'):
            run.text = part[2:-2]
            run.bold = True
        elif part.startswith('*') and part.endswith('*'):
            run.text = part[1:-1]
            run.italic = True
        else:
            run.text = part
            run.bold = bold
            run.italic = italic
    return p

def main():
    scratch_dir = 'scratch'
    docs_report_dir = 'docs/report'
    os.makedirs(docs_report_dir, exist_ok=True)
    
    sections = [
        'section1_prelims.md',
        'section2_intro.md',
        'section3_lit_review.md',
        'section4_problem_scope.md',
        'section5_proposed_idea_objectives.md',
        'section6_methodology.md',
        'section7_requirements_novelty.md',
        'section8_experimentation_results.md',
        'section9_conclusion_references.md',
        'section10_source_submission_plag.md'
    ]
    
    # Step 1: Combine into a single markdown file
    full_md_path = os.path.join(docs_report_dir, 'ReadySphere_Design_Project_1_Report.md')
    print(f"Generating combined markdown at {full_md_path}...")
    
    combined_content = []
    for s in sections:
        s_path = os.path.join(scratch_dir, s)
        if os.path.exists(s_path):
            with open(s_path, 'r', encoding='utf-8') as f:
                combined_content.append(f.read())
        else:
            print(f"Warning: {s_path} not found!")
            
    full_text = "\n\n".join(combined_content)
    with open(full_md_path, 'w', encoding='utf-8') as f:
        f.write(full_text)
    print(f"Combined Markdown written ({len(full_text)} characters, {len(full_text.split())} words).")
    
    # Step 2: Build DOCX with python-docx
    docx_path = os.path.join(docs_report_dir, 'ReadySphere_Design_Project_1_Report.docx')
    print(f"Generating DOCX at {docx_path}...")
    
    doc = docx.Document()
    
    # Configure 1.25" left margin (for binding), 1.0" top, bottom, right
    for section in doc.sections:
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin = Inches(1.25)
        section.right_margin = Inches(1.0)
        
        # Add basic footer
        footer = section.footer
        f_p = footer.paragraphs[0]
        f_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        f_run = f_p.add_run("ReadySphere · Design Project-1 Report · ASAC Alliance University")
        f_run.font.name = "Times New Roman"
        f_run.font.size = Pt(9)
        f_run.font.color.rgb = RGBColor(128, 128, 128)
        
    # Configure base style
    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Times New Roman'
    normal_style.font.size = Pt(12)
    normal_style.paragraph_format.line_spacing = 1.5
    normal_style.paragraph_format.space_after = Pt(6)
    
    # Process lines
    lines = full_text.split('\n')
    i = 0
    in_code_block = False
    in_table = False
    table_lines = []
    
    while i < len(lines):
        line = lines[i].rstrip()
        
        # Check code fence
        if line.startswith('```'):
            in_code_block = not in_code_block
            i += 1
            continue
            
        if in_code_block:
            # Add code as monospaced shaded text
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.left_indent = Inches(0.3)
            run = p.add_run(line)
            run.font.name = 'Consolas'
            run.font.size = Pt(9.5)
            run.font.color.rgb = RGBColor(30, 30, 30)
            i += 1
            continue
            
        # Check table
        if line.startswith('|') and line.endswith('|'):
            table_lines.append(line)
            # Peek next line
            if i + 1 < len(lines) and lines[i+1].rstrip().startswith('|') and lines[i+1].rstrip().endswith('|'):
                i += 1
                continue
            else:
                # Table ended, render it
                if len(table_lines) >= 2:
                    # Parse rows
                    rows_data = []
                    for tline in table_lines:
                        # Skip delimiter row like | :--- | :---: |
                        cells = [c.strip() for c in tline.strip('|').split('|')]
                        if all(re.match(r'^:?-+:?$', c) for c in cells if c):
                            continue
                        rows_data.append(cells)
                    
                    if rows_data:
                        cols_count = max(len(r) for r in rows_data)
                        t = doc.add_table(rows=len(rows_data), cols=cols_count)
                        t.alignment = WD_TABLE_ALIGNMENT.CENTER
                        set_table_borders(t)
                        
                        for r_idx, row in enumerate(rows_data):
                            for c_idx in range(cols_count):
                                cell = t.cell(r_idx, c_idx)
                                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                                set_cell_margins(cell, top=80, bottom=80, left=120, right=120)
                                val = row[c_idx] if c_idx < len(row) else ""
                                
                                # Header row formatting
                                if r_idx == 0:
                                    set_cell_shading(cell, "EAEAEA")
                                    cp = cell.paragraphs[0]
                                    cp.paragraph_format.space_after = Pt(2)
                                    cp.paragraph_format.space_before = Pt(2)
                                    cp.paragraph_format.line_spacing = 1.15
                                    c_run = cp.add_run(val)
                                    c_run.font.name = "Times New Roman"
                                    c_run.font.size = Pt(10)
                                    c_run.bold = True
                                else:
                                    if r_idx % 2 == 1:
                                        set_cell_shading(cell, "FAFAFA")
                                    cp = cell.paragraphs[0]
                                    cp.paragraph_format.space_after = Pt(2)
                                    cp.paragraph_format.space_before = Pt(2)
                                    cp.paragraph_format.line_spacing = 1.15
                                    
                                    # Process bold runs inside table cells
                                    parts = re.split(r'(\*\*.*?\*\*|\*.*?\*)', val)
                                    for part in parts:
                                        if not part: continue
                                        c_run = cp.add_run()
                                        c_run.font.name = "Times New Roman"
                                        c_run.font.size = Pt(9.5)
                                        if part.startswith('**') and part.endswith('**'):
                                            c_run.text = part[2:-2]
                                            c_run.bold = True
                                        elif part.startswith('*') and part.endswith('*'):
                                            c_run.text = part[1:-1]
                                            c_run.italic = True
                                        else:
                                            c_run.text = part
                                            
                        doc.add_paragraph().paragraph_format.space_after = Pt(4)
                table_lines = []
                i += 1
                continue
                
        # Horizontal Rule (Page Break or Major Break)
        if line == '---':
            doc.add_page_break()
            i += 1
            continue
            
        # Blank line or BR
        if not line or line == '<br>' or line == '<br><br>' or line == '<br><br><br>':
            i += 1
            continue
            
        # Blockquote / Figure placeholder callout
        if line.startswith('> '):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.5)
            p.paragraph_format.right_indent = Inches(0.5)
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(6)
            run = p.add_run(line[2:])
            run.font.name = 'Times New Roman'
            run.font.size = Pt(11)
            run.italic = True
            i += 1
            continue
            
        # Check Headings
        if line.startswith('# '):
            title_text = line[2:].strip()
            # If it's a major chapter or title
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if 'DISASTER PREPAREDNESS' in title_text or 'CHAPTER' in title_text else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(14)
            p.paragraph_format.space_after = Pt(8)
            p.paragraph_format.keep_with_next = True
            run = p.add_run(title_text)
            run.font.name = 'Times New Roman'
            run.font.size = Pt(16)
            run.bold = True
            run.font.color.rgb = RGBColor(0, 32, 96) # Dark Navy
            i += 1
            continue
            
        if line.startswith('## '):
            h2_text = line[3:].strip()
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if any(k in h2_text for k in ['CERTIFICATE', 'DECLARATION', 'ACKNOWLEDGEMENT', 'ABSTRACT', 'LIST OF', 'CONTENTS']) else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(12)
            p.paragraph_format.space_after = Pt(6)
            p.paragraph_format.keep_with_next = True
            run = p.add_run(h2_text)
            run.font.name = 'Times New Roman'
            run.font.size = Pt(14)
            run.bold = True
            if any(k in h2_text for k in ['CERTIFICATE', 'DECLARATION', 'ACKNOWLEDGEMENT', 'ABSTRACT', 'CONTENTS']):
                run.font.color.rgb = RGBColor(0, 32, 96)
            i += 1
            continue
            
        if line.startswith('### '):
            h3_text = line[4:].strip()
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
            p.paragraph_format.keep_with_next = True
            run = p.add_run(h3_text)
            run.font.name = 'Times New Roman'
            run.font.size = Pt(12.5)
            run.bold = True
            i += 1
            continue
            
        if line.startswith('#### '):
            h4_text = line[5:].strip()
            p = doc.add_paragraph()
            p.paragraph_format.space_before = Pt(6)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.keep_with_next = True
            run = p.add_run(h4_text)
            run.font.name = 'Times New Roman'
            run.font.size = Pt(12)
            run.bold = True
            run.italic = True
            i += 1
            continue
            
        # Check Bullet list item
        if line.startswith('- ') or line.startswith('* '):
            p = doc.add_paragraph(style='List Bullet')
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.line_spacing = 1.3
            text = line[2:].strip()
            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*)', text)
            for part in parts:
                if not part: continue
                run = p.add_run()
                run.font.name = 'Times New Roman'
                run.font.size = Pt(12)
                if part.startswith('**') and part.endswith('**'):
                    run.text = part[2:-2]
                    run.bold = True
                elif part.startswith('*') and part.endswith('*'):
                    run.text = part[1:-1]
                    run.italic = True
                else:
                    run.text = part
            i += 1
            continue
            
        # Check Numbered list item
        m_num = re.match(r'^(\d+)\.\s+(.*)$', line)
        if m_num:
            num_str, text = m_num.groups()
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.25)
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.line_spacing = 1.3
            
            run_num = p.add_run(f"{num_str}. ")
            run_num.font.name = 'Times New Roman'
            run_num.font.size = Pt(12)
            run_num.bold = True
            
            parts = re.split(r'(\*\*.*?\*\*|\*.*?\*)', text)
            for part in parts:
                if not part: continue
                run = p.add_run()
                run.font.name = 'Times New Roman'
                run.font.size = Pt(12)
                if part.startswith('**') and part.endswith('**'):
                    run.text = part[2:-2]
                    run.bold = True
                elif part.startswith('*') and part.endswith('*'):
                    run.text = part[1:-1]
                    run.italic = True
                else:
                    run.text = part
            i += 1
            continue
            
        # Check Figure placeholder box e.g. [Insert Figure 4.1: ...]
        if line.startswith('[Insert Figure') or line.startswith('[Insert Table'):
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(8)
            p.paragraph_format.space_after = Pt(4)
            run = p.add_run(line)
            run.font.name = 'Times New Roman'
            run.font.size = Pt(11)
            run.bold = True
            run.font.color.rgb = RGBColor(180, 50, 0) # Burnt orange callout
            i += 1
            continue
            
        # Standard paragraph
        add_styled_paragraph(doc, line, align=WD_ALIGN_PARAGRAPH.LEFT)
        i += 1
        
    doc.save(docx_path)
    print(f"DOCX report successfully generated at {docx_path}!")

if __name__ == '__main__':
    main()

