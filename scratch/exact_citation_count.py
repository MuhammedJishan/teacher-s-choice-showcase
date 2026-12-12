import docx
import re
from collections import defaultdict

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

citations_found = defaultdict(list)
for p_idx in range(188): # Before References section
    p = doc.paragraphs[p_idx]
    for m in re.finditer(r'\[(\d+)\]', p.text):
        num = int(m.group(1))
        citations_found[num].append((p_idx, p.text))

print("Citations found in paragraphs 0..187:")
for i in range(1, 24):
    print(f"[{i}]: {len(citations_found[i])} occurrences")
    for p_idx, text in citations_found[i]:
        print(f"   at P{p_idx}: {text[:70]}...")

