import docx
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

t3 = doc.tables[5] # Table III
print("=== TABLE III CURRENT STATE ===")
print(f"Rows: {len(t3.rows)}, Cols: {len(t3.columns)}")
for r_idx, r in enumerate(t3.rows):
    print(f"Row {r_idx}:")
    for c_idx, c in enumerate(r.cells):
        p_texts = [p.text for p in c.paragraphs]
        font_info = []
        for p in c.paragraphs:
            for run in p.runs:
                font_info.append(f"{run.font.name} {run.font.size.pt if run.font.size else 'None'}pt b={run.bold}")
        print(f"  Col {c_idx} (w={c.width}): {p_texts} | fonts: {font_info}")

# Check XML of table properties (tblPr, tblCellMar, etc.)
print("\n=== tblPr XML ===")
print(t3._tbl.tblPr.xml)

print("\n=== Compare with Table 2 (TABLE I) tblPr XML ===")
print(doc.tables[1]._tbl.tblPr.xml)

print("\n=== Compare with Table 8 (TABLE V) tblPr XML ===")
print(doc.tables[8]._tbl.tblPr.xml)

