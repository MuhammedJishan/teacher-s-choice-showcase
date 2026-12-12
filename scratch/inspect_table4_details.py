import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx')
t4 = doc.tables[7]

print(f"Rows: {len(t4.rows)}, Cols: {len(t4.columns)}")
for r_idx, r in enumerate(t4.rows):
    print(f"\nRow {r_idx}:")
    for c_idx, c in enumerate(r.cells):
        fonts = []
        for p in c.paragraphs:
            for run in p.runs:
                fonts.append(f"{run.font.name} {run.font.size.pt if run.font.size else None}pt b={run.bold}")
        print(f"  Col {c_idx} (w={c.width}): {repr(c.text.strip())} | {fonts}")

