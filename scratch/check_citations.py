import docx
import re
from collections import defaultdict

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

citations_found = defaultdict(list)

# Search paragraphs up to references header (P188)
for p_idx in range(188):
    p = doc.paragraphs[p_idx]
    text = p.text
    # Matches patterns like [1], [2], [1, 2], [1]-[3], [1], [2]
    # Let's find all bracketed numbers
    matches = re.finditer(r'\[([\d\s,\-\–]+)\]', text)
    for m in matches:
        content = m.group(1)
        # Parse numbers
        parts = re.split(r'[,;\s]+', content)
        for part in parts:
            if not part:
                continue
            if '-' in part or '–' in part:
                dash = '-' if '-' in part else '–'
                start, end = part.split(dash)
                try:
                    for num in range(int(start), int(end)+1):
                        citations_found[num].append((f"P{p_idx}", m.group(0), text.strip()[:60]))
                except ValueError:
                    pass
            else:
                try:
                    num = int(part)
                    citations_found[num].append((f"P{p_idx}", m.group(0), text.strip()[:60]))
                except ValueError:
                    pass

# Also search tables
for t_idx, t in enumerate(doc.tables):
    for r_idx, row in enumerate(t.rows):
        for c_idx, cell in enumerate(row.cells):
            matches = re.finditer(r'\[([\d\s,\-\–]+)\]', cell.text)
            for m in matches:
                content = m.group(1)
                parts = re.split(r'[,;\s]+', content)
                for part in parts:
                    if not part: continue
                    try:
                        num = int(part)
                        citations_found[num].append((f"T{t_idx}R{r_idx}C{c_idx}", m.group(0), cell.text.strip()[:60]))
                    except ValueError:
                        pass

print("=== CITATION AUDIT ===")
for i in range(1, 24):
    cites = citations_found[i]
    if cites:
        print(f"[{i}]: CITED ({len(cites)} times) -> e.g. {cites[0][0]}: {cites[0][1]} ('{cites[0][2]}...')")
    else:
        print(f"[{i}]: NOT CITED <--- MISSING")

missing = [i for i in range(1, 24) if not citations_found[i]]
cited = [i for i in range(1, 24) if citations_found[i]]
print(f"\nTotal Cited: {len(cited)}: {cited}")
print(f"Total Missing: {len(missing)}: {missing}")

