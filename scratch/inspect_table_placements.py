import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

print("--- Around Table I (P28-P31) ---")
for p_idx in range(27, 32):
    p = doc.paragraphs[p_idx]
    sectPr = p._p.xpath('./w:pPr/w:sectPr')
    print(f"P{p_idx} (has_sect={bool(sectPr)}): {repr(p.text)}")

print("\n--- Around Table II (P64-P68) ---")
for p_idx in range(64, 69):
    p = doc.paragraphs[p_idx]
    sectPr = p._p.xpath('./w:pPr/w:sectPr')
    print(f"P{p_idx} (has_sect={bool(sectPr)}): {repr(p.text)}")

print("\n--- Around Table V (P158-P162) ---")
for p_idx in range(158, 163):
    p = doc.paragraphs[p_idx]
    sectPr = p._p.xpath('./w:pPr/w:sectPr')
    print(f"P{p_idx} (has_sect={bool(sectPr)}): {repr(p.text)}")

