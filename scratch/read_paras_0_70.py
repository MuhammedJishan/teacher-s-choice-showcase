import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

print("=== PARAGRAPHS 0 to 35 ===")
for i in range(0, 35):
    print(f"P{i}: {doc.paragraphs[i].text}")

print("\n=== PARAGRAPHS 35 to 70 ===")
for i in range(35, 70):
    print(f"P{i}: {doc.paragraphs[i].text}")

