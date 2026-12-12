import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx')

print("--- Sections in doc ---")
for i, s in enumerate(doc.sections):
    cols = s._sectPr.xpath('./w:cols')
    col_str = 'no w:cols'
    if cols:
        col_str = f"num={cols[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num', '1')}, space={cols[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}space', 'None')}"
    print(f"Section {i}: type={s.start_type}, {col_str}")

# Find which paragraphs have sectPr
for p_idx, p in enumerate(doc.paragraphs):
    sectPr = p._p.xpath('./w:pPr/w:sectPr')
    if sectPr:
        print(f"P{p_idx} has sectPr! Text: {repr(p.text[:40])}")

print("\n--- Around Table 4 (P150 to P157) ---")
for p_idx in range(149, min(158, len(doc.paragraphs))):
    p = doc.paragraphs[p_idx]
    has_sect = bool(p._p.xpath('./w:pPr/w:sectPr'))
    print(f"P{p_idx} (has_sect={has_sect}): {repr(p.text)}")

t4 = doc.tables[7]
row0_widths = [c.width for c in t4.rows[0].cells]
print("\nTable 4 row 0 widths:", row0_widths, "sum:", sum(row0_widths), "inches:", sum(row0_widths)/914400.0)
print("Table 4 tblPr tblW:", [el.attrib for el in t4._tbl.tblPr.xpath('./w:tblW')])
print("Table 4 tblGrid:", [gc.attrib for gc in t4._tbl.tblGrid.xpath('./w:gridCol')])

