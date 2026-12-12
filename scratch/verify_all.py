import docx
import re
from collections import defaultdict

def verify_document(orig_path, rev_path):
    orig_doc = docx.Document(orig_path)
    rev_doc = docx.Document(rev_path)
    
    print("=" * 60)
    print("STEP 1: VERIFY TABLE 3 DIMENSIONS AND FORMATTING")
    print("=" * 60)
    
    t3 = rev_doc.tables[5]
    tblW = t3._tbl.tblPr.xpath('./w:tblW')[0]
    tblW_val = tblW.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')
    tblW_type = tblW.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}type')
    print(f"Table 3 tblW: {tblW_val} {tblW_type} (inches: {int(tblW_val)/1440.0:.2f} in)")
    assert tblW_val == '5040', f"Expected 5040 dxa, got {tblW_val}"
    
    gridCols = [int(gc.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')) for gc in t3._tbl.tblGrid.xpath('./w:gridCol')]
    print(f"Table 3 gridCols: {gridCols}, sum: {sum(gridCols)} dxa ({sum(gridCols)/1440.0:.2f} in)")
    assert sum(gridCols) == 5040, f"Grid columns must sum to 5040 dxa"
    
    print("\nTable 3 Content:")
    for r_idx, row in enumerate(t3.rows):
        cells_txt = [c.text for c in row.cells]
        print(f"  Row {r_idx:2d}: {cells_txt}")
        
    print("\n" + "=" * 60)
    print("STEP 2: VERIFY ALL 23 REFERENCES ARE CITED IN-TEXT")
    print("=" * 60)
    
    citations = defaultdict(list)
    for p_idx in range(188): # All text before References header
        p = rev_doc.paragraphs[p_idx]
        for m in re.finditer(r'\[(\d+)\]', p.text):
            ref_num = int(m.group(1))
            citations[ref_num].append(p_idx)
            
    all_cited = True
    for i in range(1, 24):
        cites = citations[i]
        if len(cites) > 0:
            print(f"Reference [{i:2d}]: CITED {len(cites):2d} time(s) at paragraph(s) {cites}")
        else:
            print(f"Reference [{i:2d}]: *** NOT CITED ***")
            all_cited = False
            
    print(f"\nAll 23 references cited at least once: {all_cited}")
    assert all_cited, "Some references were not cited!"
    
    print("\n" + "=" * 60)
    print("STEP 3: VERIFY STRICT RESTRICTIONS (NO OTHER WORDS CHANGED)")
    print("=" * 60)
    
    # 3.1 Check paragraph count
    print(f"Original paragraph count: {len(orig_doc.paragraphs)}")
    print(f"Revised paragraph count:  {len(rev_doc.paragraphs)}")
    assert len(orig_doc.paragraphs) == len(rev_doc.paragraphs), "Paragraph count changed!"
    
    # 3.2 Check paragraph text differences
    diff_count = 0
    modified_paras = []
    for p_idx in range(len(orig_doc.paragraphs)):
        orig_p = orig_doc.paragraphs[p_idx].text
        rev_p = rev_doc.paragraphs[p_idx].text
        if orig_p != rev_p:
            diff_count += 1
            modified_paras.append(p_idx)
            print(f"\nParagraph {p_idx} changed:")
            print(f"  ORIG: {repr(orig_p)}")
            print(f"  REV:  {repr(rev_p)}")
            
    print(f"\nTotal paragraphs modified: {diff_count}")
    expected_modified = [8, 13, 22, 24, 26, 37, 39, 47, 51, 60, 61, 65, 103, 159]
    print(f"Expected modified paragraphs: {expected_modified}")
    print(f"Actual modified paragraphs:   {modified_paras}")
    assert modified_paras == expected_modified, f"Unexpected paragraph modifications! {set(modified_paras) ^ set(expected_modified)}"
    
    # 3.3 Verify each diff is ONLY the insertion of the exact citation
    expected_insertions = {
        8: (" [23]:", ":"),
        13: (" [18],", ","),
        22: (" [21].", "."),
        24: (" [20];", ";"),
        26: (" [13].", "."),
        37: (" [14] ", " "),
        39: (" [15],", ","),
        47: (" [16].", "."),
        51: (" [22];", ";"),
        60: (" [10].", "."),
        61: (" [11].", "."),
        65: (" [19].", "."),
        103: (" [12]:", ":"),
        159: (" [17] ", " ")
    }
    
    for p_idx, (rev_sub, orig_sub) in expected_insertions.items():
        orig_t = orig_doc.paragraphs[p_idx].text
        rev_t = rev_doc.paragraphs[p_idx].text
        cleaned_rev = rev_t.replace(rev_sub, orig_sub)
        assert cleaned_rev == orig_t, f"Mismatch in P{p_idx} after removing citation!\nCleaned: {repr(cleaned_rev)}\nOrig:    {repr(orig_t)}"
    print("All 14 in-text citation insertions verified to contain ZERO other word changes!")
    
    # 3.4 Check all other 10 tables
    print("\n" + "=" * 60)
    print("STEP 4: VERIFY OTHER TABLES ARE 100% UNTOUCHED")
    print("=" * 60)
    for t_idx in range(len(orig_doc.tables)):
        if t_idx == 5:
            continue # Table 3
        orig_t = orig_doc.tables[t_idx]
        rev_t = rev_doc.tables[t_idx]
        assert len(orig_t.rows) == len(rev_t.rows), f"Table {t_idx} row count changed!"
        assert len(orig_t.columns) == len(rev_t.columns), f"Table {t_idx} col count changed!"
        for r_idx in range(len(orig_t.rows)):
            for c_idx in range(len(orig_t.rows[r_idx].cells)):
                orig_cell = orig_t.rows[r_idx].cells[c_idx].text
                rev_cell = rev_t.rows[r_idx].cells[c_idx].text
                assert orig_cell == rev_cell, f"Table {t_idx} R{r_idx}C{c_idx} changed: '{orig_cell}' != '{rev_cell}'"
    print("All other 10 tables verified 100% identical!")
    
    # 3.5 Check references section (P188 to P212)
    print("\n" + "=" * 60)
    print("STEP 5: VERIFY REFERENCES LIST IS 100% UNTOUCHED")
    print("=" * 60)
    for p_idx in range(188, len(orig_doc.paragraphs)):
        assert orig_doc.paragraphs[p_idx].text == rev_doc.paragraphs[p_idx].text, f"Reference P{p_idx} changed!"
    print("References list (all 23 references) verified 100% untouched!")
    
    print("\n" + "=" * 60)
    print("ALL VERIFICATIONS PASSED PERFECTLY!")
    print("=" * 60)

if __name__ == '__main__':
    verify_document('scratch/ReadySphere_IEEE_Conference_Paper.docx', 'scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx')
