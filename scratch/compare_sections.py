import docx

doc1 = docx.Document('scratch/opt1_num2.docx')
doc2 = docx.Document('scratch/opt2_merged.docx')

print("Doc 1 sections:", len(doc1.sections))
for i, s in enumerate(doc1.sections):
    cols = s._sectPr.xpath('./w:cols')
    num = cols[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num', '1') if cols else 'no w:cols'
    print(f"  Sec {i}: type={s.start_type}, num={num}")

print("\nDoc 2 sections:", len(doc2.sections))
for i, s in enumerate(doc2.sections):
    cols = s._sectPr.xpath('./w:cols')
    num = cols[0].attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num', '1') if cols else 'no w:cols'
    print(f"  Sec {i}: type={s.start_type}, num={num}")

