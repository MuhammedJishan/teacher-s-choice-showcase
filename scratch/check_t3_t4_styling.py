import docx
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx')
t4 = doc.tables[7]

print("Original tblPr tblW:", [el.attrib for el in t4._tbl.tblPr.xpath('./w:tblW')])
print("Original tblGrid:", [gc.attrib for gc in t4._tbl.tblGrid.xpath('./w:gridCol')])

# Check fonts in t3 vs t4
t3 = doc.tables[5]
print("\nTable 3 sample font:")
for p in t3.rows[0].cells[0].paragraphs:
    for r in p.runs:
        print(f"  Header run: {r.font.name}, {r.font.size.pt if r.font.size else None}pt, bold={r.bold}")
for p in t3.rows[1].cells[0].paragraphs:
    for r in p.runs:
        print(f"  Data run: {r.font.name}, {r.font.size.pt if r.font.size else None}pt, bold={r.bold}")

