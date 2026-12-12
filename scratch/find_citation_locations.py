import docx
import re

doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper.docx')

keywords = {
    10: ['NDMA', 'school', 'guidelines', 'policy', 'drill'],
    11: ['NFPA', 'Life safety', 'fire safety', 'code', 'egress'],
    12: ['Moussaïd', 'crowd', 'pedestrian', 'rules', 'bottleneck', 'panic'],
    13: ['Lovreglio', 'serious game', 'evacuation research', 'virtual drill'],
    14: ['React', 'React 19', 'concurrent'],
    15: ['TanStack', 'router', 'routing', 'navigation'],
    16: ['Supabase', 'Row Level Security', 'PostgreSQL', 'RLS'],
    17: ['Vitest', 'test suite', 'unit test'],
    18: ['TypeScript', 'tsc', 'static type'],
    19: ['WHO', 'trauma', 'first aid', 'triage', 'medical'],
    20: ['Burstedde', 'cellular automata', 'cellular automaton', 'grid', 'discretization'],
    21: ['Bandini', 'agent-based', 'cellular automata', 'crowd modelling'],
    22: ['Alliance', 'Design Project', 'evaluation'],
    23: ['FEMA', 'higher education', 'campus', 'emergency management']
}

for ref_id, kw_list in keywords.items():
    print(f"\n=== MATCHES FOR REF [{ref_id}] ===")
    matches = []
    for p_idx in range(188):
        p_text = doc.paragraphs[p_idx].text
        for kw in kw_list:
            if re.search(r'\b' + re.escape(kw) + r'\b', p_text, re.IGNORECASE):
                matches.append((p_idx, kw, p_text.strip()))
                break
    for p_idx, kw, text in matches[:5]:
        print(f"  P{p_idx} (kw: {kw}): {text}")

