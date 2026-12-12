import docx

doc = docx.Document('scratch/test_table4_output.docx')

print(f"Total paragraphs: {len(doc.paragraphs)}")

# Let's inspect the paragraphs around each planned insertion
targets = [
    (22, "After P22 (Microscopic crowd simulation)"),
    (24, "After P24 (Spatial discretization)"),
    (26, "After P26 (Serious games)"),
    (28, "After P28 (Smart buildings, before Table I)"),
    (37, "After P37 (Presentation tier)"),
    (40, "After P40 (Router tier)"),
    (49, "After P49 (Persistence tier)"),
    (51, "After P51 (Design thinking)"),
    (65, "After P65 (Module 5 First Aid)"),
    (159, "After P159 (Vitest / Type test)")
]

for p_idx, desc in targets:
    if p_idx < len(doc.paragraphs):
        p = doc.paragraphs[p_idx]
        print(f"\n{desc}: P{p_idx} ({p.style.name}): {repr(p.text[:70])}...")

