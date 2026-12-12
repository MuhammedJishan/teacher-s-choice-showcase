import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

print("--- PARAGRAPHS 110 to 125 ---")
for p_idx in range(110, min(126, len(doc.paragraphs))):
    p = doc.paragraphs[p_idx]
    sectPr = p._p.xpath('./w:pPr/w:sectPr')
    has_sect = " [HAS sectPr]" if sectPr else ""
    print(f"P{p_idx}{has_sect}: {repr(p.text)}")

print("\n--- REFERENCES SECTION ---")
for p_idx in range(185, len(doc.paragraphs)):
    p = doc.paragraphs[p_idx]
    print(f"P{p_idx}: {p.text}")

