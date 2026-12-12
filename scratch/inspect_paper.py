import docx
from docx.oxml import OxmlElement

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

print(f"Total sections: {len(doc.sections)}")
for i, s in enumerate(doc.sections):
    sectPr = s._sectPr
    cols = sectPr.xpath('./w:cols')
    col_info = "no w:cols"
    if cols:
        num = cols[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num', '1')
        space = cols[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}space', 'None')
        col_info = f"num={num}, space={space}"
    print(f"Section {i}: start_type={s.start_type}, {col_info}")

# Map which paragraphs are in which section
# In python-docx, section break is stored on paragraph._p.pPr.sectPr
sec_idx = 0
for p_idx, p in enumerate(doc.paragraphs):
    sectPr = p._p.xpath('./w:pPr/w:sectPr')
    if sectPr:
        print(f"Paragraph {p_idx} ends Section {sec_idx}")
        sec_idx += 1
print(f"Body ends Section {sec_idx}")

