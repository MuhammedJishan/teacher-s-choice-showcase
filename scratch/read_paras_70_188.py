import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

print("=== PARAGRAPHS 70 to 140 ===")
for i in range(70, min(140, len(doc.paragraphs))):
    print(f"P{i}: {doc.paragraphs[i].text}")

print("\n=== PARAGRAPHS 140 to 188 ===")
for i in range(140, 188):
    print(f"P{i}: {doc.paragraphs[i].text}")

