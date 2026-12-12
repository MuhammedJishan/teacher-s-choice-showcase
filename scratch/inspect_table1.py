import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

t1 = doc.tables[1] # Table I
print("=== TABLE I (Table 2 in doc) ===")
for r_idx, r in enumerate(t1.rows):
    row_vals = [c.text.strip().replace('\n', ' // ') for c in r.cells]
    print(f"Row {r_idx}: {row_vals}")

