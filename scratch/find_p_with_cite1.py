import docx
import re

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')
for p_idx in range(188):
    p = doc.paragraphs[p_idx]
    if '[1]' in p.text:
        print(f"P{p_idx}: {p.text}\n")

