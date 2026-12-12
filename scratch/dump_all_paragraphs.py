import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

with open('scratch/all_paragraphs.txt', 'w', encoding='utf-8') as f:
    for idx, p in enumerate(doc.paragraphs):
        f.write(f"--- P{idx} (style: {p.style.name if p.style else 'None'}) ---\n")
        f.write(p.text + "\n\n")

print(f"Dumped {len(doc.paragraphs)} paragraphs to scratch/all_paragraphs.txt")

