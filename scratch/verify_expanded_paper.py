import docx
import re
from collections import defaultdict

def verify_expanded():
    doc = docx.Document('scratch/ReadySphere_IEEE_Conference_Paper_Expanded.docx')
    
    print("=" * 60)
    print("VERIFICATION: EXPANDED CONFERENCE PAPER")
    print("=" * 60)
    print(f"Total paragraphs: {len(doc.paragraphs)}")
    print(f"Total tables: {len(doc.tables)}")
    
    # 1. Verify Table 3
    t3 = doc.tables[5]
    t3_w = t3._tbl.tblPr.xpath('./w:tblW')[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')
    print(f"Table 3 width: {t3_w} dxa ({int(t3_w)/1440:.2f} in)")
    assert t3_w == '5040', f"Table 3 width must be 5040, got {t3_w}"
    
    # 2. Verify Table 4
    t4 = doc.tables[7]
    t4_w = t4._tbl.tblPr.xpath('./w:tblW')[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')
    print(f"Table 4 width: {t4_w} dxa ({int(t4_w)/1440:.2f} in)")
    assert t4_w == '5040', f"Table 4 width must be 5040, got {t4_w}"
    
    # 3. Find References header
    ref_hdr_idx = None
    for p_idx, p in enumerate(doc.paragraphs):
        if p.text.strip().lower() == 'references':
            ref_hdr_idx = p_idx
            break
    print(f"References section starts at paragraph {ref_hdr_idx}")
    assert ref_hdr_idx is not None, "Could not find References section!"
    
    # 4. Check all 23 references in references list
    print("\n--- References in References List ---")
    ref_list_count = 0
    for p_idx in range(ref_hdr_idx + 1, len(doc.paragraphs)):
        p = doc.paragraphs[p_idx]
        if re.match(r'^\s*\[\d+\]', p.text):
            ref_list_count += 1
    print(f"Total reference entries in References section: {ref_list_count}")
    assert ref_list_count == 23, f"Expected 23 references, found {ref_list_count}"
    
    # 5. Check in-text citations before References section
    citations = defaultdict(list)
    detailed_paras = defaultdict(list)
    
    for p_idx in range(ref_hdr_idx):
        p = doc.paragraphs[p_idx]
        text = p.text
        matches = re.finditer(r'\[(\d+)\]', text)
        for m in matches:
            ref_num = int(m.group(1))
            citations[ref_num].append(p_idx)
            # If paragraph has > 15 words and mentions the authors or work, record it
            if len(text.split()) > 15:
                detailed_paras[ref_num].append((p_idx, text[:90] + "..."))
                
    print("\n" + "=" * 60)
    print("IN-TEXT CITATION & DETAILED PARAGRAPH AUDIT FOR ALL 23 REFS")
    print("=" * 60)
    
    all_cited_and_detailed = True
    for i in range(1, 24):
        cites = citations[i]
        details = detailed_paras[i]
        status = "OK" if len(cites) > 0 and len(details) > 0 else "FAIL"
        if status != "OK":
            all_cited_and_detailed = False
        print(f"Ref [{i:2d}]: {status} | Cited {len(cites):2d} time(s) across {len(set(cites))} paragraph(s)")
        for p_idx, snippet in details[:2]:
            print(f"         P{p_idx:3d}: {repr(snippet)}")
            
    print(f"\nAll 23 references fully cited with detailed paragraphs: {all_cited_and_detailed}")
    assert all_cited_and_detailed, "Not all references have detailed paragraphs!"
    
    print("\n" + "=" * 60)
    print("ALL VERIFICATIONS COMPLETED SUCCESSFULLY!")
    print("=" * 60)

verify_expanded()

