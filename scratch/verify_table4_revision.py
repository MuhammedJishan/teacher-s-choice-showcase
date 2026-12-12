import docx
import re
from collections import defaultdict

def verify_table4_revision(prev_revised_path, new_revised_path):
    prev_doc = docx.Document(prev_revised_path)
    new_doc = docx.Document(new_revised_path)
    
    print("=" * 60)
    print("STEP 1: VERIFY TABLE 4 DIMENSIONS AND FORMATTING")
    print("=" * 60)
    
    t4 = new_doc.tables[7]
    tblW = t4._tbl.tblPr.xpath('./w:tblW')[0]
    tblW_val = tblW.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')
    tblW_type = tblW.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}type')
    print(f"Table 4 tblW: {tblW_val} {tblW_type} (inches: {int(tblW_val)/1440.0:.2f} in)")
    assert tblW_val == '5040', f"Expected 5040 dxa, got {tblW_val}"
    
    gridCols = [int(gc.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')) for gc in t4._tbl.tblGrid.xpath('./w:gridCol')]
    print(f"Table 4 gridCols: {gridCols}, sum: {sum(gridCols)} dxa ({sum(gridCols)/1440.0:.2f} in)")
    assert sum(gridCols) == 5040, f"Grid columns must sum to 5040 dxa"
    
    print("\nTable 4 Content:")
    for r_idx, row in enumerate(t4.rows):
        cells_txt = [c.text for c in row.cells]
        print(f"  Row {r_idx:2d}: {cells_txt}")
        
    print("\n" + "=" * 60)
    print("STEP 2: VERIFY TABLE 3 REMAINS COMPLETELY UNCHANGED")
    print("=" * 60)
    
    prev_t3 = prev_doc.tables[5]
    new_t3 = new_doc.tables[5]
    assert len(prev_t3.rows) == len(new_t3.rows)
    assert len(prev_t3.columns) == len(new_t3.columns)
    for r_idx in range(len(prev_t3.rows)):
        for c_idx in range(len(prev_t3.rows[r_idx].cells)):
            assert prev_t3.rows[r_idx].cells[c_idx].text == new_t3.rows[r_idx].cells[c_idx].text, f"Table 3 R{r_idx}C{c_idx} changed!"
    prev_t3_w = prev_t3._tbl.tblPr.xpath('./w:tblW')[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')
    new_t3_w = new_t3._tbl.tblPr.xpath('./w:tblW')[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w')
    assert prev_t3_w == new_t3_w == '5040'
    print("Table 3 is 100% identical and unchanged (width: 5040 dxa / 3.50 in)!")
    
    print("\n" + "=" * 60)
    print("STEP 3: VERIFY ALL OTHER 9 TABLES ARE 100% UNTOUCHED")
    print("=" * 60)
    for t_idx in [0, 1, 2, 3, 4, 6, 8, 9, 10]:
        prev_t = prev_doc.tables[t_idx]
        new_t = new_doc.tables[t_idx]
        assert len(prev_t.rows) == len(new_t.rows), f"Table {t_idx} row count changed!"
        assert len(prev_t.columns) == len(new_t.columns), f"Table {t_idx} col count changed!"
        for r_idx in range(len(prev_t.rows)):
            for c_idx in range(len(prev_t.rows[r_idx].cells)):
                assert prev_t.rows[r_idx].cells[c_idx].text == new_t.rows[r_idx].cells[c_idx].text, f"Table {t_idx} R{r_idx}C{c_idx} changed!"
    print("All other 9 tables verified 100% identical!")
    
    print("\n" + "=" * 60)
    print("STEP 4: VERIFY ALL PARAGRAPHS ARE 100% UNTOUCHED")
    print("=" * 60)
    assert len(prev_doc.paragraphs) == len(new_doc.paragraphs)
    for p_idx in range(len(prev_doc.paragraphs)):
        assert prev_doc.paragraphs[p_idx].text == new_doc.paragraphs[p_idx].text, f"Paragraph {p_idx} changed!\nPREV: {repr(prev_doc.paragraphs[p_idx].text)}\nNEW:  {repr(new_doc.paragraphs[p_idx].text)}"
    print(f"All {len(new_doc.paragraphs)} paragraphs are 100% identical (zero text changes outside Table 4)!")
    
    print("\n" + "=" * 60)
    print("STEP 5: VERIFY ALL 23 REFERENCES ARE STILL CITED IN-TEXT")
    print("=" * 60)
    citations = defaultdict(list)
    for p_idx in range(188):
        p = new_doc.paragraphs[p_idx]
        for m in re.finditer(r'\[(\d+)\]', p.text):
            ref_num = int(m.group(1))
            citations[ref_num].append(p_idx)
            
    for i in range(1, 24):
        assert len(citations[i]) > 0, f"Reference [{i}] is not cited!"
    print(f"All 23 references confirmed cited at least once!")
    
    print("\n" + "=" * 60)
    print("ALL VERIFICATIONS FOR TABLE 4 COMPACTION PASSED PERFECTLY!")
    print("=" * 60)

verify_table4_revision('scratch/ReadySphere_IEEE_Conference_Paper_Revised.docx', 'scratch/test_table4_output.docx')

