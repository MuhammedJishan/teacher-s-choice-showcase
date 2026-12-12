import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

t_one = doc.tables[1] # TABLE I
print("=== TABLE I PROPERTIES ===")
print("tblPr xml:")
print(t_one._tbl.tblPr.xml)

print("\ntblGrid xml:")
print(t_one._tbl.tblGrid.xml)

print("\nFirst row trPr xml:")
print(t_one.rows[0]._tr.trPr.xml if t_one.rows[0]._tr.trPr is not None else "None")

print("\nCell 0 xml:")
print(t_one.rows[0].cells[0]._tc.tcPr.xml)

print("\nParagraph 0 in Cell 0:")
p = t_one.rows[0].cells[0].paragraphs[0]
print(f"Alignment: {p.alignment}")
print(f"pPr xml: {p._p.pPr.xml if p._p.pPr is not None else 'None'}")
for run in p.runs:
    print(f"Run text: {repr(run.text)}, font: {run.font.name}, size: {run.font.size.pt if run.font.size else None}, bold: {run.bold}, italic: {run.italic}")

print("\nData row 1 Cell 0:")
p1 = t_one.rows[1].cells[0].paragraphs[0]
print(f"Alignment: {p1.alignment}")
for run in p1.runs:
    print(f"Run text: {repr(run.text)}, font: {run.font.name}, size: {run.font.size.pt if run.font.size else None}, bold: {run.bold}, italic: {run.italic}")

