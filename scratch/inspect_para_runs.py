import docx

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

target_paras = [8, 13, 22, 24, 26, 37, 39, 47, 51, 60, 61, 65, 103, 159]

for p_idx in target_paras:
    p = doc.paragraphs[p_idx]
    print(f"\n--- Paragraph {p_idx} (Total runs: {len(p.runs)}) ---")
    for r_idx, r in enumerate(p.runs):
        font_info = f"font={r.font.name}, size={r.font.size.pt if r.font.size else None}, bold={r.bold}, italic={r.italic}"
        print(f"  Run {r_idx} [{font_info}]: {repr(r.text)}")

