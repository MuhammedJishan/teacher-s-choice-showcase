import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

for p_idx in range(15, 35):
    p = doc.paragraphs[p_idx]
    if any(f'[{i}]' in p.text for i in range(1, 24)):
        print(f"P{p_idx}: {p.text}\n")

